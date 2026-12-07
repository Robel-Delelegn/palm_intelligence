# Farmer screening experience

**Status:** implemented against the persisted screening API.

`use-screening.ts` loads and runs screening per farm/revision, rejects late responses after switching farms, and exposes a shared palm-result lookup. Measurement recalculation invalidates the cached screening view. There is no local random classification.

`screening-ui.tsx` provides the summary, count distribution, priority filters and per-palm evidence panel. The queue sorts by priority, the map filters markers and crowns, and the selected palm retains the same saved result. Labels are Inspect first, Watch, No flag and Needs data. Experimental provenance stays available in the rule-set disclosure, with no repeated preview badges.

The directory and palm inspector are composed by `features/palms/palm-panel.tsx`; workspace ownership of filter state keeps the map synchronized. Previous/next navigation respects the active priority filter. The mobile sheet retains focus containment, Escape dismissal and location actions.

Run frontend typecheck, production build and integration tests using the commands in [frontend setup](../../README.md). Generated API types come from backend OpenAPI. Next connect eligible flags to persistent investigation cases and farmer evidence submission; no case or messaging behavior is implied by a screening flag.
