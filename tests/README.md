# Cross-system verification

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Verify that independently built modules work together.

## What will be built here

- Contract compatibility, real module integration and farmer-facing end-to-end behavior.
- Module-local tests remain with their modules; shared backend tests remain under backend/tests.

## First implementation step

Verify the flagged-palm → evidence-request → submission → resumed-case chain before extending the demo.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [contracts](contracts/README.md)
- [end_to_end](end_to_end/README.md)
- [integration](integration/README.md)
