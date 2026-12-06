# Farmer Interaction Backend: implementation

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Deliver notifications and collect field evidence/messages for the farmer web application.

## What will be built here

- Implement in-app alerts that link to a specific palm, case and requested action.
- Validate and store media through the shared storage adapter.
- Extract representative video frames and preserve relative viewpoints.
- Record capture/observation time separately from submission time, including unknown dates.
- Persist messages and emit evidence/message events for Module 5.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
