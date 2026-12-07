# Application routes and layouts

**Status:** implemented for the first farmer map.

`page.tsx` composes `FarmWorkspace`; `layout.tsx` provides metadata, the application icon and self-hosted fonts. `globals.css` owns the responsive visual system, map controls, record panel, mobile sheet and reduced-motion behavior.

[API routes](api/README.md) provide a narrow same-origin proxy for registration reads and atomic writes. Page components do not read the database.

Next add routes for evidence requests and investigations when their contracts exist. Authentication entry points depend on the backend authorization contract. See [setup and checks](../README.md).
