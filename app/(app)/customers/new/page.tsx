"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import CustomerForm from "../CustomerForm";

export default function NewCustomerPage() {
  const { can, loading } = useAuth();
  if (loading) return <Skeleton className="h-40" />;
  if (!can("customer:create")) return <div className="crm-card p-6">Access denied. You do not have permission to create customers.</div>;
  return <><PageHeader title="Create customer" actions={<Link href="/customers" className="text-sm font-semibold text-[var(--brand)]">← Back to customers</Link>} /><Card title="Customer details"><CustomerForm /></Card></>;
}
