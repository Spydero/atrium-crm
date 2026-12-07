# Database changelog

The human readable record of every database change. The SQL lives in `prisma/migrations/<timestamp>_<name>/migration.sql`.
What actually ran on a database is in `prisma/apply-log.md` (written by `npm run db:deploy`) and in the database table `_prisma_migrations` (`npm run db:history`).

## How to change the database (always the same steps)

1. Edit `prisma/schema.prisma`.
2. `npm run db:new -- short_snake_case_name` creates the migration folder and SQL without running it.
3. Open the generated `migration.sql`. Read it. Add a comment header: what, why, version, data impact. For anything that can lose or rewrite data (drop column, change type, make a column required) write the data step by hand and say how to undo it.
4. Add an entry at the top of the list below (copy the template).
5. `npm run db:deploy` takes a backup (`api/backups/`, not committed), applies the migration, and appends to `apply-log.md`.
6. `npm run db:status` must say "No drift". Run `npm test` in `api`.
7. Commit the schema, the migration folder, this file and `apply-log.md` together.

Never use `prisma db push` (the script is disabled) and never edit a migration that has been applied anywhere. To fix a mistake, add a new migration.

Useful commands (in `api`):

| Command | What it does |
|---------|--------------|
| `npm run db:status` | Applied vs pending migrations and a drift check against `schema.prisma` |
| `npm run db:history` | Every migration the database recorded: start, finish, steps, logs, checksum |
| `npm run db:deploy` | Backup, apply pending migrations, write the audit entry |
| `npm run db:new -- name` | Create a migration without applying it |

Rolling back: Prisma has no automatic down migrations. Restore the backup taken by `db:deploy` (`psql <db> < backups/<file>.sql` into a fresh database), or write a new forward migration that reverses the change. Each entry below says what a reversal would involve.

Folder names use UTC time (Prisma does this for new migrations). The three baseline folders use the UTC time of the commit they were rebuilt from.

## Entry template

```
### <timestamp>_<name>  (app version, commit)
- Date applied: 
- Purpose: 
- Changes: tables / columns / enums / indexes
- Data impact: none | backfilled | destructive (explain)
- Risk: low | medium | high, and why
- Reversal: 
- Code that depends on it: 
```

## Migrations (newest first)

### 20261031154500_lead_lost_at
- Date applied: 2026-10-31 (see apply-log.md)
- Purpose: Outcomes chart and Lost clocks — date when a lead entered LOST (mirrors `wonAt`)
- Changes: `Lead.lostAt` (nullable DateTime) + index `(organizationId, lostAt)`
- Data impact: backfilled `lostAt = updatedAt` for current LOST; `wonAt = updatedAt` where WON and `wonAt` was null
- Risk: low
- Reversal: drop column and index
- Code that depends on it: `src/lib/leadStageClock.ts`, leads PATCH/bulk, `dashboard` Outcomes trend

### 20261031124641_platform_admin
- Date applied: 2026-10-31 (see apply-log.md)
- Purpose: Platform operators + invite-only brokerage provisioning (separate admin app)
- Changes: `User.platformRole`, `User.disabledAt`; `Organization.status`/`suspendedAt`; tables `Invitation`, `AccessRequest`; default role `broker`; backfill `agent` -> `broker`
- Data impact: backfilled role rename only
- Risk: low
- Reversal: drop new columns/tables; map broker -> agent if required
- Code that depends on it: `src/routes/platform.ts`, `src/routes/invites.ts`, admin app, seed

### 20261031115409_org_channels  (Org channel catalog)
- Date applied: 2026-10-31 (see apply-log.md)
- Purpose: stop baking Bayut/Meta into Prisma enums. Lead sources and listing portals become org-owned channel keys with labels.
- Changes:
  - New enum `ChannelKind` (SYSTEM, PORTAL, ADS, OTHER) and table `OrgChannel`.
  - `Lead.primarySource`, `LeadSourceEvent.source`, `SourceSpend.source`, `ListingPortalStatus.portal`, `PortalBudget.portal` become text (lowercase keys).
  - Dropped enums `LeadSource`, `PortalName`.
  - Dropped `Organization.enabledPortals` (replaced by enabled PORTAL channels).
