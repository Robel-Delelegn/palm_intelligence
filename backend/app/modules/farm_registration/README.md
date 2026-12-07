# Module 1 — Farm and Palm Registration

**Status:** working local prototype. Owns farm/palm identity, boundaries, crown radii and geographic validation.

## Built

JSON import, registration/editing, persistent UUIDs, revision checks, paginated reads and map GeoJSON. Imports are atomic; retries preserve IDs. Coordinates use WGS84 longitude/latitude and radii use metres.

## Remaining work

- Add a farm-scoped single-palm lookup for investigations, with missing/wrong-farm checks.
- Add CSV/GeoJSON file imports through the existing validation path, with useful row errors.
- Integrate farm ownership with the shared authentication system when agreed.

Start with [registration.py](services/registration.py), the [repository interface](repositories/interface.py), [schemas](schemas/records.py) and [routes](api/routes.py). Consumers use `RegistrationService`, not its SQL tables.

Use [synthetic farm data](../../../../contracts/examples/synthetic-farm.json) and the [existing tests](tests/test_registration.py). Changes should preserve stable IDs, geographic validation, stale-edit rejection and rollback behavior.

[Setup and checks](../../../../docs/development.md)
