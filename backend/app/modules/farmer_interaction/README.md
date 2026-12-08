# Module 6 — Farmer Interaction

**Status:** backend working. Photo evidence, delivery to the investigation, case conversations and in-app notifications are implemented and tested. The frontend views, the frontend proxy routes and Module 5 reading farmer messages remain to build.

## Why this module exists

An investigation cannot progress unless the farmer can receive a clear request and return useful evidence. This module makes that exchange reliable: photos and messages survive reloads, remain attached to the right palm, and reach the investigation once even when a connection fails.

## How it works

```
evidence request (Module 5)
   │  notification "evidence_requested"
   ▼
POST …/requests/{request_id}/photos   raw image bytes  → validated, stored, MediaRecord
POST …/cases/{case_id}/submissions    JSON + media_id  → saved with an outbox event
   │  after commit
   ▼
InvestigationService.submit_evidence  → case resumes → finding or a new request
   │  notification "finding_recorded" / "evidence_requested"
```

- **Photos are checked by content.** The declared type is ignored: the bytes must fully decode as JPEG, PNG or WebP, with at most 15 MB, 50 megapixels and 64 px per side ([photos.py](services/photos.py)). Truncated, renamed and oversized files are refused with a message the farmer can read.
- **Upload, then submit.** A photo is uploaded on its own, then referenced by `media_id` in a JSON submission. Large uploads stay out of the submission retry, and no multipart parser is needed. Re-uploading the same bytes for the same request returns the saved record (200 instead of 201).
- **Storage is replaceable.** [MediaStorage](adapters/storage.py) has `put/get/delete/keys`. `LocalMediaStorage` writes atomically under `PALM_MEDIA_DIRECTORY` (default `data/local/media`, ignored by Git). Each upload gets its own key (`<farm>/<media>.<ext>`), so cleaning up after a failure never deletes another record's file.
- **No half-saved uploads.** Bytes are written first, then the metadata row. If the row fails, the bytes are deleted. A crash between the two leaves an unreferenced file, which `palm clean-media` removes.
- **Safe handoff.** A submission and its `evidence.submitted` outbox event are saved in one transaction, then delivered after commit. A failed delivery stays `pending_delivery` with its attempt count and is retried by a retry of the same submission, `POST /v1/farms/{farm_id}/cases/sync`, `palm sync-cases` or the next screening run. A temporary save conflict in the case (`CaseBusy`) counts as a failed attempt, not a refusal, so the evidence is stored only once and the case continues when the retry succeeds. A permanent refusal is final (`rejected`, with its reason): an unknown case, a closed request, or a submission ID reused with different content or on another case.
- **Retry identity.** The app chooses `submission_id` and `message_id` and reuses them on retry. The same ID with the same content returns the saved record. The same ID with different content, or on another case, is a 409.
- **The investigation decides.** Upload success never completes a request. The submission is `delivered` once Module 5 accepts it, and Module 5 decides whether it is enough. Module 5 stores the photo as `media_reference: "media:<media_id>"`.
- **Conversation.** Farmer messages and investigator replies are saved per case with a server-assigned `sequence` and `sender_role`. A farmer message is saved with a `message.posted` outbox event before any investigation work is scheduled. Module 5 does not read messages yet, so those events wait in the outbox and are delivered once a `message_consumer` is wired (`deliver_pending` reports them as `waiting`). Replies come from Module 5 in-process through `InteractionService.post_reply`; there is no HTTP route for replies.
- **Notifications.** These are built from case state: one `evidence_requested` per open request, one `finding_recorded` per finding, and one `investigator_reply` per reply. Each carries a `source_key`, so syncing again never notifies twice. Read state is kept, and marking an item read twice keeps the first read time. The recipient is the farm's farmer until user accounts exist. Notifications are created when flags are delivered, after each evidence delivery, and with each reply.
- **Dates stay separate.** Photo `uploaded_at`, evidence `captured_at` (optional, needs a time zone, refused if in the future) and server `submitted_at` are stored separately.

## API

All routes are farm-scoped (`/v1/farms/{farm_id}/…`) so a future farm-access check can guard them in one place. A case of another farm answers 404.

