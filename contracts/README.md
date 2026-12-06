# Shared module contracts

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Give independently developed modules and the frontend a common, versioned integration agreement.

## What will be built here

- HTTP API definitions, event schemas and safe example payloads.
- Stable identifiers, acquisition/observation dates, provenance, quality states and consistent errors.
- OpenAPI generated from implemented API schemas; event schemas maintained here and checked against runtime validation.
- Changes coordinated with consumers, with compatibility checked in root tests/contracts.

## First implementation step

Agree on palm, acquisition, observation, screening result, investigation, evidence request and evidence payloads before building their producers and consumers.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [events](events/README.md)
- [examples](examples/README.md)
- [http](http/README.md)
