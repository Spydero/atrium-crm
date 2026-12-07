# Atrium roadmap

The overhaul is in [PR #1](https://github.com/Spydero/atrium-crm/pull/1). [Acceptance evidence](acceptance/overhaul.md) tracks release readiness. Earlier PLAN files preserve product decisions.

| Milestone | Delivered locally | Remaining |
|---|---|---|
| M0 baseline | Reconciled README and copied pending storage edits into isolated worktree | Review storage separately in the diff |
| M1 governance | Protected main, PR template, records and CI definition | Verify hosted checks |
| M2 tests | Seeded PostgreSQL, API contracts, migration and browser checks | Expand visual coverage |
| M3 workspace | Three npm workspaces and one lockfile | Update hosting roots before deployment |
| M4 API | Domain modules, separate Express app and listener and merge service | Continue extracting messages, guides, listings and platform handlers |
| M5 UI | CRM and Ops views, lead data and column components, calendar and listing models | Split remaining lead forms, calendar, listings, money and Ops detail screens |
| M6 logging | [Structured request diagnostics and selected transactional audit events](logging.md) | Broader audit coverage and retention review |
| M7 release | Local regression evidence | Owner review, hosted CI, approved merge and post-merge checks |

[Milestone criteria](milestones/overhaul.md) · [Review checklist](reviews/overhaul.md) · [Fixes](fixes.md)
