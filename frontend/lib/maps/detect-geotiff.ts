import { fromArrayBuffer } from "geotiff";
import proj4 from "proj4";
import {
  insideBoundary,
  distanceMeters,
  type Coordinate,
} from "./registration-geometry";
import type {
  Farm,
  PalmSuggestion,
  PalmSuggestionResult,
  PalmReviewTile,
} from "@/lib/api/client";
import { createId } from "@/lib/uuid";

type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number | null;
};
const invalid =
  "Choose a north-up RGB GeoTIFF in WGS84, Web Mercator or WGS84 UTM.";
const empty = "This image does not cover the selected farm.";
function projection(code: number) {
  const zone = code % 100,
    region = Math.floor(code / 100);
  if (code === 4326 || code === 3857) return proj4("EPSG:4326", "EPSG:" + code);
  if ((region === 326 || region === 327) && zone >= 1 && zone <= 60)
    return proj4(
      "EPSG:4326",
      `+proj=utm +zone=${zone} ${region === 327 ? "+south" : ""} +datum=WGS84 +units=m +no_defs`,
    );
  throw Error(invalid);
}
function area(ring: Coordinate[]) {
  return (
    Math.abs(
      ring.reduce((sum, [x, y], i) => {
        const [a, b] = ring[(i + 1) % ring.length];
        return sum + x * b - y * a;
      }, 0),
    ) / 2
  );
}
function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error(invalid);
  return ctx;
}

