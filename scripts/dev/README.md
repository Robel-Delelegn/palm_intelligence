# Local development helpers

**Status:** backend setup/import/serve commands are implemented in `backend/app/cli.py`, exposed as
`uv run palm` from `backend/`. See [backend setup](../../backend/README.md).
Wrapper scripts are not needed yet; frontend and worker startup remain planned.

## Purpose

Make a new teammate’s environment repeatable.

## What will be built here

- Start/stop helpers, safe fixture seeding and environment checks.
- Commands to run the backend, frontend and local job worker once available.

## First implementation step

Document a minimal local startup command after the first runnable frontend/backend slice exists.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
