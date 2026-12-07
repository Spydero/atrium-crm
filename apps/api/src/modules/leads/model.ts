import { roleAtLeast } from "../../lib/roles.js";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { type AuthedRequest } from "../../middleware/requireAuth.js";

export function orgId(req: AuthedRequest) {
  return (req.session?.user as { organizationId?: string | null }).organizationId;
}

export function userId(req: AuthedRequest) {
  return req.session?.user.id;
}

export async function relationError(organizationId: string, data: { listingId?: string | null; assignedToId?: string | null }) {
  if (data.listingId && !await prisma.listing.findFirst({ where: { id: data.listingId, organizationId }, select: { id: true } })) {
    return "Listing not found in your organization";
  }
  if (data.assignedToId && !await prisma.user.findFirst({ where: { id: data.assignedToId, organizationId, disabledAt: null }, select: { id: true } })) {
    return "Agent not found in your organization";
  }
  return null;
}

export function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

export const STAGE_ENUM = z.enum(["NEW", "QUALIFIED", "VIEWING", "OFFER", "WON", "LOST"]);

const summaryInclude = {
  listing: { select: { id: true, title: true } },
  assignedTo: { select: { id: true, name: true } },
  sources: { select: { source: true } },
  _count: { select: { sources: true, notes: true, events: true, activities: true } },
} as const;

export type SummaryRow = Awaited<ReturnType<typeof loadSummaries>>[number];

export async function loadSummaries(organizationId: string, ids?: string[]) {
  const rows = await prisma.lead.findMany({
    where: { organizationId, ...(ids ? { id: { in: ids } } : {}) },
    include: summaryInclude,
    orderBy: { createdAt: "asc" },
  });
  return rows.map((l) => ({
    id: l.id,
    name: l.name,
    phone: l.phone,
    email: l.email,
    stage: l.stage,
    primarySource: l.primarySource,
    sources: [...new Set(l.sources.map((s) => s.source))],
    sourcesCount: l._count.sources,
    notesCount: l._count.notes,
    eventsCount: l._count.events,
    activitiesCount: l._count.activities,
    listing: l.listing,
    assignedTo: l.assignedTo,
    budgetMin: l.budgetMin,
    budgetMax: l.budgetMax,
    bedsWanted: l.bedsWanted,
    dealValueAed: l.dealValueAed,
    createdAt: l.createdAt,
  }));
}

type EnquirySource = { id: string; source: string; message: string | null };
export function removableEnquiryIds(primarySource: string, sources: EnquirySource[]) {
  const original = sources.find(source => source.source === primarySource) ?? sources[0];
  return new Set(sources.filter(source =>
    source.id !== original?.id && source.source !== "guide" &&
    (source.message?.startsWith("Enquiry via ") || source.message?.startsWith("Fused enquiry from ")),
  ).map(source => source.id));
}

export function mayRemoveEnquiries(req: AuthedRequest, lead: { assignedToId: string | null }) {
  const user = req.session?.user;
  return Boolean(user && (lead.assignedToId === user.id || roleAtLeast(user.role ?? "broker", "admin")));
}
