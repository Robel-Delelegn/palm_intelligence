# Architecture and module ownership

## Current decision

Use a monorepo with a modular Python backend and a feature-organized farmer web application. Each domain module can be developed and tested with substitutes for neighboring modules. The initial runtime shares a database and infrastructure; separate deployment is a future option, not a requirement for independence.

The first backend implementation uses a local SQLite registration adapter behind a repository protocol.
PostgreSQL/PostGIS remains the shared deployment target; it has not been implemented or verified yet.
The app supports local development, including locally saved farm records. Shared deployment requires authentication and farm access controls.
The MVP's company operations use import commands and developer tools; a separate company dashboard is deferred.

## Data flow

```text
Module 1: farm/palm identity ───────────────┐
                                         ▼
Acquisition → Module 2: crown measurements → Module 3: indices
                                                     │
                                                     ▼
                                      Module 4: screening and priority
                                                     │ palm.flagged
                                                     ▼
                                      Module 5: persistent investigation
                                             ⇅ requests / evidence
                                      Module 6: farmer application
```

## Ownership boundaries

| Owner            | Records and behavior                                                                              | Public output                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Module 1         | Farms, palms, boundaries, coordinate validation                                                   | Farm/palm queries and registration commands                     |
| Module 2         | Acquisitions, raw-source metadata, spectral observations and quality                              | Observation data and pixel/artifact references                  |
| Module 3         | Calculated indices, aggregation/version metadata, index layers                                    | Index records and layer references                              |
| Module 4         | Screening profiles, immutable screening results and triggered rules                               | Inspection priorities and investigation triggers                |
| Module 5         | Cases, evidence-request definitions, hypotheses, findings, recommendations, follow-ups, tool logs | Case queries, requests, replies and action events               |
| Module 6 backend | Evidence/media records, messages, notifications and delivery status                               | Upload/conversation/notification operations and evidence events |
| Frontend         | Screens, navigation, capture experience and presentation state                                    | Farmer interaction with backend public APIs                     |

Module 5 decides what evidence to request. Module 6 stores and delivers the request to the farmer and manages the submitted media, referencing the Module 5 request ID; it does not create a competing request definition. Module 5 owns the agent’s conclusions; Module 6 owns conversation transport/history. Replies and case updates need a coordinated handoff so one user action is not processed twice.

## Module-local layout

Every backend module has:

- `api/`: thin public HTTP handlers where an operation is exposed over HTTP.
- `schemas/`: validated boundary data models.
- `services/`: domain behavior and public application operations.
- `repositories/`: persistence interfaces/adapters for that module’s own records.
- `tests/`: focused behavior tests using replaceable dependencies.

Specialized folders hold satellite adapters, screening profiles, agent tools/workflows/retrieval, and media/notification processing.

Public services can be called in-process. Modules do not need to communicate through HTTP with each other merely because HTTP endpoints exist. A consumer should depend on a narrow interface supplied by application wiring, rather than another module’s private implementation or tables.

## Shared infrastructure

- `backend/app/api`: router assembly and common HTTP behavior.
- `backend/app/core`: settings, authentication integration and logging.
- `backend/app/database`: connections, transactions and coordinated migrations.
- `backend/app/events`: durable dispatch, retries and job execution.
- `backend/app/storage`: storage adapters and authorized object references.

Shared infrastructure must not become a second location for scientific or investigation business logic. Migrations are centralized for sequencing; their records remain owned by the corresponding modules.

## Contracts and independent development

Before implementing a producer/consumer pair, agree on a minimal payload and example. Include stable IDs, observation/acquisition times, units, provenance and quality information when relevant.

HTTP schemas originate in the implemented API boundary and export OpenAPI into `contracts/http`; consumers use generated types. Versioned event schemas live in `contracts/events`, with runtime validators checked for consistency. `contracts/examples` provides synthetic fixtures for producer tests, consumer tests and UI mocks.

Use adapters/test doubles for incomplete dependencies. For example, Module 3 can receive an in-memory pixel array without a working raster importer, and Module 5 can receive a screening fixture without Modules 1–4 running. No module should import another module’s fixtures as a production dependency.

## Events and persistence

Use a database-backed job mechanism for the MVP. Save domain changes and pending events durably together where necessary, then dispatch after commit. A durable outbox or equivalent transactionally safe approach avoids losing an investigation trigger after a result is saved.

Each event needs an ID, version, type, timestamp, correlation information and entity references. Consumers must tolerate retries. Investigation creation should be unique for its qualifying screening result; notification creation should be unique for its triggering request/delivery. Agree explicitly on whether re-screening with a new profile continues an existing case or creates a new one.

Agents save their state and stop while waiting. Evidence arrival or a due follow-up creates the next job. Serialize or version-check updates to the same investigation. Large arrays and videos travel as storage references, not event payloads.

## Scientific and evidence invariants

- Preserve the difference between native multispectral resolution and display pixel spacing.
- Read band identities, reflectance scale factors and offsets from verified metadata.
- Keep crown coordinates, extraction parameters, valid-pixel masks and quality results traceable.
- Calculate indices per aligned valid pixel before crown aggregation where possible.
- Treat insufficient data as a distinct outcome; never silently convert it to no anomaly.
- Store screening profile/version with each result. Experimental thresholds remain explicitly unvalidated.
- Separate measurements, calculated results, farmer reports, AI hypotheses and confirmed findings.
- Preserve acquisition, observation/capture and submission times separately. A recent photo or pruning event cannot establish a historical palm condition without corresponding evidence.
- No anomaly flagged is not proof of health; high priority is not a disease diagnosis.

## Suggested team workstreams

One owner can take each module, with UI features shared among frontend contributors if the team is larger. A teammate can own both Modules 3 and 4 if the team is smaller. Assign one integration coordinator to contracts, shared infrastructure and cross-module checks; this is a responsibility rather than an extra product system.

Each module handoff should include its public schema/operations, example inputs/outputs, local verification command, known limitations and a small demonstration. Coordinate changes to shared contracts and migrations with affected owners.

## Not decided yet

Backend/frontend dependencies and registration/analysis/screening HTTP routes are implemented and versioned in this repository. Identity integration, model provider, shared hosting/storage, durable dispatch and future case/evidence routes still need agreement. The [contributor board](../contributing/README.md) identifies the owners/tasks that must coordinate these decisions.
