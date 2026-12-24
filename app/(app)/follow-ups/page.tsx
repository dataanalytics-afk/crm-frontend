"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import LeadDrawer from "@/components/LeadDrawer";
import { Icon } from "@/components/icons";
import { Badge, Button, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useApiData } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import {
  TYPE_LABEL, compactInr, followUpDelta, followUpIn, followUpLabel, isOpen, patchEnquiry, stageTone, telLink, waLink,
  type Enquiry, type EnquiryPatch, type Inbox,
} from "@/lib/enquiries";

type Bucket = { id: string; title: string; hint: string; tone: string; items: Enquiry[] };

export default function FollowUpsPage() {
  const toast = useToast();
  const { data, error, loading, reload, mutate } = useApiData<Inbox>("/enquiries");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const buckets = useMemo<Bucket[]>(() => {
    const open = (data?.rows ?? []).filter(isOpen);
    const withDate = open.filter((e) => e.followUpAt).sort((a, b) => a.followUpAt!.localeCompare(b.followUpAt!));
    const d = (e: Enquiry) => followUpDelta(e.followUpAt)!;
    return [
      { id: "overdue", title: "Overdue", hint: "Missed follow-ups — call these first", tone: "#f43f5e", items: withDate.filter((e) => d(e) < 0) },
      { id: "today", title: "Today", hint: "Planned for today", tone: "#c4560b", items: withDate.filter((e) => d(e) === 0) },
      { id: "untouched", title: "New, not contacted", hint: "Fresh enquiries without a follow-up date", tone: "#58728e", items: open.filter((e) => e.status === "new" && !e.followUpAt) },
      { id: "upcoming", title: "Upcoming", hint: "Next 14 days", tone: "#10b981", items: withDate.filter((e) => d(e) > 0 && d(e) <= 14) },
    ];
  }, [data]);

  const replace = useCallback((row: Enquiry) => mutate((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? row : r)) })), [mutate]);

  async function act(e: Enquiry, patch: EnquiryPatch, message: string) {
    setBusy(e.id);
    try {
      replace(await patchEnquiry(e.id, patch));
      toast(message, "success");
      reload();
    } catch (err) {
      toast(errorMessage(err, "Could not update"), "error");
    } finally {
      setBusy(null);
    }
  }

  const total = buckets[0].items.length + buckets[1].items.length;
  const atStake = [...buckets[0].items, ...buckets[1].items].reduce((s, e) => s + (e.dealValue ?? 0), 0);
  const lead = data?.rows.find((e) => e.id === openId) ?? null;
  const closeDrawer = useCallback(() => setOpenId(null), []);

  return (
    <div>
      <PageHeader title="Follow-ups" subtitle="Your call list for today. Set reminders from any enquiry in the pipeline." actions={<Link href="/pipeline" className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold hover:border-[var(--brand)]"><Icon name="pipeline" size={16} />Open pipeline</Link>} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard accent label="Due now" value={total} sub="Overdue + today" icon={<Icon name="bell" size={16} />} />
        <StatCard label="Overdue" value={buckets[0].items.length} sub="Past their date" icon={<Icon name="clock" size={16} />} />
        <StatCard label="Value at stake" value={compactInr(atStake)} sub="Deal value due now" icon={<Icon name="wallet" size={16} />} />
        <StatCard label="Not contacted" value={buckets[2].items.length} sub="New with no reminder" icon={<Icon name="inbox" size={16} />} />
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

      {loading && !data ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : buckets.every((b) => b.items.length === 0) ? (
        <div className="crm-card"><EmptyState title="All caught up 🎉" body="No follow-ups are due. Set reminders on enquiries from the pipeline." /></div>
      ) : (
        <div className="space-y-8">
          {buckets.filter((b) => b.items.length).map((b) => (
            <section key={b.id} aria-labelledby={`fu-${b.id}`}>
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.tone }} />
                <h2 id={`fu-${b.id}`} className="font-extrabold">{b.title}</h2>
                <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--muted)]">{b.items.length}</span>
                <span className="hidden text-sm text-[var(--muted)] sm:inline">· {b.hint}</span>
              </div>
              <ul className="grid gap-3 lg:grid-cols-2">
                {b.items.map((e) => (
                  <li key={e.id} className="crm-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <button type="button" onClick={() => setOpenId(e.id)} className="min-w-0 flex-1 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-bold">{e.name}</p>
                        <Badge tone={stageTone(e.status)}>{e.status}</Badge>
                        {e.dealValue ? <span className="text-xs font-extrabold">{compactInr(e.dealValue)}</span> : null}
                      </div>
                      <p className="mt-0.5 truncate text-sm text-[var(--muted)]">{[e.company, e.city, TYPE_LABEL[e.type]].filter(Boolean).join(" · ")}</p>
                      <p className={`mt-1 text-xs font-semibold ${b.id === "overdue" ? "text-rose-600" : "text-[var(--muted)]"}`}>{e.followUpAt ? followUpLabel(e.followUpAt) : `Received ${new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}{e.notes ? ` · ${e.notes.slice(0, 60)}${e.notes.length > 60 ? "…" : ""}` : ""}</p>
                    </button>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <a href={telLink(e.phone)} className="crm-icon-btn border border-[var(--border)]" aria-label={`Call ${e.name}`} title="Call"><Icon name="phone" size={16} /></a>
                      <a href={waLink(e.phone)} target="_blank" rel="noopener noreferrer" className="crm-icon-btn border border-[var(--border)] text-[#16a34a]" aria-label={`WhatsApp ${e.name}`} title="WhatsApp"><Icon name="chat" size={16} /></a>
                      <Button size="sm" disabled={busy === e.id} onClick={() => act(e, { followUpAt: followUpIn(1) }, "Snoozed to tomorrow")} title="Snooze to tomorrow">+1 day</Button>
                      <Button size="sm" variant="primary" disabled={busy === e.id}
                        onClick={() => act(e, { status: e.status === "new" ? "contacted" : e.status, followUpAt: followUpIn(3) }, "Done — next follow-up in 3 days")}>
                        <Icon name="check" size={14} />Done
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <LeadDrawer lead={lead} onClose={closeDrawer} onSaved={replace} />
    </div>
  );
}
