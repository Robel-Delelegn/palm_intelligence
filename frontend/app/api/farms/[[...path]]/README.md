# Farm registration route

`route.ts` implements the frontend's same-origin gateway. Upstream failures become clear error states;
the UI never silently switches to hardcoded sample records. Authentication remains a shared backend milestone.

GET loads farm records. POST creates a complete registration, and PUT updates a registration with
an expected revision. Writes require JSON and reject cross-origin browser requests.

The allowlist now includes GET/POST `{farm_id}/analysis`. Analysis writes retain the same-origin and JSON checks, with a 180-second upstream timeout for local raster work. On timeout, reload persisted results before retrying because the backend may still finish. No arbitrary upstream paths or imagery URLs are forwarded.

GET/POST `/{farm_id}/screening` forwards source-specific screening requests and persisted results. The same JSON validation and cross-origin protections apply. Invalid rule profile requests preserve backend 422 responses.
