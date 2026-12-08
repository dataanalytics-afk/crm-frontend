"use client";

import { useMemo, useState } from "react";
import { useApiData } from "@/lib/hooks";
import { dayLabel, inr } from "@/lib/mis";
import BarList from "@/components/BarList";
import LineChart from "@/components/LineChart";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type Order = {
  dateISO: string;
  employee: string;
  customer: string;
  description: string;
  customerType: string;
  paymentTerms: string;
  dispatchDate: string;
  dispatchStatus: string;
  orderValue: number;
  previousPending: string;
  previousPendingPaid: boolean;
  paymentReceived: number;
  outstanding: number;
  approval: string;
  remarks: string;
  currentStatus: string;
};
type Mittal = {
  kpis: { totalOrders: number; todaysDispatch: number; todaysOrders: number; activeSalesEmployees: number };
  months: { key: string; label: string; value: number }[];
  employees: { employeeName: string; approvalStatus: string }[];
  customers: string[];
  dispatchStatuses: { status: string; count: number }[];
  orders: Order[];
  today: string;
  lastUpdated: string;
};
type MittalTab = { tabName: string; headers: string[]; rows: string[][]; rowCount: number; lastUpdated: string };

const PAGE = 50;
const MONTH_COLUMNS = 6;
const tone = (s: string) => {
  const v = s.trim().toLowerCase();
  if (["dispatched", "shipped", "delivered", "approved", "yes", "paid", "received"].includes(v)) return "green" as const;
  if (["pending", "awaiting"].includes(v)) return "amber" as const;
  if (["rejected", "no", "cancelled"].includes(v)) return "rose" as const;
  return v ? ("blue" as const) : ("slate" as const);
};
const showDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? dayLabel(d, { day: "2-digit", month: "short", year: "numeric" }) : d || "—");

