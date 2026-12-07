# Shared backend infrastructure tests

**Status:** `test_api.py`, `test_registration_writes.py` and `test_cli.py` cover registration API/commands, persistence across restarts,
pagination, errors, imports, atomic registration writes, stable IDs and stale-edit rejection. From `backend/`, run `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q`
to include these, module tests and shared contract tests.

## Purpose

Verify behavior that belongs to the backend host rather than one module.

## What will be built here

- Configuration, authentication boundaries, database transactions and storage adapters.
- Event delivery and retry infrastructure tests.

## First implementation step

Test shared infrastructure as it is introduced; domain unit tests belong inside each module.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
