"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import {
  createCrmProduct, createCrmVariant, deleteCrmProduct, deleteCrmVariant,
  renameCrmProduct, renameCrmVariant,
  type CrmProductDetail, type CrmProductPage,
} from "@/lib/crm-products";
import { Button, Card, EmptyState, fieldClass, PageHeader, Skeleton } from "@/components/ui";

export default function CrmProductsPage() {
  const { can, loading: authLoading } = useAuth();
  const [cursors, setCursors] = useState<string[]>([""]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [variantName, setVariantName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);
    const [pendingDelete, setPendingDelete] = useState<{ kind: "product" | "variant"; id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const page = useApiData<CrmProductPage>(can("crm_product:read") ? `/products?limit=50${cursors.at(-1) ? `&cursor=${encodeURIComponent(cursors.at(-1)!)}` : ""}` : null);
  const detail = useApiData<CrmProductDetail>(can("crm_product:read") && selectedId ? `/products/${encodeURIComponent(selectedId)}` : null);

  async function run(action: () => Promise<unknown>, refreshList = false, refreshDetail = false) {
    if (busy) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      await action();
      if (refreshList) page.reload();
      if (refreshDetail) detail.reload();
      setNotice("Saved successfully.");
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = productName.trim();
    if (!name) return;
    void run(async () => {
      const product = await createCrmProduct(name);
      setProductName(""); setCursors([""]); setSelectedId(product.id);
    }, true);
  }

  function addVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = variantName.trim();
    if (!selectedId || !name) return;
    void run(async () => { await createCrmVariant(selectedId, name); setVariantName(""); }, false, true);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = editName.trim();
    if (!editing || !selectedId || !name) return;
    const target = editing;
    void run(async () => {
      if (target === "product") await renameCrmProduct(selectedId, name);
      else await renameCrmVariant(selectedId, target, name);
      setEditing(null);
    }, target === "product", true);
  }

  async function confirmDelete() {
    if (!pendingDelete || !selectedId || busy) return;
    const target = pendingDelete;
    setBusy(true); setError(null); setNotice(null);
    try {
      if (target.kind === "product") {
        await deleteCrmProduct(target.id);
        setSelectedId(null); setEditing(null); page.reload();
      } else {
        await deleteCrmVariant(selectedId, target.id);
        detail.reload();
      }
      setPendingDelete(null);
      setNotice("Deleted successfully.");
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  if (authLoading) return <Skeleton className="h-40" />;
  if (!can("crm_product:read")) return <div className="crm-card p-6">Access denied. You do not have permission to view CRM products.</div>;
  return <>
    <PageHeader title="CRM products" subtitle="Product names and types / variants for the CRM (separate from the storefront)" actions={<Button onClick={page.reload} disabled={page.loading}>Refresh</Button>} />
    {error && <p role="alert" className="mb-4 text-sm text-rose-600">{error}</p>}
    {notice && <p role="status" className="mb-4 text-sm text-[var(--brand-strong)]">{notice}</p>}
    {can("crm_product:create") && <Card title="Add product"><form onSubmit={addProduct} className="flex flex-wrap items-end gap-3 p-4 text-sm"><label className="min-w-52 flex-1 font-medium">Product name<input className={`${fieldClass} mt-1`} maxLength={160} required value={productName} onChange={(event) => setProductName(event.target.value)} /></label><Button type="submit" variant="primary" disabled={busy}>Add product</Button></form></Card>}
    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div><Card title="Products">
        {page.error && <p role="alert" className="p-4 text-sm text-rose-600">{page.error} <button type="button" className="underline" onClick={page.reload}>Retry</button></p>}
        {page.loading ? <Skeleton className="m-4 h-36" /> : !page.error && (page.data?.rows.length ? <ul className="divide-y divide-[var(--border)]">{page.data.rows.map((product) => <li key={product.id}><button type="button" onClick={() => { setSelectedId(product.id); setEditing(null); setError(null); setNotice(null); }} className={`w-full px-4 py-3 text-left text-sm hover:bg-[var(--surface-2)] ${selectedId === product.id ? "font-semibold text-[var(--brand)]" : ""}`} aria-current={selectedId === product.id ? "true" : undefined}>{product.name}</button></li>)}</ul> : <EmptyState title="No CRM products yet" body="Add a product to start the catalog." />)}
      </Card><div className="mt-3 flex items-center gap-3 text-sm"><Button disabled={cursors.length === 1 || page.loading} onClick={() => setCursors((current) => current.slice(0, -1))}>Previous</Button><span>Page {cursors.length}</span><Button disabled={!page.data?.nextCursor || page.loading || !!page.error} onClick={() => { const next = page.data?.nextCursor; if (next) setCursors((current) => [...current, next]); }}>Next</Button></div></div>
      <Card title="Product details">
        {!selectedId ? <EmptyState title="Select a product" body="Choose a product to see its variants." /> : detail.loading ? <Skeleton className="m-4 h-40" /> : detail.error ? <p role="alert" className="p-4 text-sm text-rose-600">{detail.error} <button type="button" className="underline" onClick={detail.reload}>Retry</button></p> : detail.data && <div className="space-y-5 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{detail.data.name}</h2><div className="flex gap-2">{can("crm_product:update") && <Button size="sm" onClick={() => { setEditing("product"); setEditName(detail.data!.name); }}>Rename</Button>}{can("crm_product:delete") && <Button size="sm" disabled={busy} onClick={() => setPendingDelete({ kind: "product", id: detail.data!.id, name: detail.data!.name })}>Delete product</Button>}</div></div>
          {editing === "product" && <form onSubmit={saveEdit} className="flex gap-2"><input aria-label="New product name" autoFocus className={fieldClass} maxLength={160} required value={editName} onChange={(event) => setEditName(event.target.value)} /><Button type="submit" disabled={busy}>Save</Button><Button type="button" onClick={() => setEditing(null)}>Cancel</Button></form>}
          <div><h3 className="mb-2 font-semibold">Types / variants</h3>{detail.data.variants.length ? <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">{detail.data.variants.map((variant) => <li key={variant.id} className="py-2"><div className="flex items-center justify-between gap-2"><span>{variant.name}</span><div className="flex gap-2">{can("crm_product:update") && <Button size="sm" onClick={() => { setEditing(variant.id); setEditName(variant.name); }}>Rename</Button>}{can("crm_product:delete") && <Button size="sm" disabled={busy} onClick={() => setPendingDelete({ kind: "variant", id: variant.id, name: variant.name })}>Delete</Button>}</div></div>{editing === variant.id && <form onSubmit={saveEdit} className="mt-2 flex gap-2"><input aria-label="New variant name" autoFocus className={fieldClass} maxLength={160} required value={editName} onChange={(event) => setEditName(event.target.value)} /><Button type="submit" disabled={busy}>Save</Button><Button type="button" onClick={() => setEditing(null)}>Cancel</Button></form>}</li>)}</ul> : <p className="text-[var(--muted)]">No variants yet.</p>}</div>
          {can("crm_product:create") && <form onSubmit={addVariant} className="flex flex-wrap items-end gap-2"><label className="min-w-40 flex-1 font-medium">New type / variant<input className={`${fieldClass} mt-1`} maxLength={160} required value={variantName} onChange={(event) => setVariantName(event.target.value)} /></label><Button type="submit" variant="primary" disabled={busy}>Add variant</Button></form>}
        </div>}
      </Card>
    </div>
    {pendingDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div role="alertdialog" aria-modal="true" aria-labelledby="crm-product-delete-title" aria-describedby="crm-product-delete-description" className="crm-card w-full max-w-md p-6" onKeyDown={(event) => { if (event.key === "Escape" && !busy) setPendingDelete(null); }}><h2 id="crm-product-delete-title" className="text-lg font-bold">Delete {pendingDelete.kind === "product" ? "product" : "variant"}?</h2><p id="crm-product-delete-description" className="mt-2 text-sm text-[var(--muted)]">{pendingDelete.kind === "product" ? `Permanently delete ${pendingDelete.name} and all of its variants?` : `Permanently delete variant ${pendingDelete.name}?`} This cannot be undone.</p>{error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" autoFocus className="rounded-md border border-[var(--border)] px-4 py-2 text-sm font-semibold" onClick={() => { setPendingDelete(null); setError(null); }} disabled={busy}>Cancel</button><Button variant="danger" onClick={() => void confirmDelete()} disabled={busy}>{busy ? "Deleting…" : "Delete permanently"}</Button></div></div></div>}
  </>;
}
