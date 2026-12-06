# Module 6 — Farmer Interaction Backend

**Status:** planned module; this scaffold does not implement its behavior.

## Purpose

Deliver notifications and collect field evidence/messages for the farmer web application.

## Ownership

Evidence/media metadata, upload processing, message history, notification records and delivery status.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- Agent evidence requests, replies and follow-up events.
- Authorized farmer photo/video uploads, observations and messages.

## Outputs

- Evidence records, selected video frames, conversation history and in-app notification records.
- Evidence/message events that resume the appropriate investigation.

## Implementation sequence

1. Implement in-app alerts that link to a specific palm, case and requested action.
2. Validate and store media through the shared storage adapter.
3. Extract representative video frames and preserve relative viewpoints.
4. Record capture/observation time separately from submission time, including unknown dates.
5. Persist messages and emit evidence/message events for Module 5.

## Work independently

Use mock agent requests, synthetic media and local storage. The frontend can use the same example payloads before these endpoints are ready.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Evidence attached to the correct palm, case and request.
- Upload failures, malformed media, duplicate events and notification read status.
- Frame extraction and persistent conversation behavior.

## Completion criteria

A farmer receives a case-linked request, submits evidence, views it and triggers resumption of the same investigation.

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [api](api/README.md)
- [media](media/README.md)
- [notifications](notifications/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
