"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, PageHeader, Skeleton } from "@/components/ui";
import EmployeesTab from "@/components/EmployeesTab";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { EmployeeItem, RoleItem } from "@/lib/rbac";

export default function EmployeesPage() {
  const { can, user, loading: authLoading } = useAuth();
  const canRead = can("user:read");
  const canManageRoles = can("role:manage");
  const canCreate = (can("user:create") || canManageRoles) && ["admin", "hr"].includes(user?.role?.toLowerCase() ?? "");
  const canAssignRoles = can("user:update") || canManageRoles;
  const canManageDetails = ["admin", "hr"].includes(user?.role?.toLowerCase() ?? "");
  const [operationError, setOperationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const employeeQuery = useApiData<EmployeeItem[]>(canRead ? "/users" : null);
  const rolesQuery = useApiData<RoleItem[]>(canRead ? "/roles" : null);
  const employees = (employeeQuery.data ?? []).filter((employee) => employee.role.toLowerCase() !== "customer");
  const loading = employeeQuery.loading || rolesQuery.loading;
  const error = operationError ?? employeeQuery.error ?? rolesQuery.error;

  function refresh() {
    setNotice(null);
    setOperationError(null);
    employeeQuery.reload();
    rolesQuery.reload();
  }

  if (authLoading) return <Skeleton className="h-40" />;
  if (!canRead) return <div className="crm-card max-w-xl p-6"><h1 className="text-lg font-bold">Access denied</h1><p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to view employees.</p></div>;

  const assignableRoles = (rolesQuery.data ?? []).filter((role) => role.name.toLowerCase() !== "customer" && (canManageRoles || role.name.toLowerCase() !== "admin"));

  return <>
    <PageHeader title="Employees" subtitle="View employees and assign available roles."
      actions={<div className="flex items-center gap-2">{canCreate && <Link href="/employees/new" className="crm-primary-action inline-flex h-10 items-center rounded-md px-4 text-sm font-semibold">Create employee</Link>}<Button onClick={refresh} disabled={loading}>{loading ? "Loading…" : "Refresh"}</Button></div>} />
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    {loading ? <Skeleton className="h-72" /> : <EmployeesTab employees={employees} assignableRoles={assignableRoles}
      canAssignRoles={canAssignRoles} canManageDetails={canManageDetails} isAdmin={user?.role?.toLowerCase() === "admin"} currentUserId={user?.id ?? ""}
      onRoleChanged={(employeeId, roleId, role) => employeeQuery.mutate((current) => current.map((item) => item.id === employeeId ? { ...item, roleId, role } : item))}
      onNotice={(message) => { setNotice(message); setOperationError(null); }}
      onError={(message) => { setOperationError(message); setNotice(null); }} />}
  </>;
}
