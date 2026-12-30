"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { customerDisplayName, importSoniaCustomers, previewSoniaCustomers, type CustomerImportPreview, type CustomerPage } from "@/lib/customers";
import { Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";

export default function CustomersPage() {
  const { can, loading: authLoading } = useAuth();
  const [cursors, setCursors] = useState<string[]>([""]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setCursors([""]);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);
  const [preview, setPreview] = useState<CustomerImportPreview | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  async function loadPreview() {
    setImportBusy(true); setImportError(null); setImportNotice(null);
    try { setPreview(await previewSoniaCustomers()); }
    catch (error) { setImportError(error instanceof Error ? error.message : "Could not read the connected sheets."); }
    finally { setImportBusy(false); }
  }

  async function confirmImport() {
    if (!preview?.records.length) return;
    setImportBusy(true); setImportError(null); setImportNotice(null);
    try {
      const result = await importSoniaCustomers();
      setImportNotice(`${result.imported} customers imported; ${result.duplicates} already present. Sheets were checked again before importing.`);
      setPreview(null); setCursors([""]); query.reload();
    } catch (error) { setImportError(error instanceof Error ? error.message : "Import failed."); }
    finally { setImportBusy(false); }
  }
  const cursor = cursors[cursors.length - 1];
  const query = useApiData<CustomerPage>(can("customer:read") ? `/customers?limit=50${search ? `&search=${encodeURIComponent(search)}` : ""}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}` : null);
  const unresolved = new Map<string, NonNullable<typeof preview>["tabs"][number]["unresolved"][number]>();
  for (const item of preview?.tabs.flatMap((tab) => tab.unresolved) ?? []) {
    const key = item.partyName.trim().toLocaleLowerCase();
    if (!key) continue;
    const previous = unresolved.get(key);
    if (!previous || item.matchedSources.length > previous.matchedSources.length) unresolved.set(key, item);
  }

  if (authLoading) return <Skeleton className="h-40" />;
  if (!can("customer:read")) return <div className="crm-card p-6">Access denied. You do not have permission to view customers.</div>;
  return <>
    <PageHeader title="Customers" subtitle="Customer records" actions={<>
      {can("customer:create") && <><Link href="/customers/new" className="crm-primary-action inline-flex h-9 items-center rounded-md px-4 text-sm font-semibold">Create customer</Link><Button onClick={() => void loadPreview()} disabled={importBusy}>{importBusy ? "Checking sheets…" : "Import Sonia's parties"}</Button></>}
      <Button onClick={query.reload} disabled={query.loading}>Refresh</Button>
    </>} />
    {importError && <p role="alert" className="mb-4 text-sm text-rose-600">{importError}</p>}
    {importNotice && <p role="status" className="mb-4 text-sm text-[var(--brand-strong)]">{importNotice}</p>}
    {preview && <Card title={`Sonia · connected worksheets (${preview.tabs.length})`}>
      <div className="space-y-3 p-4 text-sm">
        <p className="text-[var(--muted)]">{preview.summary.uniqueAssigned} distinct party names across {preview.summary.assigned} Sonia-assigned rows; {preview.records.length} complete records ready. Exact name matches are checked across worksheets. Missing or conflicting details are not imported.</p>
        <div className="max-h-56 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Worksheet</th><th className="p-2">Scanned</th><th className="p-2">Ready</th><th className="p-2">Skipped</th></tr></thead><tbody>{preview.tabs.map((tab) => <tr key={`${tab.sourceSpreadsheet}:${tab.sourceTab}`} className="border-t border-[var(--border)]"><td className="p-2">{tab.sourceTab}</td><td className="p-2">{tab.scanned}</td><td className="p-2">{tab.importable}</td><td className="p-2">{Object.entries(tab.skipped).map(([reason, count]) => `${reason.replaceAll("_", " ")}: ${count}`).join("; ") || "—"}</td></tr>)}</tbody></table></div>
        {preview.records.length > 0 && <details className="border-t border-[var(--border)] pt-2"><summary className="cursor-pointer font-semibold">Ready to import ({preview.records.length})</summary><div className="max-h-40 overflow-auto">{preview.records.slice(0, 100).map((record) => <p key={`${record.sourceTab}:${record.sourceRow}`} className="py-1">{record.customerName} · {record.companyName} <span className="text-[var(--muted)]">(assigned: {record.sourceTab}, row {record.sourceRow}; matched: {[...new Set(record.matchedSources.map((item) => item.sourceTab))].join(", ") || "assignment row"})</span></p>)}{preview.records.length > 100 && <p className="text-[var(--muted)]">Showing first 100 of {preview.records.length}.</p>}</div></details>}
        {unresolved.size > 0 && <details className="border-t border-[var(--border)] pt-2"><summary className="cursor-pointer font-semibold">Needs review ({unresolved.size} distinct names)</summary><div className="max-h-56 overflow-auto">{[...unresolved.values()].slice(0, 150).map((item) => <div key={`${item.source.sourceSpreadsheet}:${item.source.sourceTab}:${item.source.sourceRow}`} className="border-b border-[var(--border)] py-2"><p className="font-semibold">{item.partyName} <span className="font-normal text-[var(--muted)]">· assigned in {item.source.sourceTab}, row {item.source.sourceRow}</span></p><p className="text-xs text-[var(--muted)]">Matched worksheets: {[...new Set(item.matchedSources.map((match) => match.sourceTab))].join(", ") || "none"} · {item.reason.replaceAll("_", " ")}{item.missingFields.length ? ` · missing: ${item.missingFields.join(", ")}` : ""}</p></div>)}{unresolved.size > 150 && <p className="text-[var(--muted)]">Showing first 150 of {unresolved.size}.</p>}</div></details>}
        <div className="flex gap-2"><Button variant="primary" disabled={importBusy || !preview.records.length} onClick={() => void confirmImport()}>Import {preview.records.length} customers</Button><Button onClick={() => setPreview(null)} disabled={importBusy}>Close</Button></div>
      </div>
    </Card>}
    <form role="search" className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); setCursors([""]); }}>
      <label className="flex-1 text-sm font-medium" htmlFor="customer-search">Search customers or companies
        <input id="customer-search" type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Customer or company name" className="mt-1 block w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--foreground)]" />
      </label>
      <Button type="submit">Search</Button>
    </form>
    {query.error && <p role="alert" className="mb-4 text-sm text-rose-600">{query.error} <button type="button" className="underline" onClick={query.reload}>Retry</button></p>}
    {query.loading ? <Skeleton className="h-72" /> : !query.error && <Card title="Customer records">
      {query.data?.rows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[var(--surface-2)] text-[var(--muted)]"><tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Company</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Created</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{query.data.rows.map((customer) => <tr key={customer.id} className="group relative hover:bg-[var(--surface-2)] focus-within:bg-[var(--surface-2)]"><td className="px-4 py-3"><Link className="font-semibold text-[var(--brand)] group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-[var(--brand)]" href={`/customers/${encodeURIComponent(customer.id)}`}>{customerDisplayName(customer)}</Link></td><td className="px-4 py-3">{customer.customerType === "normal" ? "Normal" : customer.customerType === "industry" ? "Industry" : "Unclassified"}</td><td className="px-4 py-3">{customer.companyName || "—"}</td><td className="px-4 py-3">{customer.contactNumber || "—"}</td><td className="px-4 py-3">{new Date(customer.createdAt).toLocaleDateString("en-IN")}</td></tr>)}</tbody></table></div> : <EmptyState title={search ? "No matching customers" : "No customers yet"} body={search ? "Try a different customer or company name." : "Customer records will appear here."} />}
    </Card>}
    <div className="mt-4 flex items-center gap-3 text-sm">
      <Button disabled={cursors.length === 1 || query.loading} onClick={() => setCursors((current) => current.slice(0, -1))}>Previous</Button>
      <span className="text-[var(--muted)]">Page {cursors.length}</span>
      <Button disabled={!query.data?.nextCursor || query.loading || !!query.error} onClick={() => { if (query.data?.nextCursor) setCursors((current) => [...current, query.data!.nextCursor!]); }}>Next</Button>
    </div>
  </>;
}
