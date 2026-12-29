"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { followUpDelta, isOpen, type Inbox } from "@/lib/enquiries";
import { callLabels, customerDisplayName, type CustomerFollowUpPage } from "@/lib/customers";
import type { EmployeeItem } from "@/lib/rbac";
import { Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";

function Metric({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return <div className="crm-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>{hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}</div>;
}

function Shortcut({ href, label, description }: { href: string; label: string; description: string }) {
  return <Link href={href} className="crm-card block p-4 hover:border-[var(--brand)]"><span className="font-semibold text-[var(--brand)]">{label} →</span><span className="mt-1 block text-xs text-[var(--muted)]">{description}</span></Link>;
}

export function TelecallerDashboard() {
  const { user, can } = useAuth();
  const inbox = useApiData<Inbox>(can("sales:read") ? "/enquiries" : null);
  const followUps = useApiData<CustomerFollowUpPage>(can("customer:read") ? "/customers/follow-ups?scope=mine&limit=50" : null);
  const [now, setNow] = useState(() => Date.now());
  const calls = followUps.data?.rows ?? [];
  const due = calls.filter(({ call }) => call.followUpAt && new Date(call.followUpAt).getTime() <= now);
  const upcoming = calls.filter(({ call }) => call.followUpAt && new Date(call.followUpAt).getTime() > now);
  const enquiries = inbox.data?.rows ?? [];
  const enquiryDue = enquiries.filter((item) => isOpen(item) && (followUpDelta(item.followUpAt) ?? 1) <= 0);

  return <>
    <PageHeader title={`Hello, ${user?.firstName ?? "telecaller"}`} subtitle="Your calls and next actions" actions={<Button onClick={() => { setNow(Date.now()); inbox.reload(); followUps.reload(); }} disabled={inbox.loading || followUps.loading}>Refresh</Button>} />
    {inbox.error && <p role="alert" className="mb-3 text-sm text-rose-600">Enquiries: {inbox.error}</p>}
    {followUps.error && <p role="alert" className="mb-3 text-sm text-rose-600">Customer follow-ups: {followUps.error}</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <Metric label="New enquiries (team)" value={can("sales:read") ? inbox.loading ? "…" : inbox.data?.counts.new ?? "—" : "—"} />
      <Metric label="Enquiry follow-ups due (team)" value={can("sales:read") ? inbox.loading ? "…" : inbox.error ? "—" : enquiryDue.length : "—"} hint="Open enquiries in the inbox" />
      <Metric label="My customer follow-ups due" value={can("customer:read") ? followUps.loading ? "…" : followUps.error ? "—" : due.length : "—"} hint={can("customer:read") ? "From your next 50 open follow-ups" : "Customer access requires permission"} />
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {can("customer:read") && <Shortcut href="/customers/follow-ups" label="Customer follow-ups" description="See the open customer queue" />}
      {can("customer:read") && <Shortcut href="/customers" label="Customers" description="Open customer records and call history" />}
      {can("sales:read") && <Shortcut href="/enquiries" label="Enquiries" description="Review new enquiries and responses" />}
      {can("crm_product:read") && <Shortcut href="/crm-products" label="CRM products" description="Browse products and variants" />}
    </div>
    {can("customer:read") && <Card title="My next customer follow-ups"><div className="p-4">
      {followUps.loading ? <Skeleton className="h-24" /> : followUps.error ? <p className="text-sm text-rose-600">Could not load follow-ups. <button type="button" className="underline" onClick={followUps.reload}>Retry</button></p> : calls.length ? <ul className="divide-y divide-[var(--border)]">{[...due, ...upcoming].slice(0, 5).map(({ call, customer }) => <li key={call.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div><Link className="font-semibold text-[var(--brand)] hover:underline" href={`/customers/${encodeURIComponent(customer.id)}`}>{customerDisplayName(customer)}</Link><p className="text-xs text-[var(--muted)]">{customer.companyName && customer.customerName ? `${customer.companyName} · ` : ""}{callLabels[call.nextAction]}</p></div><time dateTime={call.followUpAt ?? undefined}>{call.followUpAt ? new Date(call.followUpAt).toLocaleString("en-IN") : "—"}</time></li>)}</ul> : <EmptyState title="No follow-ups assigned to you" />}
    </div></Card>}
  </>;
}

export function HrDashboard() {
  const { user, can } = useAuth();
  const employees = useApiData<EmployeeItem[]>(can("user:read") ? "/users" : null);
  const staff = employees.data?.filter((person) => person.role.toLowerCase() !== "customer") ?? [];
  const recent = [...staff].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  return <>
    <PageHeader title={`Hello, ${user?.firstName ?? "HR"}`} subtitle="People and daily operations" actions={can("user:read") && <Button onClick={employees.reload} disabled={employees.loading}>Refresh</Button>} />
    {employees.error && <p role="alert" className="mb-3 text-sm text-rose-600">Employees: {employees.error} <button type="button" className="underline" onClick={employees.reload}>Retry</button></p>}
    <div className="grid gap-3 sm:grid-cols-2"><Metric label="Employee accounts" value={can("user:read") ? employees.loading ? "…" : employees.error ? "—" : staff.length : "—"} hint="Includes inactive accounts; employment status is shown in employee details" /><Metric label="HR accounts" value={can("user:read") ? employees.loading ? "…" : employees.error ? "—" : staff.filter((person) => person.role.toLowerCase() === "hr").length : "—"} hint="Accounts with the HR role" /></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {can("user:read") && <Shortcut href="/employees" label="Employees" description="View employee details and status" />}
      {(can("user:create") || can("role:manage")) && <Shortcut href="/employees/new" label="Add employee" description="Create a staff account" />}
      {can("mis:read") && <Shortcut href="/attendance" label="Attendance" description="Review daily attendance" />}
      {can("mis:read") && <Shortcut href="/biometric" label="Biometric" description="Review punches and devices" />}
      {can("mis:read") && <Shortcut href="/expenses" label="Expenses" description="Review travel expense records" />}
    </div>
    {can("user:read") && <Card title="Recently added employees"><div className="p-4">{employees.loading ? <Skeleton className="h-24" /> : employees.error ? <p className="text-sm text-rose-600">Could not load employees.</p> : recent.length ? <ul className="divide-y divide-[var(--border)]">{recent.map((person) => <li key={person.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><Link className="font-semibold text-[var(--brand)] hover:underline" href={`/employees/${encodeURIComponent(person.id)}`}>{person.firstName} {person.lastName ?? ""}</Link><span className="text-[var(--muted)]">{person.role} · {new Date(person.createdAt).toLocaleDateString("en-IN")}</span></li>)}</ul> : <EmptyState title="No employee accounts yet" />}</div></Card>}
  </>;
}
