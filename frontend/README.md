# Farmer web application

**Working:** farm registration, manual palm marking, interactive map, saved measurements and experimental screening.

**Working:** investigation list and case detail at `/farms/{farm_id}/cases`.

**To build:** photo submission, conversations and notifications. These belong in the existing mobile-friendly app.

## What to build and why

The next UI should let a farmer open a flagged palm’s case, understand a request, send photos or observations and read the resulting guidance. Case detail comes from Module 5; uploads, conversations and notifications use Module 6. This closes the loop between detecting a possible problem and helping the farmer take action.

Feature components call the same-origin API proxy; FastAPI owns persistence, calculations and model execution. Agree on response examples with the backend contributors, then use replaceable mock readers while the real endpoints are developed. Each [feature guide](features/README.md) explains its incoming context, backend connection and user-visible completion criteria.

## Code map

- [features](features/README.md): farmer workflows and their implementation guides.
- [app](app/): pages, global styles and same-origin API proxy.
- [lib/api/client.ts](lib/api/client.ts): backend API client.
- [lib/maps](lib/maps/): geographic helpers.
- [components](components/): shared visuals.
- [types/api.generated.ts](types/api.generated.ts): generated API types.
- [tests](tests/): geometry and HTTP checks.

Satellite view uses Esri reference imagery; Field view needs no imagery service. The backend stores saved farms and results. Unsaved registration drafts do not survive reload. Synthetic fixtures are hidden from normal use.

The server-only `PALM_API_URL` setting is documented in [.env.example](.env.example). Authentication, dense-farm performance and localization remain open.

[Setup and checks](../docs/development.md) · [Contributing](../docs/contributing/README.md)
