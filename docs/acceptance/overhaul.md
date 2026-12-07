# Overhaul verification · 7 December 2026

**Local review pending.** Tested the uncommitted codex/atrium-overhaul worktree based on 49d4f0f plus the existing storage changes. No release commit or PR exists. Repeat against the exact proposed commit.

## Baseline

The original checkout stayed untouched. Its README addition was reconciled with the newer upstream visual guide. The copied storage changes include the StoredFile migration and hosted upload handling. The first unseeded API run had 70 passes, 54 failures and 23 cancellations. With demo fixtures and serial execution all 147 passed. The original gallery had 33 passing checks.

## Local evidence

macOS, Node 24, Python 3.13, isolated PostgreSQL and Playwright Chromium. Used separate databases for the original baseline and clean workspace rehearsal. No production data or credentials were used.

| Check | Result |
|---|---|
| Root npm ci, Prisma generation and migration from empty database | Passed |
| npm run check | All three TypeScript applications passed |
| ESLint | CRM and Ops passed |
| npm run build | CRM and Ops production builds passed |
| npm test | 148 Node tests and 54 pytest cases passed without skips |
| npm run test:browser | Five passed. Four new login snapshots inspected and compared on macOS. Ops login and brokerage navigation passed. |
| npm run test:mobile | 11 CRM pages at 320, 390, 768 and 1280 pixels passed on the clean workspace run |
| npm run test:chat -w atrium-api | Team and client file exchange, privacy, PIN, revocation and expiry passed on the clean workspace run |

A browser rerun initially inherited the API port and failed to connect. Explicit per-service ports resolved it. See [test setup](../testing.md).

## Release gates

GitHub main requires a PR, resolved conversations, an up-to-date branch and the Atrium verification job, including for administrators. Force pushes and deletion are disabled. GitHub requires zero independent approvals to support a solo owner. Owner sign-off remains manual. The workflow exists locally and must reach a PR before its required check can run.

Review dependency changes from consolidating three lockfiles. Confirm hosting roots, migrate existing uploaded bytes if changing storage mode, review audit retention and run hosted CI. No production deployment, restore rehearsal, external integration certification, owner approval, merge or post-merge verification has occurred. Remaining large views and domain handlers are listed in the roadmap.
