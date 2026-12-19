import type { Translate } from "@/lib/i18n/translate";
import area from "@turf/area";
import circle from "@turf/circle";
import type { Polygon, FeatureCollection } from "geojson";
import type { Farm, Palm } from "@/lib/api/client";

export const LIWA_DEMO_ID = "00000000-0000-4000-8000-000000000001";
export const PROVIDED_FARM_ID = "00000000-0000-4000-8000-000000000002";
export const PROVIDED_FARM_CENTER: [number, number] = [
  54.10783333333333, 23.078277777777778,
];
export const farmTitle = (farm: Farm, t: Translate) =>
  farm.farm_id === PROVIDED_FARM_ID
    ? t("Al Dhafra farm")
    : farm.farm_id === LIWA_DEMO_ID && farm.is_synthetic
      ? t("Liwa demo farm")
      : farm.name;

export function farmArea(farm: Farm): string {
  return (area(farm.boundary as Polygon) / 10000).toLocaleString("en", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

export function farmBounds(farm: Farm): [[number, number], [number, number]] {
  const positions = farm.boundary.coordinates.flat();
  const longs = positions.map((p) => p[0]);
  const lats = positions.map((p) => p[1]);
  return [
    [Math.min(...longs), Math.min(...lats)],
    [Math.max(...longs), Math.max(...lats)],
  ];
}

export function crownFeatures(palms: Palm[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: palms.flatMap((palm) =>
      palm.crown_radius_m == null
        ? []
        : [
            circle(
              [palm.longitude, palm.latitude],
              palm.crown_radius_m / 1000,
              {
                steps: 48,
                units: "kilometers",
                properties: {
                  palm_id: palm.palm_id,
                  source: palm.crown_radius_source,
                },
              },
            ),
          ],
    ),
  };
}

export function coordinates(
  palm: Pick<Palm, "latitude" | "longitude">,
): string {
  return `${Math.abs(palm.latitude).toFixed(5)}° ${palm.latitude >= 0 ? "N" : "S"}, ${Math.abs(palm.longitude).toFixed(5)}° ${palm.longitude >= 0 ? "E" : "W"}`;
}

/** Reference tile for the farm overview; not evidence for an individual palm. */
export function farmImageryPreview(farm: Farm): string {
  const [[west, south], [east, north]] = farmBounds(farm);
  const longitude = (west + east) / 2;
  const latitude = (south + north) / 2;
  const level = 18;
  const scale = 2 ** level;
  const x = Math.floor(((longitude + 180) / 360) * scale);
  const angle = (latitude * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * scale,
  );
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${level}/${y}/${x}`;
}
