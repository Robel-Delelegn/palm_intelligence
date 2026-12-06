# HTTP API contracts

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Describe frontend-to-backend and public backend operations.

## What will be built here

- An OpenAPI export once the FastAPI routes exist; implementation schemas are the generation source.
- Initial operation and request/response examples agreed before coding.
- Versioning and common errors, pagination and authorization requirements.

## First implementation step

Agree on registration, observation/screening reads, case reads and evidence-submission operations. Do not maintain two independent copies of the OpenAPI definition.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
