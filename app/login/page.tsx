"use client";

import { ThemeToggle } from "@/lib/theme";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import PasswordInput from "@/components/PasswordInput";

export default function LoginPage() {
  const { user, loading, login, can, logout } = useAuth();
  const router = useRouter();
  const [employeeCode, setEmployeeCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && (can("mis:read") || can("customer:read") || can("crm_product:read") || (["telecaller", "hr"].includes(user.role.toLowerCase()) && (can("sales:read") || can("user:read"))))) router.replace(["telecaller", "hr"].includes(user.role.toLowerCase()) || can("mis:read") ? "/" : can("customer:read") ? "/customers" : "/crm-products");
  }, [loading, user, can, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(employeeCode.trim(), password);
    } catch (err) {
      setError(errorMessage(err, "Could not sign in"));
    } finally {
      setBusy(false);
    }
  }

  const noAccess = !loading && user && !can("mis:read") && !can("customer:read") && !can("crm_product:read") && !(["telecaller", "hr"].includes(user.role.toLowerCase()) && (can("sales:read") || can("user:read")));

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden border-r border-white/10 bg-[var(--brand-navy)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="border-t-2 border-[var(--accent-gold)] pt-4 font-[family-name:var(--font-display)] text-lg font-bold tracking-[.08em]">OLTIMO <span className="ml-2 text-xs font-medium tracking-[.2em] text-white/60">CRM</span></div>
        <div className="max-w-md border-l-2 border-[var(--accent-gold)] pl-8">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[.22em] text-white/60">Operations desk / India</p>
          <h2 className="text-4xl font-semibold leading-tight">The work behind every dispatch.</h2>
          <p className="mt-6 max-w-sm text-sm leading-6 text-white/70">Sales follow-ups, field attendance, approvals and reports — in one focused workspace.</p>
        </div>
        <p className="text-xs text-white/55">OLTIMO Lubes &amp; Chemicals Pvt. Ltd. · Staff access only</p>
      </section>
      <div className="relative flex items-center justify-center px-4 py-12">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm crm-card p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Oltimo</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Sign in to the CRM</h1>
        <p className="mt-1 text-sm text-slate-500">Use your Oltimo staff account.</p>

        {noAccess ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {user.employeeCode} doesn&apos;t have CRM access. Ask an admin to give your role the
              <code className="mx-1 font-mono">mis:read</code>, <code className="mx-1 font-mono">customer:read</code>, or <code className="mx-1 font-mono">crm_product:read</code> permission.
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full rounded-md border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-2)]"
            >
              Sign in with another account
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {error && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="employeeCode" className="mb-1.5 block text-sm font-medium text-slate-700">
                Employee ID
              </label>
              <input
                id="employeeCode"
                type="text"
                autoComplete="username"
                required
                maxLength={64}
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                className="h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <PasswordInput
                label="Password"
                id="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]"
              />
            </div>
            <button
              type="submit"
              disabled={busy || loading}
              className="crm-primary-action h-11 w-full rounded-md px-4 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}
      </div>
      </div>
    </main>
  );
}
