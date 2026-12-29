"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { createCustomer, updateCustomer, type CallAssignee, type Customer, type CustomerInput } from "@/lib/customers";
import type { EmployeeItem } from "@/lib/rbac";
import { Button, fieldClass } from "@/components/ui";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phone = /^\+?[0-9][0-9\s()-]*$/;
const empty: CustomerInput = { customerName: "", customerType: null, companyName: null, address: "", contactNumber: "", anotherNumber: null, email: null, convertedBy: null };

export default function CustomerForm({ customer, onUpdated }: { customer?: Customer; onUpdated?: (customer: Customer) => void }) {
  const router = useRouter();
  const { can, user } = useAuth();
  const isAdmin = user?.role === "admin";
  const assignees = useApiData<CallAssignee[]>(isAdmin ? "/customers/assignees" : null);
  const users = useApiData<EmployeeItem[]>(can("user:read") ? "/users" : null);
  const [form, setForm] = useState<CustomerInput>(() => customer ? {
    customerName: customer.customerName, customerType: customer.customerType, companyName: customer.companyName, address: customer.address,
    contactNumber: customer.contactNumber, anotherNumber: customer.anotherNumber, email: customer.email, convertedBy: customer.convertedBy,
  } : empty);
  const [owner, setOwner] = useState(customer?.assignedTo ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const employees = (users.data ?? []).filter((user) => user.role.toLowerCase() !== "customer");
  const set = (key: keyof CustomerInput, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setNotice(null);
    setFieldErrors({});
    const payload: CustomerInput = {
      customerName: form.customerName?.trim() || null, customerType: form.customerType, companyName: form.companyName?.trim() || null, address: form.address?.trim() || null,
      contactNumber: form.contactNumber?.trim() || null, anotherNumber: form.anotherNumber?.trim() || null,
      email: form.email?.trim() || null, convertedBy: form.convertedBy?.trim() || null,
      ...(isAdmin ? { assignedTo: owner || null } : {}),
    };
    const errors: Record<string, string> = {};
    if (!payload.customerType) errors.customerType = "Choose a customer type.";
    if (!payload.companyName) errors.companyName = "Required";
    if (payload.customerType === "industry") {
      for (const key of ["customerName", "address", "contactNumber"] as const) {
        if (!payload[key]) errors[key] = "Required for industry customers.";
      }
    }
    for (const key of ["contactNumber", "anotherNumber"] as const) {
      const value = payload[key];
      if (value && (!phone.test(value) || value.length > 20 || value.replace(/\D/g, "").length < 8 || value.replace(/\D/g, "").length > 15)) errors[key] = "Enter a valid phone number (8–15 digits).";
    }
    if (payload.convertedBy && !uuid.test(payload.convertedBy)) errors.convertedBy = "Enter a valid employee UUID.";
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setSaving(true);
    try {
      const saved = customer ? await updateCustomer(customer.id, payload) : await createCustomer(payload);
      if (customer) { onUpdated?.(saved); setNotice("Customer updated."); }
      else router.push(`/customers/${encodeURIComponent(saved.id)}`);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFieldErrors(Object.fromEntries(err.errors.map((item) => [item.field, item.message])));
    } finally { setSaving(false); }
  }

  const fields = [
    { key: "customerName", label: "Customer name", max: 120 },
    { key: "companyName", label: "Company name", max: 160 },
    { key: "contactNumber", label: "Contact number", max: 20, type: "tel" },
    { key: "anotherNumber", label: "Another number", max: 20, type: "tel" },
    { key: "email", label: "Email", max: 255, type: "email" },
  ] as const;
  const industry = form.customerType === "industry";
  return <form onSubmit={submit} className="space-y-4 p-5">
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-600">{notice}</p>}
    <label className="flex flex-col gap-1 text-sm font-medium">Customer type *
      <select className={fieldClass} required value={form.customerType ?? ""} onChange={(e) => setForm((current) => ({ ...current, customerType: e.target.value as "normal" | "industry" | null }))} aria-invalid={!!fieldErrors.customerType}>
        <option value="">Select customer type</option>
        <option value="normal">Normal</option>
        <option value="industry">Industry</option>
      </select>
      {fieldErrors.customerType && <span className="text-xs text-rose-600">{fieldErrors.customerType}</span>}
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ key, label, max, ...rest }) => <label key={key} className="flex flex-col gap-1 text-sm font-medium">{label}{(key === "companyName" || (industry && (key === "customerName" || key === "contactNumber"))) ? " *" : ""}
        <input className={fieldClass} type={"type" in rest ? rest.type : "text"} maxLength={max} required={key === "companyName" || (industry && (key === "customerName" || key === "contactNumber"))} value={form[key] ?? ""} onChange={(e) => set(key, e.target.value)} aria-invalid={!!fieldErrors[key]} />
        {fieldErrors[key] && <span className="text-xs text-rose-600">{fieldErrors[key]}</span>}
      </label>)}
    </div>
    <label className="flex flex-col gap-1 text-sm font-medium">Address{industry ? " *" : ""}
      <textarea className={`${fieldClass} h-24 py-2`} maxLength={2000} required={industry} value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} aria-invalid={!!fieldErrors.address} />
      {fieldErrors.address && <span className="text-xs text-rose-600">{fieldErrors.address}</span>}
    </label>
    {isAdmin && <label className="flex flex-col gap-1 text-sm font-medium">Customer owner
      <select className={fieldClass} value={owner} onChange={(e) => setOwner(e.target.value)} disabled={assignees.loading || !!assignees.error} aria-invalid={!!fieldErrors.assignedTo}>
        <option value="">{assignees.loading ? "Loading employees…" : "Unassigned"}</option>
        {owner && !assignees.data?.some((person) => person.id === owner) && <option value={owner}>Former or unavailable employee</option>}
        {assignees.data?.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName ?? ""}</option>)}
      </select>
      {assignees.error && <span className="text-xs text-rose-600">Employee list unavailable: {assignees.error} <button type="button" className="underline" onClick={assignees.reload}>Retry</button></span>}
      {fieldErrors.assignedTo && <span className="text-xs text-rose-600">{fieldErrors.assignedTo}</span>}
    </label>}
    <label className="flex flex-col gap-1 text-sm font-medium">Converted by (optional)
      {can("user:read") && !users.error ? <select className={fieldClass} value={form.convertedBy ?? ""} onChange={(e) => set("convertedBy", e.target.value)} disabled={users.loading}>
        <option value="">{users.loading ? "Loading employees…" : "Not assigned"}</option>
        {form.convertedBy && !employees.some((employee) => employee.id === form.convertedBy) && <option value={form.convertedBy}>Current employee ({form.convertedBy})</option>}
        {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.firstName} {employee.lastName ?? ""} ({employee.employeeCode})</option>)}
      </select> : <input className={fieldClass} value={form.convertedBy ?? ""} onChange={(e) => set("convertedBy", e.target.value)} placeholder="CRM employee user UUID" aria-invalid={!!fieldErrors.convertedBy} />}
      {users.error && <span className="text-xs text-[var(--muted)]">Employee list unavailable: {users.error}. Enter a UUID or leave blank.</span>}
      {fieldErrors.convertedBy && <span className="text-xs text-rose-600">{fieldErrors.convertedBy}</span>}
    </label>
    <Button type="submit" variant="primary" disabled={saving || (can("user:read") && users.loading)}>{saving ? "Saving…" : customer ? "Save changes" : "Create customer"}</Button>
  </form>;
}
