# Maintaining Atrium

Work on a dedicated branch. Preserve unrelated edits. Review the full diff, including new files, before committing. Never push directly to main. Use a pull request, repeat checks after changes or rebasing, resolve comments and obtain owner approval before merging. Verify the merged revision.

For each behavior change add a dated entry to docs/change-notes.md and record defects in docs/fixes.md. Include expected and actual behavior, cause, affected workflows, regression evidence, outstanding risks and PR or revision when available. Preserve historical decisions.

Review README, roadmap, product, stack, workflows, integrations, permissions, API, deployment and screenshot guides in the same change. Update affected sections. Map schema and transaction changes in docs/database-workflows.md and apps/api/prisma/CHANGELOG.md. Preserve migration history and the append-only deployment log.

Record tested revision, environment, checks actually run, failures and remaining release work in docs/acceptance. Never seed a shared database. Keep secrets, tokens and client data out of evidence.
