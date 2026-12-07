# Farm and Palm Registration: module tests

**Status:** `test_registration.py` checks geometry, coordinates, holes, radius provenance, duplicates,
atomic rollback and repeated imports. Run from `backend/` with
`PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest app/modules/farm_registration/tests -q`.

## Purpose

Allow this module’s owner to verify behavior without running the whole platform.

## What will be built here

- Farm membership and invalid coordinate handling.
- Import errors and preservation of estimated crown-radius metadata.
- Use a small synthetic farm boundary and known palm coordinates. No raster or AI dependency is required.

## First implementation step

Write behavior-focused tests alongside the first implementation and use shared contract examples at the boundary.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