export default function MittalPage() {
  const [forceKey, setForceKey] = useState("");
  const [tab, setTab] = useState("");
  const { data, error, loading } = useApiData<Mittal>(`/sales/mittal${forceKey ? `?force=1&k=${forceKey}` : ""}`);
  const { data: sheetTabs, error: tabsError } = useApiData<{ activeTab: string; tabs: string[] }>("/sales/mittal/tabs");
  const activeTab = sheetTabs?.activeTab ?? "pending order new";
  const selectedTab = tab || activeTab;
  const showingOrders = selectedTab === activeTab;
  const tabPath = showingOrders ? null : `/sales/mittal/tab?tab=${encodeURIComponent(selectedTab)}${forceKey ? `&force=1&k=${forceKey}` : ""}`;
  const { data: tabData, error: tabError, loading: tabLoading } = useApiData<MittalTab>(tabPath);

  const [emp, setEmp] = useState("");
  const [month, setMonth] = useState("");
  const [cust, setCust] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      (data?.orders ?? []).filter(
        (o) =>
          (!emp || o.employee === emp) &&
          (!cust || o.customer === cust) &&
          (!status || (o.dispatchStatus || "Unknown") === status) &&
          (!month || o.dateISO.startsWith(month)),
      ),
    [data, emp, cust, status, month],
  );

  // every KPI follows the filters (the old tab only updated one card)
  const k = useMemo(() => {
    let value = 0, out = 0, paid = 0, cw = 0;
    for (const o of filtered) {
      value += o.orderValue;
      out += o.outstanding;
      paid += o.paymentReceived;
      if (o.customer) cw += o.orderValue;
    }
    return { value, out, paid, cw };
  }, [filtered]);

  const byEmployee = useMemo(() => {
    const m = new Map<string, { orders: number; value: number; out: number; paid: number; monthly: Record<string, number> }>();
    for (const o of filtered) {
      const e = m.get(o.employee) ?? { orders: 0, value: 0, out: 0, paid: 0, monthly: {} };
      e.orders++;
      e.value += o.orderValue;
      e.out += o.outstanding;
      e.paid += o.paymentReceived;
      if (o.dateISO) e.monthly[o.dateISO.slice(0, 7)] = (e.monthly[o.dateISO.slice(0, 7)] ?? 0) + o.orderValue;
      m.set(o.employee, e);
    }
    const order = (data?.employees ?? []).map((e) => e.employeeName);
    return [...m.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [filtered, data]);

  const monthCols = (data?.months ?? []).slice(0, MONTH_COLUMNS);
  const approvalOf = (name: string) => data?.employees.find((e) => e.employeeName === name)?.approvalStatus ?? "N/A";
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE, current * PAGE);
  const trend = [...(data?.months ?? [])].reverse().slice(-12);

  const select = "min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand)]";
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Mittal sales"
        subtitle={showingOrders ? (data ? `Sales report from "${activeTab}" · updated ${new Date(data.lastUpdated).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : `Sales report from "${activeTab}"`) : `Report from "${selectedTab}"`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {sheetTabs && <label className="flex items-center gap-2 text-sm text-[var(--muted)]">Sheet tab
              <select value={selectedTab} onChange={(event) => setTab(event.target.value)} className="max-w-52 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]">
                {sheetTabs.tabs.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>}
            <Button onClick={() => setForceKey(String(Date.now()))} disabled={loading || tabLoading}>
              {loading || tabLoading ? "Loading…" : "Refresh"}
            </Button>
          </div>
        }
      />

      {showingOrders && error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {tabsError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Could not load the tab list: {tabsError}</p>}

      {showingOrders && <div className="mt-5">

      {loading && !data ? (
        <Skeleton className="h-96" />
      ) : !data ? null : (
        <div className="space-y-6">
          <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-end">
            <select aria-label="Salesperson" value={emp} onChange={(e) => resetPage(setEmp)(e.target.value)} className={select}>
              <option value="">All salespeople</option>
              {data.employees.map((e) => (
                <option key={e.employeeName} value={e.employeeName}>{e.employeeName}</option>
              ))}
            </select>
            <select aria-label="Month" value={month} onChange={(e) => resetPage(setMonth)(e.target.value)} className={select}>
              <option value="">All months</option>
              {data.months.map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
            <select aria-label="Customer" value={cust} onChange={(e) => resetPage(setCust)(e.target.value)} className={select}>
              <option value="">All customers</option>
              {data.customers.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select aria-label="Dispatch status" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} className={select}>
              <option value="">All statuses</option>
              {data.dispatchStatuses.map((s) => (
                <option key={s.status} value={s.status}>{s.status} ({s.count})</option>
              ))}
            </select>
            {(emp || month || cust || status) && (
              <Button onClick={() => { setEmp(""); setMonth(""); setCust(""); setStatus(""); setPage(1); }}>Clear filters</Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Orders" labelClassName="text-blue-700 dark:text-blue-400" value={filtered.length} />
            <StatCard label="Order value" labelClassName="text-amber-700 dark:text-amber-400" value={inr(k.value)} />
            <StatCard label="Customer-wise sale" labelClassName="text-teal-700 dark:text-teal-400" value={inr(k.cw)} sub="orders with a customer" />
            <StatCard label="Outstanding" labelClassName="text-red-700 dark:text-red-400" value={inr(k.out)} />
            <StatCard label="Payments received" labelClassName="text-emerald-700 dark:text-emerald-400" value={inr(k.paid)} />
            <StatCard label="Dispatch date today" labelClassName="text-violet-700 dark:text-violet-400" value={filtered.filter((o) => o.dispatchDate === data.today).length} sub={`${filtered.filter((o) => o.dateISO === data.today).length} order(s) placed today · based on sheet dates`} />
          </div>

          <Card title="By salesperson" aside={<span className="text-xs text-[var(--muted)]">Scroll sideways for monthly details →</span>}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums" style={{ minWidth: 640 + monthCols.length * 110 }}>
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    <th className="px-4 py-2.5 font-medium">Salesperson</th>
                    <th className="px-4 py-2.5 text-right font-medium">Orders</th>
                    <th className="px-4 py-2.5 text-right font-medium">Total sales</th>
                    {monthCols.map((m) => (
                      <th key={m.key} className="px-4 py-2.5 text-right font-medium">{m.label}</th>
                    ))}
                    <th className="px-4 py-2.5 text-right font-medium">Outstanding</th>
                    <th className="px-4 py-2.5 text-right font-medium">Received</th>
                    <th className="px-4 py-2.5 font-medium">Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {byEmployee.map(([name, e]) => (
                    <tr key={name}>
                      <td className="px-4 py-2 font-medium text-slate-900">{name}</td>
                      <td className="px-4 py-2 text-right">{e.orders}</td>
                      <td className="px-4 py-2 text-right font-semibold">{inr(e.value)}</td>
                      {monthCols.map((m) => (
                        <td key={m.key} className="px-4 py-2 text-right text-slate-700">{e.monthly[m.key] ? inr(e.monthly[m.key]) : "—"}</td>
                      ))}
                      <td className="px-4 py-2 text-right">{inr(e.out)}</td>
                      <td className="px-4 py-2 text-right">{inr(e.paid)}</td>
                      <td className="px-4 py-2"><Badge tone={tone(approvalOf(name))}>{approvalOf(name)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Order value by salesperson">
              <div className="p-4">
                <BarList items={byEmployee.map(([n, e]) => ({ label: n, value: e.value })).sort((a, b) => b.value - a.value)} format={inr} />
              </div>
            </Card>
            <Card title="Outstanding by salesperson">
              <div className="p-4">
                <BarList items={byEmployee.map(([n, e]) => ({ label: n, value: e.out })).sort((a, b) => b.value - a.value)} format={inr} />
              </div>
            </Card>
            <Card title="Monthly order value (all salespeople)">
              <div className="p-4">
                {trend.length < 2 ? (
                  <p className="text-sm text-slate-500">Not enough months yet.</p>
                ) : (
                  <LineChart
                    title="Order value per month"
                    unit="₹"
                    labels={trend.map((m) => m.label)}
                    series={[{ key: "all", label: "Order value", values: trend.map((m) => m.value), colorIndex: 0 }]}
                  />
                )}
              </div>
            </Card>
            <Card title="Dispatch status">
              <div className="p-4">
                <BarList items={data.dispatchStatuses.map((s) => ({ label: s.status, value: s.count }))} format={(n) => `${n} orders`} />
              </div>
            </Card>
          </div>

          <Card title={`Orders (${filtered.length}) — newest first`}>
            {rows.length === 0 ? (
              <EmptyState title="No orders match these filters" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1300px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {["Date", "Salesperson", "Customer", "Description", "Type", "Terms", "Dispatch", "Status", "Order value", "Prev. pending", "Received", "Approval", "Remarks", "Current status"].map((h) => (
                        <th key={h} className="whitespace-nowrap px-3 py-2.5 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 align-top">
                    {rows.map((o, i) => (
                      <tr key={`${o.dateISO}-${o.customer}-${i}`}>
                        <td className="whitespace-nowrap px-3 py-2">{showDay(o.dateISO)}</td>
                        <td className="px-3 py-2">{o.employee}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{o.customer || "—"}</td>
                        <td className="max-w-56 px-3 py-2">{o.description || "—"}</td>
                        <td className="px-3 py-2">{o.customerType || "—"}</td>
                        <td className="px-3 py-2">{o.paymentTerms || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2">{showDay(o.dispatchDate)}</td>
                        <td className="px-3 py-2"><Badge tone={tone(o.dispatchStatus)}>{o.dispatchStatus || "N/A"}</Badge></td>
                        <td className="px-3 py-2 text-right tabular-nums">{inr(o.orderValue)}</td>
                        <td className="max-w-48 px-3 py-2">
                          {o.previousPending || "—"}
                          {o.previousPendingPaid && <span className="ml-1"><Badge tone="green">received</Badge></span>}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{inr(o.paymentReceived)}</td>
                        <td className="px-3 py-2"><Badge tone={tone(o.approval)}>{o.approval || "N/A"}</Badge></td>
                        <td className="max-w-56 px-3 py-2">{o.remarks || "—"}</td>
                        <td className="px-3 py-2"><Badge tone={tone(o.currentStatus)}>{o.currentStatus || "N/A"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {pages > 1 && (
              <div className="flex items-center justify-center gap-3 border-t border-slate-100 p-3 text-sm">
                <Button onClick={() => setPage(current - 1)} disabled={current <= 1}>Previous</Button>
                <span className="tabular-nums text-slate-600">Page {current} of {pages}</span>
                <Button onClick={() => setPage(current + 1)} disabled={current >= pages}>Next</Button>
              </div>
            )}
          </Card>
        </div>
      )}
      </div>}
      {!showingOrders && <div className="mt-6">
        {tabError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{tabError}</p>}
        {tabError ? null : tabLoading || !tabData || tabData.tabName !== selectedTab ? <Skeleton className="h-96" /> : <MittalTabViewer key={selectedTab} data={tabData} />}
      </div>}
    </>
  );
}

function MittalTabViewer({ data }: { data: MittalTab }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? data.rows.filter((row) => row.some((cell) => cell.toLocaleLowerCase().includes(needle))) : data.rows;
  }, [data.rows, query]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);
  const customerColumn = data.headers.findIndex((header) => /customer|party|client/i.test(header) && !/type|status/i.test(header));
  const amountColumn = data.headers.findIndex((header) => /^(?:total\s+)?(?:sale|sales|amount|order value|bill amount|payment received|received|outstanding|pending amount|invoice value)$/i.test(header.trim()));
  const customers = customerColumn < 0 ? null : new Set(data.rows.map((row) => row[customerColumn]?.trim()).filter(Boolean)).size;
  const amount = amountColumn < 0 ? null : data.rows.reduce((sum, row) => {
    const value = row[amountColumn]?.trim() ?? "";
    const number = Number(value.replace(/[₹,\s]/g, ""));
    return sum + (value && Number.isFinite(number) ? number : 0);
  }, 0);
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard label="Records" value={data.rowCount.toLocaleString("en-IN")} sub={`in ${data.tabName}`} />
      {customers !== null && <StatCard label="Customers" value={customers.toLocaleString("en-IN")} sub={`from ${data.headers[customerColumn]}`} />}
      {amount !== null && <StatCard label={`Total ${data.headers[amountColumn]}`} value={inr(amount)} sub={`from ${data.tabName}`} />}
    </div>
    <Card title={data.tabName} aside={<span className="text-xs text-[var(--muted)]">{data.rowCount.toLocaleString("en-IN")} rows · {data.headers.length} columns</span>}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4">
      <input type="search" aria-label="Search selected worksheet" placeholder="Search this tab" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm" />
      <span className="text-xs text-[var(--muted)]">{rows.length.toLocaleString("en-IN")} matching rows · refreshed {new Date(data.lastUpdated).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
    </div>
    {rows.length === 0 ? <EmptyState title={query ? "No rows match your search" : "This worksheet has no rows"} /> : <div className="overflow-x-auto">
      <table className="w-full text-sm" style={{ minWidth: Math.max(700, data.headers.length * 145) }}>
        <thead><tr className="border-b border-[var(--border)] text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
          {data.headers.map((header, i) => <th key={i} className="whitespace-nowrap px-3 py-2.5">{header}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.slice((current - 1) * PAGE, current * PAGE).map((row, i) => <tr key={`${current}-${i}`} className="align-top">
            {data.headers.map((_, column) => <td key={column} className="max-w-72 whitespace-pre-wrap break-words px-3 py-2 text-[var(--foreground)]">{row[column] || "—"}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>}
    {pages > 1 && <div className="flex items-center justify-center gap-3 border-t border-[var(--border)] p-3 text-sm">
      <Button onClick={() => setPage(current - 1)} disabled={current <= 1}>Previous</Button>
      <span className="text-[var(--muted)]">Page {current} of {pages}</span>
      <Button onClick={() => setPage(current + 1)} disabled={current >= pages}>Next</Button>
    </div>}
    </Card>
  </div>;
}
