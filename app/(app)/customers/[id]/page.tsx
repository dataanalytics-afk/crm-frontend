"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { customerDisplayName, type CallAssignee, type Customer } from "@/lib/customers";
import { Button, Card, PageHeader, Skeleton } from "@/components/ui";
import CustomerForm from "../CustomerForm";
import CustomerCalls from "./CustomerCalls";

export default function CustomerDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { can, loading: authLoading } = useAuth();
  const [editing, setEditing] = useState(false);
  const query = useApiData<Customer>(can("customer:read") ? `/customers/${encodeURIComponent(id)}` : null);
  const assignees = useApiData<CallAssignee[]>(can("customer:read") ? `/customers/${encodeURIComponent(id)}/call-assignees` : null);
  if (authLoading) return <Skeleton className="h-40" />;
  if (!can("customer:read")) return <div className="crm-card p-6">Access denied. You do not have permission to view customers.</div>;
  const customer = query.data?.id === id ? query.data : undefined;
  const owner = customer?.assignedTo ? assignees.data?.find((person) => person.id === customer.assignedTo) : null;
  const ownerName = !customer?.assignedTo ? "Unassigned" : owner ? `${owner.firstName} ${owner.lastName ?? ""}`.trim() : assignees.loading ? "Loading employee…" : "Former or unavailable employee";
  return <>
    <PageHeader title={customer ? customerDisplayName(customer) : "Customer details"} actions={<><Link href="/customers" className="text-sm font-semibold text-[var(--brand)]">← Back to customers</Link>{customer && can("customer:update") && <Button onClick={() => setEditing((current) => !current)}>{editing ? "Cancel edit" : "Edit"}</Button>}</>} />
    {query.error && <p role="alert" className="mb-4 text-sm text-rose-600">{query.error} <button type="button" className="underline" onClick={query.reload}>Retry</button></p>}
    {query.loading ? <Skeleton className="h-72" /> : customer && <Card title="Customer details">{editing && can("customer:update") ? <CustomerForm key={customer.id} customer={customer} onUpdated={(updated) => { query.mutate(() => updated); setEditing(false); }} /> : <dl className="grid gap-4 p-5 sm:grid-cols-2">{([
      ["Customer name", customer.customerName], ["Customer type", customer.customerType === "normal" ? "Normal" : customer.customerType === "industry" ? "Industry" : "Unclassified"], ["Company name", customer.companyName], ["Address", customer.address],
      ["Contact number", customer.contactNumber], ["Another number", customer.anotherNumber], ["Email", customer.email], ["Customer owner", ownerName], ["Converted by (employee UUID)", customer.convertedBy],
    ] as const).map(([label, value]) => <div key={label}><dt className="text-xs font-semibold text-[var(--muted)]">{label}</dt><dd className="break-words text-sm">{value || "—"}</dd></div>)}</dl>}</Card>}
    {customer && <CustomerCalls key={customer.id} customerId={customer.id} ownerId={customer.assignedTo} />}
  </>;
}
