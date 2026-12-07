# Module 6 — Farmer Interaction Backend

**Status:** not implemented. The existing farmer app already provides registration, map, measurements and screening. This module adds evidence, messages and in-app notifications to that same application.

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md) · [Frontend tasks](../../../../frontend/features/README.md)

## Ownership and integration

Owns evidence/media records, upload processing, conversation messages, notifications and delivery/read status. Module 5 owns cases, evidence-request definitions and conclusions. Store/reference its request ID; do not create a competing request definition. Shared storage owns byte storage; this module owns what those bytes mean and which case/request they belong to.

Inputs are Module 5 requests/replies and farmer submissions. Outputs are durable evidence/messages, case-linked notifications and events that resume Module 5. No upload endpoint, storage adapter, message API or notification service exists yet. Define contracts with the investigation and evidence UI contributors before implementing both sides independently.

## Photo evidence upload and retrieval · suggested starting point

- [ ] Agree on a request reader with the investigation contributor and a shared request/submission fixture with the evidence UI contributor. Use a fake reader until Module 5 is ready.
- [ ] Define evidence/submission models under `schemas/`: UUIDs for evidence/farm/palm/case/request, storage reference, media type, byte size, capture/observation time (nullable), submission time and provenance.
- [ ] Define a replaceable storage interface with the shared storage owner. Use a temporary/local adapter first; callers supply bytes, not arbitrary server file paths.
- [ ] Implement photograph validation with explicit accepted formats and a configured size limit. Verify decodable image content, not only filename/MIME headers; return useful rejection reasons.
- [ ] Verify that the case, request and palm belong to the same farm through public readers. Use the agreed actor/farm access interface for shared deployment; the current local app has no authentication.
- [ ] Save upload metadata and an evidence-submitted outbox record safely. Specify cleanup/retry behavior when storage succeeds but the database fails. Preserve a stable client submission ID to make retries safe.
- [ ] Provide evidence list/read operations and controlled media retrieval for the correct case. Do not return arbitrary filesystem paths.
- [ ] Coordinate the completed-submission event with the investigation and event-delivery contributors; persist before dispatch and let the investigation decide whether the requested evidence is sufficient.

**Done when:** a fixture request accepts a valid photo, it remains viewable after restart, retrying the same submission creates no duplicate record/event, invalid/wrong-case uploads are rejected, and the event can resume the intended case. Storage-only success is not the end-to-end milestone.

## Case conversation · can start after shared IDs/contracts

- [ ] Define list/send-message operations scoped to a case; use a stable client message ID for retry deduplication.
- [ ] Store text, server-assigned sender role, timestamps and authorized evidence references. A browser must not be able to impersonate an assistant/system message.
- [ ] Persist farmer messages before enqueueing investigation work. Store Module 5 replies through an internal service contract; do not put model calls in the messaging controller.
- [ ] Agree with the conversation UI contributor on ordering/pagination, pending/failed sends and how to retrieve replies after reload.

**Done when:** a restarted app retains ordered history; duplicate sends do not create duplicate messages or agent jobs; an unavailable agent leaves a saved, clearly pending request rather than a fabricated reply.

## In-app requests and notifications

- [ ] Consume evidence-request/reply/follow-up events through the shared dispatcher and deduplicate by source event and recipient.
- [ ] Store unread/read state and the farm/palm/case/request destination.
- [ ] Provide list/read-state operations and route the farmer to the requested action through the notification UI.
- [ ] Test stale/deleted destinations and retries without accidentally notifying another farm.

**Done when:** one evidence request produces one persistent in-app item, opening it reaches the correct case, and read status survives reload. Email, SMS and push delivery are later integrations, not part of this first task.

## Proposed boundary — agree before coding

These are proposed fields/operations, not existing endpoints.

| Contract            | Minimum agreed content                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Request reference   | `request_id`, `case_id`, `palm_id`, `farm_id`; instructions/types read from Module 5                                       |
| Evidence submission | stable submission ID, request/case identity, photo bytes, nullable capture time, optional farmer observation               |
| Stored evidence     | evidence UUID, identity links, storage reference, media metadata, capture time and server submission time                  |
| Evidence event      | event ID/type/version/time, case/palm/request/evidence references; experimental context remains available through the case |
| Message             | message UUID, case ID, client retry ID, server-controlled sender, text/evidence references, timestamp                      |
| Notification        | notification UUID, recipient/farm/case/request destination, kind, created/read times, source event ID                      |

Agree on upload versus metadata submission and case completion semantics with the evidence UI and investigation contributors. Evidence may arrive in several submissions; do not assume the first photo completes the request. New HTTP routes require matching allowlists in the Next.js proxy and generated types, coordinated with the frontend owner.

## Where to implement

| Folder                                   | Work                                                   |
| ---------------------------------------- | ------------------------------------------------------ |
| [schemas](schemas/README.md)             | Validated evidence, message and notification contracts |
| [services](services/README.md)           | Public submission/query operations and identity checks |
| [repositories](repositories/README.md)   | Owned metadata/history/notification persistence        |
| [media](media/README.md)                 | Photo validation/metadata; video processing later      |
| [notifications](notifications/README.md) | Event-to-notification mapping and read state           |
| [api](api/README.md)                     | Thin HTTP operations using those services              |

Use [shared storage](../../storage/README.md) and [event delivery](../../events/README.md) through agreed interfaces. Do not read Module 5's private tables or implement a second case engine.

## Independent development and verification

Use a fake case/request reader, tiny synthetic image files, a temporary storage directory and temporary database. Photo evidence work does not need real imagery, an AI account or the real Module 5 implementation. UI contributors use the same fixture contracts via mock API adapters.

Create `backend/tests/test_farmer_interaction.py` for the first slice; this proposed file does not exist yet. Once added, run from `backend/`:

```sh
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_farmer_interaction.py
```

Cover malformed/oversized uploads, missing or wrong-case requests, duplicate submissions, storage/database rollback, unknown capture dates, restart persistence, scoped retrieval and notification/message idempotency. Run the existing baseline and full checks from the contributor guide before handoff. Document actual routes and data limits when implemented.

## Defer until the photo loop works

Video upload/frame extraction, viewpoint browsing, voice input and external notification channels. Video work must preserve original references and timestamp/viewpoint uncertainty. It is not needed to complete photo submission or the first investigation demonstration.
