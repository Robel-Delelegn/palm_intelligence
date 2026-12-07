# Module 1 — Farm and Palm Registration

**Status:** implemented locally. Contributor work extends the existing registration service.

**Owns:** farm/palm identity, boundaries, crown dimensions and geographic validation. Registration does not assign a health status.

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md)

## Already built

Version 1.0 JSON import, UUID identities, farm-unique labels, polygon/hole validation, crown radius with estimated/measured provenance, SQLite persistence, paginated reads and map GeoJSON. Farmer create/edit operations are atomic and revision checked; retries preserve stable IDs. The UI saves complete registrations, including adding/removing palms. Changed existing records are rejected by the import command rather than silently overwritten.

Existing `RegistrationService` operations are `import_farm`, `update_registration`, `list_farms`, `get_farm`, `list_palms` and `get_map`. API routes include POST `/v1/farms`, PUT `/v1/farms/{farm_id}/registration`, and GET farm/list/palms/map operations. There is no single-palm lookup endpoint yet.

## Remaining work

### Public single-palm lookup · suggested starting point

- [ ] Add a farm-scoped `get_palm(farm_id, palm_id)` operation to the public service and repository protocol/SQL adapter.
- [ ] Return the existing `PalmRecord` contract. Distinguish a missing farm/palm without returning a palm from another farm.
- [ ] Agree on the HTTP route with the investigation/frontend owners; proposed route: GET `/v1/farms/{farm_id}/palms/{palm_id}`. It is not implemented yet.
- [ ] Export the contract and add tests for known, missing and wrong-farm IDs.

**Done when:** Module 5 can obtain one authoritative palm through an injected reader without fetching all palms or querying registration tables. Existing map/edit behavior still passes its tests.

### File import with useful errors · optional after the first case/evidence loop

- [ ] Define a small CSV column mapping or GeoJSON import format and add a synthetic example.
- [ ] Parse into the existing `FarmImport` validation path; report row/feature-specific errors.
- [ ] Keep imports atomic and retry-safe. Do not overwrite IDs, unknown radii or measured/estimated provenance.

**Done when:** a valid fixture imports, invalid rows explain what to fix, and a failed import leaves the database unchanged.

### Farm ownership integration · coordinate with the access-control contributor

Add membership-aware service/API access using the shared authentication interface once agreed. Test that one farmer cannot read or edit another farmer's farm. Do not independently build a second login system; the current registration schema and local API have no authenticated ownership model.

## Files to start with

| File                                                     | Role                                                    |
| -------------------------------------------------------- | ------------------------------------------------------- |
| [schemas/records.py](schemas/records.py)                 | `FarmImport`, `FarmRecord`, `PalmRecord`, map contracts |
| [services/registration.py](services/registration.py)     | Public registration operations                          |
| [repositories/interface.py](repositories/interface.py)   | Replaceable repository contract                         |
| [repositories/sql.py](repositories/sql.py)               | Module-owned SQL persistence                            |
| [api/routes.py](api/routes.py)                           | Current HTTP routes                                     |
| [tests/test_registration.py](tests/test_registration.py) | Existing registration tests                             |

## Inputs, outputs and boundaries

GeoJSON positions use `[longitude, latitude]` in WGS84; crown radius is in metres. Boundary-edge palm centers are accepted and holes are excluded. Current validation checks the center, not the whole crown's containment. Unknown radius stays null. Registration dates are not imagery dates. MultiPolygon/antimeridian support is outside this UAE-focused slice.

Modules 2 and 5 consume authoritative records through public services; the frontend consumes HTTP contracts. Changes to geometry must keep downstream stale-measurement behavior intact. Coordinate identity/authorization/schema changes with consumers and the migration owner.

## Develop and verify independently

Use [synthetic-farm.json](../../../../contracts/examples/synthetic-farm.json); no imagery or model account is needed. After backend setup, from `backend/`:

```sh
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q app/modules/farm_registration/tests ../tests/contracts
```

Add tests in the existing test directory, or `backend/tests/` if they involve application integration. Preserve revision conflicts, duplicate creates, geographic validation, transaction rollback and stable IDs. Follow the contributor guide for full checks and contract regeneration before the PR.
