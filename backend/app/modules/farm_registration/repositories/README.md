# Farm and Palm Registration: persistence

**Status:** `interface.py` defines the persistence protocol. `sql.py` implements atomic imports and
reads with module-owned tables, foreign keys and unique IDs/labels. Identical imports are no-ops;
conflicts roll back. Updates compare the saved farm revision, atomically replace the reviewed registration, preserve existing IDs/timestamps and increment the revision. A compare-and-swap protects concurrent edits. Revision is stored in the JSON farm record; existing records default to revision 1 without a table migration. Local SQLite is tested; PostgreSQL/PostGIS and migrations remain future work.

## Purpose

Persist and query records owned by this module.

## What will be built here

- Farm/palm records, geographic validation and crown-radius provenance.
- Repository interfaces plus database adapters and test doubles.
- Use shared database infrastructure; access other modules through their public operations instead of querying their tables.

## First implementation step

Define the minimum persistence operations and add a module-named migration when the first workflow needs them.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
