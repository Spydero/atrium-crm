import { api } from "@/lib/api";

export type Lead = {
  id: string;
  name: string;
  phone: string | null;
  stage: string;
  primarySource: string;
  dealValueAed: number | null;
  createdAt?: string;
  wonAt?: string | null;
  lostAt?: string | null;
  updatedAt?: string;
  listing?: { id: string; title: string; coverUrl?: string | null } | null;
  sources: { id: string; source: string; createdAt: string; removable?: boolean }[];
  assignedTo?: { id?: string; name: string } | null;
};

export type Agent = { id: string; name: string; role: string };

export function stageTitle(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

export type LeadDetail = Lead & {
  notes: { id: string; body: string; createdAt: string; author?: { name: string } | null }[];
  activities: { id: string; type: string; body: string; createdAt: string }[];
  email?: string | null;
  budgetMax?: number | null;
  bedsWanted?: number | null;
  communities?: string[];
};

export type Listing = { id: string; title: string };

export function fetchLeads(signal?: AbortSignal) {
  return Promise.all([
    api<Lead[]>("/api/leads", { signal }),
    api<Listing[]>("/api/listings", { signal }),
  ]);
}
