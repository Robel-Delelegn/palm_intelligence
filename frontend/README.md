# Farmer web application

**Working:** farm registration, manual palm marking, reviewable palm suggestions from an uploaded GeoTIFF, interactive map, saved measurements, experimental screening, investigation cases, field evidence, conversation and notifications. These share one responsive farmer app.

## Assisted palm registration

In **Register farm → Mark palms**, upload a permitted georeferenced 8-bit RGB GeoTIFF and confirm that its image tiles may be sent to Roboflow. The map overlays a preview of the uploaded image, shows suggested palm centers and crowns, and lets the farmer adjust, accept or reject each candidate. Accepted palms receive stable IDs through the normal registration save. Nothing is saved by detection alone; manual marking fills gaps. Configure `ROBOFLOW_API_KEY` in `backend/.env` and use `PALM_DETECTOR_MODEL_ID` to change the hosted model. The feature is tested with a fake detector but still needs a licensed farm image, API key and field review to measure accuracy in Al Dhafra.

## How it connects

Palm care turns screening flags into a farmer workflow: open a case, answer its request, read findings and record resolution. Module 5 owns investigations; Module 6 stores photos, submissions, messages and notifications. The frontend uses generated types and same-origin proxies. FastAPI owns persistence and investigation decisions.

`lib/api/care.ts` and `app/api/care/[...path]/route.ts` connect both modules. The original farm proxy still serves registration, measurements and screening. Case IDs in the URL reopen the saved record; per-case drafts and retry payloads use session storage. Confirmed records stay in the backend.

With a backend OpenAI key configured, the investigator analyzes submitted photos and case context. The evidence form supports camera capture and file upload. Farmer messages are stored, but automatic investigator replies require the backend message consumer. Each [feature guide](features/README.md) describes its boundaries and remaining work.

## Code map

- [features](features/README.md): farmer workflows and their implementation guides.
- [app](app/): pages, global styles and same-origin API proxy.
- [lib/api/client.ts](lib/api/client.ts): backend API client.
- [lib/maps](lib/maps/): geographic helpers.
- [components](components/): shared visuals.
- [types/api.generated.ts](types/api.generated.ts): generated API types.
- [tests](tests/): geometry and HTTP checks.

Satellite view uses Esri reference imagery; Field view needs no imagery service. The backend stores saved farms and results. Unsaved registration drafts do not survive reload. Synthetic fixtures are hidden from normal use.

The server-only `PALM_API_URL` setting is documented in [.env.example](.env.example). Arabic and English are supported, with English as the default. Authentication and dense-farm performance remain open.

[Setup and checks](../docs/development.md) · [Contributing](../docs/contributing/README.md)
