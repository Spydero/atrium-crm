# API map

GET /health checks process availability. It does not prove database readiness. Better Auth owns /api/auth. The route registrations in [app.ts](../apps/api/src/app.ts) define prefixes.

| Prefix under /api | Responsibility |
|---|---|
| leads, listings, calendar | Pipeline, inventory and scheduled activity |
| dashboard, money, reports | Aggregates, spending and exports |
| guides, shortlists, public | Content management and client sharing |
| messages, client-chat | Team and client conversations |
| bootstrap, settings, invites | Workspace initialization and membership |
| platform | Operator administration |
| places, testing | Location lookup and demo capabilities |

POST /api/leads/merge accepts primaryId and one to nine duplicateIds. Invalid selections return 400, unavailable records 404 and private conversation conflicts 409. Successful responses include merged, moved and lead. See [database effects](database-workflows.md).

Money Map returns viewedInCohort and wonInCohort alongside viewingToWinPct for each source and overall. The denominator counts distinct leads attributed during the range with any completed viewing. The numerator counts those currently won. A zero denominator yields a null percentage. Period viewing and win totals use their own event dates.

Platform operators can inspect GET /api/platform/overview/users and /api/platform/overview/requests. Both accept a nonnegative integer offset and return up to 50 rows plus a more flag. The filters match the overview counts. GET /api/platform/invites?pending=1 excludes expired invitations.
