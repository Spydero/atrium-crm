# Finding evidence in Atrium

| Question | Start here |
|---|---|
| What changed and why? | [Development history](change-notes.md), [fixes](fixes.md), PR diff and review comments |
| Which revision passed? | GitHub Actions job summary and individual step logs. Compare the tested SHA with the proposed merge. |
| Why did an API request fail? | Copy X-Request-Id from the browser response and search the API service logs for requestId. Share the ID without cookies or URLs. |
| Who changed a tracked business record? | Query Audit with an explicit organization filter. See the coverage below. |
| What happened to a lead? | LeadNote, LeadSourceEvent and ActivityEvent supply workflow history. Their lifetime depends on the lead. |
| Which migrations reached a database? | Check Prisma migration history against the deployment wrapper's [apply log](../apps/api/prisma/apply-log.md). Direct Prisma and disposable CI runs bypass that wrapper. |

## Runtime

Collect both stdout and stderr from each API instance. Each completed or interrupted Express request emits one http.request JSON record. It includes UTC time, severity, server-generated request ID, method, matched route template, elapsed milliseconds and status. An interrupted response has aborted=true and null status. Completion indicates the HTTP outcome only. Early middleware rejection or preflight can appear as a mount or unmatched. Multiple registered aliases can appear together.

Successful staff authentication adds the actor ID and current membership organization when available. An operator's membership can differ from the affected brokerage. Public clients, failed authentication and Better Auth endpoints can lack actor context. Only known authentication action names are retained. Application diagnostics omit raw errors, SQL, credentials, query strings and request bodies. Database provider events may lack request context. Browser exceptions, reverse proxies, background scripts and hosting logs have separate lifecycles.

For local capture use a restricted directory outside the checkout and redirect both streams. For example, from the repository root in a private shell:

```sh
umask 077
mkdir -p "$HOME/.atrium-logs"
npm start -w atrium-api >>"$HOME/.atrium-logs/api.log" 2>&1
```

Configure rotation, retention, access controls and alerts in the hosting environment. Watch repeated 5xx responses, auth failures, interrupted requests and database diagnostics. No external collector or automatic purge is provisioned by the repository.

## Durable Audit coverage

| Action | Target and details |
|---|---|
| lead.merge | Surviving lead and removed IDs |
| lead.stage, lead.assignment | Lead and previous/new values on tracked single and bulk edits |
| organization.update | Brokerage, changed field names and resulting status |
| spend.saved | Month, normalized submitted source keys and amounts, request ID. Null clears an override. Zero records no spend. Repeated saves can produce separate entries. |
| chat.link_issued | Conversation, expiry, PIN requirement and request ID. Issuance includes replacement. |
| chat.access_revoked | Conversation and request ID after successful revocation |

These entries share their corresponding write transaction. A rejected request is visible in runtime logs. A transaction rollback also removes its audit write. Only the spend and chat actions currently include a request ID in details. Historical actions are not backfilled.

Use an authorized database session and bind the brokerage ID as a parameter.

```sql
SELECT "createdAt", "actorId", action, "targetId", details->>'requestId' AS request_id
FROM "Audit"
WHERE "organizationId" = $1
ORDER BY "createdAt" DESC
LIMIT 100;
```

Restrict access to identifiers and commercial amounts. Audit is a regular database table without tamper protection. Preserve it in backups and define retention before production use. There is no complete row history or general audit viewer. Examples outside durable Audit coverage include ordinary listing, guide, calendar, settings, invitation and user changes, reads, message contents and direct database edits. Never infer a committed change solely from an HTTP log.
