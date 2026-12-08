# In-app notifications

**Status:** to build with [Module 6](../../../backend/app/modules/farmer_interaction/README.md). This is part of the existing farmer app. The backend provides `GET /v1/farms/{farm_id}/notifications` (`items`, `unread_count`) and `POST …/notifications/{notification_id}/read`. Each item has a `destination` (case, optional request or message). The proxy still needs these routes.

## Why this feature exists

A farmer should be able to find new evidence requests and investigation updates without opening every palm. Notifications direct attention to an action and keep track of what has been read.

## What to build

- An in-app list with unread count, timestamps and a clear requested action.
- Navigation to the relevant case or photo request using explicit record IDs.
- Persistent read state, plus loading, empty, failed-update and unavailable-destination states.

## How it connects

Module 5 produces requests, replies and follow-ups; Module 6 turns them into stored notification records. The UI lists those records and updates read state through Module 6. Clicking an item opens [investigation detail](../investigations/README.md) or [photo submission](../evidence/README.md) for its saved destination, regardless of the currently selected palm.

Use an agreed fixture adapter until the backend exists. Email, SMS and device push are later integrations.

**Completion:** a request appears once, opens the correct destination and retains read state after reload. A failed update can be retried without losing the item.

[Setup and checks](../../../docs/development.md)
