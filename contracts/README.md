# Shared contracts

## Why this folder exists

Independent modules must agree on what their records mean. Shared schemas and examples let a contributor build a producer, consumer or UI without guessing field names or waiting for the neighboring implementation.

## Existing contracts

- [OpenAPI](http/openapi.json): implemented registration, analysis, screening, investigation and farmer-interaction HTTP operations.
- [Farm fixture](examples/synthetic-farm.json), [location fixture](examples/provided-location-demo.json) and [import schema](examples/farm-import.schema.json): shared registration examples.
- [Imagery manifest](examples/imagery-manifest.template.json) and [schema](examples/imagery-import.schema.json): acquisition metadata for Module 2; template values require verified delivery information.
- [Screening schema](examples/screening-profile.schema.json) and [RGB profile](examples/rgb-screening-profile.json): Module 4 rules; the RGB thresholds are experimental.
- [Flag event](events/palm-flagged.schema.json): Module 4’s saved handoff record, with source observation, profile, evidence and experimental provenance.
- [Investigation case](events/investigation-case.schema.json), [example](examples/investigation-case.example.json) and [evidence submission](events/evidence-submission.schema.json): Module 5’s case, its requests and findings, and the evidence it accepts.
- [Farmer submission](events/farmer-submission.schema.json), [conversation message](events/conversation-message.schema.json) and [notification](events/notification.schema.json): Module 6’s saved evidence (with media metadata and delivery status), case messages and in-app notifications.

## What to add next

The case, evidence, message and notification contracts above have runtime producers and tests. Their field and route names are still proposals that frontend contributors should confirm while building the views. Add small example payloads for the Module 6 records when the first view consumes them.

Create small synthetic examples so each side can test independently. Distinguish unknown dates and insufficient data from valid values, and preserve experimental provenance across boundaries.

Generate HTTP schemas from runtime models and regenerate frontend types when they change. A contract is ready when its producer and consumer accept the same example and handle invalid or repeated input consistently. [Generation commands](../docs/development.md) stay in the development guide.
