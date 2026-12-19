import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_COOKIE, resolveLanguage } from "@/lib/i18n/languages";

/** The farmer's interface language, so new investigations reply in it. */
function language(request: NextRequest) {
  const value = request.cookies.get(LANGUAGE_COOKIE)?.value;
  return resolveLanguage(value);
}

export const dynamic = "force-dynamic";

// Fixed upstream + allowlisted routes. The browser never receives backend credentials.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (value?: string) => !!value && UUID.test(value);
const upstream = () =>
  (process.env.PALM_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const noStore = { "Cache-Control": "no-store" };
const notFound = (detail = "Not found") =>
  NextResponse.json({ detail }, { status: 404 });

type Read = {
  path: string;
  missing: string;
  // Case records live at /v1/cases/{id}; only answer under the farm that owns them.
  ownedBy?: string;
  binary?: boolean;
};

function readRoute(path: string[]): Read | null {
  const [farm, section, id, child] = path;
  if (path.length === 0)
    return { path: "/v1/farms", missing: "Farm not found" };
  if (path.length === 1 && farm === "palm-suggestions")
    return {
      path: "/v1/farms/palm-suggestions",
      missing: "Detector unavailable",
    };
  if (!isId(farm)) return null;
  const farmPath = `/v1/farms/${farm}`;
  if (path.length === 1) return { path: farmPath, missing: "Farm not found" };
  if (
    path.length === 2 &&
    ["map", "palms", "analysis", "screening"].includes(section)
  )
    return { path: `${farmPath}/${section}`, missing: "Farm not found" };
  if (path.length === 2 && section === "cases")
    return { path: `${farmPath}/cases`, missing: "Farm not found" };
  if (section === "cases" && isId(id)) {
    if (path.length === 3)
      return {
        path: `/v1/cases/${id}`,
        missing: "Case not found",
        ownedBy: farm,
      };
    if (path.length === 4 && child === "submissions")
      return {
        path: `${farmPath}/cases/${id}/submissions`,
        missing: "Case not found",
      };
  }
  if (path.length === 3 && section === "media" && isId(id))
    return {
      path: `${farmPath}/media/${id}`,
      missing: "Photo not found",
      binary: true,
    };
  return null;
}

async function caseBelongsToFarm(caseId: string, farmId: string) {
  const result = await fetch(`${upstream()}/v1/cases/${caseId}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) return result.status === 404 ? false : null;
  const record = await result.json();
  return record.farm_id === farmId;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  const route = readRoute(path);
  if (!route) return notFound();

  const url = new URL(`${upstream()}${route.path}`);
  for (const key of ["limit", "offset"]) {
    const value = request.nextUrl.searchParams.get(key);
    if (value !== null) url.searchParams.set(key, value);
  }
  try {
    const result = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(route.binary ? 20000 : 8000),
    });
    if (!result.ok) {
      return NextResponse.json(
        {
          detail:
            result.status === 404
              ? route.missing
              : "Farm records could not be loaded",
        },
        { status: result.status },
      );
    }
    if (route.binary) {
      const type = result.headers.get("content-type") || "";
      if (!/^image\/(jpeg|png|webp)$/.test(type))
        return notFound(route.missing);
      return new NextResponse(await result.arrayBuffer(), {
        headers: {
          "Content-Type": type,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const body = await result.json();
    if (route.ownedBy && body.farm_id !== route.ownedBy)
      return notFound(route.missing);
    return NextResponse.json(body, { headers: noStore });
  } catch {
    return NextResponse.json(
      { detail: "The farm service is temporarily unavailable" },
      { status: 503 },
    );
  }
}

type Write = {
  path: string;
  slow?: boolean;
  ownedCase?: string;
  image?: boolean;
};

function writeRoute(method: string, path: string[]): Write | null {
  const [farm, section, id, action] = path;
  if (method === "PUT")
    return path.length === 2 && isId(farm) && section === "registration"
      ? { path: `/v1/farms/${farm}/registration` }
      : null;
  if (path.length === 0) return { path: "/v1/farms" };
  if (path.length === 2 && farm === "palm-suggestions" && isId(section))
    return { path: `/v1/farms/palm-suggestions/${section}`, slow: true };
  if (path.length === 1 && farm === "palm-suggestions")
    return { path: "/v1/farms/palm-suggestions", slow: true, image: true };
  if (!isId(farm)) return null;
  if (path.length === 2 && ["analysis", "screening"].includes(section))
    return { path: `/v1/farms/${farm}/${section}`, slow: true };
  // Resolving or resuming may run the investigator, so allow the slow timeout.
  if (
    path.length === 4 &&
    section === "cases" &&
    isId(id) &&
    ["resolve", "resume"].includes(action)
  )
    return { path: `/v1/cases/${id}/${action}`, slow: true, ownedCase: id };
  return null;
}

function detectorUrl(request: NextRequest, route: Write) {
  const url = new URL(`${upstream()}${route.path}`);
  if (route.path.startsWith("/v1/farms/palm-suggestions")) {
    const provider = request.nextUrl.searchParams.get("provider");
    if (provider === "roboflow" || provider === "openai")
      url.searchParams.set("provider", provider);
    else if (provider !== null) return null;
  }
  return url;
}

async function writeFarmData(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  const route = writeRoute(request.method, path);
  if (!route) return notFound();
  const target = detectorUrl(request, route);
  if (!target)
    return NextResponse.json(
      { detail: "Unknown palm detector" },
      { status: 422 },
    );
  // This local API is same-origin only; don't accept browser writes from another site.
  const origin = request.headers.get("origin");
  let crossOrigin = false;
  if (origin) {
    try {
      crossOrigin = new URL(origin).host !== request.headers.get("host");
    } catch {
      crossOrigin = true;
    }
  }
  if (crossOrigin || request.headers.get("sec-fetch-site") === "cross-site")
    return NextResponse.json(
      { detail: "Cross-origin writes are not allowed" },
      { status: 403 },
    );
  if (route.image) {
    if (request.headers.get("content-type")?.split(";")[0] !== "image/tiff")
      return NextResponse.json(
        { detail: "Upload a GeoTIFF image" },
        { status: 415 },
      );
    const boundary = request.headers.get("x-palm-boundary") || "";
    if (boundary.length > 16000)
      return NextResponse.json(
        { detail: "Farm boundary is too large" },
        { status: 422 },
      );
    try {
      JSON.parse(boundary);
    } catch {
      return NextResponse.json(
        { detail: "Invalid farm boundary" },
        { status: 422 },
      );
    }
    const limit = 40_000_000;
    const declared = Number(request.headers.get("content-length"));
    if (declared > limit)
      return NextResponse.json(
        { detail: "GeoTIFF exceeds 40 MB" },
        { status: 413 },
      );
    const data = new Uint8Array(
      Number.isSafeInteger(declared) && declared > 0 ? declared : limit,
    );
    const reader = request.body?.getReader();
    if (!reader)
      return NextResponse.json({ detail: "Choose a GeoTIFF" }, { status: 422 });
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > data.byteLength)
        return NextResponse.json(
          { detail: "GeoTIFF exceeds 40 MB" },
          { status: 413 },
        );
      data.set(value, size);
      size += value.length;
    }
    try {
      const result = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "image/tiff", "X-Palm-Boundary": boundary },
        body: data.subarray(0, size),
        cache: "no-store",
        signal: AbortSignal.timeout(180000),
      });
      return NextResponse.json(await result.json(), {
        status: result.status,
        headers: noStore,
      });
    } catch {
      return NextResponse.json(
        {
          detail:
            "Palm detection is unavailable. Keep your markings and try again.",
        },
        { status: 503 },
      );
    }
  }
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return NextResponse.json(
      { detail: "Send the request as JSON" },
      { status: 415 },
    );
  const body = await request.text();
  if (new TextEncoder().encode(body).length > 5_000_000)
    return NextResponse.json(
      { detail: "Registration is too large" },
      { status: 413 },
    );
  try {
    JSON.parse(body);
  } catch {
    return NextResponse.json({ detail: "Invalid JSON" }, { status: 400 });
  }
  try {
    if (route.ownedCase) {
      const owned = await caseBelongsToFarm(route.ownedCase, path[0]);
      if (owned === false) return notFound("Case not found");
      if (owned === null) throw new Error("Case lookup failed");
    }
    const result = await fetch(target, {
      method: request.method,
      headers: {
        "Content-Type": "application/json",
        "X-Palm-Language": language(request),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(route.slow ? 180000 : 15000),
    });
    return NextResponse.json(await result.json(), {
      status: result.status,
      headers: noStore,
    });
  } catch {
    return NextResponse.json(
      {
        detail: route.ownedCase
          ? "The case service is unavailable. Reload the case to see whether your change was saved."
          : route.slow
            ? "The analysis connection timed out. Reload the palm to check for saved results before retrying."
            : "The farm service is unavailable. Keep your markings and try saving again.",
      },
      { status: 503 },
    );
  }
}
export const POST = writeFarmData;
export const PUT = writeFarmData;
