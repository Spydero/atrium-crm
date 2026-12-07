import type { RequestHandler } from "express";
import { prisma } from "../../lib/prisma.js";
import { type AuthedRequest } from "../../middleware/requireAuth.js";
import { csvFilename, labelize, toCsv } from "../../lib/csv.js";
import { orgId, removableEnquiryIds, mayRemoveEnquiries } from "./model.js";

export const exportCsv: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const stage = typeof req.query.stage === "string" ? req.query.stage : undefined;
  const leads = await prisma.lead.findMany({
    where: {
      organizationId,
      ...(stage && stage !== "ALL"
        ? { stage: stage as "NEW" | "QUALIFIED" | "VIEWING" | "OFFER" | "WON" | "LOST" }
        : {}),
    },
    include: {
      listing: { select: { title: true } },
      assignedTo: { select: { name: true } },
      sources: { select: { source: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows = leads.map((l) => [
    l.name,
    l.phone,
    l.email,
    labelize(l.stage),
    labelize(l.primarySource),
    [...new Set(l.sources.map((s) => labelize(s.source)))].join("; "),
    l.listing?.title,
    l.assignedTo?.name,
    l.budgetMin,
    l.budgetMax,
    l.bedsWanted,
    l.communities.join("; "),
    l.dealValueAed,
    l.notesSummary,
    l.createdAt,
    l.updatedAt,
  ]);
  const csv = toCsv(
    [
      "Name",
      "Phone",
      "Email",
      "Stage",
      "Primary source",
      "All sources",
      "Listing",
      "Assigned to",
      "Budget min",
      "Budget max",
      "Beds wanted",
      "Communities",
      "Deal value",
      "Notes",
      "Created",
      "Updated",
    ],
    rows,
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${csvFilename("leads")}"`);
  res.send(csv);

};

export const list: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const leads = await prisma.lead.findMany({
    where: { organizationId },
    include: {
      listing: true,
      assignedTo: { select: { id: true, name: true, image: true } },
      sources: { orderBy: { createdAt: "desc" } },
      events: { where: { outcome: "SCHEDULED" }, take: 1, orderBy: { startsAt: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
  });
  res.json(leads);

};

export const detail: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const lead = await prisma.lead.findFirst({
    where: { id: String(req.params.id), organizationId },
    include: {
      listing: true,
      assignedTo: { select: { id: true, name: true } },
      sources: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      activities: { orderBy: { createdAt: "desc" }, take: 50 },
      events: { orderBy: { startsAt: "desc" } },
    },
  });
  if (!lead) return res.status(404).json({ error: "Not found" });
  const removable = mayRemoveEnquiries(req, lead) ? removableEnquiryIds(lead.primarySource, lead.sources) : new Set<string>();
  res.json({ ...lead, sources: lead.sources.reverse().map(source => ({ ...source, removable: removable.has(source.id) })) });

};

export const match: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const lead = await prisma.lead.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!lead) return res.status(404).json({ error: "Not found" });

  const listings = await prisma.listing.findMany({
    where: {
      organizationId,
      status: { in: ["ACTIVE", "RESERVED"] },
      ...(lead.bedsWanted ? { beds: { gte: lead.bedsWanted } } : {}),
      ...(lead.budgetMax ? { priceAed: { lte: Math.round(lead.budgetMax * 1.1) } } : {}),
      ...(lead.communities.length
        ? { community: { in: lead.communities } }
        : {}),
    },
    include: { portals: true },
    take: 20,
  });

  const scored = listings
    .map((l) => {
      let score = 50;
      if (lead.bedsWanted != null && l.beds === lead.bedsWanted) score += 20;
      if (lead.budgetMax && l.priceAed <= lead.budgetMax) score += 15;
      if (lead.communities.includes(l.community)) score += 25;
      if (l.portals.some((p) => p.status === "LIVE")) score += 5;
      return { listing: l, score };
    })
    .sort((a, b) => b.score - a.score);

  res.json(scored);

};