- Data impact: enum values mapped to lowercase keys; OrgChannel backfilled (system + former enabled portals + any keys seen on leads/spend/portals).
- Risk: medium. Wide type change; custom keys after this are first-class.
- Reversal: restore enums (lossy for custom keys); re-add `enabledPortals` from PORTAL channels.
- Code that depends on it: `src/lib/channels.ts`, settings, leads enquiry, Money Map, listings publish, seed.

### 20261031105716_calendar_outcomes_notes  (Calendar V1.5)
- Date applied: 2026-10-31 (see apply-log.md)
- Purpose: calendar depth - notes, cancel reasons, outcome timestamps, creator; every event type can be completed or cancelled; delete and full edit become possible.
- Changes:
  - New enum `CancelReason` (CLIENT, AGENT, LANDLORD, LISTING_UNAVAILABLE, RESCHEDULED, DUPLICATE, OTHER).
  - `CalendarEvent` gains `notes`, `cancelReason`, `outcomeAt`, `createdById` (FK to User, set null).
  - `CalendarEvent.outcome` becomes required (NOT NULL), default SCHEDULED.
  - Index `(organizationId, startsAt)`.
- Data impact: null outcomes set to SCHEDULED; `outcomeAt` backfilled from `updatedAt` for non-SCHEDULED rows (approximate).
- Risk: low. Additive columns plus a non-destructive backfill before NOT NULL.
- Reversal: drop the four columns and the enum; make `outcome` nullable again.
- Code that depends on it: `src/routes/calendar.ts`, `src/lib/eventOutcome.ts`, calendar UI, guide follow-up creation, dashboard upcoming viewings filter.

### 20261031103435_money_map_source_spend  (Money Map V1.5)
- Date applied: 2026-10-31 (see apply-log.md)
- Purpose: Money Map needs a reliable win date and monthly entered spend for every lead source (including GUIDE, META, WhatsApp), not only the four portals.
- Changes:
  - `Lead.wonAt` (nullable timestamp) + index `(organizationId, wonAt)`.
  - New table `SourceSpend` (`organizationId`, `source` LeadSource, `month` date, `amount`, optional `updatedById`), unique on `(organizationId, source, month)`.
- Data impact:
  - Backfills `wonAt` for existing WON leads from the latest stage activity mentioning WON, else `updatedAt`.
  - Copies `PortalBudget` rows with `monthlySpendAed > 0` into `SourceSpend` for the current calendar month. Zero budget rows are not copied (they meant "not entered").
  - `PortalBudget` is left in place but unused by Money Map going forward.
- Risk: low. Additive columns/table plus a non-destructive copy. Portal enum values already exist as LeadSource values.
- Reversal: drop `SourceSpend`, drop `Lead.wonAt`. Money Map code can temporarily read `PortalBudget` again if needed.
- Code that depends on it: `src/lib/moneyStats.ts`, `src/routes/money.ts`, Money Map and Settings spend UI, lead stage updates that set/clear `wonAt`.

### 20261030203714_v1_4_guides  (V1.4, commit 471f97f)
- Date applied: 2026-10-31 (recorded on the main database on 2026-10-31 02:18 +05:30, see apply-log.md)
- Purpose: downloadable guides with gated PDFs, lead capture and daily stats.
- Changes:
  - New enums `GuideAudience` (BUYER, SELLER, INVESTOR, RENTER, GENERAL) and `GuideStatus` (DRAFT, PUBLISHED, ARCHIVED).
  - `LeadSource` enum gains `GUIDE`.
  - New tables `Guide`, `GuideRequest` (personal download token, consent record, campaign tags), `GuideDailyStat` (views and downloads per day).
  - `Organization` gains `privacyUrl`, `licenseLabel` (default "Licence no."), `licenseNumber`.
  - `Lead.phone` is now optional (guide leads can have an email only).
  - Indexes: `Guide(organizationId, status)`, unique `Guide(organizationId, slug)`, unique `GuideRequest(token)`, `GuideRequest(guideId, createdAt)`, `GuideRequest(leadId)`.
  - Foreign keys: Guide to Organization (cascade) and User (set null); GuideRequest to Guide (cascade) and Lead (set null); GuideDailyStat to Guide (cascade).
