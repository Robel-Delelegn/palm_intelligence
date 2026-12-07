# Module 1 — Farm and Palm Registration

**Status:** local import, farmer registration, manual palm editing and the interactive map are implemented.

## Implemented behavior

- Version 1.0 JSON import for one farm polygon and up to 10,000 palms.
- UUID farm/palm IDs, labels unique per farm and required synthetic provenance.
- Geographic validation, including polygon holes; atomic imports and repeat-import protection.
- Crown radius paired with estimated/measured provenance; absent radius stays unknown.
- Local persistence, paginated read APIs and map-ready GeoJSON.
- POST registration and revision-checked PUT editing, saved atomically with permanent IDs.
- Repeated creates are idempotent; stale updates and IDs belonging to other farms are rejected.
- Exported OpenAPI and JSON Schema checked against runtime definitions.

Public operations in `RegistrationService`: `import_farm`, `update_registration`, `list_farms`, `get_farm`, `list_palms`, `get_map`.
Inject a `RegistrationRepository` to replace persistence without changing consumers.
Output types in `schemas/records.py`: `FarmRecord`, `PalmRecord`, `FarmMap`, `ImportResult`.

Registration timestamps are not satellite acquisition dates. Registration never assigns a health status.
GeoJSON positions are `[longitude, latitude]` in WGS84 degrees; crown radius is in metres.
Palms on boundary edges are accepted, and palms inside polygon holes are excluded.
Validation checks the palm location, not whether its entire crown fits within the boundary.
Antimeridian-spanning and MultiPolygon boundaries are outside this first UAE-focused slice.

## Run the first slice

See [backend setup](../../../README.md). From `backend/`:

```bash
uv run palm init-db
uv run palm import-farm ../contracts/examples/synthetic-farm.json
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest app/modules/farm_registration/tests tests -q
```

Remaining: login/farm authorization, PostgreSQL/PostGIS and migrations, individual lookup operations, CSV/GeoJSON file imports, richer error reporting, ownership metadata. The farmer map currently saves complete registrations, including adding/removing palms.
The current importer rejects changed existing records rather than overwriting them.

## Purpose

Establish the stable farm and palm identities that connect measurements, field evidence and investigations.

## Ownership

Farm/palm records, geographic validation and crown-radius provenance.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- Farm information and GeoJSON boundaries.
- Palm coordinates, optional crown radius, variety and age; manual entry or CSV/GeoJSON imports.

## Outputs

- Validated farm and palm records with stable IDs.
- Geographic query results for satellite processing and frontend map display.

## Implementation sequence

1. Create and retrieve farms and palms.
2. Validate coordinates and farm membership; distinguish estimated from measured crown dimensions.
3. Add bulk import with useful per-row errors.
4. Expose map-friendly records through the public API.

## Work independently

Use a small synthetic farm boundary and known palm coordinates. No raster or AI dependency is required.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Farm membership and invalid coordinate handling.
- Import errors and preservation of estimated crown-radius metadata.

## Completion criteria

A user can register a farm, add/import palms, retrieve their coordinates and display them on a map.

The local slice now supports registration and map interaction through the farmer application. Authentication and authorized shared deployment remain outside this slice. See the setup and remaining work above.

## Subfolders

- [api](api/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
