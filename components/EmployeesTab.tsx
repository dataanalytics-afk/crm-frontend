"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { changeEmployeeRole, type EmployeeItem, type RoleItem } from "@/lib/rbac";
import { Button, Card, EmptyState } from "@/components/ui";

export default function EmployeesTab({ employees, assignableRoles, canAssignRoles, canManageDetails, isAdmin, currentUserId, onRoleChanged, onNotice, onError }: {
  employees: EmployeeItem[];
  assignableRoles: RoleItem[];
  canAssignRoles: boolean;
  canManageDetails: boolean;
  isAdmin: boolean;
  currentUserId: string;
  onRoleChanged: (employeeId: string, roleId: string, role: string) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
}) {
  function roleSelector(employee: EmployeeItem, suffix: string) {
    return <RoleSelector key={`${employee.id}:${employee.roleId}:${suffix}`} employee={employee} roles={assignableRoles}
      canEdit={canAssignRoles && employee.id !== currentUserId && employee.employeeCode !== "admin001" && (isAdmin || employee.role !== "admin")}
      onChanged={onRoleChanged} onNotice={onNotice} onError={onError} />;
  }

  function detailsLink(employee: EmployeeItem) {
    if (!canManageDetails && employee.id !== currentUserId) return null;
    return <Link className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--brand-strong)] hover:text-[var(--brand-strong)]" href={`/employees/${encodeURIComponent(employee.id)}`}>View details</Link>;
  }

  return <Card title={`Employees (${employees.length})`}>
    {employees.length === 0 ? <EmptyState title="No employees found" /> : <>
      <div className="divide-y divide-[var(--border)] md:hidden">
        {employees.map((employee) => <div key={employee.id} className="space-y-2 px-4 py-3 text-sm">
          <div className="flex items-start justify-between gap-3"><strong>{canManageDetails || employee.id === currentUserId ? <Link className="hover:text-[var(--brand)]" href={`/employees/${encodeURIComponent(employee.id)}`}>{employee.firstName} {employee.lastName ?? ""}</Link> : <>{employee.firstName} {employee.lastName ?? ""}</>}</strong><span className="rounded bg-[var(--surface-2)] px-2 py-0.5 text-xs capitalize">{employee.role}</span></div>
          <p className="font-mono text-xs text-[var(--muted)]">{employee.employeeCode} · {employee.phone}</p>
          {roleSelector(employee, "mobile")}{detailsLink(employee)}
        </div>)}
      </div>
      <table className="hidden w-full text-left text-sm md:table"><thead><tr className="text-xs uppercase tracking-wide text-[var(--muted)]">
        <th className="px-4 py-3">Name</th><th className="px-4 py-3">Employee ID</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Role</th><th className="w-32 px-4 py-3 text-right">Details</th>
      </tr></thead><tbody className="divide-y divide-[var(--border)]">{employees.map((employee) => <tr key={employee.id}>
        <td className="px-4 py-3 font-semibold">{canManageDetails || employee.id === currentUserId ? <Link className="hover:text-[var(--brand)]" href={`/employees/${encodeURIComponent(employee.id)}`}>{employee.firstName} {employee.lastName ?? ""}</Link> : <>{employee.firstName} {employee.lastName ?? ""}</>}</td>
        <td className="px-4 py-3 font-mono text-[var(--muted)]">{employee.employeeCode}</td>
        <td className="px-4 py-3 text-[var(--muted)]">{employee.phone}</td>
        <td className="px-4 py-3">{roleSelector(employee, "desktop")}</td><td className="px-4 py-3 text-right">{detailsLink(employee)}</td>
      </tr>)}</tbody></table>
    </>}
  </Card>;
}

function RoleSelector({ employee, roles, canEdit, onChanged, onNotice, onError }: {
  employee: EmployeeItem;
  roles: RoleItem[];
  canEdit: boolean;
  onChanged: (employeeId: string, roleId: string, role: string) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
}) {
  const [roleId, setRoleId] = useState(employee.roleId);
  const [saving, setSaving] = useState(false);

  const available = roles.filter((role) => role.name.toLowerCase() !== "customer");
  async function save() {
    setSaving(true); onError(null);
    try {
      const updated = await changeEmployeeRole(employee.id, roleId);
      onChanged(employee.id, updated.roleId, updated.role);
      onNotice(`Changed ${employee.firstName}'s role to ${updated.role}. They must sign in again for updated access.`);
    } catch (error) { onError(errorMessage(error)); }
    finally { setSaving(false); }
  }
  return <div>
    {canEdit ? <div className="flex flex-wrap items-center gap-2">
      <select aria-label={`Role for ${employee.firstName}`} value={roleId} onChange={(event) => setRoleId(event.target.value)} disabled={saving} className="h-9 min-w-28 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs capitalize text-[var(--foreground)]">
        {available.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
      <Button onClick={() => void save()} disabled={saving || roleId === employee.roleId || !roleId || !available.some((role) => role.id === roleId)}>{saving ? "Saving…" : "Save"}</Button>
    </div> : <span className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-semibold capitalize">{employee.role}</span>}

  </div>;
}
