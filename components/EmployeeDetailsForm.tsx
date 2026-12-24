"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import { createEmployee, updateEmployeeDetails, resetEmployeePassword, type EmployeeDetails, type EmployeeDetailsInput, type EmployeeItem, type EmploymentStatus, type RoleItem } from "@/lib/rbac";
import { Button } from "@/components/ui";
import PasswordInput from "@/components/PasswordInput";
import { PASSWORD_RULES, validPassword } from "@/lib/password";

const empty: EmployeeDetailsInput = {
  firstName: "", lastName: null, employeeCode: "", phone: "", department: "", designation: "",
  joiningDate: "", employmentStatus: "active", personalEmail: null, emergencyContactName: null,
  emergencyContactPhone: null, address: null, bankName: null, bankAccountNumber: null, bankIfsc: null,
};
const fieldClass = "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand)] disabled:opacity-60";
const fields: { key: keyof EmployeeDetailsInput; label: string; required?: boolean; type?: string; maxLength?: number }[] = [
  { key: "firstName", label: "First name", required: true, maxLength: 100 },
  { key: "lastName", label: "Last name", maxLength: 100 },
  { key: "employeeCode", label: "Employee ID (used to sign in)", required: true, maxLength: 64 },
  { key: "phone", label: "Phone number", required: true, type: "tel", maxLength: 20 },
  { key: "department", label: "Department", required: true, maxLength: 100 },
  { key: "designation", label: "Designation", required: true, maxLength: 100 },
  { key: "joiningDate", label: "Joining date", required: true, type: "date" },
  { key: "personalEmail", label: "Personal email", type: "email", maxLength: 255 },
  { key: "emergencyContactName", label: "Emergency contact name", maxLength: 100 },
  { key: "emergencyContactPhone", label: "Emergency contact phone", type: "tel", maxLength: 20 },
  { key: "address", label: "Address", maxLength: 2000 },
  { key: "bankName", label: "Bank name", maxLength: 100 },
  { key: "bankAccountNumber", label: "Bank account number", maxLength: 64 },
  { key: "bankIfsc", label: "Bank IFSC", maxLength: 32 },
];

export default function EmployeeDetailsForm({ details, roles = [], allowReset = false, onCreated, onUpdated, onNotice, onError }: {
  details?: EmployeeDetails;
  roles?: RoleItem[];
  allowReset?: boolean;
  onCreated?: (employee: EmployeeItem) => void;
  onUpdated?: (details: EmployeeDetails) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
}) {
  const [values, setValues] = useState<EmployeeDetailsInput>(() => details ? Object.fromEntries(Object.keys(empty).map((key) => [key, details[key as keyof EmployeeDetailsInput]])) as unknown as EmployeeDetailsInput : { ...empty });
  const [roleId, setRoleId] = useState("");
  const [password, setPassword] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isCreate = !details;
  const passwordId = details ? `reset-rules-${details.userId}` : "create-password-rules";
  const optionalKeys = new Set(["lastName", "personalEmail", "emergencyContactName", "emergencyContactPhone", "address", "bankName", "bankAccountNumber", "bankIfsc"]);

  function payload(): EmployeeDetailsInput {
    return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === "string" ? (value.trim() || (optionalKeys.has(key) ? null : "")) : value])) as unknown as EmployeeDetailsInput;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreate && !validPassword(password)) { setLocalError("Temporary password must meet every password rule."); return; }
    setSaving(true); setLocalError(null); onError(null);
    try {
      if (details) {
        const updated = await updateEmployeeDetails(details.userId, payload());
        onUpdated?.(updated);
        onNotice(`Updated details for ${updated.firstName}.`);
      } else {
        const employee = await createEmployee({ ...payload(), roleId, password });
        onCreated?.(employee);
        setValues({ ...empty }); setRoleId(""); setPassword("");
        onNotice(`Employee ${employee.firstName} created.`);
      }
    } catch (error) { setLocalError(errorMessage(error)); }
    finally { setSaving(false); }
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details || !validPassword(resetPassword)) { setLocalError("New password must meet every password rule."); return; }
    setResetting(true); setLocalError(null);
    try {
      await resetEmployeePassword(details.userId, resetPassword);
      setResetPassword(""); onNotice(`Password reset for ${details.firstName}. Share the new password securely.`);
    } catch (error) { setLocalError(errorMessage(error)); }
    finally { setResetting(false); }
  }

  return <div className="space-y-5 p-4 sm:p-5">
    {localError && <p role="alert" className="text-sm text-rose-600">{localError}</p>}
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(({ key, label, required, type, maxLength }) => <label key={key} className="space-y-1 text-xs font-semibold text-[var(--muted)]">
          <span className="block">{label}</span>
          <input className={fieldClass} required={required} type={type ?? "text"} maxLength={maxLength}
            min={type === "date" ? "1900-01-01" : undefined} max={type === "date" ? new Date().toISOString().slice(0, 10) : undefined}
            minLength={key === "phone" || key === "emergencyContactPhone" ? 6 : undefined}
            pattern={key === "employeeCode" ? "[A-Za-z0-9_-]+" : key === "phone" || key === "emergencyContactPhone" ? "[0-9+()\\-\\s]+" : undefined}
            value={values[key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
        </label>)}
        <label className="space-y-1 text-xs font-semibold text-[var(--muted)]">Employment status
          <select required className={fieldClass} value={values.employmentStatus} onChange={(event) => setValues((current) => ({ ...current, employmentStatus: event.target.value as EmploymentStatus }))}>
            <option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option><option value="terminated">Terminated</option>
          </select>
        </label>
      </div>
      {isCreate && <>
        <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">Assign role
          <select required className={fieldClass} value={roleId} onChange={(event) => setRoleId(event.target.value)}>
            <option value="" disabled>Select a role</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">Temporary password
          <PasswordInput label="Temporary password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} aria-describedby={passwordId} />
        </label>
        {roleId && <p className="text-xs text-[var(--muted)]">Permissions inherited from {roles.find((role) => role.id === roleId)?.name}: {roles.find((role) => role.id === roleId)?.permissions.join(", ") || "none"}</p>}
      </>}
      {isCreate && <PasswordRules id={passwordId} value={password} />}
      <Button type="submit" variant="primary" disabled={saving || (isCreate && (!roleId || !validPassword(password)))}>{saving ? "Saving…" : isCreate ? "Create employee" : "Save details"}</Button>
    </form>
    {details && allowReset && <form onSubmit={submitReset} className="space-y-3 border-t border-[var(--border)] pt-5">
      <h3 className="text-sm font-semibold">Reset employee password</h3>
      <label className="block space-y-1 text-xs font-semibold text-[var(--muted)]">New password
        <PasswordInput label="New password" required minLength={8} maxLength={128} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} className={fieldClass} aria-describedby={passwordId} />
      </label>
      <PasswordRules id={passwordId} value={resetPassword} />
      <Button type="submit" disabled={resetting || !validPassword(resetPassword)}>{resetting ? "Resetting…" : "Reset password"}</Button>
    </form>}
  </div>;
}

function PasswordRules({ id, value }: { id: string; value: string }) {
  return <ul id={id} className="space-y-1 text-xs text-[var(--muted)]" aria-live="polite">
    {PASSWORD_RULES.map((rule) => <li key={rule.label} className={rule.test(value) ? "text-emerald-600" : value ? "text-rose-600" : ""}>{rule.test(value) ? "✓" : "○"} {rule.label}</li>)}
  </ul>;
}
