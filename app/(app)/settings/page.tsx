"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { inr } from "@/lib/mis";
import { useToast } from "@/lib/toast";
import { Button, Card, DateField, PageHeader, Skeleton } from "@/components/ui";

type Settings = {
  kmRate: number;
  hourlyFrom: number;
  hourlyTo: number;
  closeHour: number;
  morningHour: number;
  weeklyOffDay: number;
  weeklyHour: number;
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
      {can("role:manage") && (
        <Link href="/settings/roles" className="mb-5 block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-2)]">
          Roles & permissions →
        </Link>
      )}
      <GoogleSheetsConnection canEdit={canEdit} />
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
          initial={data.settings}
          defaults={data.defaults}
          canEdit={canEdit}
          onSaved={(settings) => mutate((prev) => ({ ...prev, settings }))}
        />
      ) : null}
    </>
  );
}

function GoogleSheetsConnection({ canEdit }: { canEdit: boolean }) {
  const { data, error, loading, reload } = useApiData<{ configured: boolean; connected: boolean; email: string | null; redirectUri: string | null }>(canEdit ? "/sales/google/status" : null);
  const [busy, setBusy] = useState(false);
  const [connectError, setConnectError] = useState("");
  async function connect() {
    setConnectError("");
    setBusy(true);
    try {
      const result = await api<{ url: string }>("/sales/google/connect", { method: "POST" });
      window.location.assign(result.url);
    } catch (error) {
      setConnectError(errorMessage(error, "Could not start Google sign-in"));
      setBusy(false);
    }
  }
  return <div className="mb-5"><Card title="Google Sheets connection">
    <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 space-y-2">
        <p className="text-sm text-[var(--muted)]">Read-only access for Mittal Sales and Industrial Ajay.</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 font-semibold ${data?.connected ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"}`}>
            <span className={`h-2 w-2 rounded-full ${data?.connected ? "bg-emerald-500" : "bg-amber-500"}`} />
            {loading ? "Checking connection" : data?.connected ? "Connected" : data?.configured ? "Not connected" : "Setup required"}
          </span>
          {data?.connected && data.email && <span className="break-all text-[var(--foreground)]">{data.email}</span>}
        </div>
        {!canEdit && <p className="text-xs text-[var(--muted)]">An admin can manage this connection.</p>}
        {canEdit && !loading && !data?.configured && <p className="text-xs text-[var(--muted)]">Add the Google OAuth settings in the backend to enable connection.</p>}
      </div>
      {canEdit && <div className="flex shrink-0 flex-wrap gap-2">
        <Button onClick={reload} disabled={loading || busy}>Refresh status</Button>
        <Button variant="primary" onClick={() => void connect()} disabled={busy || !data?.configured}>{busy ? "Opening Google…" : data?.connected ? "Reconnect" : "Connect Google Sheets"}</Button>
      </div>}
    </div>
    {(error || connectError) && <p role="alert" className="mx-4 mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:mx-5">{error || connectError}</p>}
  </Card></div>;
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

  const select = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50";

  return (
    <div className="max-w-5xl space-y-5">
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
                className="mt-1 block w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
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
                  ["morningHour", "Yesterday re-checked at"],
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
              <p className="text-xs text-slate-500 sm:col-span-2">
                Order must be: re-check &lt; hourly start ≤ hourly end &lt; day close.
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
                  ["sendDailyMisEmail", "Email the daily MIS report every morning", "Covers the previous day, sent at the re-check hour."],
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
                <select disabled={!canEdit} value={form.weeklyHour} onChange={(e) => set("weeklyHour", Number(e.target.value))} className={`mt-1 block ${select}`}>
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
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
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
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
                      className="mt-1 block w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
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
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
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
