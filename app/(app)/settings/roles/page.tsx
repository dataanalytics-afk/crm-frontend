"use client";

import { useState } from "react";
import Link from "next/link";
import RolesTab from "@/components/RolesTab";
import { Button, PageHeader, Skeleton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { PermissionItem, RoleItem } from "@/lib/rbac";

export default function RolesPage() {
  const { can, loading: authLoading } = useAuth();
  const canManageRoles = can("role:manage");
  const [operationError, setOperationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rolesQuery = useApiData<RoleItem[]>(canManageRoles ? "/roles" : null);
  const permissionsQuery = useApiData<PermissionItem[]>(canManageRoles ? "/roles/permissions" : null);
  const loading = rolesQuery.loading || permissionsQuery.loading;
  const error = operationError ?? rolesQuery.error ?? permissionsQuery.error;

  if (authLoading) return <Skeleton className="h-40" />;

  if (!canManageRoles) {
    return (
      <div className="crm-card max-w-xl p-6">
        <h1 className="text-lg font-bold">Access denied</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to manage roles.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        subtitle="Create roles and manage their permissions."
        actions={<div className="flex items-center gap-3"><Link href="/settings" className="text-sm text-[var(--muted)] hover:text-[var(--foreground)]">Settings</Link><Button onClick={() => { setNotice(null); setOperationError(null); rolesQuery.reload(); permissionsQuery.reload(); }} disabled={loading}>{loading ? "Loading…" : "Refresh"}</Button></div>}
      />
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {loading && !rolesQuery.data ? <Skeleton className="h-72" /> : (
        <RolesTab
          roles={rolesQuery.data ?? []}
          permissions={permissionsQuery.data ?? []}
          onRoleCreated={(role) => rolesQuery.mutate((current) => [...current, role].sort((a, b) => a.name.localeCompare(b.name)))}
          onRoleUpdated={(updatedRole) => rolesQuery.mutate((current) => current.map((role) => role.id === updatedRole.id ? updatedRole : role))}
          onNotice={(message) => { setNotice(message); setOperationError(null); }}
          onError={(message) => { setOperationError(message); setNotice(null); }}
        />
      )}
    </>
  );
}
