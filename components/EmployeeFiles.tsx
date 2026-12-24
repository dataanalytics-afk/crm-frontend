"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { deleteEmployeeFile, downloadEmployeeFile, fetchEmployeeFiles, uploadEmployeeFile, type EmployeeFileItem, type EmployeeFileKind } from "@/lib/rbac";

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ACCEPTED_TYPES = [...IMAGE_TYPES, "application/pdf"];

export default function EmployeeFiles({ employeeId, canManage }: { employeeId: string; canManage: boolean }) {
  const [files, setFiles] = useState<EmployeeFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [kind, setKind] = useState<EmployeeFileKind>("document");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const photoExists = files.some((item) => item.kind === "photo");

  useEffect(() => {
    let active = true;
    fetchEmployeeFiles(employeeId).then((items) => {
      if (active) setFiles(items);
    }).catch((cause) => {
      if (active) setError(errorMessage(cause));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [employeeId]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !selectedFile || busy) return;
    if (selectedFile.size === 0 || selectedFile.size > MAX_BYTES) {
      setError("Choose a non-empty file no larger than 5 MiB."); return;
    }
    if (!ACCEPTED_TYPES.includes(selectedFile.type) || (kind === "photo" && !IMAGE_TYPES.includes(selectedFile.type))) {
      setError("Choose a JPEG, PNG or WebP image, or a PDF document."); return;
    }
    if (kind === "photo" && photoExists) { setError("Remove the existing photo before uploading another."); return; }
    if (selectedFile.name.length > 160 || !/^[A-Za-z0-9 _.-]+$/.test(selectedFile.name) || selectedFile.name === "." || selectedFile.name === "..") {
      setError("File name must be 1–160 characters and contain only English letters, numbers, spaces, _, . or -."); return;
    }
    const form = event.currentTarget;
    setBusy(true); setError(null); setNotice(null);
    try {
      const uploaded = await uploadEmployeeFile(employeeId, kind, selectedFile);
      setFiles((current) => [uploaded, ...current]);
      setSelectedFile(null);
      // Clear the native file input so the same file can be selected again.
      form.reset();
      setNotice(`${uploaded.filename} uploaded.`);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function download(file: EmployeeFileItem) {
    setBusy(true); setError(null); setNotice(null);
    try { await downloadEmployeeFile(employeeId, file); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function remove(file: EmployeeFileItem) {
    if (!canManage || busy || !window.confirm(`Permanently delete ${file.filename}?`)) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      await deleteEmployeeFile(employeeId, file.id);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      setNotice(`${file.filename} deleted.`);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4 border-t border-[var(--border)] p-4 sm:p-5" aria-label="Private employee files">
    <div><h3 className="text-sm font-semibold">Private employee files</h3><p className="text-xs text-[var(--muted)]">Files are only retrieved through authenticated requests. No public file links are created.</p></div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-600">{notice}</p>}
    {loading ? <p className="text-sm text-[var(--muted)]">Loading files…</p> : files.length === 0 ? <p className="text-sm text-[var(--muted)]">No files uploaded.</p> :
      <ul className="space-y-2">{files.map((file) => <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-sm">
        <div className="min-w-0"><p className="break-all font-semibold">{file.filename}</p><p className="text-xs capitalize text-[var(--muted)]">{file.kind} · {(file.sizeBytes / 1024).toFixed(1)} KiB · {new Date(file.createdAt).toLocaleDateString()}</p></div>
        <div className="flex gap-2"><Button disabled={busy} onClick={() => void download(file)}>Download</Button>{canManage && <Button disabled={busy} onClick={() => void remove(file)}>Delete</Button>}</div>
      </li>)}</ul>}
    {canManage && <form onSubmit={upload} className="space-y-3 border-t border-[var(--border)] pt-4">
      <p className="text-xs text-[var(--muted)]">JPEG, PNG, WebP or PDF; maximum 5 MiB. Photos must be images. Remove the existing photo before replacing it.</p>
      <div className="flex flex-wrap gap-3">
        <label className="space-y-1 text-xs font-semibold">File type
          <select value={kind} disabled={busy} onChange={(event) => { setKind(event.target.value as EmployeeFileKind); setSelectedFile(null); }} className="block rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-sm"><option value="document">Document</option><option value="photo">Photo</option></select>
        </label>
        <label className="space-y-1 text-xs font-semibold">Choose file
          <input key={kind} required disabled={busy || (kind === "photo" && photoExists)} type="file" accept={kind === "photo" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"} onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} className="block max-w-full text-sm" />
        </label>
      </div>
      <Button type="submit" variant="primary" disabled={busy || !selectedFile || (kind === "photo" && photoExists)}>{busy ? "Working…" : "Upload file"}</Button>
    </form>}
  </section>;
}
