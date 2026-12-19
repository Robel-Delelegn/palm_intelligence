# Farms and map

**Status:** working. Farmers register a boundary, mark individual palm crowns or review AI suggestions from licensed imagery, save edits and reopen the stored farm.

## Why this feature exists

The map defines which farm and palms the system monitors. It gives the farmer a geographic way to locate a priority and ensures later measurements refer to trees they actually marked.

## What to build next

- Improve marker/label behavior and performance for dense farms.
- Refine registration and editing through farmer usability tests.
- Integrate farm access/account selection when backend ownership exists.

## How it connects

Use **Mark palms** to draw crowns manually. To combine this with assisted marking, open **Find palms from an image**, choose Roboflow or the configured OpenAI model, select a compatible imported scene or upload an RGB GeoTIFF, and confirm permission to send tiles to the selected provider. The dropdown shows the OpenAI model ID configured on the backend. You can switch providers on the same image to compare suggestions before accepting them. Review individual crowns or accept those visible on the map. Dismiss the rest before saving. [Detector setup and limits](../../../backend/app/modules/farm_registration/README.md#assisted-registration).

The feature sends registration data and revision-checked edits through the [API client](../../lib/api/client.ts) to Module 1. Saved IDs and GeoJSON drive the normal map. The current farm/palm selection connects the map to [palm details](../palms/README.md); Module 4 results drive screening colors and filters. Geometry edits make previous measurements stale.

Farm Explorer normally uses MapLibre. If its graphics renderer cannot start, [compatibility-farm-map.tsx](compatibility-farm-map.tsx) displays the same satellite tiles, saved boundary and palms using Leaflet without WebGL. Keep selection, filters, crown radii and map controls consistent in both renderers. Registration and editing still use MapLibre.

Start with [farm-workspace.tsx](farm-workspace.tsx), [farm-map.tsx](farm-map.tsx) and [farm-registration.tsx](farm-registration.tsx). Keep geographic validation and persistence in the backend.

**Completion:** saved IDs, coordinates and individual radii survive reload; editing and selection remain usable on desktop, mobile and keyboard. Dense layouts must not obscure the palm the farmer is trying to inspect.

[Setup and checks](../../../docs/development.md)
