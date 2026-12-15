import type { Farm } from "@/lib/api/client";

export type Coordinate = [longitude: number, latitude: number];
const EARTH_RADIUS_M = 6371008.8;
const radians = Math.PI / 180;

/** Accept latitude, longitude in decimal degrees or a pair of hemisphere-tagged DMS angles. */
export function parseCoordinates(value: string): Coordinate {
  const input = value.trim().toUpperCase();
  let latitude: number;
  let longitude: number;
  if (/[NSEW]/.test(input)) {
    const parts = [...input.matchAll(/([+\-\d.\s°º'′"″]+)([NSEW])/g)];
    if (
      parts.length !== 2 ||
      input.replace(/([+\-\d.\s°º'′"″]+)([NSEW])/g, "").replace(/[\s,]/g, "")
    )
      throw new Error(
        "Enter both latitude and longitude, for example 23°04′41.8″N 54°06′28.2″E.",
      );
    const values = new Map<string, number>();
    for (const [, angle, hemisphere] of parts) {
      const pieces = angle
        .trim()
        .split(/[\s°º'′"″]+/)
        .filter(Boolean);
      const numbers = pieces.map(Number);
      if (
        numbers.length < 1 ||
        numbers.length > 3 ||
        numbers.some((n) => !Number.isFinite(n) || n < 0) ||
        (numbers[1] ?? 0) >= 60 ||
        (numbers[2] ?? 0) >= 60
      )
        throw new Error(
          "Check the degrees, minutes and seconds. Minutes and seconds must be below 60.",
        );
      const result =
        numbers[0] + (numbers[1] || 0) / 60 + (numbers[2] || 0) / 3600;
      const axis = /[NS]/.test(hemisphere) ? "lat" : "lon";
      if (values.has(axis))
        throw new Error("Include one latitude (N/S) and one longitude (E/W).");
      values.set(axis, /[SW]/.test(hemisphere) ? -result : result);
    }
    latitude = values.get("lat")!;
    longitude = values.get("lon")!;
  } else {
    const parts = input.split(/[\s,]+/).filter(Boolean);
    if (
      parts.length !== 2 ||
      parts.some((p) => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(p))
    )
      throw new Error(
        "Enter latitude, longitude. For example: 23.078278, 54.107833.",
      );
    [latitude, longitude] = parts.map(Number);
  }
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 80 ||
    Math.abs(longitude) > 180
  )
    throw new Error(
      "Latitude must be between −80 and 80, and longitude between −180 and 180.",
    );
  return [longitude, latitude];
}

/** A local north-aligned square. 1 km² means a 1,000 m side, not a 1 km radius. */
export function squareBoundary(
  center: Coordinate,
  areaKm2: number,
): Farm["boundary"] {
  if (!Number.isFinite(areaKm2) || areaKm2 < 0.05 || areaKm2 > 4)
    throw new Error("Choose an area between 0.05 and 4 km².");
  const halfSide = Math.sqrt(areaKm2) * 500;
  const dy = halfSide / EARTH_RADIUS_M / radians;
  const dx = dy / Math.cos(center[1] * radians);
  const [x, y] = center;
  if (Math.abs(y) > 80 || x - dx < -180 || x + dx > 180)
    throw new Error("Choose a location away from the poles and the date line.");
  return {
    type: "Polygon",
    coordinates: [
      [
        [x - dx, y - dy],
        [x + dx, y - dy],
        [x + dx, y + dy],
        [x - dx, y + dy],
        [x - dx, y - dy],
      ],
    ],
  };
}

export function distanceMeters(a: Coordinate, b: Coordinate): number {
  const dLat = (b[1] - a[1]) * radians;
  const dLon = (b[0] - a[0]) * radians;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * radians) *
      Math.cos(b[1] * radians) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function insideBoundary(
  point: Coordinate,
  boundary: Farm["boundary"],
): boolean {
  function inRing(ring: number[][]): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i],
        [xj, yj] = ring[j];
      if (
        yi > point[1] !== yj > point[1] &&
        point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi
      )
        inside = !inside;
    }
    return inside;
  }
  return (
    inRing(boundary.coordinates[0]) &&
    !boundary.coordinates.slice(1).some(inRing)
  );
}

/** MapLibre can include duplicates and markers whose edges only graze the viewport. */
export function visibleSuggestionIds(
  rendered: unknown[],
  suggestions: { suggestion_id: string; longitude: number; latitude: number }[],
  project: (point: Coordinate) => { x: number; y: number },
  width: number,
  height: number,
) {
  const features = new Set(rendered);
  const visible = new Set<string>();
  for (const item of suggestions) {
    if (!features.has(item.suggestion_id)) continue;
    const { x, y } = project([item.longitude, item.latitude]);
    if (x >= 0 && x < width && y >= 0 && y < height)
      visible.add(item.suggestion_id);
  }
  return visible;
}
