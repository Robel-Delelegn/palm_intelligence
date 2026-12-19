import type { Farm } from "@/lib/api/client";
import type { Coordinate } from "./registration-geometry";

export const satelliteTiles =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export type MapWindow = [Coordinate, Coordinate, Coordinate, Coordinate];

export function visibleWindow(map: {
  getCanvas(): HTMLCanvasElement;
  unproject(point: [number, number]): { lng: number; lat: number };
}): MapWindow {
  const { clientWidth: w, clientHeight: h } = map.getCanvas();
  const corner = (x: number, y: number): Coordinate => {
    const { lng, lat } = map.unproject([x, y]);
    return [lng, lat];
  };
  return [corner(0, 0), corner(w, 0), corner(w, h), corner(0, h)];
}

const world = 2 * Math.PI * 6378137;
const outside = "Move the map over the farm and try again.";
const unavailable =
  "Satellite imagery couldn’t load. Try again or mark palms manually.";
const tooSmall = "Zoom out to include more of the farm.";
function projected([lng, lat]: number[]): Coordinate {
  return [
    (world * lng) / 360,
    (world * Math.asinh(Math.tan((lat * Math.PI) / 180))) / (2 * Math.PI),
  ];
}

// Work in the imagery's native Web Mercator grid. Clip to the real screen
// corners too, since a rotated mobile map has a larger bounding rectangle.
export function scanPlan(boundary: Farm["boundary"], view: MapWindow) {
  const farm = boundary.coordinates.map((ring) => ring.map(projected));
  const screen = view.map(projected);
  const axis = (ring: Coordinate[], n: number) => ring.map((point) => point[n]);
  const min = (n: number) =>
    Math.max(Math.min(...axis(farm[0], n)), Math.min(...axis(screen, n)));
  const max = (n: number) =>
    Math.min(Math.max(...axis(farm[0], n)), Math.max(...axis(screen, n)));
  const west = min(0),
    east = max(0),
    north = max(1),
    south = min(1);
  const dx = east - west,
    dy = north - south;
  if (![west, east, north, south].every(Number.isFinite) || !(dx > 0 && dy > 0))
    throw Error(outside);
  if (Math.min(dx, dy) < 5) throw Error(tooSmall);
  const span = Math.max(dx, dy);
  if (span > 6000) throw Error("Zoom in on a smaller part of the farm.");
  // Prefer the map's highest resolution. Large areas use a coarser level
  // to bound downloads. Keep at most two overlapping detector tiles per axis.
  const zoom = Math.min(18, Math.floor(Math.log2((world * 7) / span)));
  const edge = world / 2 ** zoom;
  const pixelsPerMeter = Math.min(
    1184 / span,
    Math.max(256 / edge, 512 / span),
  );
  const width = Math.min(1184, Math.ceil(dx * pixelsPerMeter)),
    height = Math.min(1184, Math.ceil(dy * pixelsPerMeter));
  const sx = dx / width,
    sy = dy / height;
  const pixel = ([x, y]: Coordinate): Coordinate => [
    (x - west) / sx,
    (north - y) / sy,
  ];
  const tiles = [];
  for (
    let row = Math.floor((world / 2 - north) / edge);
    row < Math.ceil((world / 2 - south) / edge);
    row++
  ) {
    for (
      let col = Math.floor((west + world / 2) / edge);
      col < Math.ceil((east + world / 2) / edge);
      col++
    ) {
      if (row < 0 || col < 0 || row >= 2 ** zoom || col >= 2 ** zoom)
        throw Error(outside);
      const [x, y] = pixel([col * edge - world / 2, world / 2 - row * edge]);
      tiles.push({
        x,
        y,
        w: edge / sx,
        h: edge / sy,
        url: satelliteTiles
          .replace("{z}", String(zoom))
          .replace("{x}", String(col))
          .replace("{y}", String(row)),
      });
    }
  }
  return {
    width,
    height,
    west,
    north,
    sx,
    sy,
    tiles,
    screen: screen.map(pixel),
    farm: farm.map((r) => r.map(pixel)),
  };
}

export async function mapImage(
  boundary: Farm["boundary"],
  view: MapWindow,
  signal: AbortSignal,
): Promise<Blob> {
  const plan = scanPlan(boundary, view);
  const { width, height, west, north, sx, sy, tiles } = plan;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error(unavailable);
  function trace(ring: Coordinate[]) {
    ctx!.moveTo(...ring[0]);
    for (const p of ring.slice(1)) ctx!.lineTo(...p);
    ctx!.closePath();
  }
  // Only bare imagery is sampled. Map controls, pins and labels never enter the scan.
  ctx.beginPath();
  trace(plan.screen);
  ctx.clip();
  ctx.beginPath();
  plan.farm.forEach(trace);
  ctx.clip("evenodd");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  const mask = ctx.getImageData(0, 0, width, height);
  if (!mask.data.some((v, i) => i % 4 === 3 && v === 255)) throw Error(outside);
  ctx.clearRect(0, 0, width, height);
  const timeout = AbortSignal.timeout(24000);
  const requestSignal =
    typeof AbortSignal.any === "function"
      ? AbortSignal.any([signal, timeout])
      : timeout;
  // Fetch concurrently, but cap the number of simultaneously decoded images.
  let next = 0;
  async function draw() {
    while (next < tiles.length) {
      signal.throwIfAborted();
      const tile = tiles[next++];
      const res = await fetch(tile.url, {
        signal: requestSignal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!res.ok || res.headers.get("x-arcgis-mapserver-nodata") === "true")
        throw Error(unavailable);
      const bitmap = await createImageBitmap(await res.blob());
      try {
        if (bitmap.width !== 256 || bitmap.height !== 256)
          throw Error(unavailable);
        const x = Math.round(tile.x),
          y = Math.round(tile.y);
        ctx!.drawImage(
          bitmap,
          x,
          y,
          Math.round(tile.x + tile.w) - x,
          Math.round(tile.y + tile.h) - y,
        );
      } finally {
        bitmap.close();
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(6, tiles.length) }, draw));
  } catch {
    throw Error(unavailable);
  }
  signal.throwIfAborted();
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  let usable = 0;
  for (let i = 0; i < width * height; i++) {
    if (mask.data[4 * i + 3] !== 255 || !rgba[4 * i + 3]) continue;
    for (let c = 0; c < 3; c++) rgb[3 * i + c] = rgba[4 * i + c];
    if (rgb[3 * i] || rgb[3 * i + 1] || rgb[3 * i + 2]) usable++;
  }
  if (!usable) throw Error(unavailable);
  // Reuse the georeferenced detector contract in both builds. This buffer
  // exists only in memory and carries the exact pixel-to-map transform.
  const { writeArrayBuffer } = await import("geotiff");
  const bytes = writeArrayBuffer(rgb, {
    width,
    height,
    ProjectedCSTypeGeoKey: 3857,
    GTModelTypeGeoKey: 1,
    GTRasterTypeGeoKey: 1,
    ModelTiepoint: [0, 0, 0, west, north, 0],
    ModelPixelScale: [sx, sy, 0],
    GDAL_NODATA: "0",
  });
  return new Blob([bytes], { type: "image/tiff" });
}
