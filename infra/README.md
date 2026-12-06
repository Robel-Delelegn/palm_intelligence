# Infrastructure configuration

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Keep environment setup separate from domain code.

## What will be built here

- Local database/storage configuration and later hosting manifests.
- Environment variable documentation, excluding real credentials.

## First implementation step

Choose local infrastructure for the first vertical slice before committing to production vendors.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [deployment](deployment/README.md)
- [local](local/README.md)
