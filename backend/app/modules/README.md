# Six domain modules

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Give each workstream a clear owner, public boundary and local test suite.

## What will be built here

- Module-owned schemas, services, repositories and API handlers.
- Domain-specific extensions for satellite adapters, screening profiles, agent tools and media processing.
- Integration through public services/contracts and events, with replaceable dependencies in tests.

## First implementation step

Assign owners and agree on each module’s input/output examples before implementation.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.

## Subfolders

- [farm_registration](farm_registration/README.md)
- [farmer_interaction](farmer_interaction/README.md)
- [health_screening](health_screening/README.md)
- [investigation_agent](investigation_agent/README.md)
- [satellite_processing](satellite_processing/README.md)
- [spectral_analysis](spectral_analysis/README.md)