- Data impact: none. Additive, plus one relaxed constraint (`Lead.phone` allows NULL).
- Risk: low. PostgreSQL cannot use a newly added enum value in the same transaction, nothing in this migration does.
- Reversal: drop the three Guide tables and the two enums, set `Lead.phone` NOT NULL only after confirming no row has a NULL phone. The `GUIDE` enum value cannot be removed in PostgreSQL without recreating the type.
- Code that depends on it: `src/routes/guides.ts`, `src/routes/publicGuides.ts`, `src/lib/guideService.ts`, guide pages in `web`.

### 20261030193456_v1_1_org_market_and_places  (V1.1, commit cfb1f33)
- Date applied: 2026-10-31 (recorded on 2026-10-31 02:18 +05:30)
- Purpose: market settings that were hardcoded, and map coordinates for listings.
- Changes: `Organization` gains `currencyCode` (default AED), `currencyLabel` (default AED), `defaultCity` (default empty), `enabledPortals` (text array, default the four portals). `Listing` gains `lat`, `lng`, `placeId`; `Listing.city` default is now an empty string.
- Data impact: none. New columns are filled by their defaults.
- Risk: low.
- Reversal: drop the added columns (this loses saved coordinates and market settings).
- Code that depends on it: settings page, places search, listing maps, reports.

### 20261030132624_v1_init  (V1, commit 72a5d78)
- Date applied: 2026-10-30 (recorded on 2026-10-31 02:18 +05:30 as a baseline, see apply-log.md)
- Purpose: the original schema.
- Changes: auth tables (`User`, `Session`, `Account`, `Verification`), `Organization`, `Listing`, `ListingPortalStatus`, `Lead`, `LeadSourceEvent`, `LeadNote`, `ActivityEvent`, `CalendarEvent`, `Shortlist`, `ShortlistItem`, `PortalBudget`, and their enums and indexes.
- Data impact: none (initial schema). The first database was created with `prisma db push`, so this migration was rebuilt from git history and recorded as already applied.
- Risk: none.
- Reversal: drop everything (only for a throwaway database).
- Code that depends on it: all of it.

## Notes on versions that had no database change

V1.2 (bulk actions and duplicate merge), V1.3 (consultation plan only) and V1.5 (dashboard trends) changed no tables or columns. V1.5 only added `prisma` reads and a seed script (`scripts/seed-history.ts`, demo data).

## 20261124100000_messaging

Adds conversations, text messages, read markers, and hashed client sign-in and session passes. Existing CRM rows are unchanged. Each staff pair has one DM per brokerage and each lead can have one client conversation. Restoring the pre-migration backup would remove chat data, so export anything needed before reverting.

## 20261124110000_shareable_chat_links

Replaces email-bound client chat invitations with one-time shareable links. Keeps conversations and messages intact, retires unused email invitations, and preserves active sessions except where the lead's email had already changed and invalidated access under the old rules. Reverting requires a backup for the removed email binding.

## 20261124120000_chat_link_expiry

Allows a null expiry for unused client chat links. Browser sessions still require an expiry. Existing links and sessions retain their original expiration dates. Before reversing, revoke any unused invitations with no expiry.

## 20261124130000_client_chat_pin

Adds an optional keyed PIN digest and failed-attempt count to client chat invitations. Existing invites and sessions keep their current behavior. Revoke any outstanding PIN-protected invitations before reverting so they cannot become open invitations.

## 20261124140000_chat_attachments

Adds private file attachments to chat messages. Existing text-only messages are unchanged. Attachment bytes are stored in PostgreSQL, fetched separately from conversation history, and deleted with their message. Export attachments before rolling back the table.

## 2026-12-07 · Pending review

20261125090000_stored_files adds StoredFile for hosted binary content. No automatic transfer occurs. Export bytes before reverting storage mode.

20261207000000_audit adds Audit and an organization/time index. Existing rows are unchanged. Selected mutations now write evidence transactionally. Review retention and access. Roll back application writers first and retain both tables until data preservation is verified.
