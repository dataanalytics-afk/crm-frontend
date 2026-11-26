"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { inr, type JobRun } from "@/lib/mis";
import { useToast } from "@/lib/toast";
import { Button, Card, DateField, PageHeader, Skeleton } from "@/components/ui";

type Settings = {
  kmRate: number;
  hourlyFrom: number;
  hourlyTo: number;
  closeHour: number;
  morningHour: number;
  morningMinute: number;
  weeklyOffDay: number;
  weeklyHour: number;
  weeklyMinute: number;
  autoApproveAtClose: boolean;
  sendDailyMisEmail: boolean;
  sendWeeklyEmails: boolean;
  misRecipients: string[];
  weeklyRecipients: string[];
  expenseRecipients: string[];
  alertRecipients: string[];
  spDailyTarget: number;
  spMonthlyNewTarget: number;
  spInactiveDays: number;
  spConversionWindowDays: number;
  sendDailyPerformanceEmail: boolean;
  sendMonthlyPerformanceEmail: boolean;
  performanceRecipients: string[];
};
type ListKey = "misRecipients" | "weeklyRecipients" | "expenseRecipients" | "alertRecipients" | "performanceRecipients";
type BoolKey =
  | "autoApproveAtClose"
  | "sendDailyMisEmail"
  | "sendWeeklyEmails"
  | "sendDailyPerformanceEmail"
  | "sendMonthlyPerformanceEmail";
type NumKey = "spDailyTarget" | "spMonthlyNewTarget" | "spInactiveDays" | "spConversionWindowDays";
const LIST_KEYS: ListKey[] = ["misRecipients", "weeklyRecipients", "expenseRecipients", "alertRecipients", "performanceRecipients"];
const listsFrom = (s: Settings) =>
  Object.fromEntries(LIST_KEYS.map((k) => [k, s[k].join("\n")])) as Record<ListKey, string>;

const parseList = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
type SettingsResponse = { settings: Settings; defaults: Settings };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
const timeValue = (hour: number, minute?: number) => `${String(hour).padStart(2, "0")}:${String(minute ?? 0).padStart(2, "0")}`;
const withScheduleMinutes = (settings: Settings): Settings => ({
  ...settings,
  morningMinute: settings.morningMinute ?? 0,
  weeklyMinute: settings.weeklyMinute ?? 0,
});
const formatRunTime = (value: string) => new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export default function SettingsPage() {
  const { can } = useAuth();
  const canEdit = can("mis:settings");
  const { data, error, loading, mutate } = useApiData<SettingsResponse>("/mis/settings");

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle={canEdit ? "Rates and schedule used by every sync." : "Only admins can change these."}
      />
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {loading && !data ? (
        <Skeleton className="h-96 max-w-2xl" />
      ) : data ? (
        // key: remount the form with fresh values after a save
        <SettingsForm
          key={JSON.stringify(data.settings)}
          initial={withScheduleMinutes(data.settings)}
          defaults={data.defaults}
          canEdit={canEdit}
          onSaved={(settings) => mutate((prev) => ({ ...prev, settings: withScheduleMinutes(settings) }))}
        />
      ) : null}
      {data && canEdit && <EmailDiagnostics />}
      {data && canEdit && <ScheduledReportTest />}
    </>
  );
}

