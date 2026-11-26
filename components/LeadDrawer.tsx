"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Badge, Button, fieldClass } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useToast } from "@/lib/toast";
import {
  STAGES, TYPE_LABEL, followUpIn, followUpLabel, followUpDelta, inr, patchEnquiry, stageTone, telLink, waLink,
  type Enquiry, type EnquiryPatch,
} from "@/lib/enquiries";

const toDateInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Slide-over with everything about one enquiry: contact, stage, value, follow-up, notes. */
export default function LeadDrawer({ lead, onClose, onSaved }: { lead: Enquiry | null; onClose: () => void; onSaved: (e: Enquiry) => void }) {
  const toast = useToast();
  const [notes, setNotes] = useState("");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [shownId, setShownId] = useState<string | null>(null);
  if (lead && lead.id !== shownId) {
    setShownId(lead.id);
    setNotes(lead.notes ?? "");
    setValue(lead.dealValue != null ? String(lead.dealValue) : "");
  }

  useEffect(() => {
    if (!lead) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lead, onClose]);

  async function save(patch: EnquiryPatch, message = "Saved") {
    if (!lead) return;
    setSaving(true);
    try {
      const row = await patchEnquiry(lead.id, patch);
      onSaved(row);
      toast(message, "success");
    } catch (err) {
      toast(errorMessage(err, "Could not save"), "error");
    } finally {
      setSaving(false);
    }
  }

  const open = lead !== null;
  const due = lead ? followUpDelta(lead.followUpAt) : null;

  return (
    <>
      <div className={`fixed inset-0 z-[60] bg-black/40 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={onClose} aria-hidden />
      <aside role="dialog" aria-modal="true" aria-label={lead ? `Enquiry from ${lead.name}` : "Enquiry"} inert={!open}
        className={`fixed inset-y-0 right-0 z-[61] flex w-full max-w-md flex-col bg-[var(--surface)] shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}>
        {lead && <>
          <div className="flex items-start gap-3 border-b border-[var(--border)] p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--brand-soft)] text-sm font-extrabold text-[var(--brand-strong)] dark:text-[var(--brand)]">{lead.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-extrabold">{lead.name}</h2>
              <p className="truncate text-sm text-[var(--muted)]">{[lead.company, lead.city].filter(Boolean).join(" · ") || TYPE_LABEL[lead.type]}</p>
              <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={stageTone(lead.status)}>{lead.status}</Badge><Badge>{TYPE_LABEL[lead.type] ?? lead.type}</Badge>{lead.repeatCount > 0 && <Badge tone="rose">Repeat ×{lead.repeatCount + 1}</Badge>}</div>
            </div>
            <button type="button" onClick={onClose} className="crm-icon-btn" aria-label="Close"><Icon name="close" /></button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto p-5">
            <div className="grid grid-cols-2 gap-2">
              <a href={telLink(lead.phone)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--foreground)] text-sm font-bold text-[var(--background)]"><Icon name="phone" size={16} />Call</a>
              <a href={waLink(lead.phone, `Hi ${lead.name.split(" ")[0]}, this is Oltimo regarding your ${TYPE_LABEL[lead.type]?.toLowerCase() ?? ""} enquiry.`)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25d366] text-sm font-bold text-[#0b2e17]"><Icon name="chat" size={16} />WhatsApp</a>
            </div>

            <section>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Stage</h3>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--surface-2)] p-1">
                {STAGES.map((s) => (
                  <button key={s.id} type="button" disabled={saving} onClick={() => lead.status !== s.id && save({ status: s.id }, `Moved to ${s.label}`)}
                    className={`h-9 rounded-lg text-[11px] font-bold transition sm:text-xs ${lead.status === s.id ? "bg-[var(--surface)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}>
                    <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: s.dot }} />{s.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Deal value (₹)
                <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} placeholder="0"
                  onBlur={() => { const v = value ? Number(value) : null; if (v !== lead.dealValue) void save({ dealValue: v }, "Deal value saved"); }}
                  className={`${fieldClass} mt-1.5 w-full text-base font-bold normal-case tracking-normal`} />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Follow-up
                <input type="date" value={toDateInput(lead.followUpAt)} onChange={(e) => save({ followUpAt: e.target.value ? new Date(`${e.target.value}T10:00:00`).toISOString() : null }, "Follow-up set")}
                  className={`${fieldClass} mt-1.5 w-full normal-case tracking-normal`} />
              </label>
            </section>
            <div className="-mt-3 flex flex-wrap items-center gap-1.5">
              <span className={`mr-1 text-xs font-semibold ${due !== null && due < 0 ? "text-rose-600" : "text-[var(--muted)]"}`}>{followUpLabel(lead.followUpAt)}</span>
              {[["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7]].map(([l, d]) => <Button key={l} size="sm" disabled={saving} onClick={() => save({ followUpAt: followUpIn(d as number) }, `Follow-up: ${l}`)}>{l}</Button>)}
              {lead.followUpAt && <Button size="sm" variant="ghost" disabled={saving} onClick={() => save({ followUpAt: null }, "Follow-up cleared")}>Clear</Button>}
            </div>

            <section className="rounded-2xl border border-[var(--border)] p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Enquiry</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-[var(--muted)]">Phone</dt><dd className="font-semibold">{lead.phone}</dd>
                {lead.email && <><dt className="text-[var(--muted)]">Email</dt><dd className="truncate"><a className="font-semibold text-blue-600 hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a></dd></>}
                {lead.product && <><dt className="text-[var(--muted)]">Product</dt><dd>{lead.product}</dd></>}
                {lead.quantity && <><dt className="text-[var(--muted)]">Quantity</dt><dd>{lead.quantity}</dd></>}
                <dt className="text-[var(--muted)]">Received</dt><dd>{new Date(lead.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</dd>
                {lead.source && <><dt className="text-[var(--muted)]">Source</dt><dd>{lead.source}</dd></>}
                <dt className="text-[var(--muted)]">Value</dt><dd className="font-bold">{inr(lead.dealValue)}</dd>
              </dl>
              {lead.message && <p className="mt-3 whitespace-pre-line rounded-xl bg-[var(--surface-2)] p-3 text-sm leading-6">{lead.message}</p>}
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Notes</h3>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} maxLength={4000} placeholder="Call summary, quoted price, next step…"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm leading-6 outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[#f88828]/15" />
              <div className="mt-2 flex justify-end"><Button variant="primary" disabled={saving || notes === (lead.notes ?? "")} onClick={() => save({ notes }, "Notes saved")}>Save notes</Button></div>
            </section>
          </div>
        </>}
      </aside>
    </>
  );
}
