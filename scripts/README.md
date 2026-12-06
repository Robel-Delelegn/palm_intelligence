# Development and validation commands

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Provide repeatable entry points for common project tasks.

## What will be built here

- Environment setup helpers, synthetic-data generation and verification commands.
- Scripts call module public interfaces instead of duplicating application logic.

## First implementation step

Add scripts when the relevant module becomes runnable, with usage and expected outputs documented.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [dev](dev/README.md)
- [generate_data](generate_data/README.md)
- [validation](validation/README.md)
