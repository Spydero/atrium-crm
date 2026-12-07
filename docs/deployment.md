# Deployment and rollback

Deploy apps/web, apps/admin and apps/api separately. Install from the repository root and allow workspace dependencies outside each app directory. Generate Prisma before API startup. Update hosting roots and preserve existing environment settings, uploads, storage and backups when moving directories.

For a hosted demo set each frontend's NEXT_PUBLIC_API_URL to its own HTTPS origin and API_ORIGIN to the backend for rewrites. Set NEXT_PUBLIC_WEB_URL on Ops to the CRM origin. Set CLIENT_ORIGIN and ADMIN_ORIGIN on the API, and BETTER_AUTH_URL and PUBLIC_API_URL to the public API origin. Generate a strong auth secret. Verify cookies and upload links across origins.

Back up PostgreSQL and files. Review migrations and run npm run db:deploy from apps/api. Vercel uses database file storage and a 4 MB limit. FILE_STORAGE=database also selects database storage. Changing modes does not copy files. Transfer and verify keys, byte counts and downloads before switching. Keep originals for rollback.

For a fresh disposable demo only, set SEED_EMPTY_ONLY=true and generated SEED_CRM_PASSWORD and SEED_OPS_PASSWORD. TESTING_ENABLED=true exposes the stock picker. Keep demo features off in production.

After approval verify health, login, tenant isolation, uploads, reports and Ops. On failure restore the previous application revision, hosting roots and matching storage configuration. Preserve new writes and audit evidence before any database restore.
