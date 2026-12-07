# Farmer web application

**Working:** farm registration, manual palm marking, interactive map, saved measurements and experimental screening.

**To build:** investigation details, photo submission, conversations and notifications. These belong in the existing mobile-friendly app.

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
