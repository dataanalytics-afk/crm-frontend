"use client";

import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { callLabels, completeCustomerCall, createCustomerCall, customerCallsPath, type CallAssignee, type CustomerCallInput, type CustomerCallPage } from "@/lib/customers";
import { Button, Card, EmptyState, fieldClass, Skeleton } from "@/components/ui";

const initial: CustomerCallInput = { purpose: "product_requirement", outcome: "connected", response: null, interest: null, nextAction: "none", followUpAt: null };
const actions = ["call", "send_quote", "visit", "send_sample"] as const;

export default function CustomerCalls({ customerId, ownerId }: { customerId: string; ownerId: string | null }) {
  const { can, user } = useAuth();
  const assignees = useApiData<CallAssignee[]>(can("customer:read") ? `/customers/${encodeURIComponent(customerId)}/call-assignees` : null);
  const names = new Map(assignees.data?.map((person) => [person.id, `${person.firstName} ${person.lastName ?? ""}`.trim()]));
  const displayName = (id: string | null) => id ? names.get(id) ?? "Former or unavailable employee" : "Unknown";
  const [cursors, setCursors] = useState<string[]>([""]);
  const query = useApiData<CustomerCallPage>(can("customer:read") ? customerCallsPath(customerId, cursors.at(-1)) : null);
  const [form, setForm] = useState<CustomerCallInput>(initial);
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CustomerCallInput>(key: K, value: CustomerCallInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null); setNotice(null); setFieldErrors({});
    const followUpAt = date ? new Date(date) : null;
    const errors: Record<string, string> = {};
    if (form.nextAction !== "none" && (!followUpAt || !Number.isFinite(followUpAt.getTime()) || followUpAt.getTime() <= Date.now())) errors.followUpAt = "Choose a future date and time.";
    if ((form.outcome === "connected" || form.outcome === "callback_requested") && !form.response?.trim()) errors.response = "Briefly note what the client said.";
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    const payload: CustomerCallInput = {
      ...form,
      response: form.response?.trim() || null,
      interest: null,
      followUpAt: form.nextAction === "none" ? null : followUpAt!.toISOString(),
      assignedTo: form.nextAction === "visit" ? form.assignedTo || null : null,
    };
    setSaving(true);
    try {
      await createCustomerCall(customerId, payload);
      setForm(initial); setDate(""); setCursors([""]); query.reload();
      setNotice("Call logged. Existing follow-ups were not changed.");
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFieldErrors(Object.fromEntries(err.errors.map((item) => [item.field, item.message])));
    } finally { setSaving(false); }
  }

  async function complete(callId: string) {
    if (completing) return;
    setCompleting(callId); setError(null); setNotice(null);
    try { await completeCustomerCall(customerId, callId); query.reload(); setNotice("Follow-up completed."); }
    catch (err) { setError(errorMessage(err)); }
    finally { setCompleting(null); }
  }

  return <div className="mt-5 space-y-5">
    {can("customer:update") && <Card title="Log a call"><form onSubmit={submit} className="space-y-4 p-5 text-sm">
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      {notice && <p role="status" className="text-emerald-600">{notice}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-medium">Reason for call *<select className={fieldClass} value={form.purpose} onChange={(e) => set("purpose", e.target.value as CustomerCallInput["purpose"])}><option value="product_requirement">Product requirement</option><option value="payment">Payment</option></select></label>
        <label className="flex flex-col gap-1 font-medium">Result *<select className={fieldClass} value={form.outcome} onChange={(e) => set("outcome", e.target.value as CustomerCallInput["outcome"])}><option value="connected">Spoke to client</option><option value="no_answer">No answer</option><option value="callback_requested">Requested callback</option><option value="busy">Busy</option><option value="switched_off">Switched off</option><option value="wrong_number">Wrong number</option></select></label>
      </div>
      <label className="flex flex-col gap-1 font-medium">What did the client say?{form.outcome === "connected" || form.outcome === "callback_requested" ? " *" : " (optional)"}<textarea className={`${fieldClass} h-20 py-2`} maxLength={10000} required={form.outcome === "connected" || form.outcome === "callback_requested"} value={form.response ?? ""} onChange={(e) => set("response", e.target.value)} placeholder={form.purpose === "payment" ? "E.g. client says payment will be made after dispatch (not verified by Accounts)" : "E.g. asked for a quote for 20 units"} aria-invalid={!!fieldErrors.response} /></label>
      {fieldErrors.response && <p className="text-xs text-rose-600">{fieldErrors.response}</p>}
      <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={form.nextAction !== "none"} onChange={(e) => { set("nextAction", e.target.checked ? "call" : "none"); if (!e.target.checked) { set("assignedTo", null); setDate(""); } }} />Schedule a next step</label>
      {form.nextAction !== "none" && <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-medium">Next step *<select className={fieldClass} value={form.nextAction} onChange={(e) => { set("nextAction", e.target.value as CustomerCallInput["nextAction"]); set("assignedTo", null); }}>{actions.map((value) => <option key={value} value={value}>{callLabels[value]}</option>)}</select></label>
        <label className="flex flex-col gap-1 font-medium">When *<input type="datetime-local" required className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!fieldErrors.followUpAt} />{fieldErrors.followUpAt && <span className="text-xs text-rose-600">{fieldErrors.followUpAt}</span>}</label>
        {form.nextAction === "visit" && <label className="flex flex-col gap-1 font-medium">Visit by (optional)<select className={fieldClass} value={form.assignedTo ?? ""} onChange={(e) => set("assignedTo", e.target.value || null)} disabled={assignees.loading || !!assignees.error}><option value="">Owner, or me if unassigned</option>{assignees.data?.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName ?? ""}</option>)}</select>{assignees.error && <span className="text-xs text-rose-600">Employee list unavailable: {assignees.error} <button type="button" className="underline" onClick={assignees.reload}>Retry</button></span>}{fieldErrors.assignedTo && <span className="text-xs text-rose-600">{fieldErrors.assignedTo}</span>}</label>}
        <p className="self-center text-xs text-[var(--muted)]">{ownerId ? `Default: ${displayName(ownerId)}${names.has(ownerId) ? "" : " (or you if unavailable)"}` : "No owner assigned: defaults to you."}</p>
      </div>}
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Logging…" : "Log call"}</Button>
    </form></Card>}
    {!can("customer:update") && error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    {!can("customer:update") && notice && <p role="status" className="text-sm text-emerald-600">{notice}</p>}
    <Card title="Call timeline" aside={<Button onClick={query.reload} disabled={query.loading} size="sm">Refresh</Button>}>
      {query.error && <p role="alert" className="p-4 text-sm text-rose-600">{query.error} <button type="button" className="underline" onClick={query.reload}>Retry</button></p>}
      {query.loading ? <Skeleton className="m-4 h-40" /> : !query.error && (!query.data?.rows.length ? <EmptyState title="No calls logged" body="Log the first customer call above." /> : <ol className="divide-y divide-[var(--border)]">{query.data.rows.map((call) => <li key={call.id} className="space-y-2 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{call.purpose ? `${callLabels[call.purpose]} · ` : ""}{callLabels[call.outcome]}</strong><time className="text-[var(--muted)]" dateTime={call.createdAt}>{new Date(call.createdAt).toLocaleString("en-IN")}</time></div>
        {call.response && <p className="whitespace-pre-wrap break-words">{call.response}</p>}
        <p className="text-[var(--muted)]">{call.interest ? `Interest: ${callLabels[call.interest]} · ` : ""}Next: {callLabels[call.nextAction]}</p>
        {call.followUpAt && <p>Follow-up: <time dateTime={call.followUpAt}>{new Date(call.followUpAt).toLocaleString("en-IN")}</time>{call.assignedTo && <span className="text-[var(--muted)]"> · Assigned to {displayName(call.assignedTo)}</span>}</p>}
        <p className="text-xs text-[var(--muted)]">Logged by {displayName(call.createdBy)}{call.completedAt ? ` · Completed ${new Date(call.completedAt).toLocaleString("en-IN")}${call.completedBy ? ` by ${displayName(call.completedBy)}` : ""}` : ""}</p>
        {can("customer:update") && (user?.role === "admin" || call.assignedTo === user?.id) && call.nextAction !== "none" && !call.completedAt && <Button size="sm" disabled={!!completing} onClick={() => void complete(call.id)}>{completing === call.id ? "Completing…" : "Mark complete"}</Button>}
      </li>)}</ol>)}
    </Card>
    <div className="flex items-center gap-3 text-sm"><Button disabled={cursors.length === 1 || query.loading} onClick={() => setCursors((current) => current.slice(0, -1))}>Previous</Button><span>Page {cursors.length}</span><Button disabled={!query.data?.nextCursor || query.loading || !!query.error} onClick={() => { const next = query.data?.nextCursor; if (next) setCursors((current) => [...current, next]); }}>Next</Button></div>
  </div>;
}