| Route                                                 | Purpose                                                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `POST …/cases/{case_id}/requests/{request_id}/photos` | Raw body, `Content-Type: image/jpeg\|png\|webp`. 201 new, 200 same photo again, 413 too large, 422 invalid or closed request |
| `GET …/media/{media_id}`                              | Photo bytes (`nosniff`, private cache)                                                                                       |
| `POST …/cases/{case_id}/submissions`                  | `{submission_id, request_id, kind, media_id?, note?, captured_at?}`; returns the saved record with its delivery status       |
| `GET …/cases/{case_id}/submissions`                   | Saved evidence with media metadata, oldest first                                                                             |
| `GET …/cases/{case_id}/messages?after=&limit=`        | Conversation in `sequence` order; `after` fetches only newer messages                                                        |
| `POST …/cases/{case_id}/messages`                     | `{message_id, body}`; the sender is always `farmer`                                                                          |
| `GET …/notifications?unread_only=&limit=`             | `{items, unread_count}`, newest first                                                                                        |
| `POST …/notifications/{notification_id}/read`         | Mark read (idempotent)                                                                                                       |

Errors: 404 for an unknown farm, case, photo or notification; 409 for a reused ID; 413 for an oversized photo; 422 for evidence that does not fit an open request. CLI: `palm init-db` creates the `interaction_*` tables, `palm sync-cases` also retries pending deliveries and notifications, and `palm clean-media` removes unreferenced files.

Contracts: [submission](../../../../contracts/events/farmer-submission.schema.json), [message](../../../../contracts/events/conversation-message.schema.json), [notification](../../../../contracts/events/notification.schema.json), [OpenAPI](../../../../contracts/http/openapi.json).

## Code map

- [schemas/records.py](schemas/records.py): media, submission, message, notification and outbox contracts.
- [services/interaction.py](services/interaction.py): `InteractionService` and the `CaseGateway` port it needs from Module 5.
- [services/photos.py](services/photos.py): photo validation and limits.
- [adapters/storage.py](adapters/storage.py): `LocalMediaStorage` and `MemoryMediaStorage`.
- [repositories/sql.py](repositories/sql.py): tables `interaction_media`, `interaction_submissions`, `interaction_messages`, `interaction_notifications` and `interaction_outbox`.
- [api/routes.py](api/routes.py): HTTP routes.
- [../../interaction.py](../../interaction.py): `InvestigationGateway`, which adapts Module 5 and turns its refusals into `DeliveryRejected`, and `sync_farm`, which delivers flags, then pending evidence, then notifications.

## How it connects

| Source or consumer                  | Shared information and responsibility                                                                                                               |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module 5 → interaction              | Open `EvidenceRequest`s and findings (read through the gateway) and replies (`post_reply`). Request definitions and conclusions stay with Module 5. |
| Frontend → interaction              | Photo bytes, submissions, messages and read-state updates, all with farm/case/request references.                                                   |
| Interaction → frontend              | Saved media, submission status, message history and notifications with a destination (`farm`, `palm`, `case`, optional `request` or `message`).     |
| Interaction → Module 5              | `EvidenceSubmission` with the app's `submission_id` and `media:<media_id>`, delivered from the outbox after commit.                                 |
| Shared infrastructure ↔ interaction | Byte storage, the database, and the future authenticated actor and farm-access check.                                                               |

## What remains

1. **Frontend.** Build the [evidence](../../../../frontend/features/evidence/README.md), [conversation](../../../../frontend/features/conversation/README.md) and [notification](../../../../frontend/features/notifications/README.md) views. The same-origin proxy (`frontend/app/api/farms/[[...path]]/route.ts`) still allowlists only registration, analysis and screening. It needs the new routes, including a binary pass-through for photo upload and download.
2. **Module 5 reading messages.** Wire a `message_consumer` when the model-backed investigator can use farmer messages. Waiting `message.posted` events are then delivered.
3. **Authentication and farm access.** Routes trust the farm in the path. Add the shared actor/farm check once it exists, and turn `recipient` into a user.
4. **Durable background delivery.** Delivery runs inside the request, and pending events are retried at sync points. A shared job runner could drain `interaction_outbox` instead.
5. **Later channels.** Video, voice, and email/SMS/push notifications. Consider whether to strip photo EXIF location before sharing photos beyond the farm, because it may also be useful evidence.

## Verify

From `backend/`: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_farmer_interaction.py`. The tests cover photo validation, atomic storage, the full request → upload → submission → resumed case flow, retries and conflicts, wrong-case and closed requests, failed and refused delivery, metadata-write failure cleanup, orphan cleanup, conversation order and roles, and notification read state. They also run the flow over HTTP from a real screening flag, across a restart.

[Module 5](../investigation_agent/README.md) · [Setup and checks](../../../../docs/development.md)
