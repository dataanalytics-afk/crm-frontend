"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, PageHeader } from "@/components/ui";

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
    if (newPassword !== confirmation) { setError("New passwords do not match."); return; }
    setBusy(true);
    setError("");
    try {
      await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } });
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
            <label className="block space-y-1 text-sm font-medium">Current password<input className={fieldClass} type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
            <label className="block space-y-1 text-sm font-medium">New password<input className={fieldClass} type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
            <label className="block space-y-1 text-sm font-medium">Confirm new password<input className={fieldClass} type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
            <Button type="submit" variant="primary" disabled={busy}>{busy ? "Updating…" : "Change password"}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
