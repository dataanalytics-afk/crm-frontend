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
    if (!loading && user && can("mis:read")) router.replace("/");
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

  const noAccess = !loading && user && !can("mis:read");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#121212] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#f88828]/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 left-10 h-80 w-80 rounded-full bg-[#f88828]/10 blur-3xl" />
        <div className="relative flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f88828] font-black text-[#161616]">O</span><span className="text-lg font-extrabold tracking-wide">OLTIMO <span className="text-[#f88828]">CRM</span></span></div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Every lead, visit and rupee — in one place.</h2>
          <ul className="mt-8 space-y-3 text-white/75">
            {["Sales pipeline with drag-and-drop stages", "Follow-up reminders so no lead goes cold", "Field attendance, expenses and weekly scores"].map((t) => <li key={t} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-[#f88828] text-xs font-bold text-[#161616]">✓</span>{t}</li>)}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">Oltimo Lubes &amp; Chemicals Pvt. Ltd. · Staff only</p>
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
              <code className="mx-1 font-mono">mis:read</code>permission.
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[#f88828]/15"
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
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[#f88828]/15"
              />
            </div>
            <button
              type="submit"
              disabled={busy || loading}
              className="h-11 w-full rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[#161616] shadow-[0_8px_20px_-10px_rgba(248,136,40,.9)] hover:brightness-105 disabled:opacity-60"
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
