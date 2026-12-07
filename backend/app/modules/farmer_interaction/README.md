# Module 6 — Farmer Interaction

**Status:** to build. The farmer map already exists; this backend adds evidence, messages and notifications to that same application. No interaction endpoints or storage adapters are implemented yet.

## Why this module exists

An investigation cannot progress unless the farmer can receive a clear request and return useful evidence. This module makes that exchange reliable: photos and messages survive reloads, remain attached to the right palm, and reach the investigation once even when a connection fails.

## What to build

1. **Photo evidence:** accept photos and observations for an existing case/request. Validate image content and configured size/format limits; verify that farm, palm, case and request match.
2. **Storage and retrieval:** save bytes through a replaceable storage adapter and store metadata, references and capture/submission dates. Provide controlled retrieval; define cleanup when storage or database writes fail.
3. **Investigation handoff:** persist evidence and a pending submission event before dispatch. A stable submission identity makes retries safe. Module 5 decides whether the evidence satisfies its request.
4. **Conversation:** save case-scoped farmer messages and investigator replies with server-assigned sender roles, ordering and retry identity. Persist a farmer message before scheduling investigation work.
5. **In-app notifications:** turn requests, replies or follow-ups into saved items with read state and an explicit case/request destination. Prevent duplicate delivery.

Start with photographs and text. Video, voice and external email/SMS/push channels can follow the complete photo workflow.

## How it connects

| Source or consumer                  | Shared information and responsibility                                                                                               |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Module 5 → interaction              | Proposed evidence-request IDs/instructions, replies and follow-ups. The request definition and conclusion remain owned by Module 5. |
| Frontend → interaction              | Photo bytes, observations, messages, read-state updates and the relevant farm/palm/case/request references.                         |
| Interaction → frontend              | Saved evidence/media access, message history, notifications and upload/validation results.                                          |
| Interaction → Module 5              | Proposed evidence/message events with stable IDs and references to committed records, so the correct case can resume.               |
| Shared infrastructure ↔ interaction | Byte storage, database transactions, durable delivery and the future authenticated actor/farm-access interface.                     |

Agree on these proposed contracts with Module 5 and the frontend before connecting implementations. Evidence records need identity links, storage/media metadata, nullable capture time and server submission time. Notifications need a recipient, destination and read state. Public routes and event names are still to be agreed.

## Where to start and what proves it works

Add schemas, services, persistence, media validation and HTTP routes here as needed. Start with a fake case/request reader, synthetic photos and temporary storage/database; the real investigator is not a prerequisite. Coordinate generated types and proxy routes with the frontend.

The first complete result is: **existing photo request → valid upload → saved evidence → reload/retrieval → event resumes the same case**. Repeating the submission must not create a second record/event. Test invalid files, wrong-case requests and partial failure. Then verify conversation history and notification read state survive restart. Put tests in `backend/tests/`.

[Photo UI](../../../../frontend/features/evidence/README.md) · [Conversation UI](../../../../frontend/features/conversation/README.md) · [Notification UI](../../../../frontend/features/notifications/README.md) · [Setup and checks](../../../../docs/development.md)
