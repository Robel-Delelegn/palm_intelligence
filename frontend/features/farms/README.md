# Farms and map

**Status:** working. Farmers register a boundary, mark individual palm crowns or review AI suggestions from a licensed GeoTIFF, save edits and reopen the stored farm.

## Why this feature exists

The map defines which farm and palms the system monitors. It gives the farmer a geographic way to locate a priority and ensures later measurements refer to trees they actually marked.

## What to build next

- Improve marker/label behavior and performance for dense farms.
- Refine registration and editing through farmer usability tests.
- Integrate farm access/account selection when backend ownership exists.

## How it connects

In registration, upload a georeferenced 8-bit RGB GeoTIFF and confirm that it may be sent to Roboflow. Suggestions appear over a preview of that same image. Review each crown, adjust its radius, accept or reject it, and manually add anything missed. Suggestions are never saved automatically. The backend key belongs in `backend/.env`; no key or source image belongs in the frontend or repository. Detection needs a real permitted image and API key; the automated tests use a fake detector.

The feature sends registration data and revision-checked edits through the [API client](../../lib/api/client.ts) to Module 1. Saved IDs and GeoJSON drive the normal map. The current farm/palm selection connects the map to [palm details](../palms/README.md); Module 4 results drive screening colors and filters. Geometry edits make previous measurements stale.

Farm Explorer normally uses MapLibre. If its graphics renderer cannot start, [compatibility-farm-map.tsx](compatibility-farm-map.tsx) displays the same satellite tiles, saved boundary and palms using Leaflet without WebGL. Keep selection, filters, crown radii and map controls consistent in both renderers. Registration and editing still use MapLibre.

Start with [farm-workspace.tsx](farm-workspace.tsx), [farm-map.tsx](farm-map.tsx) and [farm-registration.tsx](farm-registration.tsx). Keep geographic validation and persistence in the backend.

**Completion:** saved IDs, coordinates and individual radii survive reload; editing and selection remain usable on desktop, mobile and keyboard. Dense layouts must not obscure the palm the farmer is trying to inspect.

[Setup and checks](../../../docs/development.md)
