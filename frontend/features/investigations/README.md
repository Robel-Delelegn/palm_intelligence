# Investigation detail

**Status:** not implemented. Build this feature independently of the Module 5 backend by agreeing on fixtures and a replaceable API reader.

[Contributor guide](../../../docs/contributing/README.md) · [Frontend setup/checks](../../README.md) · [Investigation backend](../../../backend/app/modules/investigation_agent/README.md)

## First deliverable

A farmer opens a case from a palm, understands why it was opened, sees the outstanding evidence request and can continue to photo submission. The screen remains anchored to the correct farm, palm and case.

## Implementation checklist

- [ ] Agree with the investigation backend contributor on the case/request response and a shared synthetic example. The API does not exist yet; do not invent separate permanent field names.
- [ ] Build case identity, current state, screening reason/provenance and a clear next action.
- [ ] Separate measured observations, farmer reports, hypotheses, missing evidence and supported findings.
- [ ] Show awaiting-farmer, evaluating, recommendation-ready, inconclusive and specialist-needed states using the final agreed backend enum.
- [ ] Link an outstanding request to photo submission with explicit case/request/palm IDs; link case history to the conversation view when available.
- [ ] Handle loading, no case yet, failed reads, removed/stale context and retry without showing a fake case.
- [ ] Coordinate navigation with the existing palm inspector. A priority flag is not already a case: link only when a case exists, or use an agreed creation operation once implemented.

## Inputs and file boundaries

Start inside this feature folder with small components and an injected case reader. Use shared example data for development and the generated backend types once exported. Coordinate changes to `app/`, `lib/api/`, the API proxy and `features/palms/palm-panel.tsx` with their owners. Do not embed model calls or recreate the screening engine in the browser.

The UI should preserve acquisition/capture/submission dates, unknown dates and experimental provenance supplied by the backend. It must not turn a model hypothesis into a confirmed diagnosis through wording or styling.

## Acceptance and handoff

A case can be opened from its palm and reopened by its agreed navigation target. Its outstanding request reaches the correct evidence flow. All supported states, long text, empty evidence and failed reads work on desktop and phone widths. Keyboard focus and back navigation are predictable.

Before the backend exists, demonstrate these states with the agreed mock adapter and state explicitly that persistence is unverified. Completion of integration requires reopening the real saved case after reload. Run `npm run typecheck`, `npm run format:check` and `npm run build` from `frontend/`; follow the contributor guide for regression checks. Include the fixture, actual route/API contract and a short demonstration in the PR.
