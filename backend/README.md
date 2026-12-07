# Backend

FastAPI with local SQLite persistence. Registration, image processing, index calculation and experimental screening work; investigations and farmer interaction remain to be built.

## Code map

- [modules](app/modules/README.md): the six domain modules.
- [main.py](app/main.py): API assembly and dependency wiring.
- [analysis.py](app/analysis.py): registration, extraction and index processing.
- [screening.py](app/screening.py): screening against saved measurements.
- [database](app/database/connection.py): database connections; migrations are not implemented.
- [core](app/core/config.py): configuration and shared utilities.
- [tests](tests/): application and integration tests.

The default database is `data/local/palm.db`; artifacts are in `data/processed/analysis`. Environment overrides are documented in [.env.example](.env.example); the backend does not load that file automatically. Initialization creates missing tables, not schema migrations.

Authentication, farm authorization and durable job delivery remain open. The app currently runs locally.

[Setup, tests and CLI commands](../docs/development.md) · [Contribution guide](../docs/contributing/README.md)
