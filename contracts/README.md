# Shared contracts

## Why this folder exists

Independent modules must agree on what their records mean. Shared schemas and examples let a contributor build a producer, consumer or UI without guessing field names or waiting for the neighboring implementation.

## Existing contracts

- [OpenAPI](http/openapi.json): implemented registration, analysis and screening HTTP operations.
- [Farm fixture](examples/synthetic-farm.json), [location fixture](examples/provided-location-demo.json) and [import schema](examples/farm-import.schema.json): shared registration examples.
- [Imagery manifest](examples/imagery-manifest.template.json) and [schema](examples/imagery-import.schema.json): acquisition metadata for Module 2; template values require verified delivery information.
- [Screening schema](examples/screening-profile.schema.json) and [RGB profile](examples/rgb-screening-profile.json): Module 4 rules; the RGB thresholds are experimental.
- [Flag event](events/palm-flagged.schema.json): Module 4’s saved handoff record, with source observation, profile, evidence and experimental provenance.

## What to add next and who uses it

These are proposed records, not existing endpoints. Agree on their fields and examples with both sides before integration.

| Contract                            | Producer → consumer                                   | Information to agree                                                                                                |
| ----------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Case and finding                    | Module 5 → investigation UI                           | Case/farm/palm identity, source flag/observation, status, requests, evidence references and next action.            |
| Evidence request                    | Module 5 → Module 6 and evidence UI                   | Request/case identity, instructions, requested evidence and request state.                                          |
| Saved evidence and submission event | Module 6 → Module 5 and evidence UI                   | Submission/event identity, case/request/palm references, media access, capture/submission times and retry behavior. |
| Conversation message                | Module 6 ↔ conversation UI; Module 5 supplies replies | Case identity, server-assigned sender, ordering, content/evidence references and retry identity.                    |
| Notification                        | Module 6 → notification UI                            | Recipient, source event, destination, kind and read state.                                                          |

Create small synthetic examples so each side can test independently. Distinguish unknown dates and insufficient data from valid values, and preserve experimental provenance across boundaries.

Generate HTTP schemas from runtime models and regenerate frontend types when they change. A contract is ready when its producer and consumer accept the same example and handle invalid or repeated input consistently. [Generation commands](../docs/development.md) stay in the development guide.
