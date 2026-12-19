# Screening interface

**Screen my palms** checks the saved readings for each crown before starting a screening. A new farm needs no separate calculation step.

## Why this feature exists

The farmer needs to know where to start inspecting. This feature turns backend screening results into a navigable queue while preserving the reason for each priority.

## What to build next

- Validate the inspection priorities against field observations and calibrated imagery.

## How it connects

[use-screening.ts](use-screening.ts) starts the same workflow from the farm and palm views. The [API client](../../lib/api/client.ts) requests an RGB calculation when readings are missing or a crown has changed. It preserves existing multispectral acquisitions. The public website samples satellite map pixels in the browser. The local application calculates readings on the server.

Module 4 evaluates the saved readings. [screening-ui.tsx](screening-ui.tsx) shows how many palms could be assessed and lists those with insufficient data separately. High-priority flags feed Palm Care.

**Completion:** a priority selects the correct palm/case, stale results are not presented as current, and insufficient-data states remain distinct. Preserve the experimental provenance of the current RGB rules.

[Setup and checks](../../../docs/development.md)
