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

Manual marking works without a detector. For **Find palms from an image**, set `ROBOFLOW_API_KEY`, `OPENAI_API_KEY`, or both in `backend/.env` and restart the backend. Choose **Roboflow** (the default `date-palm-crown/4` model) or **OpenAI** in the registration UI. `PALM_DETECTOR_MODEL_ID` and `OPENAI_PALM_DETECTOR_MODEL` override their respective model IDs; the dropdown displays the configured OpenAI model ID. Set `OPENAI_PALM_DETECTOR_MODEL=gpt-6.2-sol` to use Sol, or `gpt-6.3-astra` to use Astra, then restart the backend. Use imagery you have permission to share. The UI asks before sending RGB tiles to the selected provider. Pixels outside the boundary are masked.

- **Upload** a georeferenced 8-bit RGB GeoTIFF (bands 1–3, up to 40 MB). The upload is processed in memory.
- **Reuse a scene** imported with `palm import-imagery manifest.json`. The manifest must map red, green and blue in addition to the required near-infrared band. PALM verifies the file checksum, crops to the farm and renders the mapped bands for detection. The original calibration and measurements stay intact.
- **Review** the circles against the image. Adjust radii, reject misplaced circles and redraw them by hand. Only accepted and manually marked palms enter the registration save. Roboflow scores help order its suggestions. GPT boxes have no calibrated confidence score. Switch providers to compare their suggestions on the same image before accepting palms. Validate accuracy with local ground truth.

`GET /v1/farms/palm-suggestions` returns availability for both detectors and compatible scenes. POST to the same URL with `image/tiff` and a GeoJSON polygon in `X-Palm-Boundary`, or POST the polygon as JSON to `/v1/farms/palm-suggestions/{acquisition_id}`. Add `?provider=openai` for GPT; omitting it uses Roboflow. Both return a preview, coverage and suggestions without changing farm records. Limit each upload or cropped scene to 40 megapixels and 36 overlapping detection tiles (640 px each). Split larger images and review them in sequence. GPT sends one API request per tile and can take longer and incur more API usage; start with a small farm image. A working API key and model access are needed for a live test.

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
