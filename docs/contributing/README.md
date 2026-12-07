# Contributor start guide

Choose any module you want to work on, read its README, and tell the group the module name so people can coordinate. The READMEs explain what already works, what remains and how to build it. Suggested starting points are guidance, not assignments.

## What already works

One local farmer web app supports farm registration, manually marked palms, persisted imagery measurements and experimental screening. Modules 1–4 have working implementations; extend them rather than rebuilding them. Module 5 and the Module 6 evidence/conversation/notification backend are scaffolds. Their READMEs describe proposed work, not existing APIs.

The next complete product milestone is: **flagged palm → investigation → photo request → farmer submission → saved finding and next action**. Start with photographs and text. A separate company dashboard, video analysis, automatic palm detection and irrigation control are outside this milestone.

## Choose a module

You can work on any of these modules. More than one person can contribute to the same module; agree on which parts you will each handle.

| Module                     | Work to build or extend                                                   | Guide                                                                                   |
| -------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Farm and palm registration | Palm lookup, file imports and farm ownership                              | [Registration README](../../backend/app/modules/farm_registration/README.md)            |
| Satellite processing       | Acquisition validation, extraction quality and background processing      | [Satellite processing README](../../backend/app/modules/satellite_processing/README.md) |
| Spectral analysis          | Numerical reference cases, acquisition validation and future index layers | [Spectral analysis README](../../backend/app/modules/spectral_analysis/README.md)       |
| Health screening           | Investigation handoff, validated profiles and result freshness            | [Screening README](../../backend/app/modules/health_screening/README.md)                |
| AI investigation           | Persistent cases, evidence requests, pause/resume and model integration   | [Investigation README](../../backend/app/modules/investigation_agent/README.md)         |
| Farmer interaction         | Photo evidence, conversation and in-app notifications                     | [Farmer interaction README](../../backend/app/modules/farmer_interaction/README.md)     |
| Frontend                   | Case details, photo submission, conversation and notifications            | [Frontend feature guides](../../frontend/features/README.md)                            |
| Agricultural knowledge     | Reviewed sources and provenance for investigation guidance                | [Knowledge README](../../knowledge/README.md)                                           |

The next integration milestone connects investigations, photo evidence and their frontend views. Other modules can progress independently. Each guide explains how to use fixtures or fake adapters while neighboring modules are unfinished, and which work needs real imagery or field evidence.

## Shared infrastructure

These need one agreed owner each so module contributors do not build competing infrastructure:

- **Access control:** choose the identity integration, define an authenticated actor/farm-membership interface, then test authorization across registration, measurements, screening, cases and uploads. Coordinate with the registration contributor and other API owners. The current app is localhost-only and has no login.
- **Durable delivery:** implement claim/retry/acknowledgement in [events](../../backend/app/events/README.md), using module-owned producer/consumer interfaces. Screening supplies the flag fixture, investigations supply the case consumer, and farmer interaction supplies evidence events. Restart or duplicate delivery must not lose a job or create a second case.
- **Persistence and storage:** agree on migrations and the shared storage interface before modifying schema management or moving to PostgreSQL/PostGIS/object storage. `init-db` creates missing tables; it is not a migration system. Keep local SQLite and temporary storage usable for independent tests.

## Start locally

From a checkout of the repository, use two terminals. Backend requires Python 3.12+ and uv; frontend requires Node.js 20.9+ and npm.

```sh
# Terminal 1, from the repository root
cd backend
uv sync --locked --extra dev
uv run palm init-db
uv run palm serve
```

```sh
# Terminal 2, from the repository root
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>; API documentation is at <http://127.0.0.1:8000/docs>. A fresh checkout contains no user's farm database or imagery. Register your own development farm in the UI. Synthetic examples are intentionally hidden from the farmer app, but are usable in API tests.

For existing HTTP integration checks, import both fixtures from `backend/` before running the frontend integration test:

```sh
uv run palm import-farm ../contracts/examples/synthetic-farm.json
uv run palm import-farm ../contracts/examples/provided-location-demo.json
```

Details: [backend setup](../../backend/README.md), [frontend setup](../../frontend/README.md).

## Keep work independent

1. Use public services and injected interfaces; do not read or modify another module's SQL tables.
2. Agree on shared IDs and an example request/response or event before connecting two unfinished modules. Store synthetic examples under [contracts/examples](../../contracts/examples/README.md).
3. Keep domain ownership clear: Module 5 owns cases, requested evidence and conclusions; Module 6 owns submitted media, message history and notification delivery.
4. Use fake model/context/storage adapters in tests. A contributor should not need someone else's credentials or purchased imagery to build the software workflow.
5. Preserve provenance. RGB demonstration rules are not validated agricultural thresholds. Acquisition, capture and submission dates are different fields; unknown dates stay unknown.
6. Label proposed contracts as proposed until implemented. Export OpenAPI from runtime schemas and regenerate frontend types; do not hand-edit generated files.

## Branch and handoff

Pull `main`, create a feature branch such as `feat/investigation-workflow`, and keep each pull request focused on one coherent change within your chosen module. Submit a pull request against `main`; do not force-push shared work. Include what changed, a small demonstration, actual verification commands and any remaining dependency on another contributor.

For backend changes, run from `backend/`:

```sh
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q
uv run ruff check app conftest.py tests ../tests/contracts
uv run ruff format --check app conftest.py tests ../tests/contracts
```

Put new module behavior tests in `backend/tests/test_<feature>.py` to use the existing default test discovery. Module 1 also has its own discovered test directory. If you choose a new module-local test directory, add it to `backend/pyproject.toml` testpaths or include it explicitly in the shared test command.

For frontend changes, run from `frontend/`:

```sh
npm run typecheck
npm run test:unit
npm run format:check
npm run build
# With both servers running and the two fixtures imported:
npm run test:integration
```

If HTTP schemas change, export them from `backend/` with `uv run palm export-contracts ../contracts`, then run `npm run generate:types` from `frontend/`. Add new contract types to the exporter where needed. Include empty, loading, error and retry states in UI work; check keyboard navigation and a phone-sized viewport.

Before handing off, update the relevant README's implemented status, setup and remaining tasks. Keep tokens, local databases, farmer uploads and imagery out of Git. For documentation-only changes, verify links, commands and formatting rather than rerunning application tests.
