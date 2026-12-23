"use client";

import { useState } from "react";
import { Button, PageHeader, Skeleton } from "@/components/ui";
import EmployeesTab from "@/components/EmployeesTab";
import RolesTab from "@/components/RolesTab";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { EmployeeItem, PermissionItem, RoleItem } from "@/lib/rbac";

export default function EmployeesPage() {
  const { can, user, loading: authLoading } = useAuth();
  const canRead = can("user:read");
  const canManageRoles = can("role:manage");
  const canCreate = can("user:create") || canManageRoles;
    const canAssignRoles = can("user:update") || canManageRoles;
  const [tab, setTab] = useState<"employees" | "roles">("employees");
  const [operationError, setOperationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const employeeQuery = useApiData<EmployeeItem[]>(canRead ? "/users" : null);
  const rolesQuery = useApiData<RoleItem[]>(canRead ? "/roles" : null);
  const permissionsQuery = useApiData<PermissionItem[]>(canManageRoles ? "/roles/permissions" : null);
  const employees = (employeeQuery.data ?? []).filter((employee) => employee.role.toLowerCase() !== "customer");
  const roles = rolesQuery.data ?? [];
  const permissions = permissionsQuery.data ?? [];
  const loading =
    employeeQuery.loading ||
    rolesQuery.loading ||
    (canManageRoles && permissionsQuery.loading);
  const error =
    operationError ??
    employeeQuery.error ??
    rolesQuery.error ??
    (canManageRoles ? permissionsQuery.error : undefined);

  function refresh() {
    setNotice(null);
    setOperationError(null);
    employeeQuery.reload();
    rolesQuery.reload();
    if (canManageRoles) permissionsQuery.reload();
  }

  if (authLoading) return <Skeleton className="h-40" />;

  if (!canRead) {
    return (
      <div className="crm-card max-w-xl p-6">
        <h1 className="text-lg font-bold">Access denied</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to view employees.</p>
      </div>
    );
  }

  const assignableRoles = roles.filter(
    (role) => role.name.toLowerCase() !== "customer" && (canManageRoles || role.name !== "admin"),
  );

  return (
    <>
      <PageHeader
        title="Employees & Roles"
        subtitle={
          canManageRoles
            ? "Create employees, add roles, and manage role permissions."
            : "Create employees and assign available roles."
        }
        actions={<Button onClick={refresh} disabled={loading}>{loading ? "Loading…" : "Refresh"}</Button>}
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="mb-5 flex gap-2 border-b border-[var(--border)]" role="tablist" aria-label="Employee administration">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "employees"}
          onClick={() => setTab("employees")}
          className={`px-4 py-2.5 text-sm font-semibold ${tab === "employees" ? "border-b-2 border-[var(--brand)] text-[var(--foreground)]" : "text-[var(--muted)]"}`}
        >
          Employees ({employees.length})
        </button>
        {canManageRoles && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "roles"}
            onClick={() => setTab("roles")}
            className={`px-4 py-2.5 text-sm font-semibold ${tab === "roles" ? "border-b-2 border-[var(--brand)] text-[var(--foreground)]" : "text-[var(--muted)]"}`}
          >
            Roles & Permissions ({roles.length})
          </button>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-72" />
      ) : tab === "employees" ? (
        <EmployeesTab
          employees={employees}
          assignableRoles={assignableRoles}
          canCreate={canCreate}
          canAssignRoles={canAssignRoles}
          isAdmin={user?.role === "admin"}
          currentUserId={user?.id ?? ""}
          onRoleChanged={(employeeId, roleId, role) => employeeQuery.mutate((current) => current.map((item) => item.id === employeeId ? { ...item, roleId, role } : item))}
          onCreated={(employee) => employeeQuery.mutate((current) => [employee, ...current])}
          onNotice={(message) => {
            setNotice(message);
            setOperationError(null);
          }}
          onError={(message) => {
            setOperationError(message);
            setNotice(null);
          }}
        />
      ) : (
        <RolesTab
          roles={roles}
          permissions={permissions}
          onRoleCreated={(role) =>
            rolesQuery.mutate((current) => [...current, role].sort((a, b) => a.name.localeCompare(b.name)))
          }
          onRoleUpdated={(updatedRole) =>
            rolesQuery.mutate((current) =>
              current.map((role) => role.id === updatedRole.id ? updatedRole : role),
            )
          }
          onNotice={(message) => {
            setNotice(message);
            setOperationError(null);
          }}
          onError={(message) => {
            setOperationError(message);
            setNotice(null);
          }}
        />
      )}
    </>
  );
}
