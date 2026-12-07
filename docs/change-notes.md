# Development changes

## 2026-12-07 · Overhaul under review

Based on GitHub main 49d4f0f. Preserved local storage work, reconciled hosted setup with the upstream visual README, consolidated npm workspaces, grouped API domains and frontend views, extracted lead merge writes and board rendering, and added request tracing, selected audit events, pytest contracts and PR verification. Existing public route names remain in place.

See [fixes](fixes.md), [acceptance](acceptance/overhaul.md) and [roadmap](plan.md). No release revision assigned.

## 2026-12-07 · Operational logging and review evidence

[PR #1](https://github.com/Spydero/atrium-crm/pull/1) follows the initial overhaul commit ea49fe8 with correlated API diagnostics, coverage for interrupted requests, spend and chat access audit entries, and revision summaries in CI. The existing Audit schema is unchanged. See [logging](logging.md) for fields, retrieval, privacy boundaries and gaps, and [acceptance](acceptance/overhaul.md) for checks.
