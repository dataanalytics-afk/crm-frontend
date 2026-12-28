"use client";

import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { callLabels, completeCustomerCall, createCustomerCall, customerCallsPath, type CallAssignee, type CustomerCallInput, type CustomerCallPage } from "@/lib/customers";
import { Button, Card, EmptyState, fieldClass, Skeleton } from "@/components/ui";

const initial: CustomerCallInput = { outcome: "connected", response: null, interest: null, nextAction: "none", followUpAt: null, assignedTo: null };
const outcomes = ["connected", "no_answer", "busy", "switched_off", "wrong_number", "callback_requested"] as const;
const interests = ["needs_quote", "has_stock", "order_expected", "not_interested"] as const;
const actions = ["call", "visit", "send_quote", "send_sample", "none"] as const;


export default function CustomerCalls({ customerId }: { customerId: string }) {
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
    if ((form.outcome === "connected" || form.outcome === "callback_requested") && !form.response?.trim()) errors.response = "Describe the customer's response.";
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    const payload: CustomerCallInput = { ...form, response: form.response?.trim() || null, interest: form.interest || null, followUpAt: form.nextAction === "none" ? null : followUpAt!.toISOString(), ...(form.nextAction !== "none" && form.assignedTo?.trim() ? { assignedTo: form.assignedTo.trim() } : { assignedTo: undefined }) };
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
        <label className="flex flex-col gap-1 font-medium">Outcome *<select className={fieldClass} value={form.outcome} onChange={(e) => set("outcome", e.target.value as CustomerCallInput["outcome"])}>{outcomes.map((value) => <option key={value} value={value}>{callLabels[value]}</option>)}</select></label>
        <label className="flex flex-col gap-1 font-medium">Interest<select className={fieldClass} value={form.interest ?? ""} onChange={(e) => set("interest", e.target.value as CustomerCallInput["interest"] || null)}><option value="">Not specified</option>{interests.map((value) => <option key={value} value={value}>{callLabels[value]}</option>)}</select></label>
        <label className="flex flex-col gap-1 font-medium">Next action *<select className={fieldClass} value={form.nextAction} onChange={(e) => set("nextAction", e.target.value as CustomerCallInput["nextAction"])}>{actions.map((value) => <option key={value} value={value}>{callLabels[value]}</option>)}</select></label>
        {form.nextAction !== "none" && <label className="flex flex-col gap-1 font-medium">Follow-up date and time *<input type="datetime-local" required className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!fieldErrors.followUpAt} />{fieldErrors.followUpAt && <span className="text-xs text-rose-600">{fieldErrors.followUpAt}</span>}</label>}
        {form.nextAction !== "none" && <label className="flex flex-col gap-1 font-medium">Assign to employee<select className={fieldClass} value={form.assignedTo ?? ""} onChange={(e) => set("assignedTo", e.target.value || null)} disabled={assignees.loading || !!assignees.error}><option value="">Myself (default)</option>{assignees.data?.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName}</option>)}</select>{assignees.error && <span className="text-xs text-rose-600">{assignees.error} <button type="button" className="underline" onClick={assignees.reload}>Retry</button></span>}{fieldErrors.assignedTo && <span className="text-xs text-rose-600">{fieldErrors.assignedTo}</span>}</label>}
      </div>
      <label className="flex flex-col gap-1 font-medium">Response / notes<textarea className={`${fieldClass} h-24 py-2`} value={form.response ?? ""} onChange={(e) => set("response", e.target.value)} /></label>
      {fieldErrors.response && <p className="text-xs text-rose-600">{fieldErrors.response}</p>}
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Logging…" : "Log call"}</Button>
    </form></Card>}
    {!can("customer:update") && error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    {!can("customer:update") && notice && <p role="status" className="text-sm text-emerald-600">{notice}</p>}
    <Card title="Call timeline" aside={<Button onClick={query.reload} disabled={query.loading} size="sm">Refresh</Button>}>
      {query.error && <p role="alert" className="p-4 text-sm text-rose-600">{query.error} <button className="underline" onClick={query.reload}>Retry</button></p>}
      {query.loading ? <Skeleton className="m-4 h-40" /> : !query.error && (!query.data?.rows.length ? <EmptyState title="No calls logged" body="Log the first customer call above." /> : <ol className="divide-y divide-[var(--border)]">{query.data.rows.map((call) => <li key={call.id} className="space-y-2 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{callLabels[call.outcome]}</strong><time className="text-[var(--muted)]" dateTime={call.createdAt}>{new Date(call.createdAt).toLocaleString("en-IN")}</time></div>
        {call.response && <p className="whitespace-pre-wrap break-words">{call.response}</p>}
        <p className="text-[var(--muted)]">Interest: {call.interest ? callLabels[call.interest] : "—"} · Next: {callLabels[call.nextAction]}</p>
        {call.followUpAt && <p>Follow-up: <time dateTime={call.followUpAt}>{new Date(call.followUpAt).toLocaleString("en-IN")}</time>{call.assignedTo && <span className="break-all text-[var(--muted)]"> · Assigned to {displayName(call.assignedTo)}</span>}</p>}
        <p className="text-xs text-[var(--muted)]">Logged by {displayName(call.createdBy)}{call.completedAt ? ` · Completed ${new Date(call.completedAt).toLocaleString("en-IN")}${call.completedBy ? ` by ${displayName(call.completedBy)}` : ""}` : ""}</p>
        {can("customer:update") && (user?.role === "admin" || call.assignedTo === user?.id) && call.nextAction !== "none" && !call.completedAt && <Button size="sm" disabled={!!completing} onClick={() => void complete(call.id)}>{completing === call.id ? "Completing…" : "Mark complete"}</Button>}
      </li>)}</ol>)}
    </Card>
    <div className="flex items-center gap-3 text-sm"><Button disabled={cursors.length === 1 || query.loading} onClick={() => setCursors((current) => current.slice(0, -1))}>Previous</Button><span>Page {cursors.length}</span><Button disabled={!query.data?.nextCursor || query.loading || !!query.error} onClick={() => { if (query.data?.nextCursor) setCursors((current) => [...current, query.data!.nextCursor!]); }}>Next</Button></div>
  </div>;
}
