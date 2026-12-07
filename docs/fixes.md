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
