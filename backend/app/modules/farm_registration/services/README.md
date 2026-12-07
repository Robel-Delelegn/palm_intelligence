# Farm and Palm Registration: implementation

**Status:** `registration.py` provides import, revision-checked updates, farm/palm reads and GeoJSON map operations through
the `RegistrationRepository` protocol. It performs no satellite analysis or health inference.

## Purpose

Establish the stable farm and palm identities that connect measurements, field evidence and investigations.

## What will be built here

- Create and retrieve farms and palms.
- Validate coordinates and farm membership; distinguish estimated from measured crown dimensions.
- Add bulk import with useful per-row errors.
- Expose map-friendly records through the public API.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
