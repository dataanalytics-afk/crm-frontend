"use client";

import { useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { dayLabel, formatClock, inr, km, shiftDay, type DailyReport, type EmployeeDay } from "@/lib/mis";
import { useToast } from "@/lib/toast";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { HrDashboard, TelecallerDashboard } from "./RoleDashboards";

type Approvals = Record<string, { approvedAt: string; auto: boolean }>;
type ApprovalStatus = { unapprovedDates: string[] };

const nameKey = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");

export default function DashboardPage() {
  const { user, loading } = useAuth();
  if (loading || !user) return <Skeleton className="h-40" />;
  if (user.role.toLowerCase() === "telecaller") return <TelecallerDashboard />;
  if (user.role.toLowerCase() === "hr") return <HrDashboard />;

  return <DailyDashboardPage />;
}

function DailyDashboardPage() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? (today ? shiftDay(today, -1) : ""); // default: yesterday
  // "date:counter" — a force refresh only applies to the date it was requested for
  const [forceKey, setForceKey] = useState("");
  const force = forceKey.startsWith(`${date}:`);

  const { data: loaded, error, loading } = useApiData<DailyReport>(
    date ? `/mis/daily?date=${date}${force ? `&force=1&k=${forceKey}` : ""}` : null,
  );
  const report = loaded?.date === date ? loaded : undefined;

  const { can } = useAuth();
  const canApprove = can("mis:approve");
  const toast = useToast();
  const approvals = useApiData<Approvals>(date ? `/mis/approvals?date=${date}` : null);
  const approvalStatus = useApiData<ApprovalStatus>("/mis/approvals/status?days=14");
  const approved = approvals.data ?? {};
  const [approving, setApproving] = useState<string | null>(null);

  async function approve(keys: string[] | null) {
    setApproving(keys ? keys[0] : "*");
    try {
      const res = await api<{ approved: number }>("/mis/approvals", {
        method: "POST",
        body: keys ? { date, employeeKeys: keys } : { date },
      });
      toast(`${res.approved} employee(s) approved for ${date}`, "success");
      approvals.reload();
      approvalStatus.reload();
    } catch (err) {
      toast(errorMessage(err, "Approval failed"), "error");
    } finally {
      setApproving(null);
    }
  }

  async function unapprove(key: string, name: string) {
    if (!confirm(`Remove the approval for ${name} on ${date}?`)) return;
    setApproving(key);
    try {
      await api("/mis/approvals", { method: "DELETE", body: { date, employeeKey: key } });
      toast(`Approval removed for ${name}`, "success");
      approvals.reload();
      approvalStatus.reload();
    } catch (err) {
      toast(errorMessage(err, "Could not remove the approval"), "error");
    } finally {
      setApproving(null);
    }
  }

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const employees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (report?.employees ?? []).filter((e) => !q || e.employeeName.toLowerCase().includes(q));
  }, [report, query]);

  const toggle = (iden: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(iden)) next.delete(iden);
      else next.add(iden);
      return next;
    });

  const s = report?.summary;

  return (
    <>
      <PageHeader
        title="Daily dashboard"
        subtitle="Field visits, distance and travel expense from Trackolap"
        actions={
          <>
            <DateField
              id="daily-date"
              label="Date"
              value={date}
              max={today || undefined}
              onChange={(d) => {
                setPicked(d);
                setOpen(new Set());
              }}
            />
            <Button onClick={() => setForceKey(`${date}:${Date.now()}`)} disabled={!date || loading}>
              {loading ? "Loading…" : "Refresh from Trackolap"}
            </Button>
            {canApprove && (
              <Button
                variant="primary"
                onClick={() => void approve(null)}
                disabled={!report?.employees.length || approving !== null || date === today}
              >
                {approving === "*" ? "Approving…" : "Approve all"}
              </Button>
            )}
          </>
        }
      />

      {(approvalStatus.data?.unapprovedDates.length ?? 0) > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="font-medium">
            {approvalStatus.data!.unapprovedDates.length} day(s) with activity not approved yet:
          </span>
          {approvalStatus.data!.unapprovedDates.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setPicked(d)}
              aria-current={d === date ? "date" : undefined}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                d === date ? "border-amber-600 bg-amber-600 text-white" : "border-amber-300 bg-white hover:bg-amber-100"
              }`}
            >
              {dayLabel(d)}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div aria-label="Daily operational summary" className="mb-4 grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] sm:grid-cols-4">
        {loading && !report ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)
        ) : (
          <>
            <SummaryMetric label="Active staff" value={s?.totalEmployeesActive ?? "—"} title="With at least one visit" />
            <SummaryMetric label="Visits" value={s ? `${s.totalCompletedVisits}/${s.totalVisits}` : "—"} title={s ? `${s.completionRate}% completion` : undefined} />
            <SummaryMetric label="Distance" value={s ? km(s.totalDistanceKm) : "—"} />
            <SummaryMetric label="Travel expense" value={s ? inr(s.totalExpense) : "—"} title={report ? `At ${inr(report.kmRate)}/km` : undefined} />
          </>
        )}
      </div>

      <Card
        title="Employees"
        aside={
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <span className="sr-only">Search employees</span>
            <input
              type="search"
              placeholder="Search by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-44 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] sm:w-60"
            />
          </label>
        }
      >
        {loading && !report ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : employees.length === 0 ? (
          <EmptyState
            title={query ? "No employee matches your search" : "No visits on this day"}
            body={query ? "Try another name." : "Trackolap has no started or completed visits for this date."}
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {employees.map((e) => (
              <EmployeeRow
                key={e.employeeIden}
                emp={e}
                open={open.has(e.employeeIden)}
                onToggle={() => toggle(e.employeeIden)}
                approval={approved[nameKey(e.employeeName)]}
                canApprove={canApprove && date !== today}
                busy={approving === nameKey(e.employeeName)}
                onApprove={() => void approve([nameKey(e.employeeName)])}
                onUnapprove={() => void unapprove(nameKey(e.employeeName), e.employeeName)}
              />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function EmployeeRow({
  emp,
  open,
  onToggle,
  approval,
  canApprove,
  busy,
  onApprove,
  onUnapprove,
}: {
  emp: EmployeeDay;
  open: boolean;
  onToggle: () => void;
  approval?: { approvedAt: string; auto: boolean };
  canApprove: boolean;
  busy: boolean;
  onApprove: () => void;
  onUnapprove: () => void;
}) {
  return (
    <li>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 hover:bg-[var(--surface-2)] sm:flex-nowrap sm:px-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid min-w-0 flex-1 grid-cols-2 items-center gap-x-3 gap-y-2 text-left sm:grid-cols-[minmax(10rem,2fr)_repeat(3,minmax(5rem,1fr))_minmax(8rem,1.5fr)_auto]"
      >
        <span className="col-span-2 min-w-0 sm:col-span-1">
          <span className="block truncate font-medium text-[var(--foreground)]" title={emp.employeeName}>{emp.employeeName}</span>
          <span className="block text-xs text-[var(--muted)]">
            ID {emp.employeeIden}
            {emp.employeePhone ? ` · ${emp.employeePhone}` : ""}
          </span>
        </span>
        <Metric label="Visits" value={`${emp.completedVisits}/${emp.totalVisits}`} />
        <Metric label="Distance" value={km(emp.totalDistanceKm)} />
        <Metric label="Expense" value={inr(emp.totalExpense)} />
        <Metric label="In – Out" value={`${emp.firstCheckInLabel || "—"} – ${emp.lastCheckOutLabel || "—"}`} />
        <span aria-hidden className={`hidden text-[var(--muted)] transition-transform sm:inline ${open ? "rotate-90" : ""}`}>
          ▸
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:justify-end">
        {approval ? (
          <>
            <Badge tone="green">{approval.auto ? "Auto-approved" : "Approved"}</Badge>
            {canApprove && (
              <button
                type="button"
                onClick={onUnapprove}
                disabled={busy}
                aria-label={`Remove approval for ${emp.employeeName}`}
                className="text-xs text-[var(--muted)] underline-offset-2 hover:underline disabled:opacity-50"
              >
                Undo
              </button>
            )}
          </>
        ) : canApprove ? (
          <Button variant="secondary" onClick={onApprove} disabled={busy}>
            {busy ? "Approving…" : "Approve"}
          </Button>
        ) : (
          <Badge tone="amber">Not approved</Badge>
        )}
      </div>
      </div>

      {open && (
        <div className="overflow-x-auto border-t border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 sm:px-4">
          <p className="mb-2 text-xs text-[var(--muted)]">Distance source: {emp.distanceSource}</p>
          <table className="w-full min-w-[760px] text-xs sm:text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">#</th>
                <th className="py-2 pr-3 font-medium">Customer</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Start</th>
                <th className="py-2 pr-3 font-medium">End</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Remarks</th>
                <th className="py-2 font-medium">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {emp.visits.map((v) => (
                <tr key={v.serialNo} className="align-top text-[var(--foreground)]">
                  <td className="py-2 pr-3 tabular-nums text-[var(--muted)]">{v.serialNo}</td>
                  <td className="py-2 pr-3">
                    <span className="font-medium text-[var(--foreground)]">{v.customerName || "—"}</span>
                    {v.customerMobile && <span className="block text-xs text-[var(--muted)]">{v.customerMobile}</span>}
                  </td>
                  <td className="py-2 pr-3">{v.type || "—"}</td>
                  <td className="py-2 pr-3 tabular-nums">{formatClock(v.startTime)}</td>
                  <td className="py-2 pr-3 tabular-nums">{formatClock(v.endTime)}</td>
                  <td className="py-2 pr-3">
                    <Badge tone={v.status === "Completed" ? "green" : "amber"}>{v.status || "—"}</Badge>
                  </td>
                  <td className="max-w-56 py-2 pr-3">{v.remarks || "—"}</td>
                  <td className="max-w-64 truncate py-2" title={v.address}>
                    {v.address || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

function SummaryMetric({ label, value, title }: { label: string; value: string | number; title?: string }) {
  return (
    <div title={title} className="flex h-12 min-w-0 items-center gap-2 border-b border-r border-[var(--border)] px-3 text-xs sm:border-b-0 sm:px-4">
      <span className="min-w-0 truncate text-[var(--muted)]">{label}</span>
      <span className="ml-auto shrink-0 font-semibold tabular-nums text-[var(--foreground)]">{value}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <span className="min-w-0">
      <span className="block text-sm font-semibold tabular-nums text-[var(--foreground)]">{value}</span>
      <span className="block text-[11px] uppercase tracking-wide text-[var(--muted)]">{label}</span>
    </span>
  );
}
