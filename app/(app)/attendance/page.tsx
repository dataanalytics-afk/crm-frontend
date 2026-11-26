"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { AttendanceResponse, AttendanceRow } from "@/lib/mis";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton } from "@/components/ui";

type Draft = Pick<AttendanceRow, "team" | "workLocation" | "inTime" | "outTime" | "status" | "remarks">;

const toneFor = (status: string) =>
  status === "Present" || status === "WFH"
    ? "green"
    : status === "Pending"
      ? "amber"
      : status === "Leave" || status.endsWith("Leave")
        ? "rose"
        : "slate";

export default function AttendancePage() {
  const { can } = useAuth();
  const toast = useToast();
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [syncing, setSyncing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  const canEdit = can("attendance:update");
  const canSync = can("mis:sync");

  const { data: loaded, error, loading, reload, mutate } = useApiData<AttendanceResponse>(
    date ? `/mis/attendance?date=${date}` : null,
  );
  const data = loaded?.date === date ? loaded : undefined;

  function changeDate(d: string) {
    setPicked(d);
    setDrafts({});
  }

  async function sync(closed: boolean) {
    if (closed && !confirm(`Close ${date}? Employees with no Trackolap activity will be marked Leave (manual statuses are kept).`)) return;
    setSyncing(true);
    try {
      await api("/mis/sync", { method: "POST", body: { date, closed } });
      toast(closed ? `Day ${date} closed` : "Attendance synced from Trackolap", "success");
      reload();
    } catch (err) {
      toast(errorMessage(err, "Sync failed"), "error");
    } finally {
      setSyncing(false);
    }
  }

  const draftOf = (r: AttendanceRow): Draft =>
    drafts[r.id] ?? {
      team: r.team,
      workLocation: r.workLocation,
      inTime: r.inTime,
      outTime: r.outTime,
      status: r.status,
      remarks: r.remarks,
    };

  const setField = (r: AttendanceRow, field: keyof Draft, value: string) =>
    setDrafts((prev) => ({ ...prev, [r.id]: { ...draftOf(r), [field]: value } }));

  async function save(r: AttendanceRow, revertStatusToAuto = false) {
    const d = draftOf(r);
    setSavingId(r.id);
    try {
      const body = revertStatusToAuto
        ? { revertStatusToAuto: true }
        : {
            team: d.team ?? "",
            workLocation: d.workLocation ?? "",
            inTime: d.inTime ?? "",
            outTime: d.outTime ?? "",
            status: d.status,
            remarks: d.remarks ?? "",
          };
      const updated = await api<AttendanceRow>(`/mis/attendance/${r.id}`, { method: "PATCH", body });
      mutate((prev) => {
        const rows = prev.rows.map((x) => (x.id === r.id ? updated : x));
        const counts: Record<string, number> = {};
        for (const x of rows) counts[x.status] = (counts[x.status] || 0) + 1;
        return { ...prev, rows, counts };
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[r.id];
        return next;
      });
      toast(revertStatusToAuto ? `${r.employeeName}: status handed back to sync` : `Saved ${r.employeeName}`, "success");
    } catch (err) {
      toast(errorMessage(err, "Save failed"), "error");
    } finally {
      setSavingId(null);
    }
  }

  const rows = data?.rows ?? [];

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle="Synced hourly from Trackolap. Edited times and statuses are never overwritten by a sync."
        actions={
          <>
            <DateField id="att-date" label="Date" value={date} max={today || undefined} onChange={changeDate} />
            {canSync && (
              <>
                <Button onClick={() => void sync(false)} disabled={!date || syncing}>
                  {syncing ? "Syncing…" : "Sync from Trackolap"}
                </Button>
                <Button variant="danger" onClick={() => void sync(true)} disabled={!date || syncing}>
                  Close day
                </Button>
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

      {data && rows.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Badge tone="blue">Total {rows.length}</Badge>
          {Object.entries(data.counts)
            .sort((a, b) => b[1] - a[1])
            .map(([status, n]) => (
              <Badge key={status} tone={toneFor(status)}>
                {status} {n}
              </Badge>
            ))}
        </div>
      )}

      <Card>
        {loading && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No attendance for this date yet"
            body={canSync ? "Pull today's check-ins from Trackolap to create the rows." : "Rows appear after the next hourly sync."}
            action={canSync ? <Button variant="primary" onClick={() => void sync(false)} disabled={syncing}>Sync from Trackolap</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <th className="px-4 py-2.5 font-medium">Employee</th>
                  <th className="px-2 py-2.5 font-medium">Team</th>
                  <th className="px-2 py-2.5 font-medium">Work location</th>
                  <th className="px-2 py-2.5 font-medium">In</th>
                  <th className="px-2 py-2.5 font-medium">Out</th>
                  <th className="px-2 py-2.5 font-medium">Status</th>
                  <th className="px-2 py-2.5 font-medium">Remarks</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const d = draftOf(r);
                  const dirty = Boolean(drafts[r.id]);
                  return (
                    <tr key={r.id} className="align-middle">
                      <td className="px-4 py-2">
                        <span className="font-medium text-slate-900">{r.employeeName}</span>
                        {r.statusSource === "manual" && (
                          <span className="ml-2">
                            <Badge tone="blue">manual</Badge>
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <Cell label="Team" value={d.team} disabled={!canEdit} onChange={(v) => setField(r, "team", v)} />
                      </td>
                      <td className="px-2 py-2">
                        <Cell label="Work location" value={d.workLocation} disabled={!canEdit} wide onChange={(v) => setField(r, "workLocation", v)} />
                      </td>
                      <td className="px-2 py-2">
                        <Cell label="In time" value={d.inTime} placeholder="09:30 AM" disabled={!canEdit} source={r.inSource} onChange={(v) => setField(r, "inTime", v)} />
                      </td>
                      <td className="px-2 py-2">
                        <Cell label="Out time" value={d.outTime} placeholder="06:30 PM" disabled={!canEdit} source={r.outSource} onChange={(v) => setField(r, "outTime", v)} />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          aria-label={`Status for ${r.employeeName}`}
                          value={d.status}
                          disabled={!canEdit}
                          onChange={(e) => setField(r, "status", e.target.value)}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm disabled:bg-slate-50"
                        >
                          {(data?.statuses ?? []).concat(data?.statuses.includes(d.status) ? [] : [d.status]).map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <Cell label="Remarks" value={d.remarks} disabled={!canEdit} wide onChange={(v) => setField(r, "remarks", v)} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        {canEdit && (
                          <div className="flex justify-end gap-2">
                            {r.statusSource === "manual" && !dirty && (
                              <button
                                type="button"
                                onClick={() => void save(r, true)}
                                disabled={savingId === r.id}
                                className="text-xs text-slate-500 underline-offset-2 hover:underline"
                              >
                                Use synced status
                              </button>
                            )}
                            <Button variant={dirty ? "primary" : "secondary"} onClick={() => void save(r)} disabled={!dirty || savingId === r.id}>
                              {savingId === r.id ? "Saving…" : "Save"}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function Cell({
  label,
  value,
  onChange,
  disabled,
  placeholder,
  wide,
  source,
}: {
  label: string;
  value: string | null;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  wide?: boolean;
  source?: string | null;
}) {
  return (
    <span className="block">
      <input
        aria-label={label}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${wide ? "w-48" : "w-28"} rounded-md border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50`}
      />
      {source && <span className="mt-0.5 block text-[11px] text-slate-400">{source}</span>}
    </span>
  );
}
