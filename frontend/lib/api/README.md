# Frontend API client

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Provide one typed entry point for backend communication.

## What will be built here

- HTTP client, authentication handling and consistent API error mapping.
- Types generated from the published OpenAPI contract when implemented.
- Mock transport backed by contract examples.

## First implementation step

Agree on error and response formats with the backend, then implement the first farm/palm calls.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.
