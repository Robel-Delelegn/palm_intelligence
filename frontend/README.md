# Farmer web application

**Status:** registration, manual palm editing, the map, persisted measurements and experimental screening are implemented against the local database. Investigation, evidence, conversation and notification features are not implemented.

**Contributors:** choose any feature in the [feature guides](features/README.md), or any backend module from the [contributor guide](../docs/contributing/README.md). Each feature guide explains its first deliverable, mock dependencies and acceptance checks.

## Run locally

Requires Node.js 20.9+ and npm. Follow the [backend setup](../backend/README.md), initialize its database, and run the API at `http://127.0.0.1:8000`. Demo imports are optional; the farmer workspace excludes synthetic fixtures.

In a second terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Both services bind to loopback. If the backend uses another address, copy `.env.example` to `.env.local`, set `PALM_API_URL`, and restart Next.js. This server-only value is never sent to the browser.

For a production build locally, use `npm run build` followed by `npm start` instead of the development server.

## Implemented

- A MapLibre map of the stored farm polygon, individual palm locations and known crown radii.
- A farm selector, boundary area in hectares, palm count, search and individual records.
- Palm selection from either the map or directory, coordinate copying, locate, zoom, north reset and fit-to-farm controls.
- A responsive desktop record panel and mobile bottom sheet with keyboard focus handling.
- Satellite view by default, a network-independent Field view, label and crown visibility controls, a guide and source attribution.
- Register a named farm using decimal or DMS coordinates. The supplied location is the initial suggestion.
- Move a square monitoring area on the map and size it from 0.05–4 km²; the default is 1,000 × 1,000 metres.
- Mark each palm center and crown edge, or use the keyboard-accessible map-center button and radius control (0.5–20 m).
- Save and reopen the farm, continue marking, adjust radii and remove markings. Stable UUIDs and P001-style labels persist; manual crown estimates stay marked as estimates.
- Save an empty farm area and add palms later. Normal view fits the saved boundary and contains only the user's registered records.
- Loading, empty, unavailable-backend, no-search-results and unavailable-WebGL states. Backend failures never silently substitute demo data.
- Generated OpenAPI types, a same-origin registration API proxy and HTTP integration checks.

Synthetic examples remain available for automated API checks, but are hidden from the farmer workspace. No random palms are generated for registration. The interface does not invent health scores, acquisition dates or screening results. The screening summary and inspection queue occupy the directory. Esri tiles remain the geographic reference.

## Basemap and geography

Field view needs no external imagery service; it plots the stored WGS84 geometry over a presentation grid. The grid is decorative: use the map scale for distance. Boundary area and crown outlines are computed with Turf, respecting polygon holes and absent radii.

Satellite view requests Esri World Imagery tiles directly from the browser and shows attribution. This is Esri, not Google Earth. It is a reference basemap with unknown acquisition date, not a multispectral input. The starter measurement pipeline uses the same tiles with clearly disclosed RGB substitutions; it does not recover infrared bands. A tile failure returns the view to Field and shows a notice. Choose the imagery provider and confirm its deployment terms before a public release; no purchased satellite data is included here.

## Module boundaries

- `app/`: page composition, global visual system and server-side API proxy.
- `features/farms/`: loading, farm selection and interactive map layers.
- `features/palms/`: palm directory and record presentation.
- `lib/api/`: typed registration API client.
- `lib/maps/`: geometry and coordinate formatting.
- `components/`: shared branding and botanical illustrations.
- `types/`: generated backend contract types.
- `tests/`: real HTTP integration checks and browser verification notes.

The browser reads `/api/farms`; the Next.js server forwards allowlisted registration reads and writes to the configured backend. No backend database internals or credentials belong in feature components.

## Verify

```bash
npm run typecheck
npm run test:unit
npm run format:check
npm run build
```

With the frontend and backend running and both example layouts imported:

```bash
npm run test:integration
```

Regenerate types after intentional backend contract changes:

```bash
npm run generate:types
```

See [test coverage and browser checks](tests/README.md).

## Next work and limits

Saved per-palm image measurements are implemented: NDVI/NDRE/GNDVI/SAVI inspector, a compact RGB source label, usable pixel counts, provenance, calculation details and stale-geometry handling. The action processes all saved palms; results persist in the backend. Calibrated GeoTIFF processing is currently an operator CLI workflow. Experimental screening is implemented with a priority queue, map filters/colors and per-palm rule evidence; validated agricultural rules, evidence requests, notifications and investigation conversations remain planned. Registration is available in the farmer application; ownership and account onboarding are separate future work.

There is no authentication or farm authorization yet. Keep this application bound to localhost until those are implemented. Generated orchard concepts were created during design and then excluded from the interface at the user’s request; only real Esri imagery is displayed. Creation, reload and editing with two manually placed test palms were verified at desktop and phone widths; dense real farms will need marker clustering, label collision handling and performance work before the backend's 10,000-palm import limit is an appropriate UI target. Localization and farmer usability testing also remain open.

## Subfolders

- [app](app/README.md)
- [components](components/README.md)
- [features](features/README.md)
- [hooks](hooks/README.md)
- [lib](lib/README.md)
- [public](public/README.md)
- [tests](tests/README.md)
- [types](types/README.md)
