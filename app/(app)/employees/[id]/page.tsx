"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import EmployeeDetailsForm from "@/components/EmployeeDetailsForm";
import EmployeeFiles from "@/components/EmployeeFiles";
import { Badge, Button, Card, PageHeader, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { updateEmployeeDetails, type EmployeeDetails } from "@/lib/rbac";

const fields: { label: string; key: keyof EmployeeDetails }[] = [
  { label: "Employee ID", key: "employeeCode" },
  { label: "Role", key: "role" },
  { label: "Phone", key: "phone" },
  { label: "Department", key: "department" },
  { label: "Designation", key: "designation" },
  { label: "Joining date", key: "joiningDate" },
  { label: "Personal email", key: "personalEmail" },
  { label: "Emergency contact name", key: "emergencyContactName" },
  { label: "Emergency contact phone", key: "emergencyContactPhone" },
  { label: "Address", key: "address" },
  { label: "Bank name", key: "bankName" },
  { label: "Bank account number", key: "bankAccountNumber" },
  { label: "Bank IFSC", key: "bankIfsc" },
];

export default function EmployeePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can, user, loading: authLoading } = useAuth();
  const canManage = ["admin", "hr"].includes(user?.role?.toLowerCase() ?? "");
  const allowed = can("user:read") && (canManage || user?.id === id);
  const detailsQuery = useApiData<EmployeeDetails>(allowed ? `/users/${encodeURIComponent(id)}/details` : null);
  const [editing, setEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"inactivate" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const details = detailsQuery.data?.userId === id ? detailsQuery.data : undefined;
  const canChange = canManage && !!details && details.userId !== user?.id && details.employeeCode !== "admin001";

  async function confirm() {
    if (!details || !confirmAction || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (confirmAction === "inactivate") {
        const updated = await updateEmployeeDetails(details.userId, { employmentStatus: "inactive" });
        detailsQuery.mutate(() => updated);
        setNotice(`${updated.firstName} is now inactive.`);
        setConfirmAction(null);
      } else {
        await api<void>(`/users/${encodeURIComponent(details.userId)}`, { method: "DELETE" });
        router.push("/employees");
        router.refresh();
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) return <Skeleton className="h-40" />;
  if (!allowed) return <div className="crm-card max-w-xl p-6"><h1 className="text-lg font-bold">Access denied</h1><p className="mt-1 text-sm text-[var(--muted)]">You do not have permission to view this employee.</p></div>;

  return <>
    <PageHeader title={details ? `${details.firstName} ${details.lastName ?? ""}`.trim() : "Employee details"} actions={<>
      <Link href="/employees" className="text-sm font-semibold text-[var(--brand)]">← Back to employees</Link>
      {canManage && details && (editing ? <Button onClick={() => setEditing(false)}>Cancel edit</Button> : <Button onClick={() => { setError(null); setEditing(true); }}>Edit</Button>)}
      {canChange && !editing && <>
        {details.employmentStatus !== "inactive" && <Button variant="danger" onClick={() => setConfirmAction("inactivate")}>Inactivate</Button>}
        {user?.role === "admin" && can("user:delete") && can("role:manage") && <Button variant="danger" onClick={() => setConfirmAction("delete")}>Delete permanently</Button>}
      </>}
    </>} />
    {(detailsQuery.error || (error && !confirmAction)) && <p role="alert" className="mb-4 text-sm text-rose-600">{detailsQuery.error || error}</p>}
    {notice && <p role="status" className="mb-4 text-sm text-emerald-600">{notice}</p>}
    {detailsQuery.loading ? <Skeleton className="h-72" /> : details ? <div className="space-y-5">
      <Card title="Employee details">{editing && canManage ? <EmployeeDetailsForm key={`${details.userId}:${details.createdAt}`} details={details} allowReset={details.userId !== user?.id} onUpdated={(updated) => { detailsQuery.mutate(() => updated); setEditing(false); }} onNotice={setNotice} onError={setError} />
        : <div className="p-5"><div className="mb-5 flex items-center gap-2"><span className="text-xs font-semibold text-[var(--muted)]">Employment status</span><Badge tone={details.employmentStatus === "active" ? "green" : details.employmentStatus === "inactive" ? "rose" : "amber"}>{details.employmentStatus.replace("_", " ")}</Badge></div>
          <dl className="grid gap-4 sm:grid-cols-2">{fields.map(({ key, label }) => <div key={key}><dt className="text-xs font-semibold text-[var(--muted)]">{label}</dt><dd className="break-words text-sm">{details[key] || "—"}</dd></div>)}</dl></div>}</Card>
      <Card title="Files"><EmployeeFiles key={details.userId} employeeId={details.userId} canManage={canManage} /></Card>
    </div> : !detailsQuery.error && <p className="text-sm text-[var(--muted)]">Employee not found.</p>}
    {confirmAction && details && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="employee-confirm-title" aria-describedby="employee-confirm-description" onKeyDown={(event) => { if (event.key === "Escape" && !busy) { setConfirmAction(null); setError(null); } }} className="crm-card w-full max-w-md p-6">
        <h2 id="employee-confirm-title" className="text-lg font-bold">{confirmAction === "delete" ? "Permanently delete employee?" : "Inactivate employee?"}</h2>
        <p id="employee-confirm-description" className="mt-2 text-sm text-[var(--muted)]">{confirmAction === "delete" ? `This permanently deletes ${details.firstName} ${details.lastName ?? ""} and their employee record. This cannot be undone. If they have linked activity or files, deletion will be blocked; inactivate them instead.` : `This changes ${details.firstName}'s employment status to inactive and immediately blocks their login and existing sessions. Their record remains available.`}</p>
        {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
                <div className="mt-5 flex justify-end gap-2"><button type="button" autoFocus onClick={() => { setConfirmAction(null); setError(null); }} disabled={busy} className="inline-flex h-9 items-center justify-center rounded-md border border-[var(--border)] px-4 text-sm font-semibold disabled:opacity-50">Cancel</button><Button variant="danger" onClick={() => void confirm()} disabled={busy}>{busy ? "Working…" : confirmAction === "delete" ? "Delete permanently" : "Inactivate"}</Button></div>
      </div>
    </div>}
  </>;
}
