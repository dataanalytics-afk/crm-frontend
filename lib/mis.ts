// Types and small helpers for the MIS screens (mirror the backend responses).

export type Visit = {
  serialNo: number;
  customerName: string;
  customerIden: string;
  customerMobile: string;
  status: string;
  accuracy: string;
  startTime: number;
  endTime: number;
  durationMin: number;
  address: string;
  remarks: string;
  type: string;
  rating: string;
};

export type EmployeeDay = {
  employeeIden: string;
  employeeName: string;
  employeePhone: string;
  totalVisits: number;
  completedVisits: number;
  totalDistanceKm: number;
  totalExpense: number;
  distanceSource: string;
  firstCheckInLabel: string;
  lastCheckOutLabel: string;
  workingHours: number;
  avgRating: number;
  visits: Visit[];
};

export type DailyReport = {
  date: string;
  generatedAt: string;
  kmRate: number;
  summary: {
    totalEmployeesActive: number;
    totalVisits: number;
    totalCompletedVisits: number;
    completionRate: number;
    totalDistanceKm: number;
    totalExpense: number;
  };
  employees: EmployeeDay[];
};

export type AttendanceRow = {
  id: string;
  workDate: string;
  employeeKey: string;
  employeeName: string;
  team: string | null;
  workLocation: string | null;
  inTime: string | null;
  inSource: string | null;
  outTime: string | null;
  outSource: string | null;
  status: string;
  statusSource: "auto" | "manual";
  remarks: string | null;
};

export type AttendanceResponse = {
  date: string;
  statuses: string[];
  counts: Record<string, number>;
  rows: AttendanceRow[];
};

export type ExpenseCell = {
  kind: "entry" | "leave" | "blank";
  km: number;
  amount: number;
  visits: number;
  timeRange: string | null;
  source: "auto" | "manual";
};

export type ExpenseMatrix = {
  from: string;
  to: string;
  kmRate: number;
  employees: { key: string; name: string }[];
  days: { date: string; cells: Record<string, ExpenseCell> }[];
};

export type JobRun = {
  id: string;
  job: string;
  slot: string;
  status: "running" | "ok" | "failed" | "skipped";
  detail: { steps?: { name: string; ok: boolean; message: string }[] } | null;
  startedAt: string;
  finishedAt: string | null;
};

// ── dates (browser local time is fine: the team is in IST) ──

export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftDay(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y, m - 1, d + n));
}

export function dayLabel(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "2-digit", month: "short" }) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", opts);
}

/** Monday of the week containing `iso` */
export function mondayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return shiftDay(iso, -((dt.getDay() + 6) % 7));
}

export const inr = (n: number) =>
  "₹" + (Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const km = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString("en-IN")} km`;

export function formatClock(epoch: number) {
  if (!epoch) return "—";
  return new Date(epoch).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}
