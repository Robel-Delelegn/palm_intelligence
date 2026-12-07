# Incremental implementation plan

## Status

The first backend slice is implemented: versioned farm/palm import contracts, a synthetic example,
local persistence, coordinate validation, an import CLI, create/update/read APIs and tests. The interactive farmer map now loads those records, supports search and palm details, and provides a mobile bottom sheet. See [backend setup](../../backend/README.md) and [frontend setup](../../frontend/README.md).
Phases below remain the overall roadmap; this completes only part of the foundation.

## Current product boundary

The MVP has one farmer-facing mobile-friendly web application and an automated backend.
Company operations use import commands and developer tools initially. A company dashboard is deferred.
Start with photo evidence; video processing and the multi-angle viewer follow the first working investigation loop.

## Next observable milestone

The registration and map milestone is complete. Crown-level imagery processing now samples saved circles, persists source pixels and quality, and displays NDVI/NDRE/GNDVI/SAVI in palm details. Module 4 now evaluates saved measurements with source-specific versioned rules, quality gates, persisted explanations and deduplicated investigation events. The farmer app has a priority queue, coordinated map filters and per-palm evidence. The RGB rule set tests the workflow; agricultural validity still requires calibrated multispectral imagery and validated thresholds. The next observable milestone is Module 5: create a persistent investigation from a flag, request farmer photos/observations, pause and resume, and save an evidence-based next step. No investigation or notification is sent by screening alone.
Authentication/farm authorization and PostgreSQL/PostGIS remain required before a shared real-user pilot.

## Phase 1 — Agree on boundaries and a shared example

Assign module owners. Define IDs, date/provenance fields, data-quality states, errors and the smallest public payloads. Create one explicitly synthetic farm with several palms, an acquisition, observations, screening results and a case.

First contracts: palm record, spectral observation, index result, screening result, investigation, evidence request, evidence and message. Define `palm.flagged` and `investigation.evidence_submitted` first.

Exit condition: teammates can build producers and consumers against the same examples without guessing fields or meaning.

## Phase 2 — Establish the smallest runnable foundation

The Python/FastAPI project, locked dependencies, a local SQLite registration adapter, read operations and Next.js/TypeScript farmer map now exist. Next add storage adapters, authentication context, PostgreSQL/PostGIS, migrations and a simple durable job mechanism. Module 1 now includes farmer registration and palm editing; add further import formats as needed.

Exit condition: a registered farm and palm can be read through the API and shown in a basic frontend view. Document startup and local test commands at this point.

## Phase 3 — Develop independent workstreams

| Workstream | Implement first | Substitute for unfinished dependencies |
| --- | --- | --- |
| Module 1 | Farm/palm creation, boundary validation and imports | Synthetic boundaries and coordinates |
| Module 2 | Metadata inspection, coordinate conversion and crown extraction | Synthetic GeoTIFF and fixture palm records |
| Module 3 | NDVI/NDRE calculations, quality handling and aggregation | In-memory arrays with known answers |
| Module 4 | Quality gate, configurable rules and explainable results | Fixture index records |
| Module 5 | Create/pause/resume case and request evidence | Screening fixtures, fake model/tools and curated sample guidance |
| Module 6 backend | In-app notification, photo upload and message history | Mock requests, local storage and synthetic media |
| Frontend | Map, registration, measurements and experimental screening implemented; next add evidence requests and case conversation | Real registration API; shared examples for future analysis and case contracts |

Each owner adds focused tests and exposes only the public operations needed by consumers. Start with photo evidence; add video frame extraction and the multi-angle viewer after the photo loop works.

Exit condition: each workstream can demonstrate its own behavior without the full platform running.

## Phase 4 — Integrate one complete investigation

Connect a screening result to a case, a targeted evidence request, an in-app alert, a farmer submission and a resumed investigation. Save an evidence-based next action and follow-up. Add the real model/retrieval adapters after the state machine and tools work with substitutes.

Verify that duplicate events do not create duplicate cases or notifications, failures can be retried, and every record remains linked to the correct palm and observation. Preserve uncertain and specialist-needed outcomes.

Exit condition: the farmer can complete the entire core workflow on a mobile-sized screen using clearly labelled synthetic inputs.

## Phase 5 — Integrate and inspect real imagery

When the delivered image is available, inspect its actual bands, CRS, native resolution, scaling/offsets, processing level and acquisition date. Verify crown extraction on known palms. Replace synthetic inputs without changing the agreed downstream contracts.

The proposed image is from May 3, 2024. Display that date consistently. Ground observations collected now do not establish the condition of those palms at acquisition time.

Exit condition: real imagery produces traceable observations and screening results, with limitations and experimental thresholds explicitly shown. If imagery remains unavailable, continue demonstrating the synthetic pipeline with truthful labels.

## Phase 6 — Validate, test with users and prepare the demonstration

Keep three kinds of evidence separate:

1. Software correctness: reference calculations, extraction checks, contracts and reliable workflow behavior.
2. Agricultural validity: appropriately dated ground truth, threshold calibration and separate evaluation samples where available.
3. Farmer usability: ability to locate a palm, understand a request, submit evidence and understand the next action.

Test the working core with at least two real people as required by the supplied hackathon brief. Record feedback and fix observed obstacles. Produce the demo video, pitch materials and testing evidence after the core flow works.

The supplied brief lists December 10 for the plan/first-work check-in, December 15 for the tested core, December 19 for the final MVP and evidence, and December 25–27 for the finals. These are project-provided milestones, not independently verified competition dates.

## Definition of a module handoff

- README updated to separate implemented behavior from planned behavior.
- Public input/output schemas and examples available to consumers.
- Setup and focused verification command documented.
- Errors, insufficient data and uncertainty handled where relevant.
- No direct access to another module’s private tables or implementation.
- Known limitations and unresolved external dependencies recorded.

## Definition of the MVP

A registered palm moves through acquisition processing, deterministic indices, explainable screening, automatic investigation, targeted farmer evidence, updated findings and follow-up. Data provenance and uncertainty remain visible throughout. Demonstrating this workflow does not by itself validate early disease detection.
