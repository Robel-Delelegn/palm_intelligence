# Field evidence — Module 6

**Working:** photo, observation and unable-to-provide responses inside the investigation request, plus a persisted evidence gallery and delivery retries.

## Purpose and connection

A farmer's field evidence helps Module 5 continue a flagged palm's case. `evidence-form.tsx` receives the farm, case and exact open request from investigation detail. It uploads raw JPEG, PNG or WebP bytes through `/api/care`, then sends the returned media reference and note to Module 6's submission endpoint. Uploading alone never marks the request complete.

Files are limited to 15 MB in the browser and proxy; the backend verifies image contents and dimensions. The farmer can inspect or replace the selected photo before sending. `Take photo` opens a camera view with capture and review; `Upload photo` keeps the file picker. Camera permission is requested only when opened, audio is never requested, and tracks stop when closed or captured. A native `capture="environment"` picker is also available for phones. Live camera requires HTTPS (or localhost); camera denial/unavailability leaves upload available. Photo capture time is left unknown rather than guessed from file timestamps.

A submission ID and its exact payload are retained for retries. `pending_delivery`, `delivered` and `rejected` are distinct; saved photos remain visible even if delivery is pending. Notes and pending submission payloads survive reload in this tab's session storage. Unsent file selections must be selected again after leaving the form or reloading. Confirmed evidence lives in backend storage, not browser storage.

Enter sends the response; Shift+Enter adds a line. `Record voice` uses the shared voice input to record up to 90 seconds and append an editable transcript. The farmer reviews it before sending. Microphone permission is requested only on click; cancellation/navigation stops recording. Failed transcription can be retried while the form stays open.

## Remaining work

Add resumable uploads or offline file storage if needed for field connectivity. Any future compression should preserve useful inspection detail. The backend storage interface can move from local files to object storage without changing this flow.

Verify invalid/oversized files, interrupted uploads, duplicate retries, saved image retrieval, observation-only responses and specialist escalation. [Setup and checks](../../../docs/development.md)
