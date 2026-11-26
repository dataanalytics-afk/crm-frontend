"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import { dayLabel, inr, isoDay, km, mondayOf, shiftDay, type ExpenseCell, type ExpenseMatrix } from "@/lib/mis";
import { Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

type Totals = { km: number; amount: number; visits: number; leaves: number };
const zero = (): Totals => ({ km: 0, amount: 0, visits: 0, leaves: 0 });

function add(t: Totals, c: ExpenseCell | undefined) {
  if (!c) return;
  if (c.kind === "leave") t.leaves++;
  if (c.kind === "entry") {
    t.km += c.km;
    t.amount += c.amount;
    t.visits += c.visits;
  }
}

function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = isoDay(new Date(y, m, 0));
  return { from, to };
}

type EditTarget = { date: string; employeeKey: string; employeeName: string; cell?: ExpenseCell };

export default function ExpensesPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can("expense:update");

  const todayIso = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? todayIso.slice(0, 7);
  const [edit, setEdit] = useState<EditTarget | null>(null);

  const range = month ? monthRange(month) : null;
  const { data: loaded, error, loading, reload } = useApiData<ExpenseMatrix>(
    range ? `/mis/expenses?from=${range.from}&to=${range.to}` : null,
  );
  const data = loaded && range && loaded.from === range.from ? loaded : undefined;

  // every calendar day of the month up to today, grouped into Mon–Sun weeks
  const weeks = useMemo(() => {
    if (!month || !todayIso) return [];
    const { from, to } = monthRange(month);
    const last = to < todayIso ? to : todayIso;
    const byDate = new Map((data?.days ?? []).map((d) => [d.date, d.cells]));
    const groups = new Map<string, { date: string; cells: Record<string, ExpenseCell> }[]>();
    for (let d = from; d <= last; d = shiftDay(d, 1)) {
      const wk = mondayOf(d);
      const list = groups.get(wk) ?? [];
      list.push({ date: d, cells: byDate.get(d) ?? {} });
      groups.set(wk, list);
    }
    return [...groups.entries()].map(([monday, days]) => ({ monday, days: days.reverse() })).reverse();
  }, [data, month, todayIso]);

  const employees = data?.employees ?? [];

  const monthTotals = useMemo(() => {
    const all = zero();
    const perEmp: Record<string, Totals> = {};
    for (const d of data?.days ?? []) {
      for (const [k, c] of Object.entries(d.cells)) {
        add(all, c);
        add((perEmp[k] ??= zero()), c);
      }
    }
    return { all, perEmp };
  }, [data]);

  return (
    <>
      <PageHeader
        title="Expenses"
        subtitle="Travel allowance per employee per day. Edited cells are kept as-is by the sync."
        actions={
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Month
            <input
              type="month"
              value={month}
              max={todayIso.slice(0, 7) || undefined}
              onChange={(e) => e.target.value && setPicked(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]"
            />
          </label>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Month expense" value={data ? inr(monthTotals.all.amount) : "—"} sub={data ? `at ${inr(data.kmRate)}/km` : undefined} />
        <StatCard label="Distance" value={data ? km(monthTotals.all.km) : "—"} />
        <StatCard label="Visits" value={data ? monthTotals.all.visits : "—"} />
        <StatCard label="Leave days" value={data ? monthTotals.all.leaves : "—"} />
      </div>

      {loading && !data ? (
        <Skeleton className="h-80" />
      ) : employees.length === 0 ? (
        <Card>
          <EmptyState
            title="No expense entries for this month"
            body="Entries are created by the hourly sync. Use Sync & jobs to backfill past days."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {weeks.map((w, wi) => (
            <WeekTable
              key={w.monday}
              label={`Week of ${dayLabel(w.monday, { day: "2-digit", month: "short" })}`}
              defaultOpen={wi === 0}
              days={w.days}
              employees={employees}
              canEdit={canEdit}
              onEdit={setEdit}
            />
          ))}

          <Card title="Month total per employee">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    <th className="px-4 py-2.5 font-medium">Employee</th>
                    <th className="px-4 py-2.5 text-right font-medium">Distance</th>
                    <th className="px-4 py-2.5 text-right font-medium">Expense</th>
                    <th className="px-4 py-2.5 text-right font-medium">Visits</th>
                    <th className="px-4 py-2.5 text-right font-medium">Leave days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {employees.map((e) => {
                    const t = monthTotals.perEmp[e.key] ?? zero();
                    return (
                      <tr key={e.key}>
                        <td className="px-4 py-2 font-medium text-slate-900">{e.name}</td>
                        <td className="px-4 py-2 text-right">{km(t.km)}</td>
                        <td className="px-4 py-2 text-right font-semibold text-rose-700">{inr(t.amount)}</td>
                        <td className="px-4 py-2 text-right">{t.visits}</td>
                        <td className="px-4 py-2 text-right">{t.leaves}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {edit && data && (
        <EditDialog
          target={edit}
          kmRate={data.kmRate}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            toast("Expense saved", "success");
            reload();
          }}
        />
      )}
    </>
  );
}

function CellView({ c }: { c?: ExpenseCell }) {
  if (!c || c.kind === "blank") return <span className="text-slate-300">—</span>;
  if (c.kind === "leave") return <span className="font-medium text-rose-600">Leave</span>;
  return (
    <span className="block leading-tight">
      <span className="block font-semibold text-rose-700">{inr(c.amount)}</span>
      <span className="block text-xs text-slate-500">
        {km(c.km)} · {c.visits} visits
      </span>
      {c.timeRange && <span className="block text-[11px] text-slate-400">{c.timeRange}</span>}
    </span>
  );
}

function WeekTable({
  label,
  days,
  employees,
  canEdit,
  onEdit,
  defaultOpen,
}: {
  label: string;
  days: { date: string; cells: Record<string, ExpenseCell> }[];
  employees: { key: string; name: string }[];
  canEdit: boolean;
  onEdit: (t: EditTarget) => void;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const weekTotal = zero();
  const perEmp: Record<string, Totals> = {};
  for (const d of days)
    for (const e of employees) {
      add(weekTotal, d.cells[e.key]);
      add((perEmp[e.key] ??= zero()), d.cells[e.key]);
    }

  return (
    <section className="crm-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
      >
        <span className="text-sm font-semibold text-slate-900">
          <span aria-hidden className={`mr-2 inline-block text-slate-400 transition-transform ${open ? "rotate-90" : ""}`}>
            ▸
          </span>
          {label}
        </span>
        <span className="text-sm tabular-nums text-slate-600">
          {km(weekTotal.km)} · <span className="font-semibold text-rose-700">{inr(weekTotal.amount)}</span>
        </span>
      </button>
      {open && (
        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full text-sm" style={{ minWidth: 160 + employees.length * 140 }}>
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                <th className="sticky left-0 bg-slate-50 px-4 py-2.5 font-medium">Date</th>
                {employees.map((e) => (
                  <th key={e.key} className="px-3 py-2.5 font-medium">
                    {e.name}
                  </th>
                ))}
                <th className="px-3 py-2.5 font-medium">Day total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {days.map((d) => {
                const dayT = zero();
                employees.forEach((e) => add(dayT, d.cells[e.key]));
                return (
                  <tr key={d.date} className="align-top">
                    <td className="sticky left-0 whitespace-nowrap bg-white px-4 py-2 font-medium text-slate-700">{dayLabel(d.date)}</td>
                    {employees.map((e) => {
                      const c = d.cells[e.key];
                      return (
                        <td key={e.key} className="px-1.5 py-1">
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => onEdit({ date: d.date, employeeKey: e.key, employeeName: e.name, cell: c })}
                              aria-label={`Edit ${e.name} on ${d.date}`}
                              className="w-full rounded-md px-1.5 py-1 text-left hover:bg-blue-50"
                            >
                              <CellView c={c} />
                              {c?.source === "manual" && <span className="mt-0.5 block text-[10px] uppercase text-blue-600">edited</span>}
                            </button>
                          ) : (
                            <span className="block px-1.5 py-1">
                              <CellView c={c} />
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-700">
                      {dayT.amount ? inr(dayT.amount) : "—"}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-amber-50/60 font-semibold tabular-nums">
                <td className="sticky left-0 bg-amber-50 px-4 py-2">Week total</td>
                {employees.map((e) => (
                  <td key={e.key} className="px-3 py-2">
                    {perEmp[e.key]?.amount ? inr(perEmp[e.key].amount) : "—"}
                    <span className="block text-xs font-normal text-slate-500">{km(perEmp[e.key]?.km ?? 0)}</span>
                  </td>
                ))}
                <td className="px-3 py-2 text-rose-700">{inr(weekTotal.amount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function EditDialog({
  target,
  kmRate,
  onClose,
  onSaved,
}: {
  target: EditTarget;
  kmRate: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const c = target.cell;
  const [mode, setMode] = useState<"entry" | "leave" | "clear" | "auto">(c?.kind === "leave" ? "leave" : "entry");
  const [kmVal, setKmVal] = useState(c?.kind === "entry" ? String(c.km) : "");
  const [amount, setAmount] = useState(c?.kind === "entry" ? String(c.amount) : "");
  const [visits, setVisits] = useState(c?.kind === "entry" ? String(c.visits) : "");
  const [timeRange, setTimeRange] = useState(c?.timeRange ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const base = { date: target.date, employeeKey: target.employeeKey, employeeName: target.employeeName, mode };
      const body =
        mode === "entry"
          ? { ...base, km: Number(kmVal) || 0, amount: Number(amount) || 0, visits: Math.round(Number(visits) || 0), timeRange: timeRange || null }
          : base;
      await api("/mis/expenses", { method: "PUT", body });
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Could not save"));
    } finally {
      setSaving(false);
    }
  }

  const input = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500";

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-xl p-0 shadow-xl backdrop:bg-slate-900/40"
      aria-labelledby="exp-edit-title"
    >
      <form onSubmit={submit} className="space-y-3 p-5">
        <div>
          <h2 id="exp-edit-title" className="text-base font-semibold text-slate-900">
            Edit {target.employeeName}
          </h2>
          <p className="text-sm text-slate-500">{dayLabel(target.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>

        <label className="block text-sm font-medium text-slate-700">
          Entry type
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={`mt-1 ${input}`}>
            <option value="entry">Travel entry (km, ₹, visits)</option>
            <option value="leave">Leave</option>
            <option value="clear">Blank (no entry)</option>
            {c?.source === "manual" && <option value="auto">Undo my edit — use synced value</option>}
          </select>
        </label>

        {mode === "entry" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700">
              Distance (km)
              <input
                type="number"
                min={0}
                step="0.01"
                value={kmVal}
                onChange={(e) => {
                  setKmVal(e.target.value);
                  const n = Number(e.target.value);
                  if (!Number.isNaN(n)) setAmount(String(Math.round(n * kmRate * 100) / 100));
                }}
                className={`mt-1 ${input}`}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Expense (₹)
              <input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`mt-1 ${input}`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Visits
              <input type="number" min={0} step={1} value={visits} onChange={(e) => setVisits(e.target.value)} className={`mt-1 ${input}`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Time
              <input value={timeRange} onChange={(e) => setTimeRange(e.target.value)} placeholder="09:00 AM - 06:00 PM" className={`mt-1 ${input}`} />
            </label>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button onClick={() => ref.current?.close()}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving…" : "Save entry"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
