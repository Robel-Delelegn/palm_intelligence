# PALM Intelligence

**Know which palms need attention. Keep every investigation connected to the tree.**

PALM is a web app for date-palm farmers in Al Dhafra, Abu Dhabi. It brings farm mapping, image measurements, inspection priorities and AI-assisted investigation into one workspace. Farmers can move from a marked palm on the map to its photos, observations, conversation and next action without rebuilding the context each time.

**[▶ Watch PALM in action (1:22 · 720p)](https://raw.githubusercontent.com/Robel-Delelegn/palm_intelligence/main/docs/PALM-launch-720p.mp4)** · [Video file on GitHub](docs/PALM-launch-720p.mp4)

[![PALM Intelligence launch video showing farm registration, palm screening and a field investigation](docs/images/palm-launch.jpg)](https://raw.githubusercontent.com/Robel-Delelegn/palm_intelligence/main/docs/PALM-launch-720p.mp4)

[How it works](#how-it-works) · [Illustrated guide (PDF)](docs/PALM-Check-in-2.pdf) · [Explore the interfaces](#explore-the-interfaces) · [Run locally](#run-locally) · [Project modules](#project-modules)

## How it works

1. **Register the farm.** Enter its coordinates, choose an area of roughly 1 km², and mark palms by hand or review suggestions from an uploaded or imported image. You can combine both methods. PALM saves the boundary, tree coordinates and permanent IDs.
2. **Measure and screen.** Process imagery for the marked crowns, inspect the measurements and sort palms into inspection priorities. A flag opens a care case for that palm.
3. **Add field evidence.** Take or upload a photo, type an observation, or record speech and review its transcription before sending.
4. **Investigate together.** The AI can retrieve saved case and measurement history, inspect regions of submitted photos, ask follow-up questions and revise findings when new information arrives.
5. **Keep the record.** Questions, evidence, replies and findings persist across restarts. Mark the case resolved when it has been handled; its history remains available.

### An illustrated walkthrough

**[Read the guide in Arabic and English (PDF · 2 pages)](docs/PALM-Check-in-2.pdf)**

Follow Salem from registering his farm and marking its palms to visiting a flagged tree, sharing a closer photo and continuing the investigation on his next visit.

[![Arabic poster illustrating farm registration, palm identification, inspection priorities, field observations, photo evidence and follow-up](docs/images/how-palm-works-arabic.jpg)](docs/PALM-Check-in-2.pdf)

## Explore the interfaces

### Farm Explorer — from the whole farm to one palm

The map connects each registered tree to its inspection priority and image measurements. Select a palm to inspect its crown coverage, usable pixels and calculated indices. The measurement method is available alongside the result.

![Farm Explorer showing registered palm crowns, satellite imagery and the inspection queue](docs/images/farm-explorer.jpg)

![Individual palm selected on satellite imagery with its measurement values and crown coverage](docs/images/palm-measurements.jpg)

### Palm care — one investigation per palm

The care workspace brings together active cases and requests that need a farmer’s answer. The overview focuses on the current question or next action; evidence, conversation and history have their own views. Supporting findings and original screening measurements open when needed.

![Palm care showing an active investigation and a specific follow-up question](docs/images/palm-care.jpg)

### Field evidence — show it, write it or say it

Farmers can use the camera or upload a saved photo, add a written answer, and use voice transcription where microphone access is supported. Enter sends a written response; Shift+Enter adds a new line. Evidence and conversations stay attached to the selected palm’s case.

![Photo upload, camera capture, written observations and voice transcription controls](docs/images/field-evidence.jpg)

_Screenshots show the running prototype with development farm records. Map imagery: Esri, Vantor, Earthstar Geographics & GIS User Community, as attributed in the app. Screened priorities are experimental, not confirmed disease diagnoses._

## What the AI can do

The investigator uses a bounded tool loop through the OpenAI Responses API. It can read the current case’s history, retrieve available measurement records and inspect parts of an uploaded photo before choosing a response. Executed tool activity appears under **What I checked**.

A follow-up question becomes a saved evidence request. A conversational reply can explain an earlier finding without creating another diagnosis. New evidence can change the proposed next action. Failed reviews preserve the farmer’s submission for retry.

The agent does not operate irrigation equipment, order treatments or perform unattended monitoring. Those integrations are not implemented.

## Prototype scope

The connected mapping, analysis, screening, investigation and farmer-interaction workflow is implemented. Its agronomic accuracy is not yet validated.

- **Current map-based calculations use RGB channel substitutions.** Values labelled NDVI, NDRE and other indices in this mode are experimental proxies, not true infrared measurements or proof of disease, pests or water stress.
- **A multispectral import path exists** for calibrated imagery and metadata. Validation using suitable real imagery, source-matched screening thresholds and field observations remains to be done. See [measurement methodology](docs/measurements.md).
- **Deployment remains a development setup.** Authentication, farm access controls and production hosting are still needed before shared production use. Reviewed agricultural knowledge retrieval and durable background review jobs are also future work.

## Run locally

You need Python 3.12+, uv, Node.js 20.9+ and npm. Follow the [local setup guide](docs/development.md) to start the backend and frontend, then open `http://127.0.0.1:3000`.

Configure `OPENAI_API_KEY` in the ignored `backend/.env` for AI investigation and transcription. Keys stay on the server. Without a key, submitted evidence is retained and AI review remains pending. An explicit offline test provider is available for development.

Camera and microphone browser access require HTTPS or localhost and permission. Registration requires a browser with WebGL enabled. Your local farm records, uploaded media and credentials stay outside Git; the repository includes development fixtures.

## Project modules

| Module                 | Implemented responsibility                                       | Main code                                                              |
| ---------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1 · Registration       | Farm boundaries, palm coordinates and editable crowns            | [Farm registration](backend/app/modules/farm_registration/README.md)   |
| 2 · Image processing   | Imagery import, crown extraction, calibration and quality checks | [Image processing](backend/app/modules/satellite_processing/README.md) |
| 3 · Spectral analysis  | Per-palm index calculations and stored measurements              | [Spectral analysis](backend/app/modules/spectral_analysis/README.md)   |
| 4 · Screening          | Rule-based inspection priorities and flag events                 | [Health screening](backend/app/modules/health_screening/README.md)     |
| 5 · Investigation      | Persistent cases, OpenAI vision/tools, questions and findings    | [AI investigation](backend/app/modules/investigation_agent/README.md)  |
| 6 · Farmer interaction | Photos, messages, transcription and notifications                | [Farmer interaction](backend/app/modules/farmer_interaction/README.md) |

The frontend uses **Next.js, React and TypeScript**. The backend uses **FastAPI, Python and SQLite**, with raster/geospatial processing and OpenAI integration. Shared API and event schemas live in [`contracts/`](contracts/).

**Language support:** English by default, with an العربية / English toggle and a saved language preference.

## Contribute

Choose a module or [frontend feature](frontend/features/README.md), read its README, and coordinate with the team before changing shared contracts. Each module describes its purpose, connections and remaining work.

[Development and tests](docs/development.md) · [Contributing](docs/contributing/README.md) · [Architecture](docs/README.md) · [Agricultural knowledge](knowledge/README.md)
