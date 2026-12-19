import { createId } from "@/lib/uuid";
type Row = Record<string, any>;
const API =
  process.env.NEXT_PUBLIC_PALM_API ||
  "https://palm-care-api.robeldelelegn1.workers.dev";
const now = () => new Date().toISOString();
const json = (data: unknown, status = 200) => Response.json(data, { status });
const fail = (detail: string) => json({ detail }, 422);
const local = (en: string, ar: string) =>
  document.documentElement.lang === "ar" ? ar : en;
let template: Row;
let token: string;
function session() {
  if (!token) {
    token = createId();
    try {
      token = sessionStorage.getItem("palm.session") || token;
      sessionStorage.setItem("palm.session", token);
    } catch {
      /* memory-only in private browsers */
    }
  }
  return token;
}
const photos = new Map<string, string>();
export function demoMedia(id: string) {
  try {
    return photos.get(id) || sessionStorage.getItem("palm.image." + id) || "";
  } catch {
    return photos.get(id) || "";
  }
}
async function attach(file: Blob) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const id = createId(),
    url = canvas.toDataURL("image/jpeg", 0.78);
  photos.set(id, url);
  try {
    sessionStorage.setItem("palm.image." + id, url);
  } catch {}
  return json({ media_id: id, width: canvas.width, height: canvas.height });
}
function stats(values: number[]) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return null;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  return {
    count: n,
    mean,
    minimum: sorted[0],
    maximum: sorted[n - 1],
    median: (sorted[n >> 1] + sorted[(n - 1) >> 1]) / 2,
    std: Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / n),
  };
}
async function calculate(d: Row, signal?: AbortSignal | null) {
  // Same RGB substitutions as the local prototype, using the public zoom-18 map.
  const cache = new Map<string, ImageData | null>();
  const run_id = createId(),
    processed_at = now(),
    acquisition_id = createId();
  const results: Row[] = [];
  const scale = 256 * 2 ** 18;
  for (const { properties: p } of d.map.features.slice(1)) {
    signal?.throwIfAborted();
    if (!p.crown_radius_m) continue;
    const lat = (p.latitude * Math.PI) / 180;
    const cx = ((p.longitude + 180) * scale) / 360,
      cy = (scale * (1 - Math.asinh(Math.tan(lat)) / Math.PI)) / 2;
    const spacing = (40075016.686 * Math.cos(lat)) / scale;
    const radius = p.crown_radius_m / spacing;
    if (!Number.isFinite(radius) || radius > 120) throw new Error();
    const values: Row = { ndvi: [], ndre: [], gndvi: [], savi: [] };
    let total = 0,
      valid = 0;
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++)
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > radius ** 2) continue;
        total++;
        const key = Math.floor(y / 256) + "/" + Math.floor(x / 256);
        if (!cache.has(key)) {
          // Limit memory without rejecting a farm that spans more than 64 tiles.
          if (cache.size >= 64) cache.delete(cache.keys().next().value!);
          const res = await window.fetch(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/" +
              key,
            { signal },
          );
          if (
            res.status === 404 ||
            res.headers.get("x-arcgis-mapserver-nodata") === "true"
          ) {
            cache.set(key, null);
            continue;
          }
          if (!res.ok) throw new Error();
          const bitmap = await createImageBitmap(await res.blob());
          if (bitmap.width !== 256 || bitmap.height !== 256) {
            bitmap.close();
            cache.set(key, null);
            continue;
          }
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 256;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();
          cache.set(key, ctx.getImageData(0, 0, 256, 256));
        }
        const data = cache.get(key)?.data;
        if (!data) continue;
        const offset = 4 * ((y % 256) * 256 + (x % 256));
        const nir = data[offset] / 255,
          g = data[offset + 1] / 255,
          red = data[offset + 2] / 255,
          edge = (nir + g) / 2;
        if (!data[offset + 3] || nir + g + red === 0) continue;
        valid++;
        values.ndvi.push((nir - red) / (nir + red));
        values.ndre.push((nir - edge) / (nir + edge));
        values.gndvi.push((nir - g) / (nir + g));
        values.savi.push((1.5 * (nir - red)) / (nir + red + 0.5));
      }
    if (!valid) continue;
    const observation_id = createId(),
      geometry = {
        longitude: p.longitude,
        latitude: p.latitude,
        radius_m: p.crown_radius_m,
      };
    const quality = {
      status:
        valid >= 3 && valid / total >= 0.5 ? "usable" : "insufficient_data",
      crown_pixel_count: total,
      valid_pixel_count: valid,
      valid_fraction: valid / total,
      pixel_size_m: [spacing, spacing],
      reasons: [],
      warnings: template.analysis.palms[0].observation.quality.warnings,
    };
    const observation = {
      observation_id,
      geometry,
      quality,
      run_id,
      processed_at,
      acquisition_id,
      palm_id: p.palm_id,
      farm_id: p.farm_id,
    };
    const indices = template.analysis.palms[0].calculation.indices.map(
      (i: Row) => ({
        name: i.name,
        formula: i.formula,
        statistics: stats(values[i.name]),
      }),
    );
    results.push({
      palm_id: p.palm_id,
      observation,
      calculation: { indices, soil_adjustment_l: 0.5, observation_id },
      stale: false,
    });
  }
  if (!results.length) throw new Error();
  d.analysis = {
    farm_id: d.farm.farm_id,
    run_id,
    processed_at,
    palms: results,
    acquisition: {
      acquisition_id,
      source_kind: "rgb_proxy",
      provider: template.analysis.acquisition.provider,
      acquired_at: null,
      native_resolution_m: null,
    },
  };
  d.screening = {
    farm_id: d.farm.farm_id,
    run_id: null,
    counts: {},
    palms: [],
  };
}

