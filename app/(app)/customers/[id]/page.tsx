"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import type { Customer } from "@/lib/customers";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import CustomerForm from "../CustomerForm";
import CustomerCalls from "./CustomerCalls";

export default function CustomerDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { can, loading: authLoading } = useAuth();
  const query = useApiData<Customer>(can("customer:read") ? `/customers/${encodeURIComponent(id)}` : null);
  if (authLoading) return <Skeleton className="h-40" />;
  if (!can("customer:read")) return <div className="crm-card p-6">Access denied. You do not have permission to view customers.</div>;
  const customer = query.data?.id === id ? query.data : undefined;
  return <>
    <PageHeader title={customer?.customerName ?? "Customer details"} actions={<Link href="/customers" className="text-sm font-semibold text-[var(--brand)]">← Back to customers</Link>} />
    {query.error && <p role="alert" className="mb-4 text-sm text-rose-600">{query.error} <button type="button" className="underline" onClick={query.reload}>Retry</button></p>}
    {query.loading ? <Skeleton className="h-72" /> : customer && <Card title="Customer details">{can("customer:update") ? <CustomerForm key={customer.id} customer={customer} onUpdated={(updated) => query.mutate(() => updated)} /> : <dl className="grid gap-4 p-5 sm:grid-cols-2">{([
      ["Customer name", customer.customerName], ["Company name", customer.companyName], ["Address", customer.address],
      ["Contact number", customer.contactNumber], ["Another number", customer.anotherNumber], ["Email", customer.email], ["Converted by (employee UUID)", customer.convertedBy],
    ] as const).map(([label, value]) => <div key={label}><dt className="text-xs font-semibold text-[var(--muted)]">{label}</dt><dd className="break-words text-sm">{value || "—"}</dd></div>)}</dl>}</Card>}
    {customer && <CustomerCalls key={customer.id} customerId={customer.id} />}
  </>;
}
