# Case conversation

**Status:** not implemented. Work with the farmer interaction contributor on one shared message contract.

[Contributor guide](../../../docs/contributing/README.md) · [Frontend setup/checks](../../README.md) · [Farmer interaction backend](../../../backend/app/modules/farmer_interaction/README.md)

## First deliverable

A persistent conversation for one investigation, with distinguishable farmer messages, agent replies and structured evidence requests. The farmer can send text, recover from a failed send, and reopen the saved history.

## Implementation checklist

- [ ] Agree on message ordering/pagination, client retry ID, server-assigned sender roles and evidence references.
- [ ] Build history, a text composer and clear pending/failed/saved send states.
- [ ] Keep the active farm/palm/case visible. Preserve draft context when navigating; never send a draft to a newly selected case by mistake.
- [ ] Render evidence requests as actionable links to photo submission and findings as links to investigation detail.
- [ ] Reconcile any optimistic message with its server record; retries and reloads must not duplicate it.
- [ ] Handle an agent that is awaiting evidence, delayed or unavailable. A loading indicator is not an invented assistant response.
- [ ] Use safe text rendering for user/model content and maintain usable scrolling, focus and a keyboard-accessible composer.

## Independent development and scope

Start with a typed mock history/send adapter and shared synthetic messages; no live model is needed. Model execution belongs to Module 5 and message persistence to Module 6. No real message endpoints exist yet. Coordinate a simple refresh/polling contract before adding streaming or a new realtime transport.

Keep English copy clear and layouts ready for future localization. Arabic/RTL and voice input may be separate tasks; do not claim they work without implementation and testing.

## Acceptance and handoff

With the real API, sending then reloading preserves one correctly attributed message in the same case. Test delayed/failed sends, duplicates, empty text, long messages, different case IDs and keyboard navigation at phone and desktop widths. Use mocks first and record remaining integration dependencies.

Run `npm run typecheck`, `npm run format:check` and `npm run build` from `frontend/`; add meaningful behavior/API checks for send/retry ordering. Document the actual API and whether reply delivery uses polling, refresh or another agreed mechanism.
