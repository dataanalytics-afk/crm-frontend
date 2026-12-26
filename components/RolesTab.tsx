"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import { createRole, updateRolePermissions, type PermissionItem, type RoleItem } from "@/lib/rbac";
import { Button, Card } from "@/components/ui";

const customerPermissions: Record<string, string> = {
  "customer:read": "View clients",
  "customer:create": "Add clients and import Sonia's parties",
  "customer:update": "Edit client details",
};

export default function RolesTab({
  roles,
  permissions,
  onRoleCreated,
  onRoleUpdated,
  onNotice,
  onError,
}: {
  roles: RoleItem[];
  permissions: PermissionItem[];
  onRoleCreated: (role: RoleItem) => void;
  onRoleUpdated: (role: RoleItem) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
}) {
  const [newRoleName, setNewRoleName] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState(roles[0]?.id ?? "");
  const [draftPermissions, setDraftPermissions] = useState<string[]>(roles[0]?.permissions ?? []);
  const [saving, setSaving] = useState(false);
  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? roles[0];
  const selectedPermissions = selectedRoleId ? draftPermissions : (selectedRole?.permissions ?? []);

  async function handleCreateRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const role = await createRole(newRoleName.trim());
      onRoleCreated(role);
      setNewRoleName("");
      setSelectedRoleId(role.id);
      setDraftPermissions(role.permissions);
      onNotice(`Role "${role.name}" created.`);
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePermissions() {
    if (!selectedRole) return;
    setSaving(true);
    onError(null);
    try {
      const role = await updateRolePermissions(selectedRole.id, selectedPermissions);
      onRoleUpdated(role);
      onNotice(`Updated permissions for "${role.name}".`);
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function togglePermission(permission: string) {
    setSelectedRoleId(selectedRole?.id ?? "");
    setDraftPermissions(
      selectedPermissions.includes(permission)
        ? selectedPermissions.filter((value) => value !== permission)
        : [...selectedPermissions, permission],
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5">
        <Card title="Create role">
          <form onSubmit={handleCreateRole} className="space-y-3 p-4 sm:p-5">
            <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">
              Role name
              <input
                required
                minLength={2}
                maxLength={50}
                pattern="[A-Za-z0-9_-]+"
                title="Use letters, numbers, hyphens, or underscores."
                placeholder="e.g. manager"
                value={newRoleName}
                onChange={(event) => setNewRoleName(event.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand)]"
              />
            </label>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Creating…" : "Create role"}
            </Button>
          </form>
        </Card>

        <Card title={`Roles (${roles.length})`}>
          <div className="space-y-1 p-2">
            {roles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  setSelectedRoleId(role.id);
                  setDraftPermissions(role.permissions);
                }}
                aria-pressed={role.id === selectedRole?.id}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm capitalize transition ${
                  role.id === selectedRole?.id
                    ? "bg-[var(--brand)] font-bold text-[#161616]"
                    : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <span>{role.name}</span>
                <span className="text-xs opacity-75">{role.permissions.length}</span>
              </button>
            ))}
            {roles.length === 0 && <p className="px-3 py-4 text-sm text-[var(--muted)]">No roles found.</p>}
          </div>
        </Card>
      </div>

      <Card title={selectedRole ? `${selectedRole.name} permissions` : "Select a role"}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <p className="text-sm text-[var(--muted)]">{selectedRole?.name === "admin" ? "Administrator permissions are protected" : `${selectedPermissions.length} selected`}</p>
          <Button onClick={() => void handleSavePermissions()} variant="primary" disabled={saving || !selectedRole || selectedRole.name === "admin"}>
            {saving ? "Saving…" : "Save permissions"}
          </Button>
        </div>
        <div className="grid gap-2 p-4 sm:grid-cols-2">
          {[
            { title: "Client access", items: permissions.filter((permission) => permission.name in customerPermissions) },
            { title: "Other permissions", items: permissions.filter((permission) => !(permission.name in customerPermissions)) },
          ].map((group) => group.items.length > 0 && <div key={group.title} className="col-span-full grid gap-2 sm:grid-cols-2">
            <h3 className="col-span-full mt-2 text-sm font-semibold">{group.title}</h3>
            {group.items.map((permission) => {
              const checked = selectedPermissions.includes(permission.name);
              return <label key={permission.id} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${checked ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--foreground)]" : "border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]"}`}>
                <input type="checkbox" checked={checked} disabled={selectedRole?.name === "admin"} onChange={() => togglePermission(permission.name)} className="h-4 w-4 shrink-0" />
                <span>{customerPermissions[permission.name] ?? permission.name}{permission.name in customerPermissions && <span className="block font-mono text-[10px] opacity-70">{permission.name}</span>}</span>
              </label>;
            })}
          </div>)}
          {permissions.length === 0 && (
            <p className="text-sm text-[var(--muted)]">No permissions are available.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
