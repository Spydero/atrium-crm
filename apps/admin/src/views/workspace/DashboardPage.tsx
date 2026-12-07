"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { api, getOverview, type PlatformOverview } from "@/lib/api";
import { ErrorNote, PageHeader } from "@/components/ui";

function Stat({
  label,
  value,
  href,
}: {
  label: string;
  value: number | undefined;
  href?: string;
}) {
  const classes = "flex flex-col gap-2 px-6 py-5";
  const content = (
    <>
      <span className="label !mb-0">{label}</span>
      <span className="font-display text-5xl font-bold tracking-tight tabular-nums">
        {value ?? "—"}
      </span>
      {href && (
        <span className="flex items-center gap-1 text-xs font-semibold text-accent">
          View <ArrowRight size={12} />
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={`${classes} hover:bg-[#f6f9fa]`}>{content}</Link>
  ) : <div className={classes}>{content}</div>;
}

function Directory({ group }: { group: string }) {
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{ rows: { id: string; name: string; detail: string; organizationId?: string }[]; more: boolean }>();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    api<NonNullable<typeof result>>(`/api/platform/overview/${group}?offset=${offset}`)
      .then(value => { if (current) setResult(value); })
      .catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [group, offset]);
  return <section className="surface mt-5 p-5" aria-live="polite">
    <h2 className="font-bold">{group === "users" ? "Brokerage users" : "Open access requests"}</h2>
    <ErrorNote message={error} />
    {!result && !error && <p>Loading…</p>}
    {result?.rows.length === 0 && <p>No matching records.</p>}
    {result?.rows.map(row => <div key={row.id} className="border-b border-line py-3 [overflow-wrap:anywhere]">{row.name} · {row.organizationId ? <Link className="text-accent underline" href={`/organizations/${row.organizationId}`}>{row.detail}</Link> : row.detail}</div>)}
    {offset > 0 && <button className="btn-ghost" onClick={() => setOffset(offset-50)}>Previous</button>}
    {result?.more && <button className="btn-ghost" onClick={() => setOffset(offset+50)}>Next</button>}
  </section>;
}

export default function DashboardPage() {
  const [group, setGroup] = useState("");
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOverview()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="Platform-wide state at a glance."
        actions={
          <Link href="/organizations/new" className="btn-primary">
            New organization
          </Link>
        }
      />
      <ErrorNote message={error} />
      <div className="surface grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <Stat label="Organizations" value={data?.organizations} href="/organizations" />
        <Stat label="Pending invites" value={data?.pendingInvites} href="/invites?pending=1" />
        <button className="text-left hover:bg-canvas" aria-expanded={group==="users"} onClick={() => setGroup(group==="users" ? "" : "users")}><Stat label="Users · View" value={data?.users} /></button>
        <button className="text-left hover:bg-canvas" aria-expanded={group==="requests"} onClick={() => setGroup(group==="requests" ? "" : "requests")}><Stat label="Access requests · View" value={data?.accessRequests} /></button>
      </div>
      {group && <Directory key={group} group={group} />}
    </>
  );
}
