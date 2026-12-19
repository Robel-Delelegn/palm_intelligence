# PALM Intelligence

PALM helps date palm farmers in Al Dhafra decide **which tree to inspect first**. It links each tree on the map to the reading that raised a concern, the farmer’s observations and the next field check.

**[Open the app](https://robel-delelegn.github.io/palm_intelligence/)** · **[Watch the 90-second demo](https://www.youtube.com/watch?v=6jZpFhXZpnw)** · **[Judges’ guide](JUDGES.md)** · **[Survey report (PDF)](docs/PALM-Evaluation-Report.pdf)**

[![Watch PALM Intelligence on YouTube](docs/images/palm-launch.jpg)](https://www.youtube.com/watch?v=6jZpFhXZpnw)

## Start here

| I want to… | Start with |
| --- | --- |
| Try the app without signing in | [Follow palm P009](JUDGES.md#try-it-on-palm-p009) from the map to a field observation |
| Understand the workflow | [Data flow](#how-it-works) · [Screenshots](#explore-the-interfaces) · [Arabic and English walkthrough (PDF)](docs/PALM-Check-in-2.pdf) |
| Check the evidence | [Partnership proof · Liwa](PARTNERSHIP.md) · [Farmer feedback](#farmer-feedback-and-usability-testing) · [Live and sample data](JUDGES.md#what-is-live-and-what-is-preloaded) |
| Run or extend PALM | [Local setup](#run-locally) · [Technical notes](#technical-notes) · [Project modules](#project-modules) |

The demo opens with 43 preloaded palms and 22 open cases. Switch between **العربية** and **English** in the top bar. The app remembers your choice. Each visitor has a separate workspace that expires 24 hours after the last edit.

**Interpreting a flag.** The demo uses visible image colours to suggest where to look. A farmer still needs to inspect the tree. The readings cannot confirm a disease or irrigation problem.

## Farmer feedback and usability testing

Early testing with two farmers in Al Dhafra led us to add automatic palm detection. Farmers can still correct the circles before saving.

In a separate usability study, five participants completed **34 of 35 task attempts**. One participant could not upload a photo after a written reply. All five encountered English text in Arabic mode. We [added a way to attach evidence after replying](https://github.com/Robel-Delelegn/palm_intelligence/pull/6) and improved Arabic instructions, history and screening explanations.

[Read the results and questionnaire (PDF · 9 pages)](docs/PALM-Evaluation-Report.pdf) · [See the changes in context](JUDGES.md#what-we-learned-from-users)

## How it works

1. **Map the farm.** Choose **Register farm** and draw a boundary. Zoom in and select **Detect palms automatically**. Review the circles, correct mistakes and mark missed trees before saving.
2. **Prioritize visits.** Select **Screen my palms**. Open **Why this result** to see which reading triggered a flag. A high-priority result opens a case in **Palm Care**.
3. **Record the visit.** Add a photo, type a note or review a voice transcript before sending. The investigator can ask a follow-up question or suggest a field check.

![Data flow from reviewed palm circles through image sampling, measurements and screening to an investigation and farmer replies](docs/images/palm-data-flow.svg)

### How the data is structured

![A farm has many palms. Each palm links to observations and cases. A case links the original flag to evidence, messages and findings.](docs/images/palm-records.svg)

[Palm P009](https://robel-delelegn.github.io/palm_intelligence/?farm=00000000-0000-4000-8000-000000000002&palm=a9d4fa14-ad68-4804-974e-4764df36ce15) shows how the IDs work. Its `palm_id` links the tree to its observations. The flag keeps the original reading and rule. [Its care case](https://robel-delelegn.github.io/palm_intelligence/?farm=00000000-0000-4000-8000-000000000002&view=care&case=f5d092a7-e9ae-41ad-936d-55145cee464a) groups evidence, replies and findings under one `case_id`. Resolving a case preserves its history.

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

The care workspace brings together active cases and requests that need a farmer’s answer. The overview focuses on the current question or next action. Evidence, conversation and history have their own views. Supporting findings and original screening measurements open when needed.

![Palm care showing an active investigation and a specific follow-up question](docs/images/palm-care.jpg)

### Field evidence — show it, write it or say it

Farmers can use the camera or upload a saved photo, add a written answer, and use voice transcription where microphone access is supported. Enter sends a written response. Shift+Enter adds a new line. Evidence and conversations stay attached to the selected palm’s case.

![Photo upload, camera capture, written observations and voice transcription controls](docs/images/field-evidence.jpg)

_Screenshots show the running prototype with development farm records. Map imagery by Esri, Vantor, Earthstar Geographics & GIS User Community, as attributed in the app. Screening priorities are experimental._

## Technical notes

On the [public website](https://robel-delelegn.github.io/palm_intelligence/), GitHub Pages serves the web app. The [browser](cloudflare/pages/demo.ts) calculates RGB estimates from map tiles. The [Cloudflare Worker](cloudflare/src/records.ts) checks each reading against screening rules, saves cases and sends relevant history and evidence for [AI review](cloudflare/src/ai.ts).

Locally, Next.js forwards requests to [FastAPI](backend/app/main.py). The backend stores records in SQLite and supports imported imagery. The local investigator uses a bounded tool loop through the OpenAI Responses API. It can read the current case’s history, retrieve available measurement records and inspect parts of an uploaded photo before choosing a response. Executed tool activity appears under **What I checked**.

A follow-up question becomes a saved evidence request. A conversational reply can explain an earlier finding without creating another diagnosis. New evidence can change the proposed next action. Failed reviews preserve the farmer’s submission for retry.

The agent does not operate irrigation equipment, order treatments or perform unattended monitoring. Those integrations are not implemented.

### What the demo uses

The [sample workspace](cloudflare/src/sample.json) provides the starting records. New scans, screening runs and replies happen on request. The public demo shares a daily limit of 100 AI calls across visitors.

- **Current map-based calculations use RGB channel substitutions.** Values labelled NDVI, NDRE and other indices in this mode are experimental proxies, not true infrared measurements or proof of disease, pests or water stress.
- **A multispectral import path exists** for calibrated imagery and metadata. Validation using suitable real imagery, source-matched screening thresholds and field observations remains to be done. See [measurement methodology](docs/measurements.md).

## Run locally

To try the preloaded farm, [open the website](https://robel-delelegn.github.io/palm_intelligence/). To run your own copy, use Python 3.12+, uv, Node.js 20.9+ and npm. Start two terminals in the repository root.

Set `OPENAI_API_KEY` in `backend/.env` before starting the API for automatic palm detection, investigation and transcription. You can register trees manually without a key.

**Terminal 1 · API**

```sh
cd backend
uv sync --locked --extra dev
uv run palm init-db
uv run palm serve
```

**Terminal 2 · Web app**

```sh
cd frontend
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:3000) and register a farm. [Local setup and tests](docs/development.md) · [API documentation](http://127.0.0.1:8000/docs)

Camera and microphone browser access require HTTPS or localhost and permission. Registration requires a browser with WebGL enabled. Your local farm records, uploaded media and credentials stay outside Git. The repository includes development fixtures.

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

## Contribute

Choose a module or [frontend feature](frontend/features/README.md), read its README, and coordinate with the team before changing shared contracts. Each module describes its purpose, connections and remaining work.

[Development and tests](docs/development.md) · [Contributing](docs/contributing/README.md) · [Architecture](docs/README.md) · [Agricultural knowledge](knowledge/README.md)
