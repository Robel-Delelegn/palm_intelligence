# Palm Health Screening: implementation

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Turn indicators into explainable inspection priorities using configurable, versioned rules.

## What will be built here

- Evaluate quality before applying any inspection rule.
- Implement configurable experimental rules and explicit threshold-boundary behavior.
- Persist the profile version and rule evidence with each result.
- Publish palm.flagged for qualifying results without duplicate side effects.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
