# PALM Intelligence

PALM Intelligence helps date-palm farmers in Al Dhafra, starting with Seih Al Khair, Liwa, identify palms that warrant inspection and investigate them using satellite measurements, field evidence and AI.

**Current status:** farmer registration, manual palm mapping, editing and the first backend are runnable locally. Enter farm coordinates, choose an area (default 1 km²), circle palms with individual radii and save permanent records. Normal view uses those saved boundaries and palms; synthetic fixtures are excluded. Crown-level RGB previews and calibrated GeoTIFF processing now produce persisted palm measurements. Authentication, validated health screening and AI investigations remain planned.

## Run the application

See the [backend setup and commands](backend/README.md). The local backend uses SQLite and requires Python 3.12+ and uv. It can import the [synthetic example](contracts/examples/synthetic-farm.json) and return farm and palm records through an API. PostgreSQL/PostGIS and user/farm access controls are still required before a shared pilot.

With that backend running, follow the [frontend setup](frontend/README.md): run `npm ci` and `npm run dev` from `frontend/`, then open <http://127.0.0.1:3000>. Field view works without an external map service; the default Esri satellite basemap supplies reference imagery. Open a saved palm and choose **Calculate RGB preview** to sample every saved circle. Results are explicitly labelled RGB substitutions, not actual infrared measurements or health diagnoses. See [processing details](backend/app/modules/satellite_processing/README.md).

## Start here

1. Read the [architecture and ownership plan](docs/architecture/README.md).
2. Read the [implementation sequence](docs/implementation/README.md).
3. Choose a module below and review its inputs, outputs, local testing approach and completion criteria.
4. Agree on its [contracts](contracts/README.md) with consumers, then implement against shared synthetic examples.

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

| Module | Owns | Start here |
| --- | --- | --- |
| 1. Farm and Palm Registration | Identity, location, boundaries, crown metadata | [Module 1](backend/app/modules/farm_registration/README.md) |
| 2. Satellite Image Processing | Acquisitions, crown pixels, reflectance and quality | [Module 2](backend/app/modules/satellite_processing/README.md) |
| 3. Spectral Vegetation Analysis | Deterministic indices, aggregation and index layers | [Module 3](backend/app/modules/spectral_analysis/README.md) |
| 4. Palm Health Screening | Versioned rules, priorities and flag events | [Module 4](backend/app/modules/health_screening/README.md) |
| 5. Agentic AI Investigation | Persistent cases, requests, findings and follow-up | [Module 5](backend/app/modules/investigation_agent/README.md) |
| 6. Farmer Application | Media, messages, notifications and farmer experience | [Backend](backend/app/modules/farmer_interaction/README.md) · [Frontend](frontend/README.md) |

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
