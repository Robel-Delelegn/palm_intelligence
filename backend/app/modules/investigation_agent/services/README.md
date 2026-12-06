# Agentic AI Investigation: implementation

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Manage an evidence-based investigation from the initial screening alert through recommendations and follow-up.

## What will be built here

- Create one case for a qualifying screening event and retrieve its data through public module interfaces.
- Implement validated backend tools and a persistent investigation state machine.
- Connect a multimodal model and curated retrieval through replaceable adapters.
- Save and stop while awaiting evidence; resume on relevant events.
- Support inconclusive outcomes, documented dismissal, specialist escalation and follow-up.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
