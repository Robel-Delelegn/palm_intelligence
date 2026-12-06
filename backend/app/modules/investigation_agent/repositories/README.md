# Agentic AI Investigation: persistence

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Persist and query records owned by this module.

## What will be built here

- Investigations, evidence-request definitions, hypotheses, recommendations, follow-ups and tool execution logs.
- Repository interfaces plus database adapters and test doubles.
- Use shared database infrastructure; access other modules through their public operations instead of querying their tables.

## First implementation step

Define the minimum persistence operations and add a module-named migration when the first workflow needs them.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
