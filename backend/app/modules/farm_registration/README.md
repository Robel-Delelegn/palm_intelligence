# Module 1 — Farm and Palm Registration

**Status:** planned module; this scaffold does not implement its behavior.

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

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [api](api/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
