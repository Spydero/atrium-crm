import { mergeLeads } from "./merge.js";
import type { RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { type AuthedRequest } from "../../middleware/requireAuth.js";
import { groupDuplicates, suggestPrimary } from "./leadTools.js";
import { stageClockPatch } from "./leadStageClock.js";
import { orgId, userId, STAGE_ENUM, type SummaryRow, loadSummaries } from "./model.js";

export const agents: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const users = await prisma.user.findMany({
    where: { organizationId },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  res.json(users);

};

export const duplicates: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const all = await loadSummaries(organizationId);
  const groups = groupDuplicates<SummaryRow>(all).map((g, i) => ({
    key: `${i}-${g.suggestedPrimaryId}`,
    reasons: g.reasons,
    suggestedPrimaryId: g.suggestedPrimaryId,
    leads: g.leads,
  }));
  res.json({ count: groups.length, leadCount: groups.reduce((s, g) => s + g.leads.length, 0), groups });

};

export const compare: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });
  const ids = String(req.query.ids || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = [...new Set(ids)];
  if (unique.length < 2 || unique.length > 10) {
    return res.status(400).json({ error: "Select between 2 and 10 leads to compare" });
  }
  const leads = await loadSummaries(organizationId, unique);
  if (leads.length !== unique.length) {
    return res.status(404).json({ error: "One or more leads were not found" });
  }
  res.json({ suggestedPrimaryId: suggestPrimary(leads).id, leads });

};

export const bulk: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const schema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("stage"), ids: z.array(z.string()).min(1).max(200), stage: STAGE_ENUM }),
    z.object({ action: z.literal("assign"), ids: z.array(z.string()).min(1).max(200), assignedToId: z.string().min(1) }),
    z.object({ action: z.literal("unassign"), ids: z.array(z.string()).min(1).max(200) }),
  ]);
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const body = parsed.data;

  const ids = [...new Set(body.ids)];
  const leads = await prisma.lead.findMany({
    where: { id: { in: ids }, organizationId },
    select: {
      id: true,
      stage: true,
      wonAt: true,
      lostAt: true,
      assignedToId: true,
      assignedTo: { select: { name: true } },
    },
  });
  if (leads.length !== ids.length) {
    return res.status(404).json({ error: "One or more leads were not found" });
  }
  const actorId = userId(req) ?? null;

  if (body.action === "stage") {
    const changed = leads.filter((l) => l.stage !== body.stage);
    if (changed.length) {
      await prisma.$transaction([
        ...changed.map((l) =>
          prisma.lead.update({
            where: { id: l.id },
            data: {
              stage: body.stage,
              ...stageClockPatch(l.stage, body.stage, l),
            },
          }),
        ),
        prisma.audit.createMany({ data: changed.map(l => ({
          organizationId, actorId, targetId: l.id, action: "lead.stage",
          details: { from: l.stage, to: body.stage },
        })) }),
        prisma.activityEvent.createMany({
          data: changed.map((l) => ({
            leadId: l.id,
            actorId,
            type: "stage",
            body: `Stage moved ${l.stage} → ${body.stage} (bulk)`,
          })),
        }),
      ]);
    }
    return res.json({ action: "stage", updated: changed.length, unchanged: leads.length - changed.length });
  }

  let target: { id: string; name: string } | null = null;
  if (body.action === "assign") {
    target = await prisma.user.findFirst({
      where: { id: body.assignedToId, organizationId, disabledAt: null },
      select: { id: true, name: true },
    });
    if (!target) return res.status(400).json({ error: "That agent is not in your organization" });
  }
  const targetId = target?.id ?? null;
  const changed = leads.filter((l) => l.assignedToId !== targetId);
  if (changed.length) {
    await prisma.$transaction([
      prisma.lead.updateMany({
        where: { id: { in: changed.map((l) => l.id) }, organizationId },
        data: { assignedToId: targetId },
      }),
      prisma.audit.createMany({ data: changed.map(l => ({
        organizationId, actorId, targetId: l.id, action: "lead.assignment",
        details: { from: l.assignedToId, to: targetId },
      })) }),
      prisma.activityEvent.createMany({
        data: changed.map((l) => ({
          leadId: l.id,
          actorId,
          type: "assigned",
          body: target
            ? `Assigned to ${target.name}${l.assignedTo ? ` (was ${l.assignedTo.name})` : ""} (bulk)`
            : `Unassigned${l.assignedTo ? ` (was ${l.assignedTo.name})` : ""} (bulk)`,
        })),
      }),
    ]);
  }
  res.json({
    action: body.action,
    updated: changed.length,
    unchanged: leads.length - changed.length,
    assignedTo: target,
  });

};

export const merge: RequestHandler = async (req: AuthedRequest, res) => {
  const organizationId = orgId(req);
  if (!organizationId) return res.status(400).json({ error: "No organization" });

  const parsed = z
    .object({
      primaryId: z.string().min(1),
      duplicateIds: z.array(z.string()).min(1).max(9),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const dupIds = [...new Set(parsed.data.duplicateIds)].filter((id) => id !== parsed.data.primaryId);
  if (!dupIds.length) return res.status(400).json({ error: "Pick at least one other lead to merge" });
  const allIds = [parsed.data.primaryId, ...dupIds];

  const found = await prisma.lead.findMany({ where: { id: { in: allIds }, organizationId } });
  if (found.length !== allIds.length) {
    return res.status(404).json({ error: "One or more leads were not found" });
  }
  if (await prisma.conversation.findFirst({ where: { leadId: { in: dupIds } }, select: { id: true } })) {
    return res.status(409).json({ error: "A lead selected for removal has a private client chat. Keep that lead as the primary, or leave both leads separate." });
  }
  const primary = found.find((l) => l.id === parsed.data.primaryId)!;
  const dups = dupIds.map((id) => found.find((l) => l.id === id)!);
  const actorId = userId(req) ?? null;

  const result = await mergeLeads(organizationId, actorId, primary, dups);
  const lead = await prisma.lead.findUnique({
    where: { id: primary.id },
    include: {
      listing: true,
      assignedTo: { select: { id: true, name: true } },
      sources: { orderBy: { createdAt: "desc" } },
    },
  });
  res.json({ merged: dupIds.length, moved: result, lead });

};
