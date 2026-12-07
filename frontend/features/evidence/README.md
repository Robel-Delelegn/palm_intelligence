# Photo evidence submission

**Status:** not implemented. Start with photos and text observations; video/viewpoint processing is later work.

[Contributor guide](../../../docs/contributing/README.md) · [Frontend setup/checks](../../README.md) · [Farmer interaction backend](../../../backend/app/modules/farmer_interaction/README.md)

## First deliverable

The farmer follows an evidence request for a named palm, selects useful photos, submits them, and sees the backend-confirmed saved evidence after reload.

## Implementation checklist

- [ ] Agree with the farmer interaction and investigation contributors on request instructions, accepted formats/size limits, submission identity, response and partial/multiple submission behavior.
- [ ] Show the palm and request context before file selection. Offer file selection and a supported mobile photo-capture option with a fallback.
- [ ] Let the farmer review/remove selected photos and add an observation. Allow unknown capture time; keep it distinct from server submission time.
- [ ] Represent selecting, uploading, saved and failed states. Preserve the retry identity so retrying does not create duplicate evidence.
- [ ] Treat client format/size checks as helpful feedback; show authoritative server rejections clearly.
- [ ] Display a saved evidence gallery from returned records. Do not declare upload success or case completion before the appropriate backend response.
- [ ] Handle permission denial, invalid files, interruption and duplicate taps. If a reload loses unsent file selections, explain that re-selection is needed rather than pretending they persisted.
- [ ] Provide a return path to the same investigation and show whether more requested evidence is still outstanding.

## Independent development

Use tiny synthetic image files and an agreed mock API adapter with success, rejection and interrupted-upload responses. No real farmer media, AI provider or satellite purchase is needed. Backend APIs and a storage service are not implemented yet.

Keep local selection/progress state in this feature. Stored evidence and request completion come from the backend. Coordinate generated types and new upload proxy routes with the farmer interaction contributor; do not expose server filesystem paths or upload credentials. Keep fixture data confined to development/tests.

## Acceptance and handoff

Demonstrate a valid photo, an invalid/oversized photo, a failed upload and retry on desktop and a phone-sized viewport. Buttons and file controls must be keyboard accessible. Real integration is complete when a saved photo reappears after reload under the correct farm/palm/case/request and retry creates only one record/event.

Run `npm run typecheck`, `npm run format:check` and `npm run build` from `frontend/`, plus appropriate API/behavior checks from the contributor guide. Document actual supported formats, limits and retry behavior in the PR. Do not bundle video extraction, live streaming or 3D reconstruction into the initial photo submission feature.
