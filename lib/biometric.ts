// Types for the ZKTeco attendance API (backend: /api/v1/attendance).
// Punch timestamps are "YYYY-MM-DD HH:MM:SS" in the machine's local time (no timezone).

export type BioDevice = { sn: string; alias: string | null; ip: string | null; lastSeen: string };

export type BioPerson = {
  pin: string;
  name: string | null;
  department: string | null;
  shiftStart: string | null;
  shiftEnd: string | null;
  active: boolean;
};

export type DayEval = {
  checkIn: string;
  checkOut: string | null;
  punchCount: number;
  workedMinutes: number;
  workedHours: number;
  late: boolean;
  lateByMinutes: number;
  earlyLeave: boolean;
  missingCheckout: boolean;
};

export type DailyRow = {
  pin: string;
  name: string | null;
  department: string | null;
  date: string;
  status: "present" | "absent" | "week_off";
} & Partial<DayEval>;

export type DailyResponse = {
  date: string;
  totals: { present: number; absent: number; late: number };
  rows: DailyRow[];
};

export type MonthlySummary = {
  pin: string;
  name: string | null;
  department: string | null;
  unregistered?: boolean;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  totalHours: number;
  days: ({ date: string } & DayEval)[];
};

/** "2026-12-17 09:41:05" -> "09:41" */
export const timeOf = (ts?: string | null) => (ts ? ts.slice(11, 16) : "—");

/** 125 -> "2h 05m" */
export const hm = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

export const personLabel = (p: { pin: string; name: string | null }) => p.name || `PIN ${p.pin}`;