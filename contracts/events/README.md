# Event contracts

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Define messages that connect scientific processing, investigations and farmer interaction.

## What will be built here

- Versioned event schemas with event ID, type, schema version, time, correlation ID and relevant entity IDs.
- satellite.acquisition_uploaded → palm.spectral_observation_created → palm.indices_calculated → palm.flagged.
- investigation.evidence_requested, investigation.evidence_submitted, investigation.recommendations_updated and investigation.followup_due.
- A message-submitted event to be agreed when conversation processing is implemented.
- Payloads use authorized object references rather than embedding large rasters or videos.

## First implementation step

Define palm.flagged and investigation.evidence_submitted first, including deduplication and retry semantics.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
