import { api } from "./api";

export type Enquiry = {
  id: string;
  type: string;
  name: string;
  company: string | null;
  phone: string;
  email: string | null;
  city: string | null;
  product: string | null;
  quantity: string | null;
  message: string | null;
  source: string | null;
  status: string;
  notes: string | null;
  repeatCount: number;
  dealValue: number | null;
  followUpAt: string | null;
  createdAt: string;
  updatedAt?: string;
};
export type Inbox = { rows: Enquiry[]; counts: Record<string, number>; statuses: string[]; types: string[] };
export type EnquiryPatch = { status?: string; notes?: string; dealValue?: number | null; followUpAt?: string | null };

export const STAGES = [
  { id: "new", label: "New", tone: "blue", dot: "#3b82f6" },
  { id: "contacted", label: "Contacted", tone: "amber", dot: "#eab308" },
  { id: "quoted", label: "Quoted", tone: "amber", dot: "#f88828" },
  { id: "won", label: "Won", tone: "green", dot: "#10b981" },
  { id: "lost", label: "Lost", tone: "rose", dot: "#f43f5e" },
] as const;

export const TYPE_LABEL: Record<string, string> = {
  bulk: "Bulk supply",
  dealership: "Dealership",
  white_label: "White label",
  export: "Export",
  product: "Product question",
  other: "Other",
};

export const stageTone = (s: string) => (s === "new" ? "blue" : s === "won" ? "green" : s === "lost" ? "rose" : "amber") as "blue" | "green" | "rose" | "amber";
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const inr = (n: number | null | undefined) =>
  n == null ? "—" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
export const compactInr = (n: number) =>
  n >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${(n / 1e3).toFixed(1)}k` : `₹${n}`;

export function patchEnquiry(id: string, patch: EnquiryPatch) {
  return api<Enquiry>(`/enquiries/${id}`, { method: "PATCH", body: patch });
}

/** Days from now until the follow-up (negative = overdue), comparing calendar days */
export function followUpDelta(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const now = new Date();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / 86_400_000);
}

export function followUpLabel(iso: string | null): string {
  const d = followUpDelta(iso);
  if (d === null) return "No follow-up";
  if (d < -1) return `${-d} days overdue`;
  if (d === -1) return "Yesterday";
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return new Date(iso!).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function isOpen(e: Enquiry) {
  return e.status !== "won" && e.status !== "lost";
}

/** ISO for "N days from today at 10:00 local" */
export function followUpIn(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

/** Download rows as a CSV file (Excel-friendly, UTF-8 BOM). */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportEnquiries(rows: Enquiry[], name = "enquiries") {
  downloadCsv(
    `${name}-${new Date().toISOString().slice(0, 10)}.csv`,
    ["Created", "Stage", "Type", "Name", "Company", "Phone", "Email", "City", "Product", "Quantity", "Deal value (₹)", "Follow-up", "Notes", "Message"],
    rows.map((e) => [
      new Date(e.createdAt).toLocaleString("en-IN"), e.status, TYPE_LABEL[e.type] ?? e.type, e.name, e.company, e.phone, e.email, e.city,
      e.product, e.quantity, e.dealValue, e.followUpAt ? new Date(e.followUpAt).toLocaleDateString("en-IN") : "", e.notes, e.message,
    ]),
  );
}