function SettingsForm({
  initial,
  defaults,
  canEdit,
  onSaved,
}: {
  initial: Settings;
  defaults: Settings;
  canEdit: boolean;
  onSaved: (s: Settings) => void;
}) {
  const toast = useToast();
  const today = useToday();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [repriceFrom, setRepriceFrom] = useState<string | null>(null);
  const [repricing, setRepricing] = useState(false);

  const dirty = (Object.keys(initial) as (keyof Settings)[]).some(
    (k) => JSON.stringify(form[k]) !== JSON.stringify(initial[k]),
  );
  const rateChanged = form.kmRate !== initial.kmRate;
  const set = (k: keyof Settings, v: Settings[keyof Settings]) => setForm((f) => ({ ...f, [k]: v }));
  // raw textarea text per list, so typing a comma or newline isn't swallowed
  const [listText, setListText] = useState<Record<ListKey, string>>(() => listsFrom(initial));
  const setList = (k: ListKey, text: string) => {
    setListText((t) => ({ ...t, [k]: text }));
    set(k, parseList(text));
  };
  const resetForm = () => {
    setForm(initial);
    setListText(listsFrom(initial));
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await api<{ settings: Settings }>("/mis/settings", { method: "PUT", body: form });
      onSaved(res.settings);
      toast(rateChanged ? "Saved. New syncs use the new rate." : "Settings saved", "success");
    } catch (err) {
      setError(errorMessage(err, "Could not save settings"));
    } finally {
      setSaving(false);
    }
  }

  const from = repriceFrom ?? (today ? `${today.slice(0, 7)}-01` : "");

  async function reprice() {
    if (!from) return;
    if (!confirm(`Recalculate ₹ for all synced entries from ${from} at ${inr(initial.kmRate)}/km? Edited cells are not touched.`)) return;
    setRepricing(true);
    try {
      const res = await api<{ updated: number }>("/mis/settings/reprice", { method: "POST", body: { from } });
      toast(`${res.updated} entries recalculated`, "success");
    } catch (err) {
      toast(errorMessage(err, "Recalculation failed"), "error");
    } finally {
      setRepricing(false);
    }
  }

  const select = "h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] disabled:bg-slate-50";

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={save}>
        <Card title="Travel allowance">
          <div className="space-y-4 p-4">
            <label className="block text-sm font-medium text-slate-700">
              Rate per km (₹)
              <input
                type="number"
                min={0.01}
                max={100}
                step="0.01"
                required
                disabled={!canEdit}
                value={Number.isNaN(form.kmRate) ? "" : form.kmRate}
                onChange={(e) => set("kmRate", e.target.valueAsNumber)}
                className="mt-1 block w-40 h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] disabled:bg-slate-50"
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Default from server config: {inr(defaults.kmRate)}. Applies to syncs from now on.
              </span>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Weekly off day
              <select disabled={!canEdit} value={form.weeklyOffDay} onChange={(e) => set("weeklyOffDay", Number(e.target.value))} className={`mt-1 block ${select}`}>
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Shown as “Week Off” in attendance and never marked as Leave.
              </span>
            </label>
          </div>
        </Card>

        <div className="mt-6">
          <Card title="Schedule (IST)">
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              {(
                [
                  ["hourlyFrom", "Hourly sync starts"],
                  ["hourlyTo", "Hourly sync ends"],
                  ["closeHour", "Day closes at"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="block text-sm font-medium text-slate-700">
                  {label}
                  <select disabled={!canEdit} value={form[k]} onChange={(e) => set(k, Number(e.target.value))} className={`mt-1 block ${select}`}>
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {hourLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label className="block text-sm font-medium text-slate-700">
                Yesterday re-checked and daily MIS emailed at
                <input type="time" disabled={!canEdit} value={timeValue(form.morningHour, form.morningMinute)}
                  onChange={(e) => {
                    const [hour, minute] = e.target.value.split(":").map(Number);
                    if (Number.isFinite(hour) && Number.isFinite(minute)) setForm((f) => ({ ...f, morningHour: hour, morningMinute: minute }));
                  }} className={`mt-1 block ${select}`} />
              </label>
              <p className="text-xs text-slate-500 sm:col-span-2">
                Order must be: re-check &lt; hourly start ≤ hourly end &lt; day close. Emails send on the scheduler’s next check after the selected time.
              </p>
            </div>
          </Card>
        </div>

        <div className="mt-6">
          <Card title="Approvals & email">
            <div className="space-y-4 p-4">
              {(
                [
                  ["autoApproveAtClose", "Approve every employee automatically when the day closes", "Manual approvals are kept; only new employees are added."],
                  ["sendDailyMisEmail", "Email the daily MIS report every morning", "Covers the previous day, sent at the re-check time."],
                  ["sendWeeklyEmails", "Email the weekly Final Expense and weekly report every Monday", "Covers the previous Monday–Sunday week."],
                ] as [BoolKey, string, string][]
              ).map(([k, label, hint]) => (
                <label key={k} className="flex items-start gap-3 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    disabled={!canEdit}
                    checked={form[k]}
                    onChange={(e) => set(k, e.target.checked)}
                  />
                  <span>
                    <span className="font-medium">{label}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}

              <label className="block text-sm font-medium text-slate-700">
                Weekly emails go out on Monday at
                <input type="time" disabled={!canEdit} value={timeValue(form.weeklyHour, form.weeklyMinute)}
                  onChange={(e) => {
                    const [hour, minute] = e.target.value.split(":").map(Number);
                    if (Number.isFinite(hour) && Number.isFinite(minute)) setForm((f) => ({ ...f, weeklyHour: hour, weeklyMinute: minute }));
                  }} className={`mt-1 block ${select}`} />
                <span className="mt-1 block text-xs font-normal text-slate-500">The scheduler sends on its next check after this time.</span>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["misRecipients", "Daily MIS report"],
                    ["expenseRecipients", "Weekly Final Expense"],
                    ["weeklyRecipients", "Weekly report"],
                    ["alertRecipients", "Job failure alerts"],
                  ] as [ListKey, string][]
                ).map(([k, label]) => (
                  <label key={k} className="block text-sm font-medium text-slate-700">
                    {label} — recipients
                    <textarea
                      rows={3}
                      disabled={!canEdit}
                      value={listText[k]}
                      onChange={(e) => setList(k, e.target.value)}
                      placeholder={"one email per line"}
                      className="mt-1 block w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] disabled:bg-slate-50"
                    />
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {form[k].length ? `${form[k].length} recipient(s)` : "Nobody — this email is not sent"}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <div className="mt-6">
          <Card title="Sales performance">
            <div className="space-y-4 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["spDailyTarget", "Daily visit target (per salesperson)", 1, 200],
                    ["spMonthlyNewTarget", "New customers per month (per salesperson)", 0, 1000],
                    ["spInactiveDays", "Customer is inactive after (days without a visit)", 1, 365],
                    ["spConversionWindowDays", "Conversion window (days after a visit)", 0, 90],
                  ] as [NumKey, string, number, number][]
                ).map(([k, label, min, max]) => (
                  <label key={k} className="block text-sm font-medium text-slate-700">
                    {label}
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={1}
                      disabled={!canEdit}
                      value={Number.isNaN(form[k]) ? "" : form[k]}
                      onChange={(e) => set(k, e.target.valueAsNumber)}
                      className="mt-1 block w-32 h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] disabled:bg-slate-50"
                    />
                  </label>
                ))}
              </div>
              {(
                [
                  ["sendDailyPerformanceEmail", "Email the daily performance report when the day closes", "Off by default, as in the old setup."],
                  ["sendMonthlyPerformanceEmail", "Email the monthly performance report on the last day of the month", "Sent at day close."],
                ] as [BoolKey, string, string][]
              ).map(([k, label, hint]) => (
                <label key={k} className="flex items-start gap-3 text-sm text-slate-700">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" disabled={!canEdit} checked={form[k]} onChange={(e) => set(k, e.target.checked)} />
                  <span>
                    <span className="font-medium">{label}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}
              <label className="block text-sm font-medium text-slate-700">
                Performance report — recipients
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={listText.performanceRecipients}
                  onChange={(e) => setList("performanceRecipients", e.target.value)}
                  placeholder="one email per line"
                  className="mt-1 block w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] disabled:bg-slate-50"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {form.performanceRecipients.length ? `${form.performanceRecipients.length} recipient(s)` : "Nobody — this email is not sent"}
                </span>
              </label>
            </div>
          </Card>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        )}
        {canEdit && (
          <div className="mt-4 flex gap-2">
            <Button type="submit" variant="primary" disabled={!dirty || saving}>
              {saving ? "Saving…" : "Save settings"}
            </Button>
            {dirty && <Button onClick={resetForm}>Discard changes</Button>}
          </div>
        )}
      </form>

      {canEdit && (
        <Card title="Recalculate past amounts">
          <div className="space-y-3 p-4">
            <p className="text-sm text-slate-600">
              After changing the rate, re-price synced expense entries at {inr(initial.kmRate)}/km. Cells someone edited by hand stay as they are.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <DateField id="reprice-from" label="From" value={from} onChange={setRepriceFrom} max={today || undefined} />
              <Button variant="danger" onClick={() => void reprice()} disabled={!from || repricing || dirty}>
                {repricing ? "Recalculating…" : "Recalculate"}
              </Button>
            </div>
            {dirty && <p className="text-xs text-slate-500">Save your settings first.</p>}
          </div>
        </Card>
      )}
    </div>
  );
}

function EmailDiagnostics() {
  const [to, setTo] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { data: status } = useApiData<{ mailConfigured: boolean }>("/mis/status");
  const history = useApiData<{ runs: JobRun[] }>("/mis/jobs?limit=100");
  const emailRuns = (history.data?.runs ?? []).filter((run) => ["email-test", "report-email-test", "morning", "weekly", "close"].includes(run.job)).slice(0, 8);

  async function sendTest() {
    setSending(true);
    setMessage("");
    setError("");
    try {
      const result = await api<{ sentAt: string }>("/mis/email/test", { method: "POST", body: { to: to.trim() } });
      setMessage(`Email provider accepted the test at ${formatRunTime(result.sentAt)}. Check the recipient inbox.`);
    } catch (err) {
      setError(errorMessage(err, "Test email failed"));
    } finally {
      setSending(false);
      history.reload();
    }
  }

  return (
    <div className="mt-6 max-w-2xl">
      <Card title="Test email & send history">
        <div className="space-y-4 p-4">
          <p className="text-sm text-slate-600">Send a small test message to any address. It includes the send time and appears in the job history below.</p>
          {status && !status.mailConfigured && <p className="text-sm text-amber-700">Email delivery is not configured on the backend.</p>}
          <div className="flex flex-wrap items-end gap-3">
            <label className="block flex-1 text-sm font-medium text-slate-700">
              Test recipient
              <input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com"
                className="mt-1 block w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]" />
            </label>
            <Button variant="primary" onClick={() => void sendTest()} disabled={sending || !to.trim() || status?.mailConfigured === false}>
              {sending ? "Sending…" : "Send test email"}
            </Button>
          </div>
          {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent email jobs (IST)</h3>
            {emailRuns.length ? (
              <ul className="mt-2 space-y-2 text-sm">
                {emailRuns.map((run) => (
                  <li key={run.id} className="rounded-lg border border-slate-200 px-3 py-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{run.job === "email-test" ? "Test email" : run.job === "report-email-test" ? "Scheduled report test" : run.job}</span>
                      <span className={run.status === "ok" ? "text-emerald-700" : run.status === "failed" ? "text-rose-700" : "text-slate-600"}>{run.status}</span>
                    </div>
                    <p className="text-xs text-slate-500">Started {formatRunTime(run.startedAt)}{run.finishedAt ? ` · Finished ${formatRunTime(run.finishedAt)}` : ""}</p>
                    {(run.detail?.steps ?? []).filter((step) => /email/i.test(step.name)).map((step) => (
                      <p key={step.name} className={`mt-1 text-xs ${step.ok ? "text-slate-600" : "text-rose-700"}`}>{step.name}: {step.message}</p>
                    ))}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-slate-500">No email jobs recorded yet.</p>}
            <Button onClick={history.reload}>Refresh history</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

type ReportTestSchedule = {
  id: string;
  to: string;
  runAt: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  steps: { name: string; ok: boolean; message: string }[];
};

function ScheduledReportTest() {
  const [recipient, setRecipient] = useState("");
  const [runAt, setRunAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const schedule = useApiData<ReportTestSchedule | null>("/mis/email/report-test");
  const { data: scheduler } = useApiData<{ schedulerEnabled: boolean; externalCronConfigured: boolean }>("/mis/status");
  const reload = schedule.reload;

  useEffect(() => {
    if (!runAt) {
      const local = new Date(Date.now() + 5 * 60_000).toLocaleString("sv-SE", { timeZone: "Asia/Kolkata", hour12: false });
      setRunAt(local.slice(0, 16).replace(" ", "T"));
    }
  }, [runAt]);

  useEffect(() => {
    if (!schedule.data || !["scheduled", "running"].includes(schedule.data.status)) return;
    const id = window.setInterval(reload, 15_000);
    return () => window.clearInterval(id);
  }, [schedule.data, reload]);

  async function saveSchedule() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const at = new Date(`${runAt}:00+05:30`);
      if (!Number.isFinite(at.getTime())) throw new Error("Choose a valid time in IST");
      await api("/mis/email/report-test", { method: "POST", body: { to: recipient.trim(), runAt: at.toISOString() } });
      setMessage("One-time report test scheduled. It will appear below when the scheduler runs.");
      reload();
    } catch (err) {
      setError(errorMessage(err, "Could not schedule report test"));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await api("/mis/email/report-test", { method: "DELETE" });
      setMessage("Scheduled report test cancelled.");
      reload();
    } catch (err) {
      setError(errorMessage(err, "Could not cancel report test"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 max-w-2xl">
      <Card title="One-time report email test">
        <div className="space-y-4 p-4 text-sm">
          <p className="text-slate-600">Send the daily MIS, Final Expense, weekly report, daily performance, and monthly performance emails once. All five go only to the test recipient below. Recent completed periods are used for the report data.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="font-medium text-slate-700">Test recipient
              <input type="email" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="you@example.com" className="mt-1 block h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]" />
            </label>
            <label className="font-medium text-slate-700">Send at (IST)
              <input type="datetime-local" value={runAt} onChange={(e) => setRunAt(e.target.value)} className="mt-1 block h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]" />
            </label>
          </div>
          <p className="text-xs text-slate-500">Choose a time within the next 7 days. The emails send on the scheduler&apos;s next check after that time.</p>
          {scheduler && !scheduler.schedulerEnabled && <p className="text-amber-700">The in-process scheduler is off. An external cron must call the MIS tick endpoint for this test to run{scheduler.externalCronConfigured ? "." : "; configure CRON_SECRET first."}</p>}
          <Button variant="primary" onClick={() => void saveSchedule()} disabled={busy || !recipient.trim() || !runAt}>Schedule report test</Button>
          {message && <p role="status" className="text-emerald-700">{message}</p>}
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          {schedule.error && <p role="alert" className="text-rose-700">{schedule.error}</p>}
          {schedule.data && <div className="rounded-lg border border-slate-200 p-3">
            <p className="font-medium">{schedule.data.status === "scheduled" ? "Scheduled" : `Result: ${schedule.data.status}`} for {schedule.data.to}</p>
            <p className="text-slate-500">Planned {formatRunTime(schedule.data.runAt)}{schedule.data.startedAt ? ` · Started ${formatRunTime(schedule.data.startedAt)}` : ""}{schedule.data.finishedAt ? ` · Finished ${formatRunTime(schedule.data.finishedAt)}` : ""}</p>
            {schedule.data.steps.map((step) => <p key={step.name} className={step.ok ? "text-emerald-700" : "text-rose-700"}>{step.name}: {step.ok ? "Accepted" : "Failed"} — {step.message}</p>)}
            {schedule.data.status === "scheduled" && <Button onClick={() => void cancel()} disabled={busy}>Cancel test</Button>}
          </div>}
          <Button onClick={reload}>Refresh result</Button>
        </div>
      </Card>
    </div>
  );
}
