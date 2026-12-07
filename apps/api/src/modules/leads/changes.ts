import { randomUUID } from "node:crypto";
import { demoModeEnabled } from "../testing/routes.js";
import type { RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { type AuthedRequest } from "../../middleware/requireAuth.js";
import { labelize } from "../../lib/csv.js";
import { assertChannelEnabled, normalizeChannelKey } from "../settings/channels.js";
import { stageClockPatch } from "./leadStageClock.js";
import { orgId, userId, relationError, normalizePhone, removableEnquiryIds, mayRemoveEnquiries } from "./model.js";

export const recordEnquiry: RequestHandler = async (req: AuthedRequest, res) => {
  const demo = req.path.toLowerCase().replace(/\/$/, "") === "/demo-enquiries";
  if (demo && !demoModeEnabled()) return res.status(404).json({ error: "Demo tools are disabled." });
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const schema = z.object({
    name: z.string().min(1),
    phone: z.string().min(5),
    source: z.string().min(1).max(40),
    listingId: z.string().optional(),
    email: z.string().optional(),
    budgetMax: z.number().optional(),
    bedsWanted: z.number().optional(),
  });
  const parsed = schema.safeParse(demo ? {
    ...req.body, name: "Khalid Al Mansoori", phone: "+971501112233",
    budgetMax: 2300000, bedsWanted: 2, email: undefined,
  } : req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const invalidRelation = await relationError(organizationId, parsed.data);
  if (invalidRelation) return res.status(400).json({ error: invalidRelation });

  let channel;
  try {
    channel = await assertChannelEnabled(organizationId, parsed.data.source);
  } catch (e) {
    const err = e as { status?: number; message?: string };
    return res.status(err.status || 400).json({ error: err.message || "Invalid channel" });
  }
  const source = channel.key;
  const phone = normalizePhone(parsed.data.phone);
  const existing = await prisma.lead.findFirst({
    where: { organizationId, phone },
  });

  if (existing) {
    const enquiryId = randomUUID();
    await prisma.$transaction([prisma.leadSourceEvent.create({
      data: {
        id: enquiryId,
        leadId: existing.id,
        source,
        listingId: parsed.data.listingId ?? existing.listingId,
        message: `Enquiry via ${channel.label}`,
      },
    }), prisma.activityEvent.create({
      data: {
        id: enquiryId,
        leadId: existing.id,
        actorId: userId(req),
        type: "fuse",
        body: `Lead Fuse: ${channel.label} enquiry merged (same phone ${phone}).`,
      },
    })]);
    const fused = await prisma.lead.findUnique({
      where: { id: existing.id },
      include: {
        listing: true,
        sources: { orderBy: { createdAt: "desc" } },
        assignedTo: { select: { id: true, name: true } },
      },
    });
    return res.json({ fused: true, lead: fused, enquiryId });
  }

  const listing = parsed.data.listingId
    ? await prisma.listing.findFirst({
        where: { id: parsed.data.listingId, organizationId },
      })
    : null;

  const lead = await prisma.lead.create({
    data: {
      organizationId,
      name: parsed.data.name,
      phone,
      email: parsed.data.email ?? null,
      primarySource: source,
      listingId: listing?.id ?? null,
      budgetMax: parsed.data.budgetMax ?? listing?.priceAed ?? null,
      bedsWanted: parsed.data.bedsWanted ?? listing?.beds ?? null,
      communities: listing ? [listing.community] : [],
      dealValueAed: parsed.data.budgetMax ?? listing?.priceAed ?? null,
      assignedToId: userId(req) ?? null,
      sources: {
        create: {
          source,
          listingId: listing?.id ?? null,
          message: `Enquiry via ${channel.label}`,
        },
      },
      activities: {
        create: {
          actorId: userId(req),
          type: "created",
          body: `Lead captured from ${channel.label}`,
        },
      },
    },
    include: {
      listing: true,
      sources: true,
      assignedTo: { select: { id: true, name: true } },
    },
  });

  res.status(201).json({ fused: false, lead });

};

export const removeEnquiry: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const id = String(req.params.id);
  const sourceId = String(req.params.sourceId);
  const status = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "Lead" WHERE "id" = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`;
    const lead = await tx.lead.findFirst({
      where: { id, organizationId },
      select: { assignedToId: true, primarySource: true, sources: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
    });
    const source = lead?.sources.find(row => row.id === sourceId);
    if (!lead || !source) return 404;
    if (!mayRemoveEnquiries(req, lead)) return 403;
    if (!removableEnquiryIds(lead.primarySource, lead.sources).has(sourceId)) return 409;
    await tx.leadSourceEvent.delete({ where: { id: sourceId } });
    await tx.activityEvent.deleteMany({ where: { id: sourceId, leadId: id, type: "fuse" } });
    await tx.activityEvent.create({ data: {
      leadId: id, actorId: userId(req), type: "enquiry removed",
      body: `Removed ${labelize(source.source)} enquiry logged on ${source.createdAt.toISOString()}.`,
    } });
    return 204;
  });
  if (status === 204) return res.status(204).end();
  if (status === 403) return res.status(403).json({ error: "Only the lead’s assigned broker or an admin can remove an enquiry." });
  if (status === 409) return res.status(409).json({ error: "This enquiry cannot be removed." });
  res.status(404).json({ error: "Enquiry not found." });

};

export const create: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const schema = z.object({
    name: z.string().min(1),
    phone: z.string().min(5),
    email: z.string().email().optional().nullable(),
    primarySource: z.string().min(1).max(40).optional(),
    listingId: z.string().optional().nullable(),
    budgetMin: z.number().optional().nullable(),
    budgetMax: z.number().optional().nullable(),
    bedsWanted: z.number().optional().nullable(),
    communities: z.array(z.string()).optional(),
    dealValueAed: z.number().optional().nullable(),
    assignedToId: z.string().optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const invalidRelation = await relationError(organizationId, parsed.data);
  if (invalidRelation) return res.status(400).json({ error: invalidRelation });

  const phone = normalizePhone(parsed.data.phone);
  let source = normalizeChannelKey(parsed.data.primarySource ?? "manual");
  try {
    source = (await assertChannelEnabled(organizationId, source)).key;
  } catch (e) {
    const err = e as { status?: number; message?: string };
    return res.status(err.status || 400).json({ error: err.message || "Invalid channel" });
  }

  // Lead Fuse: same phone in org → attach source event, don't create duplicate
  const existing = await prisma.lead.findFirst({
    where: { organizationId, phone },
    include: { sources: true },
  });

  if (existing) {
    const enquiryId = randomUUID();
    await prisma.$transaction([prisma.leadSourceEvent.create({
      data: {
        id: enquiryId,
        leadId: existing.id,
        source,
        listingId: parsed.data.listingId ?? existing.listingId,
        message: `Fused enquiry from ${source}`,
      },
    }), prisma.activityEvent.create({
      data: {
        id: enquiryId,
        leadId: existing.id,
        actorId: userId(req),
        type: "fuse",
        body: `Lead Fuse: new ${source} enquiry merged into existing lead (same phone).`,
      },
    })]);
    if (parsed.data.listingId && !existing.listingId) {
      await prisma.lead.update({
        where: { id: existing.id },
        data: { listingId: parsed.data.listingId },
      });
    }
    const fused = await prisma.lead.findUnique({
      where: { id: existing.id },
      include: {
        listing: true,
        sources: { orderBy: { createdAt: "desc" } },
        assignedTo: { select: { id: true, name: true } },
      },
    });
    return res.status(200).json({ fused: true, lead: fused });
  }

  const lead = await prisma.lead.create({
    data: {
      organizationId,
      name: parsed.data.name,
      phone,
      email: parsed.data.email ?? null,
      primarySource: source,
      listingId: parsed.data.listingId ?? null,
      budgetMin: parsed.data.budgetMin ?? null,
      budgetMax: parsed.data.budgetMax ?? null,
      bedsWanted: parsed.data.bedsWanted ?? null,
      communities: parsed.data.communities ?? [],
      dealValueAed: parsed.data.dealValueAed ?? null,
      assignedToId: parsed.data.assignedToId ?? userId(req) ?? null,
      sources: {
        create: {
          source,
          listingId: parsed.data.listingId ?? null,
          message: "Initial enquiry",
        },
      },
      activities: {
        create: {
          actorId: userId(req),
          type: "created",
          body: `Lead created from ${source}`,
        },
      },
    },
    include: {
      listing: true,
      sources: true,
      assignedTo: { select: { id: true, name: true } },
    },
  });

  res.status(201).json({ fused: false, lead });

};

export const update: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const existing = await prisma.lead.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) return res.status(404).json({ error: "Not found" });

  const schema = z.object({
    stage: z.enum(["NEW", "QUALIFIED", "VIEWING", "OFFER", "WON", "LOST"]).optional(),
    name: z.string().optional(),
    email: z.string().optional().nullable(),
    listingId: z.string().optional().nullable(),
    assignedToId: z.string().optional().nullable(),
    budgetMin: z.number().optional().nullable(),
    budgetMax: z.number().optional().nullable(),
    bedsWanted: z.number().optional().nullable(),
    communities: z.array(z.string()).optional(),
    dealValueAed: z.number().optional().nullable(),
    notesSummary: z.string().optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const invalidRelation = await relationError(organizationId, parsed.data);
  if (invalidRelation) return res.status(400).json({ error: invalidRelation });

  const stageChanged = parsed.data.stage && parsed.data.stage !== existing.stage;
  const clockPatch =
    stageChanged && parsed.data.stage
      ? stageClockPatch(existing.stage, parsed.data.stage, existing)
      : {};

  const lead = await prisma.$transaction(async tx => {
    const lead = await tx.lead.update({
      where: { id: existing.id },
      data: { ...parsed.data, ...clockPatch },
      include: {
        listing: true,
        sources: { orderBy: { createdAt: "desc" } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    if (stageChanged) {
      await tx.activityEvent.create({
        data: {
          leadId: lead.id,
          actorId: userId(req),
          type: "stage",
          body: `Stage moved ${existing.stage} → ${parsed.data.stage}`,
        },
      });
    }

    const actorId = userId(req) ?? null;
    if (stageChanged) await tx.audit.create({ data: {
      organizationId, actorId, targetId: lead.id, action: "lead.stage",
      details: { from: existing.stage, to: lead.stage },
    } });
    if (existing.assignedToId !== lead.assignedToId) await tx.audit.create({ data: {
      organizationId, actorId, targetId: lead.id, action: "lead.assignment",
      details: { from: existing.assignedToId, to: lead.assignedToId },
    } });
    return lead;
  });
  res.json(lead);

};

export const addNote: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const existing = await prisma.lead.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) return res.status(404).json({ error: "Not found" });
  const body = z.object({ body: z.string().min(1) }).safeParse(req.body);
  if (!body.success) return res.status(400).json(body.error.flatten());

  const note = await prisma.leadNote.create({
    data: {
      leadId: existing.id,
      authorId: userId(req),
      body: body.data.body,
    },
  });
  await prisma.activityEvent.create({
    data: {
      leadId: existing.id,
      actorId: userId(req),
      type: "note",
      body: "Note added",
    },
  });
  res.status(201).json(note);

};
