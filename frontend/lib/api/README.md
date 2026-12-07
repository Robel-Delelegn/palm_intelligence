# Typed registration API client

**Status:** implemented.

`client.ts` calls the same-origin `/api/farms` proxy, supports request cancellation, paginates the farm selector and extracts typed palm records from map GeoJSON. Types come from `types/api.generated.ts`, generated from the committed backend OpenAPI schema.

`saveRegistration` creates or updates complete farm registrations. Updates include the expected farm revision; conflict and validation messages are shown without discarding the draft.

HTTP failures are surfaced to the workspace; there is no silent fixture fallback. The server-only backend address is configured in `PALM_API_URL`.

Next coordinate authentication and structured error contracts with the backend. Add scientific and investigation API operations when their contracts exist. See [frontend setup](../../README.md).
