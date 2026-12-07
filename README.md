# PALM Intelligence

PALM Intelligence helps date-palm farmers in Al Dhafra, starting with Seih Al Khair, Liwa, identify palms that warrant inspection and investigate them using satellite measurements, field evidence and AI.

**Current status:** one local farmer application supports farm registration, manually marked palms, persisted image measurements and experimental screening. Modules 1–4 are implemented locally. AI investigations and the evidence/messages/notifications backend are ready for contributors to build. Authentication and scientifically validated agricultural screening remain unfinished.

**Joining the project? Start with the [contributor guide](docs/contributing/README.md).** Choose any module, tell the group which one you are working on, and follow its README. Every guide distinguishes working features from unfinished tasks and lists starting files, dependencies and completion checks.

## Run the application

See the [backend setup and commands](backend/README.md). The local backend uses SQLite and requires Python 3.12+ and uv. It can import the [synthetic example](contracts/examples/synthetic-farm.json) and return farm and palm records through an API. PostgreSQL/PostGIS and user/farm access controls are still required before a shared pilot.

With that backend running, follow the [frontend setup](frontend/README.md): run `npm ci` and `npm run dev` from `frontend/`, then open <http://127.0.0.1:3000>. Field view works without an external map service; the default Esri satellite basemap supplies reference imagery. Open a saved palm and choose **Calculate measurements** (or **Recalculate**) to sample the saved circles, then use **Screen my palms** in the directory. The current RGB rule set is experimental; the Method and screening disclosures preserve its provenance. See [processing details](backend/app/modules/satellite_processing/README.md).

## Start here

1. Choose any module from the [contributor guide](docs/contributing/README.md) and tell the group its name.
2. Read the linked module guide and the [ownership boundaries](docs/architecture/README.md).
3. Agree on shared [contracts](contracts/README.md) with the affected contributor; use fixtures/fake adapters to start independently.
4. Work on a feature branch and submit a focused pull request with checks and an updated module README.

The next milestone is **screening flag → saved investigation → photo request → farmer evidence → finding and next action**. The investigation and farmer interaction modules, together with their frontend views, form that loop. See the [implementation roadmap](docs/implementation/README.md) for later work.

## Structure

```text
palm_intelligence/
├── frontend/                 Farmer web application and feature areas
├── backend/
│   └── app/
│       ├── modules/          Six independently testable domain modules
│       ├── api/              API assembly
│       ├── core/             Configuration and shared foundations
│       ├── database/         Connections and coordinated migrations
│       ├── events/           Durable jobs and event dispatch
│       └── storage/          Shared object-storage adapters
├── contracts/                Shared HTTP/event definitions and examples
├── knowledge/                Curated agricultural sources and provenance
├── data/                     Safe samples and ignored local working data
├── scripts/                  Development, data generation and validation
├── infra/                    Local and hosted infrastructure configuration
├── docs/                     Architecture and implementation plan
└── tests/                    Contract, integration and end-to-end checks
```

## Independently owned modules

| Module                          | Owns                                                 | Start here                                                                                   |
| ------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1. Farm and Palm Registration   | Identity, location, boundaries, crown metadata       | [Module 1](backend/app/modules/farm_registration/README.md)                                  |
| 2. Satellite Image Processing   | Acquisitions, crown pixels, reflectance and quality  | [Module 2](backend/app/modules/satellite_processing/README.md)                               |
| 3. Spectral Vegetation Analysis | Deterministic indices, aggregation and index layers  | [Module 3](backend/app/modules/spectral_analysis/README.md)                                  |
| 4. Palm Health Screening        | Versioned rules, priorities and flag events          | [Module 4](backend/app/modules/health_screening/README.md)                                   |
| 5. Agentic AI Investigation     | Persistent cases, requests, findings and follow-up   | [Module 5](backend/app/modules/investigation_agent/README.md)                                |
| 6. Farmer Application           | Media, messages, notifications and farmer experience | [Backend](backend/app/modules/farmer_interaction/README.md) · [Frontend](frontend/README.md) |

## How teammates work independently

Each backend module owns its schemas, services, persistence and tests. Consumers use public operations and versioned events. Shared example payloads allow work to proceed before neighboring modules are ready. The map uses the real registration API with generated TypeScript contracts; future features can use explicitly labelled fixtures while their APIs are developed.

The initial deployment is one modular backend and one frontend, with a worker for background jobs as needed. Independent development and testing are the immediate goals; splitting every module into a separately deployed service is not required.

## Scope to preserve

- One multispectral acquisition and known palm coordinates for the MVP.
- NDVI/NDRE screening provides inspection priorities, not confirmed disease diagnoses.
- Follow-up uses farmer evidence; additional satellite purchases are not required.
- Experimental thresholds, synthetic examples and historical observations stay visibly labelled.
- The proposed May 3, 2024 imagery is historical and has not yet been verified on delivery.
- No automatic tree detection, irrigation system, custom disease-model training or full 3D reconstruction in the initial scope.

Every project folder contains a README explaining its role. Registration, imagery extraction, index calculation and experimental screening are implemented locally. Investigation and farmer evidence workflows remain planned. The frontend and backend READMEs separate runnable features from future work.

## Subfolders

- [backend](backend/README.md)
- [contracts](contracts/README.md)
- [data](data/README.md)
- [docs](docs/README.md)
- [frontend](frontend/README.md)
- [infra](infra/README.md)
- [knowledge](knowledge/README.md)
- [scripts](scripts/README.md)
- [tests](tests/README.md)
