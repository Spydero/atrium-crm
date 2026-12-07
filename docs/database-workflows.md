# Database workflows

| Workflow | Stored evidence and boundaries |
|---|---|
| Authentication | Better Auth sessions identify User. Middleware reloads membership, disabled state and Organization status. |
| Lead merge | Validate organization and private conversations. Within one transaction move GuideRequest, LeadSourceEvent, LeadNote, ActivityEvent and CalendarEvent, delete duplicates, update the survivor and record Audit. Eligibility reads precede the transaction. Concurrent changes require separate review. |
| Stage and assignment | Single edits and bulk operations record changed IDs or stages in Audit alongside the updates. ActivityEvent remains lead history and can cascade on deletion. |
| Ops organization patch | Organization update and Audit share a transaction. Details include changed field names and resulting status. |
| Listings and sharing | Listing, Shortlist and ShortlistItem connect public selections. Preserve token checks when changing public routes. |
| Messages | Conversation, ChatMessage, ChatAttachment and ChatRead hold thread evidence. ClientChatPass governs client access. Link issuance and revocation record Audit in the same transaction. |
| Guides | GuideRequest records access and enquiries. GuideDailyStat supports insights. |
| Spending | SourceSpend and PortalBudget support reporting alongside lead outcomes. Monthly saves record submitted overrides and clears in Audit. |
| Binary content | StoredFile holds key and bytes in database mode. Existing filesystem content needs a separate transfer. |

Audit stores organization, actor, target, action, details and timestamp. IDs intentionally survive source deletion. Restrict database access and define retention before production. There is no general audit viewer or complete mutation coverage. See [action coverage](logging.md) and the [migration record](../apps/api/prisma/CHANGELOG.md).
