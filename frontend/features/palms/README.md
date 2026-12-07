# Palm directory and record

**Status:** implemented, read-only.

`palm-panel.tsx` displays searchable palm records, crown radius and its provenance, variety, age, coordinates, coordinate copying and map location. Missing fields stay missing. A labelled Esri farm-overview tile provides geographic context. It is not a photograph or scientific observation of the selected palm.

The panel is a sidebar on desktop and a modal bottom sheet on phones, with Escape handling, focus containment and focus restoration. Props provide records, selection and map callbacks, so the feature can be developed independently from map rendering.

Next add acquisition-linked observations, screening explanations and investigation links once the backend contracts exist. Manual registration and editing are deferred. See [setup and tests](../../README.md).
