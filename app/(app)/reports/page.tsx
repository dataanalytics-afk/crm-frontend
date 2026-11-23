"use client";

import { useState } from "react";
import { api, downloadFile, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData, useToday } from "@/lib/hooks";
import { dayLabel, mondayOf, shiftDay } from "@/lib/mis";
import { useToast } from "@/lib/toast";
import { Button, Card, DateField, PageHeader } from "@/components/ui";

type Status = { trackolapConfigured: boolean; mailConfigured: boolean; today: string };

export default function ReportsPage() {
  const { can } = useAuth();
  const canSend = can("mis:sync");
  const toast = useToast();
  const today = useToday();
  const { data: status } = useApiData<Status>("/mis/status");

  // default: last closed Monday–Sunday week
  const lastMonday = today ? shiftDay(mondayOf(today), -7) : "";
  const [pickedFrom, setPickedFrom] = useState<string | null>(null);
  const [pickedTo, setPickedTo] = useState<string | null>(null);
  const from = pickedFrom ?? lastMonday;
  const to = pickedTo ?? (lastMonday ? shiftDay(lastMonday, 6) : "");
  const [misDay, setMisDay] = useState<string | null>(null);
  const misDate = misDay ?? (today ? shiftDay(today, -1) : "");
  const [busy, setBusy] = useState<string | null>(null);

  const validRange = Boolean(from && to && from <= to);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast(errorMessage(err, "Something went wrong"), "error");
    } finally {
      setBusy(null);
    }
  }

  const download = (kind: "expense" | "weekly") =>
    run(`dl-${kind}`, () =>
      downloadFile(`/mis/reports/${kind}.xlsx?from=${from}&to=${to}`, `${kind === "expense" ? "Final Expense" : "Weekly report"} ${from} to ${to}.xlsx`),
    );

  const email = (kind: "daily" | "expense" | "weekly") =>
    run(`mail-${kind}`, async () => {
      const body = kind === "daily" ? { kind, date: misDate } : { kind, from, to };
      const res = await api<{ result: string }>("/mis/reports/email", { method: "POST", body });
      toast(`Email ${res.result}`, "success");
    });

  return (
    <>
      <PageHeader title="Reports" subtitle="Excel downloads and report emails. Scheduled emails are switched on in Settings." />

      {status && !status.mailConfigured && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Email isn&apos;t set up on the server yet (SMTP_* in the backend .env). Downloads work; sending is disabled.
        </p>
      )}

      <div className="grid max-w-4xl gap-6">
        <Card title="Weekly reports">
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <DateField id="rep-from" label="From" value={from} onChange={setPickedFrom} max={to || undefined} />
              <DateField id="rep-to" label="To" value={to} onChange={setPickedTo} max={today || undefined} />
              {from && to && <span className="text-sm text-slate-500">{dayLabel(from)} – {dayLabel(to)}</span>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">Final Expense</h3>
                <p className="mt-1 text-sm text-slate-500">Date × employee matrix with weekly totals and a Total column.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void download("expense")} disabled={!validRange || busy !== null}>
                    {busy === "dl-expense" ? "Preparing…" : "Download Excel"}
                  </Button>
                  {canSend && (
                    <Button onClick={() => void email("expense")} disabled={!validRange || busy !== null || !status?.mailConfigured}>
                      {busy === "mail-expense" ? "Sending…" : "Email now"}
                    </Button>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">Weekly report</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Summary, KM by day, daily import, leaderboard, approved summaries and visit details.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void download("weekly")} disabled={!validRange || busy !== null}>
                    {busy === "dl-weekly" ? "Preparing…" : "Download Excel"}
                  </Button>
                  {canSend && (
                    <Button onClick={() => void email("weekly")} disabled={!validRange || busy !== null || !status?.mailConfigured}>
                      {busy === "mail-weekly" ? "Sending…" : "Email now"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              The weekly report pulls live data from Trackolap, so a full week can take up to a minute.
            </p>
          </div>
        </Card>

        {canSend && (
          <Card title="Daily MIS email">
            <div className="flex flex-wrap items-end gap-3 p-4">
              <DateField id="mis-day" label="Day" value={misDate} onChange={setMisDay} max={today || undefined} />
              <Button onClick={() => void email("daily")} disabled={!misDate || busy !== null || !status?.mailConfigured}>
                {busy === "mail-daily" ? "Sending…" : "Email now"}
              </Button>
              <span className="text-sm text-slate-500">Sent automatically every morning for the previous day when enabled.</span>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
