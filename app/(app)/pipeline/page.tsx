"use client";

import { useCallback, useMemo, useState } from "react";
import LeadDrawer from "@/components/LeadDrawer";
import { Icon } from "@/components/icons";
import { Button, EmptyState, PageHeader, Skeleton, StatCard, fieldClass } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useApiData } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import {
  STAGES, TYPE_LABEL, compactInr, exportEnquiries, followUpDelta, followUpLabel, isOpen, patchEnquiry,
  type Enquiry, type Inbox,
} from "@/lib/enquiries";

/** Lead id to open from the command palette (?open=<id>), read once on load. */
function initialOpenId() {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("open");
}

export default function PipelinePage() {
  const toast = useToast();
  const { data, error, loading, reload, mutate } = useApiData<Inbox>("/enquiries");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [openId, setOpenId] = useState<string | null>(initialOpenId);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.rows ?? []).filter((e) =>
      (!type || e.type === type) &&
      (!term || [e.name, e.company, e.phone, e.city, e.product, e.notes].some((v) => v?.toLowerCase().includes(term))));
  }, [data, q, type]);

  const columns = useMemo(() => STAGES.map((s) => {
    const items = rows.filter((e) => e.status === s.id);
    return { ...s, items, value: items.reduce((sum, e) => sum + (e.dealValue ?? 0), 0) };
  }), [rows]);

  const stats = useMemo(() => {
    const all = data?.rows ?? [];
    const open = all.filter(isOpen);
    const won = all.filter((e) => e.status === "won").length;
    const closed = won + all.filter((e) => e.status === "lost").length;
    return {
      openValue: open.reduce((s, e) => s + (e.dealValue ?? 0), 0),
      open: open.length,
      winRate: closed ? Math.round((won / closed) * 100) : null,
      wonValue: all.filter((e) => e.status === "won").reduce((s, e) => s + (e.dealValue ?? 0), 0),
      due: open.filter((e) => (followUpDelta(e.followUpAt) ?? 1) <= 0).length,
    };
  }, [data]);

  const replace = useCallback((row: Enquiry) => mutate((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? row : r)) })), [mutate]);

  async function move(lead: Enquiry, status: string) {
    if (lead.status === status) return;
    const before = lead;
    replace({ ...lead, status }); // optimistic
    try {
      replace(await patchEnquiry(lead.id, { status }));
      toast(`${lead.name} → ${STAGES.find((s) => s.id === status)?.label}`, "success");
      reload();
    } catch (err) {
      replace(before);
      toast(errorMessage(err, "Could not move enquiry"), "error");
    }
  }

  const lead = data?.rows.find((e) => e.id === openId) ?? null;
  const closeDrawer = useCallback(() => setOpenId(null), []);

  return (
    <div>
      <PageHeader
        title="Sales pipeline"
        subtitle="Drag enquiries between stages. Click a card for contact, value, follow-up and notes."
        actions={<>
          <Button onClick={() => exportEnquiries(rows, "pipeline")} disabled={!rows.length}><Icon name="download" size={16} />Export CSV</Button>
          <Button onClick={reload}><Icon name="sync" size={16} />Refresh</Button>
        </>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard accent label="Open pipeline" value={compactInr(stats.openValue)} sub={`${stats.open} open enquiries`} icon={<Icon name="pipeline" size={16} />} />
        <StatCard label="Won value" value={compactInr(stats.wonValue)} sub="All time" icon={<Icon name="trophy" size={16} />} />
        <StatCard label="Win rate" value={stats.winRate === null ? "—" : `${stats.winRate}%`} sub="Won ÷ closed" icon={<Icon name="target" size={16} />} />
        <StatCard label="Follow-ups due" value={stats.due} sub="Today or overdue" icon={<Icon name="bell" size={16} />} />
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search pipeline</span>
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, phone, city, product…" className={`${fieldClass} w-full pl-9`} />
        </label>
        <select value={type} onChange={(e) => setType(e.target.value)} className={`${fieldClass} sm:w-48`} aria-label="Filter by type">
          <option value="">All types</option>
          {(data?.types ?? Object.keys(TYPE_LABEL)).map((t) => <option key={t} value={t}>{TYPE_LABEL[t] ?? t}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">{STAGES.map((s) => <Skeleton key={s.id} className="h-80" />)}</div>
      ) : data && data.rows.length === 0 ? (
        <div className="crm-card"><EmptyState title="No enquiries yet" body="Enquiries from the Oltimo website forms will appear here as new leads." /></div>
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 xl:grid xl:grid-cols-5 xl:overflow-visible">
          {columns.map((col) => (
            <section key={col.id} aria-label={`${col.label} stage`}
              onDragOver={(e) => { e.preventDefault(); setOver(col.id); }}
              onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); const l = data?.rows.find((r) => r.id === dragId); if (l) void move(l, col.id); setDragId(null); }}
              className={`flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col rounded-2xl border bg-[var(--surface-2)]/60 transition-colors sm:w-72 xl:w-auto xl:max-w-none ${over === col.id ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--border)]"}`}>
              <header className="flex items-center gap-2 px-3 pb-2 pt-3">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.dot }} />
                <h2 className="text-sm font-extrabold">{col.label}</h2>
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs font-bold text-[var(--muted)]">{col.items.length}</span>
                <span className="ml-auto text-xs font-bold text-[var(--muted)]">{col.value ? compactInr(col.value) : ""}</span>
              </header>
              <ul className="flex min-h-24 flex-1 flex-col gap-2 p-2 xl:max-h-[calc(100vh-380px)] xl:overflow-y-auto">
                {col.items.map((e) => {
                  const due = isOpen(e) ? followUpDelta(e.followUpAt) : null;
                  return (
                    <li key={e.id}>
                      <article draggable onDragStart={() => setDragId(e.id)} onDragEnd={() => { setDragId(null); setOver(null); }}
                        className={`group cursor-grab rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-md active:cursor-grabbing ${dragId === e.id ? "opacity-40" : ""}`}>
                        <button type="button" onClick={() => setOpenId(e.id)} className="block w-full text-left">
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-1 text-sm font-bold">{e.name}</p>
                            {e.dealValue ? <span className="shrink-0 text-xs font-extrabold">{compactInr(e.dealValue)}</span> : null}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--muted)]">{[e.company, e.city].filter(Boolean).join(" · ") || e.phone}</p>
                          {e.product && <p className="mt-2 line-clamp-2 text-xs leading-5">{e.product}{e.quantity ? ` · ${e.quantity}` : ""}</p>}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--muted)]">{TYPE_LABEL[e.type] ?? e.type}</span>
                            {due !== null && <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${due < 0 ? "bg-rose-50 text-rose-700" : due === 0 ? "bg-amber-50 text-amber-800" : "bg-[var(--surface-2)] text-[var(--muted)]"}`}><Icon name="clock" size={11} />{followUpLabel(e.followUpAt)}</span>}
                            <span className="ml-auto text-[10.5px] text-[var(--muted)]">{new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                          </div>
                        </button>
                        {/* Touch-friendly stage move (drag & drop needs a mouse) */}
                        <label className="mt-2 flex items-center gap-2 border-t border-[var(--border)] pt-2 xl:hidden">
                          <span className="text-[11px] font-semibold text-[var(--muted)]">Move to</span>
                          <select value={e.status} onChange={(ev) => void move(e, ev.target.value)} className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold">
                            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                          </select>
                        </label>
                      </article>
                    </li>
                  );
                })}
                {col.items.length === 0 && <li className="grid flex-1 place-items-center rounded-xl border-2 border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted)]">Drop here</li>}
              </ul>
            </section>
          ))}
        </div>
      )}

      <LeadDrawer lead={lead} onClose={closeDrawer} onSaved={(row) => { replace(row); }} />
    </div>
  );
}
