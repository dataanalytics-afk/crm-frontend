"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import EmployeeDetailsForm from "@/components/EmployeeDetailsForm";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { RoleItem } from "@/lib/rbac";

export default function NewEmployeePage() {
  const router = useRouter();
  const { can, user, loading: authLoading } = useAuth();
  const allowed = (can("user:create") || can("role:manage")) && ["admin", "hr"].includes(user?.role?.toLowerCase() ?? "");
  const rolesQuery = useApiData<RoleItem[]>(allowed ? "/roles" : null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (authLoading) return <Skeleton className="h-40" />;
  if (!allowed) return <div className="crm-card max-w-xl p-6"><h1 className="text-lg font-bold">Access denied</h1><p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to create employees.</p></div>;

  const roles = (rolesQuery.data ?? []).filter((role) => role.name.toLowerCase() !== "customer" && (can("role:manage") || role.name.toLowerCase() !== "admin"));
  return <>
    <PageHeader title="Create employee" actions={<Link href="/employees" className="text-sm font-semibold text-[var(--brand)]">← Back to employees</Link>} />
    {rolesQuery.error && <p role="alert" className="mb-4 text-sm text-rose-600">{rolesQuery.error}</p>}
    {error && <p role="alert" className="mb-4 text-sm text-rose-600">{error}</p>}
    {notice && <p role="status" className="mb-4 text-sm text-emerald-600">{notice}</p>}
    {rolesQuery.loading ? <Skeleton className="h-72" /> : <Card title="Employee details"><EmployeeDetailsForm roles={roles} onCreated={(employee) => router.push(`/employees/${encodeURIComponent(employee.id)}`)} onNotice={setNotice} onError={setError} /></Card>}
  </>;
}
