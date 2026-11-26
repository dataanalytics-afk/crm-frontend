"use client";

import { useMemo, useState } from "react";
import { useApiData, useToday } from "@/lib/hooks";
import { dayLabel, inr, km, shiftDay } from "@/lib/mis";
import LineChart, { type Series } from "@/components/LineChart";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type WeeklyEmployee = {
  employeeKey: string;
  employeeName: string;
  employeeIden: string;
  totalVisits: number;
  completedVisits: number;
  completionRate: number;
  totalDistanceKm: number;
  totalExpense: number;
  avgRating: number;
  activeDays: number;
  performanceScore: number;
  dailyDistanceKm: number[];
};

type Weekly = {
  from: string;
  to: string;
  days: string[];
  summary: {
    activeEmployees: number;
    totalVisits: number;
    totalCompletedVisits: number;
    completionRate: number;
    totalDistanceKm: number;
    totalExpense: number;
  };
  employees: WeeklyEmployee[];
};

const scoreTone = (s: number) => (s >= 80 ? "green" : s >= 50 ? "amber" : "rose");

export default function WeeklyPage() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const end = picked ?? (today ? shiftDay(today, -1) : "");
  const [forceKey, setForceKey] = useState("");
  const force = forceKey.startsWith(`${end}:`);
  const [showTable, setShowTable] = useState(false);

  const { data: loaded, error, loading } = useApiData<Weekly>(
    end ? `/mis/weekly?date=${end}${force ? `&force=1&k=${forceKey}` : ""}` : null,
  );
  const data = loaded?.to === end ? loaded : undefined;

  // stable color per employee: alphabetical position among everyone, not rank
  const colorOf = useMemo(() => {
    const names = [...(data?.employees ?? [])].map((e) => e.employeeKey).sort();
    return (key: string) => names.indexOf(key);
  }, [data]);

  const series: Series[] = useMemo(
    () =>
      (data?.employees ?? [])
        .filter((e) => e.totalDistanceKm > 0)
        .map((e) => ({ key: e.employeeKey, label: e.employeeName, values: e.dailyDistanceKm, colorIndex: colorOf(e.employeeKey) })),
    [data, colorOf],
  );

  const labels = (data?.days ?? []).map((d) => dayLabel(d, { weekday: "short", day: "numeric" }));
  const s = data?.summary;
  const top = data?.employees[0];
  const farthest = data ? [...data.employees].sort((a, b) => b.totalDistanceKm - a.totalDistanceKm)[0] : undefined;

  return (
    <>
      <PageHeader
        title="Weekly evaluation"
        subtitle={data ? `${dayLabel(data.from)} – ${dayLabel(data.to)} · 7-day performance` : "7-day performance"}
        actions={
          <>
            <DateField id="weekly-end" label="Week ending" value={end} max={today || undefined} onChange={setPicked} />
            <Button onClick={() => setForceKey(`${end}:${Date.now()}`)} disabled={!end || loading}>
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

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {loading && !data ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <StatCard label="Active staff" value={s?.activeEmployees ?? "—"} sub="worked at least one day" />
            <StatCard label="Visits" value={s ? `${s.totalCompletedVisits}/${s.totalVisits}` : "—"} sub={s ? `${s.completionRate}% completed` : undefined} />
            <StatCard label="Distance" value={s ? km(s.totalDistanceKm) : "—"} />
            <StatCard label="Travel expense" value={s ? inr(s.totalExpense) : "—"} />
          </>
        )}
      </div>

      {loading && !data ? (
        <Skeleton className="h-80" />
      ) : !data ? null : (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <Card
                title="Distance per day"
                aside={
                  <button type="button" onClick={() => setShowTable((v) => !v)} className="text-sm text-blue-700 hover:underline">
                    {showTable ? "Show chart" : "Show as table"}
                  </button>
                }
              >
                <div className="p-4">
                  {series.length === 0 ? (
                    <EmptyState title="No travel this week" body="Nobody recorded distance in these 7 days." />
                  ) : showTable ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-sm tabular-nums">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                            <th className="py-2 pr-3 font-medium">Employee</th>
                            {labels.map((l) => (
                              <th key={l} className="py-2 pr-3 text-right font-medium">
                                {l}
                              </th>
                            ))}
                            <th className="py-2 text-right font-medium">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {series.map((sr) => (
                            <tr key={sr.key}>
                              <td className="py-2 pr-3 font-medium text-slate-900">{sr.label}</td>
                              {sr.values.map((v, i) => (
                                <td key={i} className="py-2 pr-3 text-right text-slate-700">
                                  {v ? v.toFixed(1) : "—"}
                                </td>
                              ))}
                              <td className="py-2 text-right font-semibold text-slate-900">
                                {sr.values.reduce((a, b) => a + b, 0).toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <LineChart series={series} labels={labels} unit="km" title="Kilometres travelled per day, per employee" />
                  )}
                </div>
              </Card>
            </div>

            <Card title="Highlights">
              <dl className="divide-y divide-slate-100">
                <div className="px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Top performer</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{top && top.performanceScore > 0 ? `${top.employeeName} · score ${top.performanceScore}` : "—"}</dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Most distance</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {farthest && farthest.totalDistanceKm > 0 ? `${farthest.employeeName} · ${km(farthest.totalDistanceKm)}` : "—"}
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Visits mapped</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{s?.totalVisits ?? 0}</dd>
                </div>
                <div className="px-4 py-3 text-xs leading-relaxed text-slate-500">
                  Score = completion 40% + active days (of 5) 30% + distance (of 100 km) 20% + rating (of 5) 10%.
                </div>
              </dl>
            </Card>
          </div>

          <Card title="Leaderboard">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    <th className="px-4 py-2.5 font-medium">#</th>
                    <th className="px-4 py-2.5 font-medium">Employee</th>
                    <th className="px-4 py-2.5 text-right font-medium">Distance</th>
                    <th className="px-4 py-2.5 text-right font-medium">Visits</th>
                    <th className="px-4 py-2.5 text-right font-medium">Completion</th>
                    <th className="px-4 py-2.5 text-right font-medium">Active days</th>
                    <th className="px-4 py-2.5 text-right font-medium">Avg rating</th>
                    <th className="px-4 py-2.5 text-right font-medium">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.employees.map((e, i) => (
                    <tr key={e.employeeKey}>
                      <td className="px-4 py-2 text-slate-400">{i + 1}</td>
                      <td className="px-4 py-2">
                        <span className="font-medium text-slate-900">{e.employeeName}</span>
                        <span className="block text-xs text-slate-500">ID {e.employeeIden || "—"}</span>
                      </td>
                      <td className="px-4 py-2 text-right">{km(e.totalDistanceKm)}</td>
                      <td className="px-4 py-2 text-right">
                        {e.completedVisits}/{e.totalVisits}
                      </td>
                      <td className="px-4 py-2 text-right">{e.completionRate}%</td>
                      <td className="px-4 py-2 text-right">
                        {e.activeDays}/{data.days.length}
                      </td>
                      <td className="px-4 py-2 text-right">{e.avgRating ? e.avgRating.toFixed(1) : "—"}</td>
                      <td className="px-4 py-2 text-right">
                        <Badge tone={scoreTone(e.performanceScore)}>{e.performanceScore}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
