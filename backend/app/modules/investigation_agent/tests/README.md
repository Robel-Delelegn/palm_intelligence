# Agentic AI Investigation: module tests

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Allow this module’s owner to verify behavior without running the whole platform.

## What will be built here

- Create/pause/resume behavior and correct palm/case context.
- Duplicate triggers, invalid tool arguments and missing evidence.
- Unsupported diagnoses, temporal mismatches, normal-looking photos and documented false-alarm scenarios.
- Use fixture screening records, a fake model/tool adapter and sample evidence. Add real model calls only after the workflow is testable.

## First implementation step

Write behavior-focused tests alongside the first implementation and use shared contract examples at the boundary.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
