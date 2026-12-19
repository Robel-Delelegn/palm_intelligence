# PALM Intelligence

[Open the website](https://robel-delelegn.github.io/palm_intelligence/) · [Watch the 90-second demo](https://www.youtube.com/watch?v=6jZpFhXZpnw) · [Read the survey and evaluation report (PDF)](docs/PALM-Evaluation-Report.pdf)

PALM helps date farmers in Al Dhafra decide which trees to inspect first. Each tree has a record of what the satellite image showed, what the farmer found and what they did about it.

## Evidence at a glance

| What to check | Where to see it |
| --- | --- |
| Working MVP | [Try P009](#try-it-on-palm-p009) · [Hardware and video](#hardware) |
| How the system works | [Data flow](#how-it-works) · [Record structure](#how-the-records-fit-together) |
| Implementation and setup | [Technical notes](#technical-notes) · [Run locally](#run-locally) |
| Novelty | [Reviewable palm detection and saved flag history](#novelty) |
| Live and simulated data | [What runs on request and what is preloaded](#what-is-live-and-what-is-preloaded) |
| User evidence | [Survey findings and changes](#what-we-learned-from-users) |
| Partnership proof | [Liwa farmer’s invitation to test PALM on the farm](PARTNERSHIP.md) |

## Try it on palm P009

No sign-in or installation is required. P009 is one of 43 sample palms. You can inspect its saved flag and history even if the daily AI allowance runs out.

1. **Check the flag.** [Find P009 on the map](https://robel-delelegn.github.io/palm_intelligence/?farm=00000000-0000-4000-8000-000000000002&palm=a9d4fa14-ad68-4804-974e-4764df36ce15). Open **Why this result**. The saved RGB estimate for NDVI is −0.713, below the demo threshold of −0.550. That is why the tree appears under **Inspect first**.
2. **Add a field note.** [Open P009 in Palm Care](https://robel-delelegn.github.io/palm_intelligence/?farm=00000000-0000-4000-8000-000000000002&view=care&case=f5d092a7-e9ae-41ad-936d-55145cee464a). Choose **Written answer**. Try sending “The soil looks dry at the surface. The palm next to it is getting water.” Read the follow-up question or suggested check.
3. **Verify the record.** Open **Evidence** and **History**. The note and the original flag belong to P009. Use **Locate palm** to get back to that tree.

| [Farm Explorer · P009](docs/images/p009-map.jpg)                                  | [Palm Care · P009](docs/images/p009-care.jpg)                                          |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![The map shows palm P009 and the rule that flagged it](docs/images/p009-map.jpg) | ![The same palm has an open request for field observations](docs/images/p009-care.jpg) |

## Hardware

The [demo video](https://www.youtube.com/watch?v=6jZpFhXZpnw) shows the farm and the app running. A phone or computer is enough. The camera and microphone are optional.

## Partnership proof

A farmer in Liwa, Al Dhafra, offered our team a plot of date palms for field testing. [Read the original WhatsApp exchange and English translation](PARTNERSHIP.md).

## What we learned from users

In the [19 December 2026 usability study and questionnaire](docs/PALM-Evaluation-Report.pdf), five participants completed 34 of 35 tasks across phones and computers. They rated tree history highest (4.6/5). The overall usability score was 59/100 on the System Usability Scale. This study assessed how people used the app. It did not measure detection or diagnostic accuracy.

- One participant could not add a photo after sending a written answer. [Palm Care now lets farmers add a photo or note](https://github.com/Robel-Delelegn/palm_intelligence/pull/6) to an open case after replying.
- All five encountered English in Arabic mode. We translated the remaining case history labels and screening details and simplified the field instructions. To check, switch to **العربية** on P009 and open the history and original measurements. These changes have yet to be retested with participants.

## How it works

The farmer reviews the mapped crowns. PALM samples the pixels inside each circle and checks the resulting measurements against screening rules. A high-priority flag opens a case for field evidence and follow-up.

![Data flow from reviewed palm circles through image sampling, measurements and screening to an investigation and farmer replies](docs/images/palm-data-flow.svg)

### How the records fit together

![A farm has many palms. Each palm links to observations and cases. A case links the original flag to evidence, messages and findings.](docs/images/palm-records.svg)

P009 is the label you see. The app uses `palm_id` to find the tree, `observation_id` to identify the reading that triggered the flag and `case_id` to group replies and findings. [See an example case](contracts/examples/investigation-case.example.json).

## Novelty

In early testing, two farmers tried PALM on two farms in Al Dhafra. In the first version, they had to mark each tree by hand. Their feedback led us to add automatic detection while keeping manual corrections.

- **Scan just the rows on screen.** Choose **Register farm**, set a boundary and zoom in on a row. Select **Detect palms automatically**. The [map code](frontend/lib/maps/map-scan.ts) limits the scan to the visible part of the farm. The [detector](frontend/lib/maps/detect-geotiff.ts) converts image positions back to coordinates. You can resize or reject a suggestion and mark a missed tree before saving.
- **Keep the reason for a visit.** A new reading can change the priority on the map. The [case record](cloudflare/src/records.ts) keeps the reading and rule that triggered the visit. In the [Python backend](backend/app/modules/investigation_agent/services/workflow.py), later flags on an open case add snapshots, so earlier ones remain available.

## What is live and what is preloaded

| Part          | What you are seeing                                                                                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Starting farm | The satellite map shows a real location in Al Dhafra. The [43 trees, saved readings and 22 open cases](cloudflare/src/sample.json) are preloaded demo records. The example note above is fictional.                          |
| New activity  | Registration, detection, screening, transcription and AI replies run on request. Each visitor gets a separate workspace. Changes expire 24 hours after the last edit. The public demo shares a daily limit of 100 AI calls.  |
| Measurements  | The app samples visible red, green and blue pixels. The formulas use those colors in place of missing infrared measurements. The results are experimental inspection priorities. [Calculation details](docs/measurements.md) |
| Field work    | The farmer inspects the tree, makes any repair and records it. PALM does not control irrigation equipment. We tested the workflow on two farms. Diagnostic accuracy remains unverified.                                      |

## Technical notes

The [public website](https://robel-delelegn.github.io/palm_intelligence/) runs on GitHub Pages. The [browser](cloudflare/pages/demo.ts) samples pixels inside each crown. A [Cloudflare Worker](cloudflare/src/index.ts) stores the workspace, applies [screening rules](cloudflare/src/records.ts) and sends the relevant readings, case history and submitted evidence to [OpenAI](cloudflare/src/ai.ts). The Worker passes photos and audio through without storing the media files.

The local version uses Next.js and a [FastAPI backend](backend/app/main.py) with SQLite. [Analysis](backend/app/analysis.py) also supports imported multispectral imagery. [Screening](backend/app/screening.py) produces flags. The [investigator](backend/app/investigation.py) can read measurement history and inspect a region of a photo. [Farmer interaction](backend/app/interaction.py) connects requests, evidence and notifications to the case.

### Run locally

Use Python 3.12+, uv, Node.js 20.9+ and npm. Start both terminals in the repository root. For automatic detection, AI investigation and transcription, set `OPENAI_API_KEY` in `backend/.env` before starting the API.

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

Open [the local app](http://127.0.0.1:3000) and register a farm. For the preloaded P009 example, use the [public website](https://robel-delelegn.github.io/palm_intelligence/).

[Local API documentation](http://127.0.0.1:8000/docs) · [Setup and tests](docs/development.md) · [Cloudflare deployment](cloudflare/README.md)
