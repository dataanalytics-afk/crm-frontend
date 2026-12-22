"use client";

import { useState } from "react";
import { api, downloadFile, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import { Badge, Button, Card, DateField, EmptyState, PageHeader, Skeleton, StatCard, fieldClass } from "@/components/ui";
import { hm, personLabel, timeOf, type BioDevice, type BioPerson, type DailyResponse, type MonthlySummary } from "@/lib/biometric";

type Tab = "daily" | "monthly" | "people" | "devices";
const TABS: { id: Tab; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "monthly", label: "Monthly" },
  { id: "people", label: "People" },
  { id: "devices", label: "Devices" },
];

const th = "px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]";
const td = "px-4 py-2.5";

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{message}</p>;
}

function Loading() {
  return <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>;
}

export default function BiometricPage() {
  const { can } = useAuth();
  const today = useToday();
  const [tab, setTab] = useState<Tab>("daily");
  const canEdit = can("attendance:update");
  const people = useApiData<BioPerson[]>("/attendance/people");

  return (
    <>
      <PageHeader
        title="Biometric attendance"
        subtitle="Punches pushed by the ZKTeco machine. Times are the machine's local time."
      />
      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`h-9 shrink-0 rounded-lg px-4 text-sm font-semibold transition ${tab === t.id ? "bg-[var(--brand)] text-[#161616]" : "text-[var(--muted)] hover:bg-[var(--surface-2)]"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <ErrorNote message={people.error} />
      {tab === "daily" && <DailyTab today={today} people={people.data ?? []} canEdit={canEdit} />}
      {tab === "monthly" && <MonthlyTab today={today} />}
      {tab === "people" && <PeopleTab people={people.data} loading={people.loading} canEdit={canEdit} onChanged={people.reload} />}
      {tab === "devices" && <DevicesTab canEdit={canEdit} />}
    </>
  );
}

/* ───────────── Daily ───────────── */

function DailyTab({ today, people, canEdit }: { today: string; people: BioPerson[]; canEdit: boolean }) {
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const { data, error, loading, reload } = useApiData<DailyResponse>(date ? `/attendance/daily?date=${date}` : null);
  const view = data?.date === date ? data : undefined;
  const [punch, setPunch] = useState({ pin: "", at: "", status: "0" });
  const [saving, setSaving] = useState(false);

  async function addPunch() {
    if (!punch.pin || !punch.at) return toast("Pick a person and a time", "error");
    setSaving(true);
    try {
      await api("/attendance/punches/manual", {
        method: "POST",
        body: { pin: punch.pin, punchTime: `${punch.at.replace("T", " ")}:00`, status: Number(punch.status) },
      });
      toast("Manual punch added", "success");
      setPunch((p) => ({ ...p, at: "" }));
      reload();
    } catch (err) {
      toast(errorMessage(err, "Could not add punch"), "error");
    } finally {
      setSaving(false);
    }
  }

  const rows = view?.rows ?? [];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <DateField id="bio-date" label="Date" value={date} max={today || undefined} onChange={setPicked} />
        <Button onClick={reload} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</Button>
      </div>
      <ErrorNote message={error} />
      {view && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          <StatCard label="Present" value={view.totals.present} />
          <StatCard label="Absent" value={view.totals.absent} />
          <StatCard label="Late" value={view.totals.late} />
        </div>
      )}
      <Card>
        {loading && !view ? <Loading /> : rows.length === 0 ? (
          <EmptyState title="No people yet" body="People appear here once the machine syncs its users, or add them in the People tab." />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-[var(--border)]">
              <th className={th}>Person</th><th className={th}>Status</th><th className={th}>In</th><th className={th}>Out</th><th className={th}>Worked</th><th className={th}>Flags</th>
            </tr></thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((r) => (
                <tr key={r.pin}>
                  <td className={td}>
                    <span className="font-semibold">{personLabel(r)}</span>
                    <span className="block text-xs text-[var(--muted)]">PIN {r.pin}{r.department ? ` · ${r.department}` : ""}</span>
                  </td>
                  <td className={td}>
                    <Badge tone={r.status === "present" ? "green" : r.status === "absent" ? "rose" : "slate"}>{r.status === "week_off" ? "Week off" : r.status}</Badge>
                  </td>
                  <td className={td}>{timeOf(r.checkIn)}</td>
                  <td className={td}>{timeOf(r.checkOut)}</td>
                  <td className={td}>{r.workedMinutes ? hm(r.workedMinutes) : "—"}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {r.late && <Badge tone="amber">Late {r.lateByMinutes}m</Badge>}
                      {r.earlyLeave && <Badge tone="amber">Early leave</Badge>}
                      {r.missingCheckout && <Badge tone="rose">No check-out</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {canEdit && (
        <div className="mt-4">
          <Card title="Add manual punch">
            <div className="flex flex-wrap items-end gap-3 p-4">
              <label className="text-sm font-medium text-[var(--muted)]">Person
                <select value={punch.pin} onChange={(e) => setPunch({ ...punch, pin: e.target.value })} className={`${fieldClass} mt-1 block w-56`}>
                  <option value="">Select…</option>
                  {people.filter((p) => p.active).map((p) => <option key={p.pin} value={p.pin}>{personLabel(p)} ({p.pin})</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-[var(--muted)]">Date &amp; time
                <input type="datetime-local" value={punch.at} onChange={(e) => setPunch({ ...punch, at: e.target.value })} className={`${fieldClass} mt-1 block`} />
              </label>
              <label className="text-sm font-medium text-[var(--muted)]">Type
                <select value={punch.status} onChange={(e) => setPunch({ ...punch, status: e.target.value })} className={`${fieldClass} mt-1 block`}>
                  <option value="0">Check-in</option>
                  <option value="1">Check-out</option>
                </select>
              </label>
              <Button variant="primary" onClick={() => void addPunch()} disabled={saving}>{saving ? "Adding…" : "Add punch"}</Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

/* ───────────── Monthly ───────────── */

function MonthlyTab({ today }: { today: string }) {
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? today.slice(0, 7);
  const [open, setOpen] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const { data, error, loading } = useApiData<MonthlySummary[]>(month ? `/attendance/monthly?month=${month}` : null);

  async function exportCsv() {
    setExporting(true);
    try {
      await downloadFile(`/attendance/export?month=${month}`, `attendance-${month}.csv`);
    } catch (err) {
      toast(errorMessage(err, "Export failed"), "error");
    } finally {
      setExporting(false);
    }
  }

  const rows = data ?? [];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-medium text-[var(--muted)]">Month
          <input type="month" value={month} max={today.slice(0, 7) || undefined} onChange={(e) => e.target.value && setPicked(e.target.value)} className={fieldClass} />
        </label>
        <Button onClick={() => void exportCsv()} disabled={exporting || !month}>{exporting ? "Exporting…" : "Export CSV"}</Button>
      </div>
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : rows.length === 0 ? (
          <EmptyState title="Nothing for this month" body="No people or punches were found." />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-[var(--border)]">
              <th className={th}>Person</th><th className={th}>Working days</th><th className={th}>Present</th><th className={th}>Absent</th><th className={th}>Late days</th><th className={th}>Hours</th>
            </tr></thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((s) => (
                <MonthlyRow key={s.pin} s={s} open={open === s.pin} onToggle={() => setOpen(open === s.pin ? null : s.pin)} />
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

function MonthlyRow({ s, open, onToggle }: { s: MonthlySummary; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr>
        <td className={td}>
          <button type="button" onClick={onToggle} aria-expanded={open} className="text-left font-semibold hover:text-[var(--brand-strong)]">{personLabel(s)}</button>
          <span className="block text-xs text-[var(--muted)]">PIN {s.pin}{s.unregistered ? " · not registered" : ""}</span>
        </td>
        <td className={td}>{s.workingDays}</td>
        <td className={td}><Badge tone="green">{s.presentDays}</Badge></td>
        <td className={td}><Badge tone={s.absentDays ? "rose" : "slate"}>{s.absentDays}</Badge></td>
        <td className={td}><Badge tone={s.lateDays ? "amber" : "slate"}>{s.lateDays}</Badge></td>
        <td className={td}>{s.totalHours.toFixed(1)}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="bg-[var(--surface-2)] px-4 py-3">
            {s.days.length === 0 ? <p className="text-sm text-[var(--muted)]">No punches this month.</p> : (
              <table className="w-full text-xs">
                <thead><tr className="text-left text-[var(--muted)]"><th className="py-1">Date</th><th>In</th><th>Out</th><th>Worked</th><th>Flags</th></tr></thead>
                <tbody>
                  {s.days.map((d) => (
                    <tr key={d.date} className="border-t border-[var(--border)]">
                      <td className="py-1.5">{d.date}</td><td>{timeOf(d.checkIn)}</td><td>{timeOf(d.checkOut)}</td>
                      <td>{d.workedMinutes ? hm(d.workedMinutes) : "—"}</td>
                      <td>{[d.late && `Late ${d.lateByMinutes}m`, d.earlyLeave && "Early leave", d.missingCheckout && "No check-out"].filter(Boolean).join(" · ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

/* ───────────── People ───────────── */

type Form = { pin: string; name: string; department: string; shiftStart: string; shiftEnd: string };
const blank: Form = { pin: "", name: "", department: "", shiftStart: "", shiftEnd: "" };

function PeopleTab({ people, loading, canEdit, onChanged }: { people?: BioPerson[]; loading: boolean; canEdit: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof Form, value: string) => setForm((f) => ({ ...f, [field]: value }));

  async function submit() {
    if (!form.pin.trim()) return toast("PIN is required", "error");
    setSaving(true);
    const body = {
      name: form.name.trim() || null,
      department: form.department.trim() || null,
      shiftStart: form.shiftStart || null,
      shiftEnd: form.shiftEnd || null,
    };
    try {
      if (editing) await api(`/attendance/people/${encodeURIComponent(form.pin)}`, { method: "PATCH", body });
      else await api("/attendance/people", { method: "POST", body: { pin: form.pin.trim(), ...body } });
      toast(editing ? "Person updated" : "Person added", "success");
      setForm(blank);
      setEditing(false);
      onChanged();
    } catch (err) {
      toast(errorMessage(err, "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function setActive(p: BioPerson, active: boolean) {
    try {
      await api(`/attendance/people/${encodeURIComponent(p.pin)}`, { method: "PATCH", body: { active } });
      toast(active ? `${personLabel(p)} reactivated` : `${personLabel(p)} deactivated (punches kept)`, "success");
      onChanged();
    } catch (err) {
      toast(errorMessage(err, "Update failed"), "error");
    }
  }

  const list = people ?? [];
  return (
    <>
      {canEdit && (
        <div className="mb-4">
          <Card title={editing ? `Edit PIN ${form.pin}` : "Add person"}>
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <input aria-label="PIN" placeholder="PIN (machine User ID)" value={form.pin} disabled={editing} onChange={(e) => set("pin", e.target.value)} className={fieldClass} />
              <input aria-label="Name" placeholder="Name" value={form.name} onChange={(e) => set("name", e.target.value)} className={fieldClass} />
              <input aria-label="Department" placeholder="Department" value={form.department} onChange={(e) => set("department", e.target.value)} className={fieldClass} />
              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">Shift in<input type="time" value={form.shiftStart} onChange={(e) => set("shiftStart", e.target.value)} className={`${fieldClass} flex-1`} /></label>
              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">Shift out<input type="time" value={form.shiftEnd} onChange={(e) => set("shiftEnd", e.target.value)} className={`${fieldClass} flex-1`} /></label>
            </div>
            <div className="flex items-center gap-2 px-4 pb-4">
              <Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add person"}</Button>
              {editing && <Button variant="ghost" onClick={() => { setForm(blank); setEditing(false); }}>Cancel</Button>}
              <span className="text-xs text-[var(--muted)]">Leave shift empty to use the default shift.</span>
            </div>
          </Card>
        </div>
      )}
      <Card>
        {loading && !people ? <Loading /> : list.length === 0 ? (
          <EmptyState title="No people yet" body="Users enrolled on the machine are added automatically after its first sync." />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-[var(--border)]">
              <th className={th}>PIN</th><th className={th}>Name</th><th className={th}>Department</th><th className={th}>Shift</th><th className={th}>Status</th><th className={th} />
            </tr></thead>
            <tbody className="divide-y divide-[var(--border)]">
              {list.map((p) => (
                <tr key={p.pin} className={p.active ? "" : "opacity-60"}>
                  <td className={td}>{p.pin}</td>
                  <td className={`${td} font-semibold`}>{p.name ?? "—"}</td>
                  <td className={td}>{p.department ?? "—"}</td>
                  <td className={td}>{p.shiftStart && p.shiftEnd ? `${p.shiftStart}–${p.shiftEnd}` : "Default"}</td>
                  <td className={td}><Badge tone={p.active ? "green" : "slate"}>{p.active ? "Active" : "Inactive"}</Badge></td>
                  <td className={`${td} text-right`}>
                    {canEdit && (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => { setEditing(true); setForm({ pin: p.pin, name: p.name ?? "", department: p.department ?? "", shiftStart: p.shiftStart ?? "", shiftEnd: p.shiftEnd ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</Button>
                        <Button size="sm" variant={p.active ? "danger" : "secondary"} onClick={() => void setActive(p, !p.active)}>{p.active ? "Deactivate" : "Reactivate"}</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

/* ───────────── Devices ───────────── */

const ONLINE_WINDOW_MS = 10 * 60 * 1000;

function DevicesTab({ canEdit }: { canEdit: boolean }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApiData<BioDevice[]>("/attendance/devices");
  const [now] = useState(() => Date.now()); // evaluated when the tab opens; switch tabs to re-check online state
  const [aliases, setAliases] = useState<Record<string, string>>({});

  async function saveAlias(d: BioDevice) {
    try {
      await api(`/attendance/devices/${encodeURIComponent(d.sn)}`, { method: "PATCH", body: { alias: (aliases[d.sn] ?? d.alias ?? "").trim() || null } });
      toast("Device renamed", "success");
      setAliases((a) => { const next = { ...a }; delete next[d.sn]; return next; });
      reload();
    } catch (err) {
      toast(errorMessage(err, "Rename failed"), "error");
    }
  }

  const list = data ?? [];
  return (
    <>
      <ErrorNote message={error} />
      <Card>
        {loading && !data ? <Loading /> : list.length === 0 ? (
          <EmptyState title="No device has connected yet" body="Set the machine's Cloud Server address to this API's /iclock endpoint (plain HTTP). It shows up here after its first request." />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-[var(--border)]">
              <th className={th}>Serial no.</th><th className={th}>Name</th><th className={th}>IP</th><th className={th}>Last seen</th><th className={th}>State</th>
            </tr></thead>
            <tbody className="divide-y divide-[var(--border)]">
              {list.map((d) => {
                const online = now - new Date(d.lastSeen).getTime() < ONLINE_WINDOW_MS;
                const value = aliases[d.sn] ?? d.alias ?? "";
                return (
                  <tr key={d.sn}>
                    <td className={`${td} font-mono text-xs`}>{d.sn}</td>
                    <td className={td}>
                      {canEdit ? (
                        <span className="flex items-center gap-2">
                          <input aria-label={`Name for ${d.sn}`} value={value} placeholder="e.g. Main gate" onChange={(e) => setAliases({ ...aliases, [d.sn]: e.target.value })} className={`${fieldClass} w-44`} />
                          {aliases[d.sn] !== undefined && <Button size="sm" variant="primary" onClick={() => void saveAlias(d)}>Save</Button>}
                        </span>
                      ) : d.alias ?? "—"}
                    </td>
                    <td className={td}>{d.ip ?? "—"}</td>
                    <td className={td}>{new Date(d.lastSeen).toLocaleString("en-IN")}</td>
                    <td className={td}><Badge tone={online ? "green" : "rose"}>{online ? "Online" : "Offline"}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
