import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 border-b border-[var(--border)] pb-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const fieldClass =
  "h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--brand)]";

export function DateField({
  id,
  label,
  value,
  onChange,
  max,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: string;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-[var(--muted)]">
      {label}
      <input id={id} type="date" value={value} max={max} onChange={(e) => e.target.value && onChange(e.target.value)} className={fieldClass} />
    </label>
  );
}

export function Button({
  children,
  onClick,
  disabled,
  variant = "secondary",
  type = "button",
  size = "md",
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  type?: "button" | "submit";
  size?: "sm" | "md";
  title?: string;
}) {
  const styles = {
    primary: "crm-primary-action",
    secondary: "bg-[var(--surface)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--brand)]",
    danger: "bg-[var(--surface)] text-rose-700 border-rose-200 hover:bg-rose-50",
    ghost: "bg-transparent text-[var(--foreground)] border-transparent hover:bg-[var(--surface-2)]",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm"} ${styles}`} 
    >
      {children}
    </button>
  );
}

export function StatCard({ label, value, sub, icon, accent, labelClassName }: { label: string; value: ReactNode; sub?: string; icon?: ReactNode; accent?: boolean; labelClassName?: string }) {
  return (
    <div className={`crm-card relative min-w-0 p-3 sm:p-4 ${accent ? "!border-[var(--brand)]/40" : ""}`}>
      {accent && <div aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-[var(--brand)]" />} 
      <div className="flex items-start justify-between gap-2">
        <p className={`text-xs font-semibold uppercase tracking-wider ${labelClassName ?? "text-[var(--muted)]"}`}>{label}</p>
        {icon && <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--brand-soft)] text-[var(--brand-strong)]">{icon}</span>}
      </div>
      <p className="mt-2 min-w-0 break-words text-xl font-extrabold tabular-nums tracking-tight sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-[var(--muted)]">{sub}</p>}
    </div>
  );
}

export function Card({ title, aside, children }: { title?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="crm-card overflow-hidden">
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
          {title && <h2 className="text-sm font-bold">{title}</h2>}
          {aside}
        </div>
      )}
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <span aria-hidden className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-md bg-[var(--surface-2)] text-[var(--muted)]">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>
      </span>
      <p className="font-bold">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">{body}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-[var(--surface-2)] ${className}`} />;
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "rose" | "blue" }) {
  const styles = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-800",
    rose: "bg-rose-50 text-rose-700",
    blue: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}

export { fieldClass };
