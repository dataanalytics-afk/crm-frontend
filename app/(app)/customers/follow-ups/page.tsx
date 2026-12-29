"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { callLabels, customerDisplayName, customerFollowUpsPath, type CustomerFollowUpPage } from "@/lib/customers";
import { Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";

type Group = "Overdue" | "Today" | "Upcoming";

export default function CustomerFollowUpsPage() {
  const { can, loading: authLoading } = useAuth();
  const [cursors, setCursors] = useState<string[]>([""]);
  const query = useApiData<CustomerFollowUpPage>(can("customer:read") ? customerFollowUpsPath(cursors.at(-1)) : null);
  if (authLoading) return <Skeleton className="h-40" />;
  if (!can("customer:read")) return <div className="crm-card p-6">Access denied. You do not have permission to view customers.</div>;

  const groups: Record<Group, CustomerFollowUpPage["rows"]> = { Overdue: [], Today: [], Upcoming: [] };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  for (const row of query.data?.rows ?? []) {
    const due = new Date(row.call.followUpAt ?? "").getTime();
    groups[due < today ? "Overdue" : due < tomorrow ? "Today" : "Upcoming"].push(row);
  }
  return <>
    <PageHeader title="Customer follow-ups" subtitle="Open scheduled customer actions" actions={<Button onClick={query.reload} disabled={query.loading}>Refresh</Button>} />
    {query.error && <p role="alert" className="mb-4 text-sm text-rose-600">{query.error} <button className="underline" onClick={query.reload}>Retry</button></p>}
    {query.loading ? <Skeleton className="h-72" /> : !query.error && <div className="space-y-5">
      {!query.data?.rows.length && <Card><EmptyState title="No follow-ups" body="Scheduled customer actions will appear here." /></Card>}
      {(["Overdue", "Today", "Upcoming"] as const).map((group) => groups[group].length > 0 && <Card key={group} title={`${group} (${groups[group].length})`}>
        <ul className="divide-y divide-[var(--border)]">{groups[group].map(({ call, customer }) => <li key={call.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <div><Link className="font-semibold text-[var(--brand)] hover:underline" href={`/customers/${encodeURIComponent(customer.id)}`}>{customerDisplayName(customer)}</Link><p className="text-[var(--muted)]">{customer.companyName && customer.customerName ? `${customer.companyName} · ` : ""}{callLabels[call.nextAction]} · {callLabels[call.outcome]}</p></div>
          <time dateTime={call.followUpAt ?? undefined}>{call.followUpAt ? new Date(call.followUpAt).toLocaleString("en-IN") : "No due date"}</time>
        </li>)}</ul>
      </Card>)}
    </div>}
    <div className="mt-4 flex items-center gap-3 text-sm">
      <Button disabled={cursors.length === 1 || query.loading} onClick={() => setCursors((current) => current.slice(0, -1))}>Previous</Button>
      <span className="text-[var(--muted)]">Page {cursors.length}</span>
      <Button disabled={!query.data?.nextCursor || query.loading || !!query.error} onClick={() => { if (query.data?.nextCursor) setCursors((current) => [...current, query.data!.nextCursor!]); }}>Next</Button>
    </div>
  </>;
}
