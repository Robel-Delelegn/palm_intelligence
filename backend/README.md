# Python backend

**Status:** the first registration backend slice is runnable. It includes a local SQLite adapter,
an atomic JSON importer, registration create/update APIs, read APIs and map-ready GeoJSON.
Crown extraction, RGB preview calculations and calibrated GeoTIFF intake are also runnable.
Versioned experimental palm screening is implemented with quality gates, saved rule evidence and a deduplicated event outbox. Investigations and farmer authentication remain planned.

**Contributors:** start with the [contributor guide](../docs/contributing/README.md) and the [six module guides](app/modules/README.md). Choose any module and let the group know; coordinate changes to shared wiring with whoever is working on it.

## Setup and run

Requirements: Python 3.12+ and [uv](https://docs.astral.sh/uv/).
From the repository root:

```bash
cd backend
uv sync --locked --extra dev
uv run palm init-db
uv run palm import-farm ../contracts/examples/synthetic-farm.json
uv run palm serve
```

Open <http://127.0.0.1:8000/docs> for interactive API documentation.
The server binds to loopback. This development slice has no login or farm authorization;
keep it local until those controls are implemented. Demo fixtures are optional and hidden from the farmer UI.

An initial import returns `created`. Repeating the same import returns `unchanged` without
changing timestamps or creating duplicate palms. Conflicting records are rejected rather than overwritten.

## Read the data

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/v1/farms
curl http://127.0.0.1:8000/v1/farms/00000000-0000-4000-8000-000000000001/palms
curl http://127.0.0.1:8000/v1/farms/00000000-0000-4000-8000-000000000001/map
```

List endpoints accept `offset` (default 0) and `limit` (default 100, maximum 1000).
The map endpoint returns the farm polygon and all its palms in GeoJSON longitude/latitude order.
The import contract caps a farm at 10,000 palms in this first slice.

## Registration writes

POST `/v1/farms` accepts the `FarmImport` document with `is_synthetic: false`. The UI creates stable UUIDs before saving, making a retry after a lost response safe. PUT `/v1/farms/{farm_id}/registration` accepts `{expected_revision, registration}` and atomically replaces the reviewed farm and palms. Existing palm timestamps and IDs survive; stale revisions return 409. Synthetic fixtures remain CLI-only. Crown values entered in the UI are manual estimates, never health findings.

## Database and configuration

The default database is `data/local/palm.db` relative to the repository, independent of working directory.
It is ignored by Git. `PALM_DATABASE_URL` overrides it; the CLI also accepts `--database-url`
**before** the subcommand. `.env.example` is documentation only; export overrides explicitly.
Database initialization and import are explicit commands, not server startup side effects.

SQLite is a local adapter behind the registration repository interface. PostgreSQL/PostGIS and
coordinated migrations remain planned; a PostgreSQL deployment has not been tested.
`init-db` creates missing initial tables; it does not upgrade existing schemas.

## Verify

From `backend/`:

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q
uv run ruff check app conftest.py tests ../tests/contracts
uv run ruff format --check app conftest.py tests ../tests/contracts
```

Disabling third-party pytest plugin autoload isolates this suite from unrelated system plugins,
including ROS launch-testing plugins on the original development machine.

Tests cover geographic validation, holes, conflicts and rollback, repeated imports, API pagination/errors,
record persistence across application restarts, synthetic provenance and contract drift. Write tests verify create retries, stable IDs and timestamps, revised radii, stale-update rejection, empty farms and complete rollback after identity conflicts.

## Shared contracts

Consumers use `RegistrationService` with a replaceable `RegistrationRepository`; they do not query
registration tables. `contracts/examples/synthetic-farm.json` supplies shared development input.
After deliberate schema/route changes, regenerate OpenAPI and the import schema from `backend/`:

```bash
uv run palm export-contracts ../contracts
```

See [Module 1](app/modules/farm_registration/README.md) for remaining scope.

## Purpose

Host the scientific modules, investigation workflow and farmer-facing API.

## What will be built here

- A FastAPI application assembled from six independently testable modules.
- Separate job execution for raster processing and event-triggered agent work when implemented.
- Shared database, storage, authentication and observability infrastructure.

## First implementation step

The bootstrap, locked dependencies, registration interface and local setup now exist. The [farmer map](../frontend/README.md)
now registers farms, saves manually marked palms and loads those records from these APIs. Authentication, authorized farm access and
PostgreSQL/PostGIS are required before a real-user pilot. Other modules remain independent workstreams.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [app](app/README.md)
- [tests](tests/README.md)

## Palm measurements

After upgrading, run `uv run palm init-db` again to create the additional imagery/index tables. Open a saved palm in the farmer UI and choose **Calculate measurements** or **Recalculate**. It processes all saved crowns and persists results locally. The UI displays the exact channel substitutions and marks results outdated after geometry changes.

`uv run palm process-farm FARM_UUID` runs the same RGB workflow from the CLI. To replace proxy channels with verified data, use `uv run palm import-imagery manifest.json`, then `uv run palm process-farm FARM_UUID --acquisition ACQUISITION_UUID`. See [Module 2](app/modules/satellite_processing/README.md) for calibration inputs, source provenance, artifacts and quality rules, and [Module 3](app/modules/spectral_analysis/README.md) for formulas and aggregation.

Artifacts live in `data/processed/analysis`, or `PALM_IMAGERY_DIRECTORY`; the SQLite results and raster artifacts are local, ignored by Git. The default server runs one local synchronous analysis at a time. Production job queues and access controls remain separate work.

## Screening saved measurements

After `uv run palm init-db`, run `uv run palm screen-farm FARM_UUID` or use **Screen my palms** in the farmer application. The built-in RGB profile is experimental and source-specific. Import profiles with `--profile PATH`; an existing version cannot be overwritten. See [Module 4](app/modules/health_screening/README.md) for API, event and validation details.
