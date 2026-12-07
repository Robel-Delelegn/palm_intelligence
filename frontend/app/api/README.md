# Same-origin registration API

Server-side routes forward allowlisted farm requests to the Python backend configured by `PALM_API_URL`. The browser never receives the upstream configuration.

GET supports farm lists, individual farms, palms and map GeoJSON. POST `/api/farms` creates a complete registration; PUT `/api/farms/{id}/registration` updates it with an expected revision. Writes require JSON and reject cross-origin browser requests. Unsupported routes, malformed JSON, invalid input and stale edits return actionable statuses. Responses are not cached; upstream outages leave the user's draft intact.

This is a local development proxy. Authentication and farm ownership must be added before shared deployment. The route layer does not access database tables. See [API client](../../lib/api/README.md) and [backend registration](../../../backend/app/modules/farm_registration/README.md).
