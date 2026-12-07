# Palm directory, record and measurements

**Status:** implemented local farmer interface.

`palm-panel.tsx` keeps the palm directory and a compact detail inspector. In the inspector, previous/next controls move through saved palms, and **Locate** centers the map. Three accessible keyboard-navigable tabs separate **Overview**, **Palm record** and **Method**. Desktop keeps the inspector beside the map; mobile uses a sheet with focus containment and Escape handling. The directory shows the screening summary and an inspection queue; priority filters coordinate the map and navigation.

`palm-measurements.tsx` loads persisted farm analysis. The overview presents all four index medians in a selectable row; selecting one changes the main reading and the range display. That range comes from actual stored pixel minimum/maximum/median statistics, on a neutral −1 to +1 axis. It is not a health score or trend. Pixel counts, coverage and saved time stay visible. The UI uses one quiet **RGB imagery** source label; repeated preview badges and explanatory paragraphs are removed. The **Method** tab retains channel substitutions, formulas, statistics, quality notes and provenance, including the distinction between RGB estimates and infrared measurements.

**Palm record** holds coordinates, copy/location actions, radius, geometric circle area (πr²), measurement provenance, age, variety and ID. Missing values remain unrecorded. Recalculation processes all farm palms. Changed crown geometry hides outdated values until recalculation. Failed requests retain retry controls; no calculations or records were altered by the redesign.

This feature depends on generated API types and the API client, not map internals. Update backend OpenAPI and run `npm run generate:types` after schema changes. See [setup and checks](../../README.md). Screening evidence and next actions appear above measurements. Recalculation refreshes screening so older priorities cannot linger. Investigation links follow the next module.
