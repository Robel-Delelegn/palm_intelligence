# Backend application

**Status:** `main.py` assembles the registration API; `cli.py` provides database setup, atomic import,
contract export and loopback serving. Satellite crown extraction and spectral index services are now assembled through `analysis.py`. Other modules remain planned.

## Purpose

Compose domain modules and shared infrastructure into the running application.

## What will be built here

- Application entry point and dependency wiring.
- Shared API, configuration, database, event and storage adapters.

## First implementation step

Connect the first module through dependency injection and an explicit router.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.

## Subfolders

- [api](api/README.md)
- [core](core/README.md)
- [database](database/README.md)
- [events](events/README.md)
- [modules](modules/README.md)
- [storage](storage/README.md)
