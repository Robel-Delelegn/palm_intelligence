# Screening interface

**Status:** working. Shows inspection priorities, filters the farm map and presents saved rule explanations.

## Why this feature exists

The farmer needs to know where to start inspecting. This feature turns backend screening results into a navigable queue while preserving the reason for each priority.

## What to build next

- Link flagged palms to saved investigations when the Module 5 integration exists.
- Show when a flag is waiting for case creation instead of pretending a case already exists.
- Keep priorities and counts consistent after registration edits, recalculation and screening refreshes.

## How it connects

[use-screening.ts](use-screening.ts) obtains saved results and starts screening through the API client; backend Module 4 evaluates rules. [screening-ui.tsx](screening-ui.tsx) presents the queue and filter state used by the farm workspace. Selecting an item opens the corresponding palm; future case links come from Module 5.

**Completion:** a priority selects the correct palm/case, stale results are not presented as current, and insufficient-data states remain distinct. Preserve the experimental provenance of the current RGB rules.

[Setup and checks](../../../docs/development.md)
