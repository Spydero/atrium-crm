"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { inviteUrl, listInvites, type PlatformInvite } from "@/lib/api";
import {
  CopyButton,
  Empty,
  ErrorNote,
  PageHeader,
  RoleChip,
  fmtDate,
} from "@/components/ui";

export default function InvitesPage() {
  return <Suspense fallback={<p>Loading invitations…</p>}><InviteList /></Suspense>;
}

function InviteList() {
  const pending = useSearchParams().has("pending");
  const [invites, setInvites] = useState<PlatformInvite[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listInvites(pending)
      .then(setInvites)
      .catch((e: Error) => setError(e.message));
  }, [pending]);

  return (
    <>
      <PageHeader
        title="Invites"
        subtitle={pending ? "Active invitations across brokerages." : "Outstanding invitations, including expired links."}
        actions={<Link className="btn-ghost" href={pending ? "/invites" : "/invites?pending=1"}>{pending ? "Include expired" : "Pending only"}</Link>}
      />
      <ErrorNote message={error} />
      <div className="surface overflow-x-auto">
        {invites === null && !error ? (
          <Empty>Loading…</Empty>
        ) : invites && invites.length === 0 ? (
          <Empty>No pending invites.</Empty>
        ) : invites ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Invitee</th>
                <th>Organization</th>
                <th>Role</th>
                <th>Sent</th>
                <th>Expires</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invites.map((i) => {
                const expired = i.status === "EXPIRED";
                const url = expired ? null : inviteUrl(i);
                return (
                  <tr key={i.id}>
                    <td data-label="Invitee">
                      <div className="font-semibold">{i.name || i.email}</div>
                      <span className="text-xs font-semibold">{expired ? "Expired" : "Pending"}</span>
                      {i.name && <div className="text-xs text-muted">{i.email}</div>}
                    </td>
                    <td data-label="Organization">
                      {i.organizationId ? (
                        <Link
                          href={`/organizations/${i.organizationId}`}
                          className="font-semibold text-accent hover:underline"
                        >
                          {i.organizationName || i.organizationSlug || "Organization"}
                        </Link>
                      ) : (
                        i.organizationName || "—"
                      )}
                    </td>
                    <td data-label="Role">
                      <RoleChip role={i.role} />
                    </td>
                    <td data-label="Sent" className="text-muted">{fmtDate(i.createdAt)}</td>
                    <td data-label="Expires" className="text-muted">{fmtDate(i.expiresAt)}</td>
                    <td data-label="Actions" className="text-right">
                      {url && <CopyButton value={url} label="Copy link" />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </div>
    </>
  );
}
