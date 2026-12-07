# UI4 — In-app farmer notifications

**Status:** not implemented. Work with the F3 owner; email/SMS/push is outside this task.

[Team task board](../../../docs/contributing/README.md) · [Frontend setup/checks](../../README.md) · [Module 6 / F3](../../../backend/app/modules/farmer_interaction/README.md)

## First deliverable

A farmer sees an unread evidence request, opens the correct palm/case/request, and retains the read state after reload.

## Implementation checklist

- [ ] Agree on the notification record, list/read-state operations, ordering and recipient/farm scope with F3.
- [ ] Build an in-app list, unread count, timestamp and clear requested action.
- [ ] Route by explicit identifiers to UI1/UI2. Do not infer the case from whichever palm happens to be selected.
- [ ] Persist read/unread changes through the API; reconcile failures without silently losing the item.
- [ ] Handle no notifications, loading, fetch failure, duplicate delivery and stale destinations.
- [ ] Coordinate the entry point in the existing navigation; keep it accessible on desktop and mobile.

## Independent development and acceptance

Use an agreed fixture adapter with unread/read, duplicate and missing-destination records until the backend exists. Development fixtures must not become normal-app alerts when the API is down.

Done when the real request appears once, its action opens the correct case, read status survives reload, and a failed update offers recovery. Check keyboard navigation, readable timestamps and phone layout. Run frontend typecheck, formatting and build, plus focused API/behavior checks. Document actual endpoints and integration status before handoff.
