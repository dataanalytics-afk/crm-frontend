"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useApiData } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";

type Enquiry = {
  id: string;
  type: string;
  name: string;
  company: string | null;
  phone: string;
  email: string | null;
  city: string | null;
  product: string | null;
  quantity: string | null;
  message: string | null;
  source: string | null;
  status: string;
  notes: string | null;
  repeatCount: number;
  createdAt: string;
};
type Inbox = { rows: Enquiry[]; counts: Record<string, number>; statuses: string[]; types: string[] };

const TYPE_LABEL: Record<string, string> = {
  bulk: "Bulk supply",
  dealership: "Dealership",
  white_label: "White label",
  export: "Export",
  product: "Product question",
  other: "Other",
};
const tone = (s: string) => (s === "new" ? "blue" : s === "won" ? "green" : s === "lost" ? "rose" : "amber");
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`;

export default function EnquiriesPage() {
  const toast = useToast();
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload, mutate } = useApiData<Inbox>(`/enquiries${filter ? `?status=${filter}` : ""}`);
  const [open, setOpen] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  async function update(e: Enquiry, patch: { status?: string; notes?: string }) {
    setSaving(e.id);
    try {
      const row = await api<Enquiry>(`/enquiries/${e.id}`, { method: "PATCH", body: patch });
      mutate((d) => ({ ...d, rows: d.rows.map((r) => (r.id === e.id ? row : r)) }));
      if (patch.status) reload();
      toast("Enquiry updated", "success");
    } catch (err) {
      toast(errorMessage(err, "Update failed"), "error");
    } finally {
      setSaving(null);
    }
  }

  const total = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        title="Enquiries"
        subtitle="Bulk, dealership, white-label and export enquiries from the website"
        actions={<Button onClick={reload} disabled={loading}>{loading ? "Loading…" : "Refresh"}</Button>}
      />

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div role="tablist" aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {[["", `All (${total})`], ...(data?.statuses ?? []).map((s) => [s, `${s[0].toUpperCase()}${s.slice(1)} (${data?.counts[s] ?? 0})`])].map(([v, l]) => (
          <button
            key={v || "all"}
            role="tab"
            type="button"
            aria-selected={filter === v}
            onClick={() => setFilter(v)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${filter === v ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            {l}
          </button>
        ))}
      </div>

      <Card>
        {loading && !data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : !data?.rows.length ? (
          <EmptyState title="No enquiries here yet" body="New website enquiries appear here as soon as they're sent." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.rows.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setOpen(open === e.id ? null : e.id)}
                  aria-expanded={open === e.id}
                  className="flex w-full flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-left hover:bg-slate-50"
                >
                  <span className="min-w-48 flex-1">
                    <span className="font-medium text-slate-900">{e.name}</span>
                    {e.company && <span className="text-slate-500"> · {e.company}</span>}
                    <span className="block text-xs text-slate-500">
                      {TYPE_LABEL[e.type] ?? e.type}
                      {e.product ? ` · ${e.product}` : ""}
                      {e.city ? ` · ${e.city}` : ""}
                    </span>
                  </span>
                  <span className="text-sm tabular-nums text-slate-700">{e.phone}</span>
                  {e.repeatCount > 0 && <Badge tone="amber">{e.repeatCount + 1}× in 24h</Badge>}
                  <Badge tone={tone(e.status)}>{e.status}</Badge>
                  <span className="text-xs text-slate-500">
                    {new Date(e.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </button>
                {open === e.id && (
                  <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 px-4 py-4 md:grid-cols-2">
                    <dl className="space-y-1.5 text-sm">
                      {(
                        [
                          ["Phone", e.phone],
                          ["Email", e.email],
                          ["City", e.city],
                          ["Product", e.product],
                          ["Quantity", e.quantity],
                          ["From page", e.source],
                        ] as [string, string | null][]
                      ).map(([k, v]) => (
                        <div key={k} className="flex gap-2">
                          <dt className="w-24 shrink-0 text-slate-500">{k}</dt>
                          <dd className="text-slate-900">{v || "—"}</dd>
                        </div>
                      ))}
                      {e.message && <p className="whitespace-pre-line rounded-lg bg-white p-3 text-slate-700">{e.message}</p>}
                      <div className="flex gap-3 pt-2">
                        <a href={`tel:${e.phone}`} className="text-sm font-semibold text-blue-700 hover:underline">Call</a>
                        <a href={waLink(e.phone)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-emerald-700 hover:underline">
                          WhatsApp
                        </a>
                        {e.email && <a href={`mailto:${e.email}`} className="text-sm font-semibold text-blue-700 hover:underline">Email</a>}
                      </div>
                    </dl>
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-slate-700">
                        Status
                        <select
                          value={e.status}
                          disabled={saving === e.id}
                          onChange={(ev) => void update(e, { status: ev.target.value })}
                          className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {(data.statuses ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Notes
                        <textarea
                          rows={4}
                          value={notes[e.id] ?? e.notes ?? ""}
                          onChange={(ev) => setNotes((n) => ({ ...n, [e.id]: ev.target.value }))}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          placeholder="Call summary, quote sent, follow-up date…"
                        />
                      </label>
                      <Button
                        onClick={() => void update(e, { notes: notes[e.id] ?? "" })}
                        disabled={saving === e.id || notes[e.id] === undefined || notes[e.id] === (e.notes ?? "")}
                      >
                        {saving === e.id ? "Saving…" : "Save notes"}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
