# Local development

Requires Python 3.12+, uv, Node.js 20.9+ and npm. Use two terminals, starting from the repository root.

## Backend

```sh
cd backend
uv sync --locked --extra dev
uv run palm init-db
uv run palm serve
```

API documentation: <http://127.0.0.1:8000/docs>. The backend automatically reads `backend/.env`; existing shell variables take precedence. Copy `backend/.env.example` there and set `OPENAI_API_KEY` for AI investigation and voice transcription. The key stays on the server and `.env` is ignored by Git. `PALM_INVESTIGATOR=openai` is the default; `OPENAI_MODEL` defaults to `gpt-6-luna` and can be changed to another vision/structured-output model. Restart the backend after changing these values. Without a key, evidence is saved and review stays pending; there is no automatic fake answer. Use `PALM_INVESTIGATOR=fake` explicitly for offline tests. `init-db` creates missing tables; it does not migrate existing schemas.

## Frontend

```sh
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:3000> and register a development farm. Saved records persist locally. Both servers use localhost; shared deployment needs authentication and farm authorization.

Voice recording and browser camera access require HTTPS or localhost and browser permission. For a phone demo, use a trusted HTTPS origin to enable recording. Typed answers and photo uploads also work over local-network HTTP. The registration map requires WebGL.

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

## Care frontend integration checks

These checks mutate cases, so use an isolated database. From the repository root, seed a **new** temporary directory (the script refuses an existing one):

```sh
PYTHONPATH=backend backend/.venv/bin/python frontend/tests/seed-care.py /tmp/palm-care-test
```

Start a backend on port 8001 with `PALM_INVESTIGATOR=fake`, `PALM_DATABASE_URL=sqlite:////tmp/palm-care-test/palm.db`, `PALM_IMAGERY_DIRECTORY=/tmp/palm-care-test/analysis` and `PALM_MEDIA_DIRECTORY=/tmp/palm-care-test/media`. Start the frontend on port 3001 with `PALM_API_URL=http://127.0.0.1:8001`. Then, from the repository root:

```sh
PALM_TEST_URL=http://127.0.0.1:3001 PALM_CARE_FIXTURE=/tmp/palm-care-test/fixture.json npm run test:care --prefix frontend
PALM_TEST_URL=http://127.0.0.1:3001 npm run test:integration --prefix frontend
```

Seed a fresh directory for another mutating test run. The care checks exercise the real Next.js proxy and backend: route/origin restrictions, cross-farm isolation, invalid and oversized photos, binary round-trip, evidence/message deduplication, findings, revision conflicts, resolution and notification read state. The test farm is clearly named and exists only in the temporary database.

In the browser, verify desktop and mobile case navigation, photo selection, notes, unavailable evidence, saved history after reload, retry after stopping/restarting the test backend, notification navigation, dialog keyboard behavior and the link back to the palm map. The application URL remembers the current farm and case. Unsent file selections need re-selection after reload; notes and pending retry payloads remain in session storage.
