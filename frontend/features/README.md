# Farmer-facing features

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Divide the interface into areas teammates can implement independently.

## What will be built here

- Feature-local components, view models, API bindings and behavior tests.
- Composition through routes and shared components instead of importing another feature’s private internals.

## First implementation step

Assign ownership of the features and agree on shared palm, farm and investigation identifiers.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.

## Subfolders

- [conversation](conversation/README.md)
- [dashboard](dashboard/README.md)
- [evidence](evidence/README.md)
- [farms](farms/README.md)
- [investigations](investigations/README.md)
- [notifications](notifications/README.md)
- [palms](palms/README.md)
