# Architecture

Install from the root lockfile. The CRM and Ops are separate Next.js applications. Keep URL ownership in src/app, workflow components in src/views, reusable UI in components and client helpers in lib. Leads separates its board column and data types. Other views still contain substantial orchestration.

The Express listener imports the configured app. Middleware checks sessions and roles. Domain routers and related calculations live together under apps/api/src/modules. Shared auth, database, file and export helpers remain in lib. The lead router declares paths and delegates to changes, pipeline and query controllers. The model contains shared validation and reads. The merge service owns related writes. Calendar form conversion and listing display rules live with their views. Preserve public URLs when moving internals.

Request completion logs contain a generated ID, method, route template, status and elapsed milliseconds. Correlate with X-Request-Id. Mounted paths disambiguate repeated templates. See [logging and audit coverage](logging.md). Avoid logging raw URLs, bodies, credentials and chat links. Review third-party logs separately.

See [API](api.md), [permissions](permissions.md), [database](database-workflows.md) and [testing](testing.md).
