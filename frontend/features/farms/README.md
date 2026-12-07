# Farm workspace and registration

**Status:** implemented against the local registration API.

`farm-workspace.tsx` loads only non-synthetic farms, remembers the selected farm, and coordinates the normal map and directory. With no registrations it presents a setup action instead of sample palms.

`farm-registration.tsx` owns a two-step draft: farm name, decimal/DMS location and a movable square area (default 1 km²), then manual palm circles. Click a center and crown edge, or use the map-center button and radius slider. Palm UUIDs are assigned once per draft marking; labels remain stable. Save creates the complete registration atomically. Edit palms reopens existing records for adding, resizing and removing markings. Cancel guards unsaved changes. Empty farms can be saved and continued later.

`registration-map.tsx` owns the editing map, real Esri basemap, area center handle, crown previews and selection events. Geometry calculations live in `lib/maps/registration-geometry.ts`. Frontend state stays independent of MapLibre lifecycle.

`farm-map.tsx` renders saved boundaries, crowns and palm markers; a ref interface exposes fit, locate, zoom and north reset. Normal view fits the registered area. No tree positions or health statuses are inferred from imagery.

Writes use generated contracts and a revision check to reject stale edits. Failed saves retain the draft. Saved records persist in the backend database, not browser storage; a full reload of an unsaved draft discards it after the browser's leave warning.

Next: authentication, dated observation layers, dense-farm marker performance and label collision handling. See [verification](../../tests/README.md).
