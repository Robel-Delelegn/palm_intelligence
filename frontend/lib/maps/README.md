# Geographic presentation helpers

**Status:** implemented for registration data.

`geometry.ts` calculates farm bounds and area, builds circular GeoJSON crown outlines only for recorded radii, and formats coordinates. Geographic input uses WGS84 longitude/latitude order. The visible area is a computed presentation value, not a survey certification.

`registration-geometry.ts` parses decimal/DMS locations, constructs square monitoring areas in metres, measures crown radii with haversine distance, and validates centers against polygons and holes. Unit tests verify the supplied coordinate and a 1,000 × 1,000 metre default area.

Map lifecycle and layers live in `features/farms/farm-map.tsx`. No NDVI, health scoring or scientific inference belongs in these helpers. Next add presentation adapters for dated backend observation layers.
