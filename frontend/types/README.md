# Generated API types

**Status:** implemented.

`api.generated.ts` is produced from `contracts/http/openapi.json` with `npm run generate:types` from the frontend directory. Do not edit it by hand. Coordinate schema changes with the backend, export contracts there, then regenerate and type-check the frontend.

Feature-specific UI types remain in their owning feature. This directory does not maintain a parallel scientific schema.
