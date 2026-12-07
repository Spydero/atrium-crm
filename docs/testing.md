# Local verification

Use Node 24, Python 3.13, PostgreSQL with psql and a disposable local database. The seed and integration tests write data. Never use a shared environment or production credentials.

From the root install with npm ci, create a Python virtual environment, activate it and run python3 -m pip install -r requirements-test.txt. Install Chromium with npx playwright install chromium.

Export DATABASE_URL with an explicit local database user, BETTER_AUTH_SECRET, API_URL and BETTER_AUTH_URL (http://localhost:4000), NEXT_PUBLIC_API_URL matching the API, CLIENT_ORIGIN (http://localhost:3000) and ADMIN_ORIGIN (http://localhost:3001). Keep demo login defaults only in this isolated environment. Set a custom PORT only on the API process.

Run in order from the root.

```sh
npm run generate
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
npm run db:seed -w atrium-api
npm run check
npm run build
```

Start each workspace in its own terminal with npm start -w followed by atrium-api, web or admin. Wait for health and both login pages. Then run npm test, npm run test:mobile and npm run test:chat -w atrium-api. Node suites run serially because they share seeded fixtures. Pytest skips live checks when their environment variables are absent. Inspect skip counts.

The gallery checks validate links and image decoding. Mobile checks exercise navigation and overflow. Neither establishes full pixel equivalence. Review changed screens at desktop and narrow widths.

Run npm run test:browser against both production frontends. It checks login layout at 390 and 1280 pixels and signs into Ops. macOS also compares four Chromium screenshots. Linux checks behavior and width only. Review intentional visual changes before regenerating snapshots with npm run test:browser -- --update-snapshots.

The Ops pytest creates a uniquely named temporary brokerage, checks suspension and its audit row, then removes only that fixture. The storage regression writes a temporary binary record. Run both against disposable local PostgreSQL only.

The browser suite also exercises calendar focus and return navigation, lead search, sparse source charts, mobile filters and shortlists, invitation recovery and Ops directories. Use the seeded local accounts. The single-source chart test controls its API response so the assertion remains reproducible with a populated database.
