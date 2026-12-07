# Fix log

## 2026-12-07 · Review branch

| ID | Observation and cause | Resolution and evidence |
|---|---|---|
| A01 | API tests failed on a migrated empty database because fixtures were missing | Seed isolated PostgreSQL before serial tests. All 147 passed. |
| A02 | Workspace moves invalidated relative script, module and screenshot paths | Updated imports and output locations. Check builds, chat and gallery evidence. |
| A03 | A shared PORT made Next try the API port | Scope PORT to the API. CI waits for all three services. |
| A04 | Main permitted direct pushes | Enabled GitHub PR protection including admins and conversation resolution. Owner approval remains a process requirement. |
| A05 | An external planning reference was formatted as a missing local file | Preserved its reference ID as text and added a local documentation link regression test. |

See [verification](acceptance/overhaul.md) for pending work. Add the reviewed PR and revision after approval.

## 2026-12-07 · Logging follow-up in [PR #1](https://github.com/Spydero/atrium-crm/pull/1)

| ID | Problem | Resolution and evidence |
|---|---|---|
| A06 | Relative route names collided and interrupted responses disappeared | Capture literal mounts and both completion signals. Verify concurrent request isolation and redaction. |
| A07 | Raw provider errors could expose sensitive arguments | Emit controlled diagnostic events and safe error codes. Inspect hosting logs separately. |
| A08 | Spend saves and client access changes lacked durable action history | Append scoped entries in their existing transactions. Verify saved and cleared spend and chat access metadata. |
| A09 | Review records still described a local-only branch | Link the open PR and record proposed and workflow revisions in Actions. |
