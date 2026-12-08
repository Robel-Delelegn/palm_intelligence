# Photo evidence

**Status:** to build with [Module 6](../../../backend/app/modules/farmer_interaction/README.md). The backend endpoints exist: upload with `POST /v1/farms/{farm_id}/cases/{case_id}/requests/{request_id}/photos` (raw image body), submit with `POST …/cases/{case_id}/submissions`, list with `GET …/submissions`, and read with `GET /v1/farms/{farm_id}/media/{media_id}`. The proxy still needs these routes, including a binary pass-through.

## Why this feature exists

Satellite measurements cannot answer every inspection question. Farmers need a simple way to send the requested view of the correct palm and know that it was actually saved.

## What to build

- A request-led upload view showing the palm, instructions and requested photo types.
- Photo selection/mobile capture, review/removal and optional text observations or capture time.
- Upload progress, server validation errors and retry using the same submission identity.
- A gallery of backend-confirmed saved evidence and a route back to the investigation.

## How it connects

[Investigation detail](../investigations/README.md), conversation or notifications supply the case/request reference. Request instructions originate in Module 5; submit photos and read saved media through Module 6. Module 6 records evidence and notifies Module 5 to resume the case. The frontend must not mark a request complete merely because one photo uploaded.

Agree on formats, size limits, partial submissions and response fields with the backend contributor. Start with synthetic photos and a mock adapter. Capture time may be unknown and differs from submission time; unsent file selections may need re-selection after reload.

**Completion:** a saved photo reappears under the same request after reload, retry creates no duplicate, and invalid or interrupted uploads offer recovery on desktop and mobile.

[Setup and checks](../../../docs/development.md)
