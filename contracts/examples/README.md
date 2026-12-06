# Shared example payloads

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Provide safe fixtures for consumers while producer modules are being built.

## What will be built here

- Small, explicitly synthetic JSON examples for each contract.
- Normal, warning, high-priority, insufficient-data and failure cases.
- Examples with historical acquisition dates, unknown evidence capture dates and uncertain investigation outcomes.

## First implementation step

Create one internally consistent synthetic farm/palm/case chain, then use it in backend contract tests and frontend mocks.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
