# Farmer Interaction Backend: module tests

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Allow this module’s owner to verify behavior without running the whole platform.

## What will be built here

- Evidence attached to the correct palm, case and request.
- Upload failures, malformed media, duplicate events and notification read status.
- Frame extraction and persistent conversation behavior.
- Use mock agent requests, synthetic media and local storage. The frontend can use the same example payloads before these endpoints are ready.

## First implementation step

Write behavior-focused tests alongside the first implementation and use shared contract examples at the boundary.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
