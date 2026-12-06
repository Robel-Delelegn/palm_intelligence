# Shared interface components

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Hold presentation components reused by multiple frontend features.

## What will be built here

- Shared panels, forms, empty states, loading states and layout components.
- Accessible components with behavior supplied through explicit props.

## First implementation step

Extract a component here only when multiple features need the same behavior; keep domain-specific components in their feature.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.

## Subfolders

- [ui](ui/README.md)
