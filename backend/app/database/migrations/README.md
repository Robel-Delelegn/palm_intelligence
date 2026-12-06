# Coordinated database migrations

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Keep schema evolution ordered across all module owners.

## What will be built here

- Versioned migrations named to identify their owning module.
- Constraints for ownership, data lineage and duplicate-event protection.
- Migration review coordinated when multiple branches modify the same schema.

## First implementation step

Create initial farm/palm tables, then add other module-owned tables in dependency order.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../README.md) for module ownership and the integration plan.
