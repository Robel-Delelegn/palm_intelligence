# In-app notifications — Module 6

**Working:** the header bell shows the unread count and opens a keyboard-accessible notification dialog. Recent and unread views show up to 200 records, timestamps and persistent read state.

## Purpose and connection

Farmers should not have to inspect every palm to discover a request or finding. Module 6 stores updates from the investigation workflow. `notification-center.tsx` reads those records through the shared care state and marks an update read before opening its saved case destination (or the conversation for a reply). A failure leaves the update available to retry.

The unread view queries the backend separately so older unread updates remain accessible beyond the recent list. Changing farms closes the dialog and discards obsolete requests. The farm's cases and notification count refresh every 20 seconds while the page is visible and when the window regains focus.

## Remaining work

Email, SMS and device push are separate delivery channels. User-specific recipients need the shared authentication layer. For very large histories, add backend pagination beyond the current 200-record limit.

Verify request/finding updates, read state after reload, wrong/unavailable destinations, keyboard focus and mobile layout. [Setup and checks](../../../docs/development.md)