async function samples(blob: Blob) {
  const decoder = new AudioContext();
  try {
    const audio = await decoder.decodeAudioData(await blob.arrayBuffer());
    const renderer = new OfflineAudioContext(
      1,
      Math.min(60 * 16000, Math.ceil(audio.duration * 16000)),
      16000,
    );
    const source = renderer.createBufferSource();
    source.buffer = audio;
    source.connect(renderer.destination);
    source.start();
    const channel = (await renderer.startRendering()).getChannelData(0);
    return Int16Array.from(channel, (x) =>
      Math.round(Math.min(1, Math.max(-1, x)) * 32767),
    ).buffer;
  } finally {
    await decoder.close();
  }
}

async function remote(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set("Authorization", "Bearer " + session());
  headers.set(
    "X-Palm-Language",
    document.documentElement.lang === "ar" ? "ar" : "en",
  );
  const response = await window.fetch(API + path, {
    ...options,
    headers,
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    return fail(
      local(
        "The demo server could not be reached. Try again.",
        "تعذر الاتصال بالخادم. حاول مرة أخرى.",
      ),
    );
  return response;
}
export async function demoRequest(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  if (path === "/api/farms/palm-suggestions" && options.body instanceof Blob) {
    try {
      const { detectGeoTiff } = await import("@/lib/maps/detect-geotiff");
      const boundary = JSON.parse(
        new Headers(options.headers).get("X-Palm-Boundary")!,
      );
      return json(
        await detectGeoTiff(options.body, boundary, (tiles) =>
          remote(path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tiles }),
            signal:
              options.signal && typeof AbortSignal.any === "function"
                ? AbortSignal.any([options.signal, AbortSignal.timeout(95000)])
                : AbortSignal.timeout(95000),
          }),
        ),
      );
    } catch (error) {
      return fail(
        error instanceof Error &&
          !(error instanceof DOMException || error instanceof TypeError)
          ? error.message
          : "Detection is unavailable. Try again or mark palms manually.",
      );
    }
  }
  if (path.endsWith("/photos") && options.body instanceof Blob) {
    try {
      return await attach(options.body);
    } catch {
      return fail(local("Choose a readable photo.", "اختر صورة واضحة."));
    }
  }
  if (path.endsWith("/transcription") && options.body instanceof Blob) {
    try {
      const body = await samples(options.body);
      return await remote(path, {
        ...options,
        headers: { "Content-Type": "audio/pcm" },
        body,
      });
    } catch {
      return fail(
        local(
          "Could not transcribe this recording. Try again.",
          "تعذر تحويل التسجيل إلى نص. حاول مرة أخرى.",
        ),
      );
    }
  }
  if (path.endsWith("/submissions") && typeof options.body === "string") {
    const body = JSON.parse(options.body);
    if (body.media_id) {
      const photo = demoMedia(body.media_id);
      if (!photo)
        return fail(local("Choose the photo again.", "اختر الصورة مرة أخرى."));
      return remote(path, {
        ...options,
        body: JSON.stringify({ ...body, photo }),
      });
    }
  }
  if (path.endsWith("/analysis") && options.method === "POST") {
    try {
      const farmPath = path.slice(0, -"/analysis".length);
      const { signal } = options;
      const map = await remote(farmPath + "/map", { signal }).then((r) =>
        r.json(),
      );
      template ??= await window
        .fetch("./sample.json", { signal })
        .then((r) => r.json());
      const d: Row = { farm: map.features[0].properties, map };
      await calculate(d, signal);
      return await remote(path, {
        ...options,
        body: JSON.stringify({
          analysis: d.analysis,
          revision: d.farm.revision,
        }),
      });
    } catch {
      return fail(
        local(
          "Map pixels unavailable. Check the connection or try a smaller area.",
          "تعذّر تحميل الصورة. تحقق من الاتصال أو جرّب مساحة أصغر.",
        ),
      );
    }
  }
  return remote(path, options);
}