// Pages has no raster server. Keep the source and its georeferencing in
// the browser and send only JPEG crops inside the farm to the Worker.
export async function detectGeoTiff(
  file: Blob,
  boundary: Farm["boundary"],
  send: (tiles: string[]) => Promise<Response>,
): Promise<PalmSuggestionResult> {
  if (file.size > 40_000_000) throw Error("Choose a GeoTIFF up to 40 MB.");
  const image = await fromArrayBuffer(await file.arrayBuffer())
    .then((t) => t.getImage())
    .catch(() => {
      throw Error(invalid);
    });
  const dir = image.getFileDirectory(),
    keys = image.getGeoKeys();
  if (
    !keys ||
    dir.ModelTransformation ||
    dir.PhotometricInterpretation !== 2 ||
    ![3, 4].includes(image.getSamplesPerPixel()) ||
    !Array.from<number>(dir.BitsPerSample).every((n) => n === 8) ||
    !dir.ModelPixelScale ||
    !dir.ModelTiepoint
  )
    throw Error(invalid);
  const iw = image.getWidth(),
    ih = image.getHeight();
  if (iw * ih > 40_000_000)
    throw Error("Image exceeds 40 megapixels; split it into farm-sized images");
  const transform = projection(
    Number(keys.ProjectedCSTypeGeoKey ?? keys.GeographicTypeGeoKey),
  );
  const [dx, dy] = image.getResolution();
  const [col, row, , east, north] = dir.ModelTiepoint;
  if (!(dx > 0 && dy < 0)) throw Error(invalid);
  const shift = keys.GTRasterTypeGeoKey === 2 ? 0.5 : 0;
  const rings = boundary.coordinates.map((r) =>
    r.map((p) => {
      const [x, y] = transform.forward(p);
      return [
        (x - east) / dx + col + shift,
        (y - north) / dy + row + shift,
      ] as Coordinate;
    }),
  );
  const xs = rings[0].map((p) => p[0]),
    ys = rings[0].map((p) => p[1]);
  const left = Math.max(0, Math.floor(Math.min(...xs))),
    top = Math.max(0, Math.floor(Math.min(...ys)));
  const right = Math.min(iw, Math.ceil(Math.max(...xs))),
    bottom = Math.min(ih, Math.ceil(Math.max(...ys)));
  if (!(right > left && bottom > top)) throw Error(empty);
  // Two 640 px tiles per axis with at least 96 px overlap.
  const scale = Math.min(1, 1184 / Math.max(right - left, bottom - top));
  const width = Math.ceil((right - left) * scale),
    height = Math.ceil((bottom - top) * scale);
  const sx = width / (right - left),
    sy = height / (bottom - top);
  const geo = (x: number, y: number): Coordinate =>
    transform.inverse([
      east + (x / sx + left - col - shift) * dx,
      north + (y / sy + top - row - shift) * dy,
    ]) as Coordinate;
  const data = await image
    .readRasters({
      window: [left, top, right, bottom],
      width,
      height,
      interleave: true,
    })
    .catch(() => {
      throw Error(invalid);
    });
  const channels = image.getSamplesPerPixel();
  const ctx = surface(width, height);
  ctx.beginPath();
  for (const ring of rings) {
    ctx.moveTo((ring[0][0] - left) * sx, (ring[0][1] - top) * sy);
    for (const [x, y] of ring) ctx.lineTo((x - left) * sx, (y - top) * sy);
    ctx.closePath();
  }
  ctx.fill("evenodd");
  const mask = ctx.getImageData(0, 0, width, height);
  const nodata = dir.GDAL_NODATA != null ? image.getGDALNoData() : null;
  let covered = 0;
  for (let i = 0; i < width * height; i++) {
    const offset = i * channels;
    if (
      !mask.data[i * 4 + 3] ||
      (channels === 4 && dir.ExtraSamples?.[0] && data[offset + 3] === 0) ||
      (nodata !== null &&
        data[offset] === nodata &&
        data[offset + 1] === nodata &&
        data[offset + 2] === nodata)
    ) {
      mask.data[i * 4 + 3] = 0;
      continue;
    }
    covered++;
    for (let c = 0; c < 3; c++) mask.data[i * 4 + c] = Number(data[offset + c]);
  }
  if (!covered) throw Error(empty);
  ctx.putImageData(mask, 0, 0);
  const preview: PalmReviewTile = {
    data_url: ctx.canvas.toDataURL("image/jpeg", 0.9),
    corners: [geo(0, 0), geo(width, 0), geo(width, height), geo(0, height)],
  };
  const offsets: Coordinate[] = [],
    tiles: string[] = [];
  const starts = (n: number) =>
    n <= 640 ? [0] : [0, Math.min(544, Math.floor(n / 2) - 48)];
  for (const x of starts(width))
    for (const y of starts(height)) {
      const extent = (n: number, start: number) =>
        n <= 640 ? n : start ? n - start : Math.ceil(n / 2) + 48;
      const w = extent(width, x),
        h = extent(height, y);
      const chunk = ctx.getImageData(x, y, w, h);
      if (!chunk.data.some((v, i) => i % 4 === 3 && v > 0)) continue;
      const tile = surface(w, h);
      tile.putImageData(chunk, 0, 0);
      tiles.push(tile.canvas.toDataURL("image/jpeg", 0.82).split(",")[1]);
      offsets.push([x, y]);
    }
  const response = await send(tiles);
  const result = await response.json();
  if (!response.ok) throw Error(result.detail);
  const boxes: Box[][] = result.boxes;
  if (boxes.length !== tiles.length)
    throw Error("Detection is unavailable. Try again or mark palms manually.");
  const candidates: PalmSuggestion[] = [];
  boxes.forEach((items, i) => {
    for (const box of items) {
      const x = offsets[i][0] + box.x,
        y = offsets[i][1] + box.y;
      const point = geo(x, y);
      if (
        !mask.data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] ||
        !insideBoundary(point, boundary)
      )
        continue;
      const rx = box.width / 2,
        ry = box.height / 2;
      const radius =
        (distanceMeters(geo(x - rx, y), geo(x + rx, y)) +
          distanceMeters(geo(x, y - ry), geo(x, y + ry))) /
        4;
      if (!(radius >= 0.5 && radius <= 20)) continue;
      candidates.push({
        suggestion_id: createId(),
        longitude: point[0],
        latitude: point[1],
        crown_radius_m: Math.round(radius * 10) / 10,
        confidence: box.confidence,
      });
    }
  });
  const suggestions: PalmSuggestion[] = [];
  for (const item of candidates.sort(
    (a, b) => (b.confidence ?? 0) - (a.confidence ?? 0),
  )) {
    if (
      !suggestions.some(
        (p) =>
          distanceMeters(
            [item.longitude, item.latitude],
            [p.longitude, p.latitude],
          ) < Math.max(1, Math.min(p.crown_radius_m, item.crown_radius_m)),
      )
    )
      suggestions.push(item);
  }
  const total =
    area(rings[0]) - rings.slice(1).reduce((acc, r) => acc + area(r), 0);
  return {
    suggestions,
    preview: { ...preview, review_tiles: [preview] },
    coverage_percent: Math.min(
      100,
      Math.round((1000 * covered) / (total * sx * sy)) / 10,
    ),
    model_id: result.model_id,
    tile_count: tiles.length,
  };
}
