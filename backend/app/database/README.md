# Database infrastructure

**Status:** `connection.py` implements SQLAlchemy engine/base setup and SQLite foreign-key enforcement
for the local registration slice. `palm init-db` explicitly creates initial tables.
PostgreSQL/PostGIS and migrations remain planned; table creation does not upgrade existing schemas.

## Purpose

Provide common connection and transaction support for module-owned persistence.

## What will be built here

- PostgreSQL/PostGIS connection setup and transaction/session helpers.
- A migration runner and documented database setup.
- Entity persistence remains inside each module’s repositories directory.

## First implementation step

Agree on IDs, timestamps and geography storage, then establish a migration baseline.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.

## Subfolders

- [migrations](migrations/README.md)
