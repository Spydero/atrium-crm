import { format } from "date-fns";
import { outcomeShort, typeLabel, type CancelReason, type EventOutcome, type EventType } from "@/lib/eventOutcome";
export type CalEvent = {
  id: string;
  title: string;
  type: EventType;
  startsAt: string;
  endsAt?: string | null;
  outcome: EventOutcome;
  cancelReason?: CancelReason | null;
  notes?: string | null;
  feedback: string | null;
  feedbackFit: string | null;
  outcomeAt?: string | null;
  lead?: { id: string; name: string } | null;
  listing?: { id: string; title: string; community?: string } | null;
  createdBy?: { id: string; name: string } | null;
};

export type LeadOpt = { id: string; name: string };
export type ListingOpt = { id: string; title: string; community: string };

export type StatusFilter = "all" | "upcoming" | "needs" | "done" | "noshow" | "cancelled";

export type FormState = {
  type: EventType;
  title: string;
  date: string;
  time: string;
  leadId: string;
  listingId: string;
  notes: string;
};

export function eventTone(ev: CalEvent, overdue: boolean) {
  if (overdue && ev.outcome === "SCHEDULED") return "bg-[#ffedd5] text-[#9a3412]";
  if (ev.outcome === "COMPLETED") return "bg-[#e8f5ec] text-[#15803d]";
  if (ev.outcome === "NO_SHOW") return "bg-[#fdeceb] text-[var(--danger)]";
  if (ev.outcome === "CANCELLED") return "bg-[#fdeceb]/70 text-[var(--danger)] line-through opacity-70";
  if (ev.type === "VIEWING") return "bg-accent-soft text-accent";
  return "bg-[#eef1f4] text-muted";
}

export function pillText(ev: CalEvent, overdue: boolean) {
  const short = overdue && ev.outcome === "SCHEDULED" ? "Overdue" : outcomeShort(ev.type, ev.outcome);
  const base = `${format(new Date(ev.startsAt), "HH:mm")} ${typeLabel(ev.type)}`;
  return short ? `${base} - ${short}` : base;
}

export function emptyForm(day: Date): FormState {
  return {
    type: "VIEWING",
    title: "",
    date: format(day, "yyyy-MM-dd"),
    time: "11:00",
    leadId: "",
    listingId: "",
    notes: "",
  };
}

export function fromEvent(ev: CalEvent): FormState {
  const d = new Date(ev.startsAt);
  return {
    type: ev.type,
    title: ev.title,
    date: format(d, "yyyy-MM-dd"),
    time: format(d, "HH:mm"),
    leadId: ev.lead?.id || "",
    listingId: ev.listing?.id || "",
    notes: ev.notes || "",
  };
}
