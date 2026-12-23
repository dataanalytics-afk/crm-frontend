"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, PageHeader } from "@/components/ui";
import PasswordInput from "@/components/PasswordInput";
import { PASSWORD_RULES, validPassword } from "@/lib/password";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user?.role !== "admin") {
    return <div className="crm-card max-w-xl p-6"><h1 className="text-lg font-bold">Access denied</h1><p className="mt-1 text-sm text-[var(--muted)]">Only CRM administrators can change their password here.</p></div>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validPassword(newPassword)) { setError("New password must meet every rule below."); return; }
    if (newPassword !== confirmation) { setError("New passwords do not match."); return; }
    setBusy(true);
    setError("");
    try {
      await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword, confirmPassword: confirmation } });
      setCurrentPassword(""); setNewPassword(""); setConfirmation("");
      await logout();
      router.replace("/login");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally { setBusy(false); }
  }

  const fieldClass = "h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--brand)]";
  return (
    <>
      <PageHeader title="My profile" subtitle="Manage your CRM administrator account." />
      <div className="max-w-xl space-y-5">
        <Card title="Account">
          <div className="space-y-1 p-5 text-sm"><p>Name: {[user.firstName, user.lastName].filter(Boolean).join(" ")}</p><p>Employee ID: <code>{user.employeeCode}</code></p><p>Role: Administrator</p></div>
        </Card>
        <Card title="Change password">
          <form onSubmit={submit} className="space-y-4 p-5">
            <p className="text-sm text-[var(--muted)]">Enter your current password. After changing it, this session will sign out and other sessions will need to sign in again when their access token expires.</p>
            {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
            <label className="block space-y-1 text-sm font-medium">Current password<PasswordInput label="Current password" className={fieldClass} autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
            <label className="block space-y-1 text-sm font-medium">New password<PasswordInput label="New password" className={fieldClass} autoComplete="new-password" minLength={8} maxLength={128} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} aria-describedby="password-rules" /></label>
            <ul id="password-rules" aria-live="polite" className="grid gap-1 text-xs sm:grid-cols-2">
              {PASSWORD_RULES.map((rule) => <li key={rule.label} className={rule.test(newPassword) ? "text-emerald-600 dark:text-emerald-400" : newPassword ? "text-rose-600 dark:text-rose-400" : "text-[var(--muted)]"}>
                {rule.test(newPassword) ? "✓" : "○"} {rule.label}
              </li>)}
            </ul>
            <label className="block space-y-1 text-sm font-medium">Confirm new password<PasswordInput label="Confirm new password" className={fieldClass} autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} aria-invalid={Boolean(confirmation && confirmation !== newPassword)} aria-describedby="password-confirmation" /></label>
            <p id="password-confirmation" aria-live="polite" className={`text-xs ${confirmation && confirmation !== newPassword ? "text-rose-600" : "text-emerald-600"}`}>
              {confirmation ? confirmation === newPassword ? "Passwords match." : "New passwords do not match." : ""}
            </p>
            <Button type="submit" variant="primary" disabled={busy || !validPassword(newPassword) || confirmation !== newPassword}>{busy ? "Updating…" : "Change password"}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
