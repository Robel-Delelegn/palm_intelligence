# Repositories

`sql.py` owns persisted index results keyed by observation UUID. Application orchestration supplies a shared transaction with the observation write. Never query registration or imagery tables here.

See the [module overview](../README.md) for setup, ownership and remaining work.
