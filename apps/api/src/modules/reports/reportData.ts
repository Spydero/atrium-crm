import { prisma } from "../../lib/prisma.js";
import type { ResolvedRange } from "../../lib/dateRange.js";
import { computeGuideStats } from "../guides/guideStats.js";
import { computeViewingHealth } from "../calendar/viewingStats.js";
import { channelLabel, listOrgChannels } from "../settings/channels.js";

const STAGES = ["NEW", "QUALIFIED", "VIEWING", "OFFER", "WON", "LOST"] as const;

export type ReportSummary = Awaited<ReturnType<typeof computeReportSummary>>;

export async function computeReportSummary(organizationId: string, range: ResolvedRange) {
  const [
    stageGroups,
    sourceEvents,
    viewings,
    listingStatus,
    portalRows,
    agents,
    wins,
    guides,
    viewingHealth,
  ] = await Promise.all([
    prisma.lead.groupBy({
      by: ["stage"],
      where: {
        organizationId,
        createdAt: { gte: range.from, lte: range.to },
      },
      _count: { _all: true },
    }),
    prisma.leadSourceEvent.findMany({
      where: {
        lead: { organizationId },
        createdAt: { gte: range.from, lte: range.to },
      },
      select: { source: true, leadId: true },
    }),
    prisma.calendarEvent.groupBy({
      by: ["outcome"],
      where: {
        organizationId,
        type: "VIEWING",
        startsAt: { gte: range.from, lte: range.to },
      },
      _count: { _all: true },
    }),
    // Inventory snapshot (not time-scoped)
    prisma.listing.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.listingPortalStatus.groupBy({
      by: ["portal", "status"],
      where: { listing: { organizationId } },
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["assignedToId"],
      where: {
        organizationId,
        assignedToId: { not: null },
        createdAt: { gte: range.from, lte: range.to },
      },
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: {
        organizationId,
        stage: "WON",
        wonAt: { gte: range.from, lte: range.to },
      },
      include: { sources: true },
    }),
    computeGuideStats(organizationId, range),
    computeViewingHealth(organizationId, range, { compare: true }),
  ]);

  const leadsByStage = STAGES.map((stage) => ({
    stage,
    count: stageGroups.find((g) => g.stage === stage)?._count._all ?? 0,
  }));

  const channels = await listOrgChannels(organizationId);
  const bySource = new Map<string, Set<string>>();
  for (const e of sourceEvents) {
    if (!bySource.has(e.source)) bySource.set(e.source, new Set());
    bySource.get(e.source)!.add(e.leadId);
  }
  const leadsBySource = [...bySource.entries()]
    .map(([source, set]) => ({
      source,
      label: channelLabel(source, channels),
      count: set.size,
    }))
    .sort((a, b) => b.count - a.count);

  const winsBySourceMap = new Map<string, number>();
  for (const w of wins) {
    const ordered = [...w.sources].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const src = ordered[0]?.source || w.primarySource;
    winsBySourceMap.set(src, (winsBySourceMap.get(src) || 0) + 1);
  }
  const winsBySource = [...winsBySourceMap.entries()]
    .map(([source, count]) => ({
      source,
      label: channelLabel(source, channels),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const viewingOutcomes = ["SCHEDULED", "COMPLETED", "NO_SHOW", "CANCELLED"].map(
    (outcome) => ({
      outcome,
      count: viewings.find((v) => v.outcome === outcome)?._count._all ?? 0,
    }),
  );

  const listingsByStatus = listingStatus.map((r) => ({
    status: r.status,
    count: r._count._all,
  }));

  const portalsByStatus = portalRows.map((r) => ({
    portal: r.portal,
    status: r.status,
    count: r._count._all,
  }));

  const userIds = agents
    .map((a) => a.assignedToId)
    .filter((id): id is string => Boolean(id));
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      })
    : [];
  const agentLeaderboard = agents
    .map((a) => ({
      agentId: a.assignedToId,
      name: users.find((u) => u.id === a.assignedToId)?.name || "Unassigned",
      leads: a._count._all,
    }))
    .sort((a, b) => b.leads - a.leads);

  return {
    range: {
      preset: range.preset,
      from: range.fromKey,
      to: range.toKey,
      label: range.label,
      days: range.days,
      granularity: range.granularity,
    },
    leadsByStage,
    leadsBySource,
    winsBySource,
    viewingOutcomes,
    viewingHealth,
    listingsByStatus,
    portalsByStatus,
    agentLeaderboard,
    guides,
  };
}
