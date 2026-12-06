# Persistent investigation workflow

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Define case transitions and event-triggered agent execution.

## What will be built here

- Created, analyzing, awaiting-farmer, evaluating, specialist, recommendation and resolution transitions.
- Bounded execution, retries, idempotency and resume behavior.
- Version/concurrency checks to prevent competing updates to one case.

## First implementation step

Implement created → analyzing → awaiting_farmer → evidence_received → evaluating with a fake model adapter.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
