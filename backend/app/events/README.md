# Jobs and event dispatch

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Connect modules through durable jobs and structured events.

## What will be built here

- A database-backed queue/dispatcher, handler registration, retries and execution status.
- Idempotency keys and durable event creation alongside saved results.
- Resumption of investigations when evidence or a follow-up event arrives.

## First implementation step

Implement one reliable palm.flagged-to-investigation handler, including safe retry behavior.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.
