"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import EmployeeDetailsForm from "@/components/EmployeeDetailsForm";
import EmployeeFiles from "@/components/EmployeeFiles";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { EmployeeDetails } from "@/lib/rbac";

export default function EmployeePage() {
  const { id } = useParams<{ id: string }>();
  const { can, user, loading: authLoading } = useAuth();
  const canManage = ["admin", "hr"].includes(user?.role?.toLowerCase() ?? "");
  const allowed = can("user:read") && (canManage || user?.id === id);
  const detailsQuery = useApiData<EmployeeDetails>(allowed ? `/users/${encodeURIComponent(id)}/details` : null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (authLoading) return <Skeleton className="h-40" />;
  if (!allowed) return <div className="crm-card max-w-xl p-6"><h1 className="text-lg font-bold">Access denied</h1><p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to view this employee.</p></div>;

  const details = detailsQuery.data?.userId === id ? detailsQuery.data : undefined;
  return <>
    <PageHeader title={details ? `${details.firstName} ${details.lastName ?? ""}`.trim() : "Employee details"} actions={<Link href="/employees" className="text-sm font-semibold text-[var(--brand)]">← Back to employees</Link>} />
    {(error || detailsQuery.error) && <p role="alert" className="mb-4 text-sm text-rose-600">{error || detailsQuery.error}</p>}
    {notice && <p role="status" className="mb-4 text-sm text-emerald-600">{notice}</p>}
    {detailsQuery.loading ? <Skeleton className="h-72" /> : details ? <div className="space-y-5">
      <Card title="Employee details">{canManage ? <EmployeeDetailsForm key={details.userId} details={details} allowReset={details.userId !== user?.id} onUpdated={(updated) => detailsQuery.mutate(() => updated)} onNotice={setNotice} onError={setError} />
        : <dl className="grid gap-4 p-5 sm:grid-cols-2">{Object.entries(details).filter(([key]) => !["userId", "roleId"].includes(key)).map(([key, value]) => <div key={key}><dt className="text-xs font-semibold text-[var(--muted)]">{key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}</dt><dd className="text-sm">{value || "—"}</dd></div>)}</dl>}</Card>
      <Card title="Files"><EmployeeFiles key={details.userId} employeeId={details.userId} canManage={canManage} /></Card>
    </div> : !detailsQuery.error && <p className="text-sm text-[var(--muted)]">Employee not found.</p>}
  </>;
}
