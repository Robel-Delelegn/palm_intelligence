# Local development database

The backend stores registered farms, manually marked palms and optional synthetic fixtures in `palm.db` here by default.
Database files are ignored by Git. `palm init-db` creates the initial tables; `palm import-farm`
loads a versioned JSON document. The farmer application saves registrations through the API.
Database contents stay local and are excluded from source-control commits.

This SQLite adapter is for local development. PostgreSQL/PostGIS, schema migrations and
user/farm authorization remain required work before a shared real-user deployment.
