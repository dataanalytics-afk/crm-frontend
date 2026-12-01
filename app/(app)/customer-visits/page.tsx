"use client";

import { Fragment, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useApiData, useToday } from "@/lib/hooks";
import { dayLabel } from "@/lib/mis";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type CustomerRow = {
  key: string;
  name: string;
  mobile: string;
  visits: number;
  activeDays: number;
  firstVisit: string;
  lastVisit: string;
  daysSinceLast: number;
  avgGapDays: number | null;
  frequency: string;
  employees: { name: string; visits: number }[];
};
type NotVisited = { name: string; mobile: string; owner: string; created: string; lastVisit: string; daysSinceLast: number | null };
type Report = {
  from: string;
  to: string;
  days: number;
  totalVisits: number;
  totalCustomers: number;
  repeatCustomers: number;
  avgVisitsPerCustomer: number;
  tasksLoaded: number;
  loadedAt: number;
  historyFrom: string;
  oldestDay: string;
  newestDay: string;
  activeCustomers: number;
  trackolapCustomers: number;
  customers: CustomerRow[];
  salespeople: string[];
  notVisited: NotVisited[];
};
type Visit = { ts: number; date: string; time: string; endTime: string; minutes: number; employee: string; type: string; remarks: string };

const PAGE = 50;
const matchesQuery = (q: string, name: string, mobile: string) => !q || name.toLowerCase().includes(q) || mobile.includes(q);
const ago = (n: number | null) => (n === null ? "—" : n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

export default function CustomerVisitsPage() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const [days, setDays] = useState(90);
  const [forceKey, setForceKey] = useState("");
  const [mode, setMode] = useState<"visits" | "not">("visits");
  const [salesperson, setSalesperson] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"visits" | "freq" | "stale">("visits");
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [owner, setOwner] = useState("");
  const [nvSort, setNvSort] = useState<"stale" | "name" | "owner">("stale");
  const [shown, setShown] = useState(PAGE);

  const path = date ? `/sales/customer-visits?date=${date}&days=${days}${mode === "visits" && salesperson ? `&employee=${encodeURIComponent(salesperson)}` : ""}${forceKey ? `&force=1&k=${forceKey}` : ""}` : null;
  const { data: loaded, error, loading } = useApiData<Report>(path);
  const data = loading ? undefined : loaded;

  const q = query.trim().toLowerCase();

  const visited = useMemo(() => {
    let list = (data?.customers ?? []).filter((c) => matchesQuery(q, c.name, c.mobile) && (!repeatOnly || c.visits > 1));
    if (sort === "freq") list = list.filter((c) => c.avgGapDays !== null).sort((a, b) => a.avgGapDays! - b.avgGapDays! || b.visits - a.visits);
    if (sort === "stale") list = [...list].sort((a, b) => b.daysSinceLast - a.daysSinceLast);
    return list;
  }, [data, q, repeatOnly, sort]);

  const notVisited = useMemo(() => {
    let list = (data?.notVisited ?? []).filter((c) => matchesQuery(q, c.name, c.mobile) && (!owner || c.owner === owner));
    if (nvSort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (nvSort === "owner") list = [...list].sort((a, b) => a.owner.localeCompare(b.owner) || a.name.localeCompare(b.name));
    return list;
  }, [data, q, owner, nvSort]);

  const owners = useMemo(() => [...new Set((data?.notVisited ?? []).map((c) => c.owner).filter(Boolean))].sort(), [data]);
  const list = mode === "visits" ? visited : notVisited;
  const partial = data && data.oldestDay && data.oldestDay > data.from;

  return (
    <>
      <PageHeader
        title="Customer visits"
        subtitle="How often each customer is visited, and who hasn't been visited"
        actions={
          <>
            <DateField id="cv-date" label="Up to" value={date} max={today || undefined} onChange={(d) => { setPicked(d); setSalesperson(""); setShown(PAGE); }} />
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Period
              <select
                value={days}
                onChange={(e) => { setDays(Number(e.target.value)); setSalesperson(""); setShown(PAGE); }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {[30, 60, 90, 180, 365].map((d) => (
                  <option key={d} value={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => setForceKey(String(Date.now()))} disabled={loading}>
              {loading ? "Loading…" : "Refresh from Trackolap"}
            </Button>
          </>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {loading && !data ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <StatCard label="Customers visited" value={data?.totalCustomers ?? "—"} sub={data ? `${data.days}-day period` : undefined} />
            <StatCard label="Visits" value={data?.totalVisits ?? "—"} sub="completed" />
            <StatCard label="Repeat customers" value={data?.repeatCustomers ?? "—"} sub="2 or more visits" />
            <StatCard label="Visits / customer" value={data?.avgVisitsPerCustomer ?? "—"} />
            <StatCard label="Not visited" value={data?.notVisited.length ?? "—"} sub={data ? `all owners · of ${data.activeCustomers} active customers` : undefined} />
          </>
        )}
      </div>

      {data && (
        <p className={`mb-4 text-xs ${partial ? "text-rose-700" : "text-slate-500"}`}>
          {data.tasksLoaded.toLocaleString("en-IN")} visits loaded ({data.oldestDay} to {data.newestDay}) · {data.trackolapCustomers.toLocaleString("en-IN")} Trackolap customers
          {partial ? ` · History only starts ${data.oldestDay}, so this period is incomplete.` : ""}
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="List" className="inline-flex overflow-hidden rounded-lg border border-slate-300">
          {(
            [
              ["visits", `Visited (${data?.totalCustomers ?? 0})`],
              ["not", `Not visited (${data?.notVisited.length ?? 0})`],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => { setMode(m); setShown(PAGE); }}
              className={`px-3.5 py-2 text-sm font-medium ${mode === m ? "bg-blue-600 text-white" : "bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="text-sm text-slate-600">
          <span className="sr-only">Search customers</span>
          <input
            type="search"
            placeholder="Search name or mobile"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
            className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        {mode === "visits" ? (
          <>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Salesperson
              <select aria-label="Filter visits by salesperson" value={salesperson} onChange={(e) => { setSalesperson(e.target.value); setShown(PAGE); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">All salespeople</option>
                {(loaded?.salespeople ?? []).map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="visits">Most visits</option>
              <option value="freq">Most frequent</option>
              <option value="stale">Longest since last visit</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={repeatOnly} onChange={(e) => setRepeatOnly(e.target.checked)} />
              Repeat customers only
            </label>
          </>
        ) : (
          <>
            <select aria-label="Salesperson" value={owner} onChange={(e) => setOwner(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">All salespeople</option>
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <select aria-label="Sort" value={nvSort} onChange={(e) => setNvSort(e.target.value as typeof nvSort)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="stale">Longest since last visit</option>
              <option value="name">Customer name</option>
              <option value="owner">Salesperson</option>
            </select>
          </>
        )}
      </div>

      <Card>
        {loading && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState title={q ? "No customer matches your search" : mode === "visits" ? salesperson ? `No visits by ${salesperson} in this period` : "No visits in this period" : "Every active customer was visited"} />
        ) : mode === "visits" ? (
          <VisitedTable key={`${data!.to}-${data!.days}-${salesperson}`} rows={visited.slice(0, shown)} date={data!.to} days={data!.days} salesperson={salesperson} />
        ) : (
          <NotVisitedTable rows={notVisited.slice(0, shown)} historyFrom={data!.oldestDay} />
        )}
        {list.length > shown && (
          <div className="border-t border-slate-100 p-3 text-center">
            <Button onClick={() => setShown((n) => n + PAGE)}>Show more ({list.length - shown} left)</Button>
          </div>
        )}
      </Card>
    </>
  );
}

function VisitedTable({ rows, date, days, salesperson }: { rows: CustomerRow[]; date: string; days: number; salesperson: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, Visit[] | string>>({});

  async function toggle(key: string) {
    const next = open === key ? null : key;
    setOpen(next);
    if (!next || details[next]) return;
    try {
      const list = await api<Visit[]>(`/sales/customer-visits/${encodeURIComponent(key)}?date=${date}&days=${days}${salesperson ? `&employee=${encodeURIComponent(salesperson)}` : ""}`);
      setDetails((d) => ({ ...d, [key]: list }));
    } catch (err) {
      setDetails((d) => ({ ...d, [key]: errorMessage(err, "Could not load visits") }));
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            <th className="px-4 py-2.5 font-medium">Customer</th>
            <th className="px-4 py-2.5 text-right font-medium">Visits</th>
            <th className="px-4 py-2.5 font-medium">Pattern</th>
            <th className="px-4 py-2.5 font-medium">Avg gap</th>
            <th className="px-4 py-2.5 font-medium">Last visit</th>
            <th className="px-4 py-2.5 font-medium">Salespeople</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((c) => {
            const d = details[c.key];
            return (
              <Fragment key={c.key}>
                <tr className="align-top">
                  <td className="px-4 py-2">
                    <button type="button" onClick={() => void toggle(c.key)} aria-expanded={open === c.key} className="text-left">
                      <span aria-hidden className={`mr-1.5 inline-block text-slate-400 transition-transform ${open === c.key ? "rotate-90" : ""}`}>▸</span>
                      <span className="font-medium text-slate-900">{c.name}</span>
                      {c.mobile && <span className="block pl-4 text-xs text-slate-500">{c.mobile}</span>}
                    </button>
                  </td>
                  <td className="px-4 py-2 text-right font-semibold tabular-nums">{c.visits}</td>
                  <td className="px-4 py-2">
                    <Badge tone={c.avgGapDays === null ? "slate" : "green"}>{c.frequency}</Badge>
                    <span className="block text-xs text-slate-500">{c.activeDays} visit day(s)</span>
                  </td>
                  <td className="px-4 py-2 tabular-nums">{c.avgGapDays !== null ? `every ${c.avgGapDays} days` : "—"}</td>
                  <td className="px-4 py-2">
                    {dayLabel(c.lastVisit)}
                    <span className={`block text-xs ${c.daysSinceLast > 30 ? "text-rose-700" : c.daysSinceLast > 14 ? "text-amber-700" : "text-slate-500"}`}>
                      {ago(c.daysSinceLast)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-700">{c.employees.map((e) => `${e.name} (${e.visits})`).join(", ")}</td>
                </tr>
                {open === c.key && (
                  <tr>
                    <td colSpan={6} className="bg-slate-50/70 px-4 py-3">
                      {!d ? (
                        <p className="text-sm text-slate-500">Loading visits…</p>
                      ) : typeof d === "string" ? (
                        <p className="text-sm text-rose-700">{d}</p>
                      ) : (
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                              <th className="py-1.5 pr-3 font-medium">Date</th>
                              <th className="py-1.5 pr-3 font-medium">Time</th>
                              <th className="py-1.5 pr-3 font-medium">Salesperson</th>
                              <th className="py-1.5 pr-3 font-medium">Duration</th>
                              <th className="py-1.5 pr-3 font-medium">Type</th>
                              <th className="py-1.5 font-medium">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70">
                            {d.map((v) => (
                              <tr key={v.ts}>
                                <td className="py-1.5 pr-3 font-medium">{dayLabel(v.date)}</td>
                                <td className="py-1.5 pr-3 tabular-nums">{v.time}{v.endTime ? ` – ${v.endTime}` : ""}</td>
                                <td className="py-1.5 pr-3">{v.employee}</td>
                                <td className="py-1.5 pr-3 tabular-nums">{v.minutes ? `${v.minutes} min` : "—"}</td>
                                <td className="py-1.5 pr-3">{v.type || "—"}</td>
                                <td className="py-1.5">{v.remarks || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NotVisitedTable({ rows, historyFrom }: { rows: NotVisited[]; historyFrom: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            <th className="px-4 py-2.5 font-medium">Customer</th>
            <th className="px-4 py-2.5 font-medium">Salesperson</th>
            <th className="px-4 py-2.5 font-medium">Last visit</th>
            <th className="px-4 py-2.5 font-medium">Added</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((c, i) => (
            <tr key={`${c.name}-${i}`}>
              <td className="px-4 py-2">
                <span className="font-medium text-slate-900">{c.name}</span>
                {c.mobile && <span className="block text-xs text-slate-500">{c.mobile}</span>}
              </td>
              <td className="px-4 py-2 text-slate-700">{c.owner || "—"}</td>
              <td className="px-4 py-2">
                {c.lastVisit ? (
                  <>
                    {dayLabel(c.lastVisit)}
                    <span className={`block text-xs ${(c.daysSinceLast ?? 0) > 60 ? "text-rose-700" : "text-amber-700"}`}>{ago(c.daysSinceLast)}</span>
                  </>
                ) : (
                  <span className="text-xs text-rose-700">No visit since {historyFrom ? dayLabel(historyFrom) : "records began"}</span>
                )}
              </td>
              <td className="px-4 py-2 text-slate-600">{c.created ? dayLabel(c.created) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
