# Module 1 — Farm and Palm Registration

**Status:** working local prototype. Farm creation/editing, manual palm marking, assisted suggestions from a georeferenced image, JSON import, persistent IDs and map reads are implemented.

## Why this module exists

Every measurement, investigation and farmer submission must refer to the same real palm. This module is the source of truth for farm boundaries, palm locations and crown radii. It gives the rest of the system stable records instead of guessed tree positions.

## What to build next

- **Single-palm lookup:** add a farm-scoped service operation so an investigation can retrieve one palm without loading the whole farm. Reject missing or wrong-farm IDs. Agree on any new HTTP route with its consumer.
- **File imports:** accept CSV/GeoJSON through the existing validation path, with row-specific errors and atomic saves. This reduces manual entry for farms that already have tree records.
- **Farm ownership:** connect registration to the shared identity/membership system when implemented, so farmers can access only their own records.

## How it connects

### Assisted registration

Manual marking works without an API key. For **Detect palms**, set `OPENAI_API_KEY` in `backend/.env` and restart the backend. Detection uses GPT-6.3 Astra by default. Set `OPENAI_PALM_DETECTOR_MODEL` to change it independently of Palm Care. A scan starts when the farmer clicks the detection button. PALM masks pixels outside the farm and current viewport before sending the cropped image tiles to OpenAI.

- **Map scan** uses satellite tiles with their Web Mercator coordinates. The browser creates an in-memory RGB GeoTIFF for the existing API. The farmer needs no file.
- **Reuse a scene** imported with `palm import-imagery manifest.json`. The manifest must map red, green and blue in addition to the required near-infrared band. PALM verifies the file checksum, crops to the farm and renders the mapped bands for detection. The original calibration and measurements stay intact.
- **Review** the circles against the image. Adjust radii, reject misplaced circles and redraw them by hand. Only accepted and manually marked palms enter the registration save. The model does not provide calibrated confidence scores. Validate accuracy with local ground truth.

`GET /v1/farms/palm-suggestions` returns OpenAI availability and compatible scenes. POST to the same URL with `image/tiff` and a GeoJSON polygon in `X-Palm-Boundary`, or POST the polygon as JSON to `/v1/farms/palm-suggestions/{acquisition_id}`. Both routes return a preview, coverage and suggestions without changing farm records. The local backend accepts up to 40 megapixels. OpenAI uses one request per tile with a four-tile maximum. Set `OPENAI_PALM_MAX_TILES` from 1 to 4 to reduce this limit. Split larger images before scanning. The [public demo](../../../../cloudflare/README.md) prepares smaller images in the browser.

| Connection                     | Information exchanged                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Farmer map → registration      | Farm name, boundary, palm coordinates and individual crown radii; edits include the expected revision.                                 |
| Registration → farmer map      | Saved farm/palm IDs, labels, geometry and GeoJSON for displaying the actual registration.                                              |
| Registration → Module 2        | Palm coordinates and crown radii that define which image pixels to sample.                                                             |
| Registration → Modules 4 and 5 | Current farm membership and palm context, used to detect stale results and identify the palm under investigation. Module 5 is planned. |

Existing HTTP routes provide farm creation, registration updates and farm/palm/map reads. Internal consumers use `RegistrationService`. Coordinates are WGS84 longitude/latitude; radii are metres. A geometry change must leave downstream stale-measurement detection intact.

## Where to start and what proves it works

Start with [registration.py](services/registration.py), the [repository interface](repositories/interface.py), [schemas](schemas/records.py) and [routes](api/routes.py). Use the [synthetic farm](../../../../contracts/examples/synthetic-farm.json) and [registration tests](tests/test_registration.py).

A new lookup must return the correct palm only within its farm. Imports and edits must preserve stable IDs, reject invalid geometry or stale edits, and leave no partial data after failure.

[Setup and checks](../../../../docs/development.md) · [System connections](../../../../docs/README.md)
