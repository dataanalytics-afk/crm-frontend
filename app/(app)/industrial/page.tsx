"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useApiData } from "@/lib/hooks";
import { inr } from "@/lib/mis";
import { Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type Tab = { name: string; rowCount: number };
type TabData = {
  tabName: string;
  tabs: Tab[];
  headers: string[];
  rows: string[][];
  filters: Record<string, string[]>;
  kpis: {
    totalRecords: number;
    numberCustomers: number;
    customerColumn: string;
    salesColumn: string;
    totalSale: number;
    customerWiseSale: number;
    monthlySales: { monthKey: string; label: string; amount: number }[];
  } | null;
  lastUpdated: string;
};

const PAGE = 50;

export default function IndustrialPage() {
  const isLalitPage = usePathname() === "/industrial-lalit";
  const [tab, setTab] = useState<string | null>(null);
  const { data: availableTabs, error: tabsError, loading: tabsLoading } = useApiData<Tab[]>(isLalitPage ? "/sales/industrial/tabs" : null);
  const lalitTab = availableTabs?.find((item) => item.name.trim().replace(/\s+/g, "").toLowerCase() === "lalitmohan")
    ?? availableTabs?.find((item) => item.name.trim().replace(/\s+/g, "").toLowerCase().startsWith("lalitmohan"));
  const selectedTab = isLalitPage ? lalitTab?.name : tab;
  const [forceKey, setForceKey] = useState("");
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [searchCol, setSearchCol] = useState("");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (selectedTab) params.set("tab", selectedTab);
  if (forceKey) {
    params.set("force", "1");
    params.set("k", forceKey);
  }
  const qs = params.toString();
  const { data: loaded, error, loading } = useApiData<TabData>(isLalitPage && !selectedTab ? null : `/sales/industrial${qs ? `?${qs}` : ""}`);
  const data = isLalitPage && !selectedTab ? undefined : !selectedTab || loaded?.tabName === selectedTab ? loaded : undefined;

  function switchTab(name: string) {
    setTab(name);
    setColFilters({});
    setQuery("");
    setSearchCol("");
    setPage(1);
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const col = searchCol === "" ? -1 : Number(searchCol);
    return data.rows.filter((r) => {
      for (const [c, v] of Object.entries(colFilters)) if (v && r[Number(c)] !== v) return false;
      if (!q) return true;
      return col >= 0 ? (r[col] ?? "").toLowerCase().includes(q) : r.some((cell) => cell.toLowerCase().includes(q));
    });
  }, [data, colFilters, query, searchCol]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE, current * PAGE);
  const k = data?.kpis;
  const filterCols = Object.keys(data?.filters ?? {});
  const anyFilter = Object.values(colFilters).some(Boolean) || query;

  return (
    <>
      <PageHeader
        title={isLalitPage ? "Industrial Lalit" : "Industrial Ajay"}
        subtitle={data?.tabName ? `Tab "${data.tabName}" · ${data.rows.length} records, newest first` : isLalitPage ? "Read-only view of the Lalit Mohan worksheet" : "Read-only view of the Industrial Ajay sheet"}
        actions={
          <>
            {!isLalitPage && data && data.tabs.length > 0 && (
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Sheet tab
                <select value={data.tabName} onChange={(e) => switchTab(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  {data.tabs.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Button onClick={() => setForceKey(String(Date.now()))} disabled={loading}>
              {loading ? "Loading…" : "Refresh"}
            </Button>
          </>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {tabsError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Could not load worksheet tabs: {tabsError}</p>}
      {isLalitPage && availableTabs && !lalitTab && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Lalit Mohan was not found in the available worksheet tabs.</p>}

      {(loading || tabsLoading) && !data ? (
        <Skeleton className="h-96" />
      ) : !data ? null : !data.tabName ? (
        <Card>
          <EmptyState title="No sheet tabs to show" />
        </Card>
      ) : (
        <div className="space-y-6">
          {k && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard label="Customers" value={k.numberCustomers} sub={k.customerColumn ? `from "${k.customerColumn}"` : "no customer column"} />
              <StatCard label="Total sale" value={k.salesColumn ? inr(k.totalSale) : "—"} sub={k.salesColumn ? `from "${k.salesColumn}"` : "no sale column found"} />
              <StatCard label="Customer-wise sale" value={k.salesColumn ? inr(k.customerWiseSale) : "—"} sub="rows with a customer" />
              {k.monthlySales.slice(0, 3).map((m) => (
                <StatCard key={m.monthKey} label={`Sale · ${m.label}`} value={inr(m.amount)} />
              ))}
            </div>
          )}

          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]">
            Showing <strong className="text-[var(--foreground)]">{data.tabs.length} available worksheet tabs</strong>. Customer and sales totals use <strong className="text-[var(--foreground)]">{data.tabName}</strong> only; choose another tab above to view its figures.
          </p>

          <Card>
            <div className="space-y-3 border-b border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Search in column" value={searchCol} onChange={(e) => { setSearchCol(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">All columns</option>
                  {data.headers.map((h, i) =>
                    h ? (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ) : null,
                  )}
                </select>
                <input
                  type="search"
                  aria-label="Search"
                  placeholder="Search…"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                  className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {anyFilter && <Button onClick={() => { setColFilters({}); setQuery(""); setPage(1); }}>Clear filters</Button>}
                <span className="ml-auto text-sm text-slate-500">{filtered.length} of {data.rows.length} rows</span>
              </div>
              {filterCols.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {filterCols.map((c) => (
                    <label key={c} className="flex items-center gap-1.5 text-xs text-slate-600">
                      {data.headers[Number(c)]}
                      <select
                        value={colFilters[c] ?? ""}
                        onChange={(e) => { setColFilters((f) => ({ ...f, [c]: e.target.value })); setPage(1); }}
                        className="max-w-44 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="">All</option>
                        {data.filters[c].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {rows.length === 0 ? (
              <EmptyState title="No rows match these filters" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" style={{ minWidth: Math.max(640, data.headers.length * 140) }}>
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {data.headers.map((h, i) => (
                        <th key={i} className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {h || "—"}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 align-top">
                    {rows.map((r, ri) => (
                      <tr key={ri}>
                        {data.headers.map((_, ci) => (
                          <td key={ci} className="max-w-72 truncate px-3 py-2 text-slate-700" title={r[ci]}>
                            {r[ci] || "—"}
                          </td>
                        ))}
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
    </>
  );
}
