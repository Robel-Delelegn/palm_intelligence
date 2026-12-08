# Local development

Requires Python 3.12+, uv, Node.js 20.9+ and npm. Use two terminals, starting from the repository root.

## Backend

```sh
cd backend
uv sync --locked --extra dev
uv run palm init-db
uv run palm serve
```

API documentation: <http://127.0.0.1:8000/docs>. The backend reads environment variables; `.env.example` is a reference, not an automatically loaded file. `init-db` creates missing tables; it does not migrate existing schemas.

## Frontend

```sh
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:3000> and register a development farm. Saved records persist locally. Both servers use localhost; shared deployment needs authentication and farm authorization.

## Checks

From `backend/`:

```sh
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q
uv run ruff check app conftest.py tests ../tests/contracts
uv run ruff format --check app conftest.py tests ../tests/contracts
```

Put new backend tests in `backend/tests/` for automatic discovery. From `frontend/`:

```sh
npm run typecheck
npm run test:unit
npm run format:check
npm run build
```

For HTTP integration tests, keep both servers running and import the two synthetic fixtures from `backend/`:

```sh
uv run palm import-farm ../contracts/examples/synthetic-farm.json
uv run palm import-farm ../contracts/examples/provided-location-demo.json
```

Then run `npm run test:integration` from `frontend/`. Fixtures are hidden from the farmer UI. UI changes also need desktop, mobile, keyboard and error-state checks. Documentation-only changes need link and formatting checks.

## Contract changes

From `backend/`, export runtime schemas:

```sh
uv run palm export-contracts ../contracts
```

Then run `npm run generate:types` from `frontend/`. Commit generated changes with the implementation.

## Optional imagery and screening commands

The app can calculate RGB measurements and screen saved palms directly. For operator workflows, run from `backend/`, replacing the placeholder IDs and manifest path:

```sh
uv run palm process-farm FARM_UUID
uv run palm screen-farm FARM_UUID
uv run palm import-imagery /absolute/path/to/manifest.json
uv run palm process-farm FARM_UUID --acquisition ACQUISITION_UUID
uv run palm screen-farm FARM_UUID --profile /absolute/path/to/profile.json
uv run palm sync-cases --farm FARM_UUID
uv run palm clean-media
```

`sync-cases` also retries pending farmer evidence and creates notifications. `clean-media` removes stored photos that have no record; run it while the server is stopped. Photos are stored under `PALM_MEDIA_DIRECTORY` (default `data/local/media`). The import prints the acquisition ID. Use verified calibration metadata and a source-matched profile. See [measurement methodology](measurements.md) and the [manifest template](../contracts/examples/imagery-manifest.template.json).
