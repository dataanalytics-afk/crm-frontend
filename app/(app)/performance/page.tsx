"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { dayLabel } from "@/lib/mis";
import { useToast } from "@/lib/toast";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type Person = {
  person: string;
  today: number;
  todayTarget: number;
  todayPct: number;
  monthVisits: number;
  daysWorked: number;
  daysMet: number;
  avgPerDay: number;
  newCustomers: number;
  newTarget: number;
  newPct: number;
  uniqueCustomers: number;
  converted: number;
  convertedCustomers: number;
  conversionPct: number;
  missed: number;
};
type Report = {
  date: string;
  monthStart: string;
  targets: { daily: number; newMonthly: number; inactiveDays: number; convWindow: number };
  people: Person[];
  missed: { date: string; person: string; customer: string }[];
  inactive: { customer: string; owner: string; lastVisit: string; note: string }[];
  crmCustomers: number;
  unmatchedVisits: number;
  ordersAvailable: boolean;
  ordersUnmatched: number;
  newCustomersUnassigned: number;
};

const LIST_LIMIT = 300;

function Progress({ pct }: { pct: number }) {
  const color = pct >= 100 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-rose-500";
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200" aria-hidden>
        <span className={`block h-full rounded-full ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </span>
      <span className="tabular-nums">{pct}%</span>
    </span>
  );
}

export default function PerformancePage() {
  const { can } = useAuth();
  const toast = useToast();
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const [forceKey, setForceKey] = useState("");
  const [sending, setSending] = useState(false);
  const [inactiveOwner, setInactiveOwner] = useState("");

  const { data: loaded, error, loading } = useApiData<Report>(
    date ? `/sales/performance?date=${date}${forceKey ? `&force=1&k=${forceKey}` : ""}` : null,
  );
  const data = loaded?.date === date ? loaded : undefined;

  const tot = (data?.people ?? []).reduce(
    (a, p) => ({ today: a.today + p.today, month: a.month + p.monthVisits, fresh: a.fresh + p.newCustomers, conv: a.conv + p.converted }),
    { today: 0, month: 0, fresh: 0, conv: 0 },
  );
  const owners = [...new Set((data?.inactive ?? []).map((c) => c.owner))].sort();
  const inactive = (data?.inactive ?? []).filter((c) => !inactiveOwner || c.owner === inactiveOwner);

  async function email(monthly: boolean) {
    if (!confirm(`Email the ${monthly ? "monthly" : "daily"} performance report for ${date}?`)) return;
    setSending(true);
    try {
      const res = await api<{ result: string }>("/sales/performance/email", { method: "POST", body: { date, monthly } });
      toast(`Email ${res.result}`, "success");
    } catch (err) {
      toast(errorMessage(err, "Email failed"), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Sales performance"
        subtitle={data ? `Month to date: ${dayLabel(data.monthStart)} – ${dayLabel(data.date)}` : "Visits, new customers and conversion by salesperson"}
        actions={
          <>
            <DateField id="sp-date" label="As of" value={date} max={today || undefined} onChange={setPicked} />
            <Button onClick={() => setForceKey(String(Date.now()))} disabled={loading}>
              {loading ? "Loading…" : "Refresh"}
            </Button>
            {can("mis:sync") && (
              <>
                <Button onClick={() => void email(false)} disabled={!data || sending}>Email daily</Button>
                <Button onClick={() => void email(true)} disabled={!data || sending}>Email monthly</Button>
              </>
            )}
          </>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {data && !data.ordersAvailable && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Conversion needs the Mittal Sales sheet. Connect Google Sheets on the server to see it — everything else is live.
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {loading && !data ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <StatCard label="Visits today" value={data ? tot.today : "—"} sub={data ? `target ${data.targets.daily} per person` : undefined} />
            <StatCard label="Visits this month" value={data ? tot.month : "—"} sub="completed" />
            <StatCard label="New customers" value={data ? tot.fresh : "—"} sub={data ? `target ${data.targets.newMonthly} per person` : undefined} />
            <StatCard
              label="Conversion"
              value={data ? (data.ordersAvailable ? `${tot.month ? Math.round((tot.conv / tot.month) * 100) : 0}%` : "—") : "—"}
              sub={data ? `order within ${data.targets.convWindow} days of a visit` : undefined}
            />
            <StatCard label="Inactive customers" value={data?.inactive.length ?? "—"} sub={data ? `no visit in ${data.targets.inactiveDays}+ days` : undefined} />
          </>
        )}
      </div>

      <Card title="By salesperson">
        {loading && !data ? (
          <Skeleton className="m-4 h-40" />
        ) : !data?.people.length ? (
          <EmptyState title="No visits this month yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <th className="px-4 py-2.5 font-medium">Salesperson</th>
                  <th className="px-4 py-2.5 font-medium">Today vs target</th>
                  <th className="px-4 py-2.5 text-right font-medium">Month visits</th>
                  <th className="px-4 py-2.5 text-right font-medium">Target met</th>
                  <th className="px-4 py-2.5 font-medium">New customers</th>
                  <th className="px-4 py-2.5 text-right font-medium">Conversion</th>
                  <th className="px-4 py-2.5 text-right font-medium">Missed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.people.map((p) => (
                  <tr key={p.person}>
                    <td className="px-4 py-2 font-medium text-slate-900">{p.person}</td>
                    <td className="px-4 py-2">
                      <span className="mb-0.5 block tabular-nums text-slate-700">{p.today} / {p.todayTarget}</span>
                      <Progress pct={p.todayPct} />
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {p.monthVisits}
                      <span className="block text-xs text-slate-500">avg {p.avgPerDay}/day</span>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{p.daysMet} of {p.daysWorked} days</td>
                    <td className="px-4 py-2">
                      <span className="mb-0.5 block tabular-nums text-slate-700">{p.newCustomers} / {p.newTarget}</span>
                      <Progress pct={p.newPct} />
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {data.ordersAvailable ? `${p.conversionPct}%` : "—"}
                      {data.ordersAvailable && <span className="block text-xs text-slate-500">{p.converted} visits · {p.convertedCustomers} customers</span>}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {p.missed ? <Badge tone="rose">{p.missed}</Badge> : <span className="text-slate-400">0</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
            {data.crmCustomers.toLocaleString("en-IN")} Trackolap customers · {data.unmatchedVisits} visit(s) not matched to a customer
            {data.newCustomersUnassigned ? ` · ${data.newCustomersUnassigned} new customer(s) whose owner isn't a salesperson` : ""}
            {data.ordersAvailable && data.ordersUnmatched ? ` · ${data.ordersUnmatched} Mittal order(s) whose customer name isn't in Trackolap` : ""}
          </p>
        )}
      </Card>

      {data && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card title={`Missed planned visits (${data.missed.length})`}>
            {data.missed.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No missed planned visits this month.</p>
            ) : (
              <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {data.missed.slice(0, LIST_LIMIT).map((m, i) => (
                  <li key={i} className="flex justify-between gap-3 px-4 py-2 text-sm">
                    <span>
                      <span className="font-medium text-slate-900">{m.customer || "Unnamed visit"}</span>
                      <span className="block text-xs text-slate-500">{m.person}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{dayLabel(m.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={`Inactive customers (${inactive.length})`}
            aside={
              <select aria-label="Filter by salesperson" value={inactiveOwner} onChange={(e) => setInactiveOwner(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm">
                <option value="">All owners</option>
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            }
          >
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {inactive.slice(0, LIST_LIMIT).map((c, i) => (
                <li key={`${c.customer}-${i}`} className="flex justify-between gap-3 px-4 py-2 text-sm">
                  <span>
                    <span className="font-medium text-slate-900">{c.customer}</span>
                    <span className="block text-xs text-slate-500">{c.owner}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">{c.note}</span>
                </li>
              ))}
            </ul>
            {inactive.length > LIST_LIMIT && (
              <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                Showing the first {LIST_LIMIT} of {inactive.length}. Pick an owner to narrow the list.
              </p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
