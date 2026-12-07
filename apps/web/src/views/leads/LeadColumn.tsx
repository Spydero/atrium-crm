import { useState } from "react";
import { Check } from "lucide-react";
import { portalLabel } from "@/lib/api";
import type { Lead } from "./data";

export function LeadColumn({ col, opts, moveStage, selectMode, toggleColumn, selectedIds, selectedId, toggleSelected, openLead, money }: {
  col: { stage: string; items: Lead[] };
  opts: { className?: string; itemsClassName?: string; extra?: React.ReactNode };
  moveStage: (id: string, stage: string) => void;
  selectMode: boolean;
  toggleColumn: (ids: string[]) => void;
  selectedIds: Set<string>;
  selectedId?: string;
  toggleSelected: (id: string) => void;
  openLead: (id: string, update: boolean) => void;
  money: (value: number) => string;
}) {
    const [limit, setLimit] = useState(8);
    return (
      <div
        key={col.stage}
        className={`surface min-w-0 p-2.5 ${opts.className ?? ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={async (e) => {
          const id = e.dataTransfer.getData("text/lead");
          if (id) await moveStage(id, col.stage);
        }}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
            {col.stage}
          </span>
          <span className="flex items-center gap-2 text-xs font-semibold text-muted">
            {selectMode && col.items.length > 0 && (
              <button
                type="button"
                className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-accent hover:bg-accent-soft"
                onClick={() => toggleColumn(col.items.map((l) => l.id))}
              >
                {col.items.every((l) => selectedIds.has(l.id)) ? "None" : "All"}
              </button>
            )}
            {col.items.length}
            {opts.extra}
          </span>
        </div>
        <div className={opts.itemsClassName ?? "space-y-2"}>
          {col.items.map((lead, index) => {
            const active = !selectMode && selectedId === lead.id;
            const checked = selectedIds.has(lead.id);
            return (
              <button
                key={lead.id}
                type="button"
                draggable={!selectMode}
                data-lead-card={lead.id}
                aria-pressed={selectMode ? checked : undefined}
                onDragStart={(e) => e.dataTransfer.setData("text/lead", lead.id)}
                onClick={() => (selectMode ? toggleSelected(lead.id) : openLead(lead.id, true))}
                className={`${index >= limit ? "hidden md:block" : ""} relative w-full rounded-[8px] border p-3 text-left transition ${
                  active
                    ? "border-ink bg-ink text-white"
                    : checked
                      ? "border-accent bg-accent-soft/50 shadow-[0_0_0_1px_var(--accent)]"
                      : "border-line bg-paper hover:border-ink/25"
                }`}
              >
                {selectMode && (
                  <span
                    aria-hidden
                    className={`absolute right-2.5 top-2.5 flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border ${
                      checked ? "border-accent bg-accent text-white" : "border-ink/30 bg-white"
                    }`}
                  >
                    {checked && <Check size={12} strokeWidth={3} />}
                  </span>
                )}
                <div className="pr-6 text-sm font-bold">{lead.name}</div>
                <div className={`mt-1 text-xs ${active ? "text-white/70" : "text-muted"}`}>
                  {lead.listing?.title || "No listing"}
                  {lead.dealValueAed ? ` · ${money(lead.dealValueAed)}` : ""}
                </div>
                <div className={`mt-0.5 text-[11px] ${active ? "text-white/60" : "text-muted/80"}`}>
                  {lead.assignedTo?.name || "Unassigned"}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[...new Set(lead.sources.map((s) => s.source))].map((s) => (
                    <span
                      key={s}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? "bg-white/12" : "bg-[#eef1f4] text-muted"
                      }`}
                    >
                      {portalLabel(s)}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
          {col.items.length > limit && <button className="btn-ghost w-full md:hidden" onClick={() => setLimit(n => n + 8)}>Show more · {col.items.length - limit} remaining</button>}
        </div>
      </div>
    );
}
