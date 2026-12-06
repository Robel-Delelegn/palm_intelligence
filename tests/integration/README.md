# Module integration tests

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Exercise real boundaries and persistence across modules.

## What will be built here

- Registration-to-observation and indices-to-screening flows.
- Duplicate/retried event handling, investigation creation and evidence-based resumption.
- Real local database/storage adapters when necessary, with model calls replaced for deterministic checks.

## First implementation step

Prove that replaying the same screening event creates one case and that submitted evidence resumes it.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
