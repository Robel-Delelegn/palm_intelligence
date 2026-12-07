# Shared interface components

**Status:** initial visual components implemented.

`palm-art.tsx` contains the reusable PALM mark and a botanical crown illustration used by the workspace and palm records. These SVGs are decorative branding, not imagery or an estimate of a selected tree's appearance.

Keep domain behavior in `features/`. Extract additional shared components when multiple features need them; use explicit props and accessible controls. The [ui directory](ui/README.md) remains reserved for reusable primitives.
