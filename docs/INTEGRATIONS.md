# Atrium - Integration strategy

For current API boundaries, hosted origins and file storage see the [API map](api.md) and [deployment guide](deployment.md).

What real brokerage products do (and what we do): **own the core, rent the pipes, never scrape.**

---

## How real apps are built

Successful PropTech / brokerage CRMs use a **hybrid**:

| Layer | Own it (build) | Rent it (3rd party) |
|-------|----------------|---------------------|
| Listings, leads, pipeline, roles, Fuse, Money Map, viewings, shortlists | Yes | No (Money Map spend is entered by the team; live ad sync later) |
| File storage / CDN | Optional thin wrapper | Cloudinary, S3 |
| Maps / geocode | UI + our lat/lng fields | Mapbox, Nominatim |
| Email send | Templates + triggers | Resend, SES |
| Calendar sync | Our events are source of truth | Google / Outlook OAuth |
| Portal publish + lead intake | Adapter interface + normalized models | Official portal partner APIs |
| WhatsApp transport | Inbox UI + thread model in our DB | Meta Cloud API (official only) |
| AI | Prompts, audit, product logic | LLM provider (Groq / Gemini / OpenAI) |

Industry pattern: **anti-corruption / adapter layer**. Each vendor maps into *our* schema. Swap Bayut for Magicbricks = new adapter, not a rewrite. Same idea Ruby-class products use for multi-portal.

Sources that describe this hybrid clearly: custom CRM guides stress integrating commodity services behind a normalization layer; MLS/portal work is licensed APIs + workers, not “build MLS from scratch.”

---

## What we will never depend on for the core

| Avoid | Why |
|-------|-----|
| Unofficial WhatsApp scrapers / “WhatsApp Web” bots | Ban risk, breaks, not how serious apps ship |
| Scraping portals for inventory | Legal + brittle; portals are partners, not your DB |
| Making Zillow/Bayut the system of record | You don’t own the data; product dies if they cut you off |
| Building our own maps / email SMTP / CDN | Commodity; no differentiation |
| Hardcoding one country’s portals into the domain model | Blocks multi-market |

**Inventory always lives in Atrium.** Portals get a *copy* (publish) or *send leads* (webhooks). Photos live in our storage (or Cloudinary), referenced by our listing IDs.

---

## Future integrations roadmap (adapter style)

```
Org config
  → enabled portal keys + credentials
  → PortalAdapter.publish / unpublish / ingestLead

MessagingAdapter (WhatsApp later)
CalendarAdapter (Google later)
StorageAdapter (local → Cloudinary)
```

| When | Integration | Approach |
|------|-------------|----------|
| Now | Uploads + `TESTING_ENABLED` stock picker | Own listing fields (city/area). Photos: **upload** always, plus a **local curated catalog** (~48 place-tagged images) for demos - no third-party photo API keys (Unsplash/Pexels/Pixabay are often paused or rate-limited). |
| V1.1 | Maps + geocode | Nominatim search proxy + Leaflet/OSM tiles; store `lat`/`lng`/`placeId` on listing. Manual address always allowed. |
| Money Map V1.5+ | Source ROI | `GET /api/money/map` (`range`, `from`, `to`; attribution=all only). Rows follow org `OrgChannel` catalog. `GET/PUT /api/money/spend` (`month=YYYY-MM`, per channel key, carry-forward). Spend is entered by the team until a real ads adapter exists. `Lead.wonAt` set on stage moves into WON. |
| Org channels | Catalog | `GET/PATCH /api/settings`, `GET/POST /api/settings/channels`, `PATCH/DELETE /api/settings/channels/:key`. System keys: manual, referral, website, whatsapp, guide. `POST /api/leads/enquiries` logs inbound leads on an enabled channel. |
| V1.1 | Brochure PDF | Server-side `pdfkit`: designed A4 layout, hero photo, spec cards, OSM tile map (3x3 tiles stitched server side, graceful fallback) |
| V1.1 | Reports PDF / CSV exports | `GET /api/reports/export.pdf`, `/api/reports/export.csv`, `/api/leads/export.csv`, `/api/listings/export.csv` (CSV is UTF-8 with BOM and formula-injection protection) |
| V1.4 | Downloadable guides | Public: `GET /api/public/guides/:org`, `GET /api/public/guides/:org/:guide`, `POST .../view`, `POST .../request`, `GET .../file` (open guides only), `GET /api/public/guide-requests/:token`, `GET /api/public/guide-files/:token`. Admin: `/api/guides` (list with `q`, `status`, `audience`, `access=gated|open`, `sort=status|newest|views|requests|downloads|conversion|leads|title`, `dir=asc|desc`; returns totals, previous period, channels), `/api/guides/trend` (`metric=views|requests|downloads`, `group`, `compare`, same filters), create, edit, `/:id/status`, `/:id/file`, `/:id/cover`, `/:id/requests`, `/:id/requests.csv`) |
| V1.5 | Dashboard trend chart | `GET /api/dashboard/trend` (metric, group, compare, same date range query as `/api/dashboard/kpis`) |
| Calendar V1.5 | In-app calendar depth | `GET/POST /api/calendar`, `PATCH/DELETE /api/calendar/:id`, `GET /api/calendar/overdue`. Events carry `notes`, `cancelReason`, `outcomeAt`, `createdById`. Outcomes for every type. |
| Later | Google Calendar | OAuth; our `CalendarEvent` remains canonical |
| Later | Real portals | Official partner APIs only; adapters ingest into OrgChannel keys |
| Later | WhatsApp | Meta Cloud API only when credentials exist; Conversation/Message tables. **No mock inbox, Slack, or Discord.** |
| Last | AI | Our rules + audit; LLM as a service behind a flag |

Publish status and log-enquiry today = same UI and org settings as production. Credentials appear in org settings when partner APIs exist; until then channels are org-owned labels with entered spend and local publish tracking - not fake live APIs.

---

## Rule for any new API

1. Does it touch **how we win** (Fuse, pipeline, ROI, viewings)? → Own the logic.  
2. Is it **transport or commodity** (send email, host image, draw map)? → Use a free/self-serve vendor.  
3. Is it **licensed inventory** (MLS/portal)? → Partner API + adapter, never scrape.  
4. Can the vendor disappear? → Data still in our Postgres; UI still works.
