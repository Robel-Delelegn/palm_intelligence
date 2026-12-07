# Runtime configuration and shared foundations

**Status:** `config.py` implements settings, a `PALM_DATABASE_URL` override and a working-directory-independent
local database default. Authentication and logging setup remain planned.

## Purpose

Keep application-level settings and infrastructure policies in one place.

## What will be built here

- Environment-based settings, authentication integration and logging setup.
- Small shared infrastructure types; business rules remain module-owned.

## First implementation step

Define explicit settings for database, storage and model-provider adapters without committing credentials.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.
