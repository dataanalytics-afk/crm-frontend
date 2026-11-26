"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import { dayLabel, shiftDay, type JobRun } from "@/lib/mis";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton } from "@/components/ui";

type JobsResponse = { runs: JobRun[]; missingDays: string[] };
type Status = { trackolapConfigured: boolean; today: string };

const tone = (s: JobRun["status"]) => (s === "ok" ? "green" : s === "failed" ? "rose" : s === "running" ? "blue" : "slate");

export default function JobsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canSync = can("mis:sync");
  const canDeleteHistory = can("mis:settings");

  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? (today ? shiftDay(today, -1) : "");
  const [closed, setClosed] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const jobs = useApiData<JobsResponse>("/mis/jobs");
  const { data: status } = useApiData<Status>("/mis/status");
  const { data, loading, error } = jobs;
  const load = jobs.reload;

  // history backfill: default = the 30 days before yesterday
  const yesterday = today ? shiftDay(today, -1) : "";
  const [bfFrom, setBfFrom] = useState<string | null>(null);
  const [bfTo, setBfTo] = useState<string | null>(null);
  const backfillFrom = bfFrom ?? (yesterday ? shiftDay(yesterday, -30) : "");
  const backfillTo = bfTo ?? yesterday;
  const [starting, setStarting] = useState(false);

  // while a run is in progress, refresh the log every 5 s
  const anyRunning = Boolean(data?.runs.some((r) => r.status === "running"));
  useEffect(() => {
    if (!anyRunning) return;
    const id = window.setInterval(load, 5000);
    return () => window.clearInterval(id);
  }, [anyRunning, load]);

  async function startBackfill() {
    setStarting(true);
    try {
      await api("/mis/backfill", { method: "POST", body: { from: backfillFrom, to: backfillTo } });
      toast("History import started — progress shows in the log below", "success");
      load();
    } catch (err) {
      toast(errorMessage(err, "Could not start the import"), "error");
    } finally {
      setStarting(false);
    }
  }

  async function runSync(day: string, isClosed: boolean) {
    setRunning(day);
    try {
      await api("/mis/sync", { method: "POST", body: { date: day, closed: isClosed } });
      toast(`Synced ${day}`, "success");
    } catch (err) {
      toast(`${day}: ${errorMessage(err, "sync failed")}`, "error");
    } finally {
      setRunning(null);
      load();
    }
  }

  async function fillMissing() {
    for (const d of data?.missingDays ?? []) await runSync(d, true);
  }

  async function removeRun(id: string) {
    if (!confirm("Delete this job history entry? The scheduled job will not run again because of this deletion.")) return;
    setDeleting(id);
    try {
      await api(`/mis/jobs/${id}`, { method: "DELETE" });
      toast("Job history entry deleted", "success");
      load();
    } catch (err) {
      toast(errorMessage(err, "Could not delete job history"), "error");
    } finally {
      setDeleting(null);
    }
  }

  async function clearHistory() {
    if (!confirm("Delete all completed job history entries? Running jobs will stay visible.")) return;
    setDeleting("all");
    try {
      const result = await api<{ deleted: number }>("/mis/jobs", { method: "DELETE" });
      toast(`${result.deleted} history entries deleted`, "success");
      load();
    } catch (err) {
      toast(errorMessage(err, "Could not clear job history"), "error");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Sync & jobs"
        subtitle="Sync and email runs follow the times configured in Settings (IST)."
        actions={<Button onClick={load} disabled={loading}>Refresh</Button>}
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {status && !status.trackolapConfigured && (
        <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Trackolap is not configured on the server. Set TRACKOLAP_API_KEY and TRACKOLAP_CID in the backend .env.
        </p>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {canSync && (
          <Card title="Sync a date">
            <div className="flex flex-wrap items-end gap-3 p-4">
              <DateField id="sync-date" label="Date" value={date} onChange={setPicked} max={status?.today} />
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} />
                Day is over (mark absent as Leave)
              </label>
              <Button variant="primary" onClick={() => void runSync(date, closed)} disabled={!date || running !== null}>
                {running === date ? "Syncing…" : "Sync"}
              </Button>
            </div>
          </Card>
        )}

        {canSync && (
          <Card title="Load history from Trackolap">
            <div className="space-y-3 p-4">
              <p className="text-sm text-slate-600">
                Fills attendance and expenses for past days (up to 92 days per run). Days already edited by hand are kept.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <DateField id="bf-from" label="From" value={backfillFrom} onChange={setBfFrom} max={backfillTo || undefined} />
                <DateField id="bf-to" label="To" value={backfillTo} onChange={setBfTo} max={yesterday || undefined} />
                <Button variant="primary" onClick={() => void startBackfill()} disabled={!backfillFrom || !backfillTo || starting || anyRunning}>
                  {starting ? "Starting…" : anyRunning ? "A job is running…" : "Load history"}
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Card title="Days with no expense entries (last 2 weeks)">
          <div className="p-4">
            {loading && !data ? (
              <Skeleton className="h-8" />
            ) : !data?.missingDays.length ? (
              <p className="text-sm text-slate-500">Every day is filled in.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {data.missingDays.map((d) => (
                  <Badge key={d} tone="amber">
                    {dayLabel(d)}
                  </Badge>
                ))}
                {canSync && (
                  <Button onClick={() => void fillMissing()} disabled={running !== null}>
                    {running ? `Syncing ${running}…` : "Fill these days"}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Successful runs are kept for 24 hours. Failed runs are kept for 72 hours.</p>
        {canDeleteHistory && <Button variant="danger" onClick={() => void clearHistory()} disabled={deleting !== null || !data?.runs.some((r) => r.status !== "running")}>Clear completed history</Button>}
      </div>
      <Card title="Recent runs">
        {loading && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data?.runs.length ? (
          <EmptyState title="No runs yet" body="Runs appear here once the scheduler or a manual sync has run." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <th className="px-4 py-2.5 font-medium">Started</th>
                  <th className="px-4 py-2.5 font-medium">Job</th>
                  <th className="px-4 py-2.5 font-medium">Slot</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Steps</th>
                  {canDeleteHistory && <th className="px-4 py-2.5 font-medium">Delete</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.runs.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-slate-600">
                      {new Date(r.startedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="px-4 py-2 font-medium text-slate-900">{r.job}</td>
                    <td className="px-4 py-2 font-mono text-xs text-slate-500">{r.slot.split("@")[0]}</td>
                    <td className="px-4 py-2">
                      <Badge tone={tone(r.status)}>{r.status}</Badge>
                    </td>
                    <td className="px-4 py-2">
                      {r.status === "running" && <p className="text-blue-700">In progress…</p>}
                      <ul className="max-h-48 space-y-0.5 overflow-y-auto">
                        {(r.detail?.steps ?? []).map((s) => (
                          <li key={s.name} className={s.ok ? "text-slate-600" : "text-rose-700"}>
                            <span className="font-medium">{s.name}:</span> {s.message}
                          </li>
                        ))}
                      </ul>
                    </td>
                    {canDeleteHistory && <td className="px-4 py-2">
                      {r.status !== "running" && <Button variant="danger" onClick={() => void removeRun(r.id)} disabled={deleting !== null}>{deleting === r.id ? "Deleting…" : "Delete"}</Button>}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
