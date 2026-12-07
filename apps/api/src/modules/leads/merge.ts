import type { Lead } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { mergeLeadFields, mergedFromNote } from "./leadTools.js";

export function mergeLeads(organizationId: string, actorId: string | null, primary: Lead, dups: Lead[]) {
  const dupIds = dups.map(d => d.id);
  const fields = mergeLeadFields(primary, dups);
  return prisma.$transaction(async (tx) => {
    const where = { leadId: { in: dupIds } };
    await tx.guideRequest.updateMany({ where, data: { leadId: primary.id } });
    const [sources, notes, activities, events] = await Promise.all([
      tx.leadSourceEvent.updateMany({ where, data: { leadId: primary.id } }),
      tx.leadNote.updateMany({ where, data: { leadId: primary.id } }),
      tx.activityEvent.updateMany({ where, data: { leadId: primary.id } }),
      tx.calendarEvent.updateMany({ where, data: { leadId: primary.id } }),
    ]);

    await tx.lead.deleteMany({ where: { id: { in: dupIds }, organizationId } });
    await tx.lead.update({ where: { id: primary.id }, data: fields });

    for (const d of dups) {
      const text = mergedFromNote(primary, d);
      await tx.leadNote.create({ data: { leadId: primary.id, authorId: actorId, body: text } });
      await tx.activityEvent.create({
        data: {
          leadId: primary.id,
          actorId,
          type: "merge",
          body: `Merged duplicate "${d.name}" (${d.phone || d.email || "no contact"}) into this lead`,
        },
      });
    }
    await tx.audit.create({ data: {
      organizationId, actorId, action: "lead.merge", targetId: primary.id,
      details: { removedIds: dupIds },
    } });
    return {
      sources: sources.count,
      notes: notes.count,
      activities: activities.count,
      events: events.count,
    };
  });

}
