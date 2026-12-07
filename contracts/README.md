# Shared contracts

Implemented contracts cover registration, measurements, screening and flag events. Case, evidence, message and notification contracts still need agreement between their contributors.

- [OpenAPI](http/openapi.json): generated HTTP definitions.
- [Farm fixture](examples/synthetic-farm.json) and [location fixture](examples/provided-location-demo.json): synthetic API-test data.
- [Farm import schema](examples/farm-import.schema.json): registration format.
- [Imagery manifest](examples/imagery-manifest.template.json) and [schema](examples/imagery-import.schema.json): replace template values with verified delivery metadata before use.
- [Screening schema](examples/screening-profile.schema.json) and [RGB profile](examples/rgb-screening-profile.json): source-specific rules; RGB thresholds are experimental.
- [Flag event schema](events/palm-flagged.schema.json): persisted screening event, including observation/profile references and experimental provenance.

Agree on examples before connecting unfinished modules. Generate schemas from runtime models and regenerate frontend types when they change; [commands](../docs/development.md) are centralized in the development guide.
