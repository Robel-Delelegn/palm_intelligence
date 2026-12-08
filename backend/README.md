# Backend

FastAPI with local SQLite persistence. Registration, image processing, index calculation, experimental screening and the investigation case workflow, OpenAI photo investigation and farmer interaction are implemented. OpenAI review requires a key in `backend/.env`; missing keys or provider failures leave evidence pending for retry.

## How it fits together

Registration supplies palm geometry; image processing and spectral analysis create saved observations; screening turns those observations into priorities. The planned investigation service will consume flag events and exchange evidence/messages through farmer interaction. FastAPI exposes these results and actions to the existing web app.

Each module owns its records and business rules. Application services connect their public interfaces, so contributors can use fakes while a neighboring module is unfinished. See the [system flow](../docs/README.md) for the complete farmer journey.

## Code map

- [modules](app/modules/README.md): the six domain modules.
- [main.py](app/main.py): API assembly and dependency wiring.
- [analysis.py](app/analysis.py): registration, extraction and index processing.
- [screening.py](app/screening.py): screening against saved measurements.
- [investigation.py](app/investigation.py): investigation context and flag delivery.
- [database](app/database/connection.py): database connections; migrations are not implemented.
- [core](app/core/config.py): configuration and shared utilities.
- [tests](tests/): application and integration tests.

The default database is `data/local/palm.db`; artifacts are in `data/processed/analysis`. Environment overrides are documented in [.env.example](.env.example); the backend does not load that file automatically. Initialization creates missing tables, not schema migrations.

Authentication, farm authorization and durable job delivery remain open. The app currently runs locally.

[Setup, tests and CLI commands](../docs/development.md) · [Contribution guide](../docs/contributing/README.md)
