"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import { createEmployee, type EmployeeItem, type RoleItem } from "@/lib/rbac";
import { Button, Card, EmptyState } from "@/components/ui";

export default function EmployeesTab({
  employees,
  assignableRoles,
  canCreate,
  onCreated,
  onNotice,
  onError,
}: {
  employees: EmployeeItem[];
  assignableRoles: RoleItem[];
  canCreate: boolean;
  onCreated: (employee: EmployeeItem) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [saving, setSaving] = useState(false);
  const selectedRole = assignableRoles.find((role) => role.id === roleId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const employee = await createEmployee({
        firstName,
        lastName,
        employeeCode: employeeCode.trim(),
        phone,
        password,
        roleId,
      });
      onCreated(employee);
      setFirstName("");
      setLastName("");
      setEmployeeCode("");
      setPhone("");
      setPassword("");
      onNotice(`Employee ${employee.firstName} created with ID ${employee.employeeCode} and role "${employee.role}".`);
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const fieldClass =
    "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand)] disabled:opacity-60";

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {canCreate && (
        <Card title="Create employee">
          <form onSubmit={handleSubmit} className="space-y-3 p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                First name
                <input required maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} className={fieldClass} />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">
                Last name
                <input required maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} className={fieldClass} />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
              Employee ID (used to sign in)
              <input required maxLength={64} autoComplete="off" value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} className={fieldClass} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
              Phone number
              <input required minLength={6} maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} className={fieldClass} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
              Temporary password
              <input required type="password" minLength={8} maxLength={100} value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
              Assign role
              <select required value={roleId} onChange={(event) => setRoleId(event.target.value)} className={`${fieldClass} capitalize`}>
                <option value="" disabled>Select a role</option>
                {assignableRoles.map((role) => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
            </label>
            {selectedRole && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  Permissions inherited from {selectedRole.name}
                </p>
                {selectedRole.permissions.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedRole.permissions.map((permission) => (
                      <span key={permission} className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[10px] text-[var(--muted)]">
                        {permission}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    This role has no permissions yet. An admin can configure them in Roles &amp; Permissions.
                  </p>
                )}
              </div>
            )}
            {assignableRoles.length === 0 && (
              <p className="text-sm text-[var(--muted)]">No roles are available to assign.</p>
            )}
            <Button type="submit" variant="primary" disabled={saving || !roleId || assignableRoles.length === 0}>
              {saving ? "Creating…" : "Create employee"}
            </Button>
          </form>
        </Card>
      )}

      <div className={canCreate ? "lg:col-span-2" : "lg:col-span-3"}>
        <Card title={`Employees (${employees.length})`}>
          {employees.length === 0 ? (
            <EmptyState title="No employees found" />
          ) : (
            <table className="min-w-[640px] w-full text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-[var(--muted)]">
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Employee ID</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {employees.map((employee) => (
                  <tr key={employee.id} className="hover:bg-[var(--surface-2)]">
                    <td className="px-4 py-3 font-semibold">
                      {employee.firstName} {employee.lastName ?? ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--muted)]">{employee.employeeCode}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">{employee.phone}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs font-semibold capitalize">
                        {employee.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
