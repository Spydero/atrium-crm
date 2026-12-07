# Atrium CRM

Atrium helps real estate brokers manage enquiries, schedule viewings and share property shortlists with buyers. Brokers work in a private workspace. Clients can review selected listings and message their broker through a shortlist link.

[Browse the demo screens](design/screenshots/README.md) · [Run locally](#quick-start) · [See how lead merging works](#merging-duplicate-enquiries)

![Atrium property listings in a fictional demo brokerage](design/screenshots/current/06-listings.jpg)

## Merging duplicate enquiries

Suppose a buyer enquires twice. One record has the viewing appointment and the other has the broker’s notes. Deleting either record outright would lose context.

The broker chooses which lead to keep. The [merge controller](apps/api/src/modules/leads/pipeline.ts) checks that the selected records belong to the brokerage. If a record marked for removal has a private client conversation, the route refuses the merge. The broker can keep that record as primary or leave the leads separate.

For an accepted merge, a [single database transaction](apps/api/src/modules/leads/merge.ts) moves related records, including notes, activity and calendar events, to the retained lead. It removes the duplicates and records the merge. The [integration cases](apps/api/tests/leads-bulk-merge.test.ts) cover moving related records, merging several duplicates and rejecting invalid selections.

[Logging and audit coverage](docs/logging.md) · [Current roadmap](docs/plan.md) · [Architecture](docs/architecture.md) · [Changes](docs/change-notes.md) · [Verification](docs/acceptance/overhaul.md)

## Stack

- `apps/web/` - Next.js (App Router) + Tailwind - Cove UI (brokerage CRM)
- `apps/admin/` - Next.js Atrium Ops (platform operators) on port 3001
- `apps/api/` - Express + Better Auth + Prisma + PostgreSQL

Accounts are **invite-only**. Public self-signup is disabled. Platform operators provision brokerages in Ops.

## Screenshots

See the [screenshot gallery](design/screenshots/README.md) for the CRM, client links, Ops, and mobile views.

## Quick start

From the repository root run `npm ci` and `npm run generate`. Use separate terminals for each application. Read the [test setup](docs/testing.md) before seeding and the [deployment guide](docs/deployment.md) before moving existing files.

Use a working Node.js runtime (the local setup was verified with Node 24).
Set `PUBLIC_API_URL` in `apps/api/.env` to the externally reachable API origin when deploying;
uploaded image links use this origin. Historical localhost upload links are rebased in API responses.

If port 4000 is occupied, run the API with `PORT=4100 BETTER_AUTH_URL=http://localhost:4100 PUBLIC_API_URL=http://localhost:4100 npm run dev`,
and run both frontends with `NEXT_PUBLIC_API_URL=http://localhost:4100 npm run dev`.
For API tests on this port, use `API_URL=http://localhost:4100 npm test` from `apps/api/`.

### Regression checks

- From the repository root, run `uv run --with pytest --with Pillow pytest -q tests/test_screenshot_gallery.py` to check the tracked gallery paths and decode each linked screenshot. This check runs offline once its dependencies are installed.
- With the local API and CRM running, the demo brokerage seeded with leads, and Playwright Chromium installed, run `npm run test:mobile` from `apps/web/`. It checks all 11 workspace pages at four widths, plus mobile navigation, lead details, the add-lead dialog, and calendar selection.

### 1. Database

Postgres running locally with database `atrium`:

```bash
createdb atrium   # if needed
```

### 2. API

```bash
cd apps/api
cp .env.example .env   # configure database, secret and full HTTP origins
npm run db:deploy      # applies migrations, backs up first, logs to prisma/apply-log.md
npm run db:seed        # disposable local database only
npm run dev            # http://localhost:4000
```

### 3. Web (CRM)

```bash
cd apps/web
npm run dev            # http://localhost:3000
```

### 4. Admin (Ops)

```bash
cd apps/admin
npm run dev            # http://localhost:3001
```

### Logins (local seed)

| App | Email | Password | Role |
|---|---|---|---|
| Ops `:3001` | `platform@atrium.demo` | `demo1234` | platform operator |
| CRM `:3000` | `owner@atrium.demo` | `demo1234` | brokerage owner |
| CRM | `manager@atrium.demo` | `demo1234` | admin |
| CRM | `agent@atrium.demo` | `demo1234` | broker |

**Ops (`:3001`) is for platform operators only** - provision brokerages and invite the first owner.
Brokers, org admins, and owners work only in the CRM (`:3000`). Invite links always open on the CRM.

## Features

**V1.0**
- Auth (Better Auth email/password)
- Listings CRUD + filters + portal publish status tracking
- Leads kanban + notes/activity + **Lead Fuse** + log enquiry + Smart Match
- Calendar with viewing complete + feedback
- Money Map: org-channel ROI with date range, conversion rates, cost per viewing / win, decision cues (Scale / Cut / Review), chart, editable entered spend, and at-risk deal value
- Calendar depth: edit, delete, free-text notes, cancel reasons, Done / No-show / Cancelled for every event type, clear month labels and filters
- Public shortlist page `/s/[token]`

**V1.1**
- Grouped nav: Work / Inventory / Insights / Admin
- Org Settings (currency, default city, org channel catalog)
- Real place search (Nominatim) + Leaflet/OSM maps (listing detail, inventory Map page, shortlists)
- Date-range filters on Dashboard and Reports
- Reports dashboard
- Formal listing brochure PDF (framed photograph, price band, specification table, OSM map, photograph page)
- Exports: formal two-page Reports PDF (executive summary, ruled tables), plus CSV for Reports, Leads and Listings (Export menu on each page)

**V1.2**
- Bulk actions on the Leads board: Select mode, move many leads to a stage, assign or unassign owners
- Duplicate detection (same phone in any format, or same email) with a review dialog and count badge
- Merge leads: pick the lead to keep; sources, notes, activity and calendar events move across and blanks are filled

**V1.4**
- Downloadable guides (Marketing > Guides): upload a PDF, publish it, share a link with campaign tags and a QR code; search, filter, sort, see a trend chart and change vs the previous period
- Public pages (no login): guide library, guide page with a short form (name and email, phone optional, separate marketing opt-in), personal download link that keeps working
- Each request becomes a lead (new `GUIDE` source) or joins an existing one by email or phone, with a follow-up task for the guide owner
- Open or form-first per guide, views and downloads counted, request log and CSV, guide section in Reports (screen, PDF, CSV)
- Safety: private file storage, token links, honeypot, rate limits, hashed IPs, consent wording stored with each request
- Demo data: `cd apps/api && npx tsx scripts/seed-guides.ts` (7 guides, 46 requests, a month of views)

**V1.5**
- Dashboard trend chart you can explore: New leads, Viewings or Deals won; group by Day, Week or Month; ranges 7d, 14d, 30d, 90d, 6m, 1y or custom
- Day / Week / Month buttons are always clickable: picking one on a range that does not suit it moves the date filter to one that does (Week gives 90d, Month gives 1y, Day gives 30d)
- Sort by Date, Highest or Lowest (ranking view)
- Compare to the previous period (change, percentage and a comparison line), average line, peak and active periods
- Hover any bar for the date span, share of the period, running total, change vs previous, and a source or outcome breakdown; click a bar to pin it
- Demo history: `cd apps/api && npx tsx scripts/seed-history.ts` (about 250 leads, viewings and deals over 12 months)

**Database migrations**
- Every schema change is a Prisma migration in `apps/api/prisma/migrations/` (never `db push`)
- `apps/api/prisma/CHANGELOG.md` explains each change (purpose, tables, data impact, risk, reversal)
- `apps/api/prisma/apply-log.md` records every run: when, who, commit, database, result
- `npm run db:status` (drift check), `npm run db:history` (what the database recorded), `npm run db:deploy`, `npm run db:new -- name`

Messaging (WhatsApp) is deferred until Meta Cloud API credentials - no mock inbox.

See `docs/PRODUCT.md` and `docs/STACK.md`.

**Demo tools**
- The sample enquiry menu and API are off by default. Set `DEMO_MODE=true` in the API environment only on a dedicated demo deployment, then restart the API. The sample actions create real database records.
- Lead details show saved enquiries. The assigned broker or a brokerage admin can remove an added enquiry, keeping the original source intact. The source badge clears when the last enquiry from that source is removed.

**Messages**
- Staff use **Messages → Team → New DM**. Open an assigned lead and choose **Client chat → Create chat link → Copy link**. Share the link directly with the intended client in any messaging app.
- The link works once and grants access to that conversation without a CRM account. It expires after 7 days by default. Brokers can choose 1 day, 30 days, a custom duration of 1–30 days, or no expiry. A new link replaces any unused link. Client browser sessions last 30 days. **Revoke access** ends existing client sessions as well.
- For sensitive conversations, select **Require PIN** and share the generated six-digit PIN separately from the link. Five incorrect PIN attempts invalidate the invitation. The client only needs the PIN when opening the invite.
- Use the paperclip to send one attachment per message, with an optional caption. JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, PPTX, TXT, and CSV files up to 10 MB are supported. Images can be previewed in chat, and downloads require access to the conversation.
- Set the API's `CLIENT_ORIGIN` to the publicly reachable HTTPS CRM address before sharing links with clients. A localhost address works only on the development machine.
- With local servers and Playwright Chromium installed, run `API_URL=http://localhost:4100 npm run test:chat` from `apps/api/` to exercise both chat workflows with temporary brokerages.
