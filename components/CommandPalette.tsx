"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { applyTheme } from "@/lib/theme";
import { TYPE_LABEL, type Inbox } from "@/lib/enquiries";

export type PaletteItem = { id: string; label: string; hint?: string; icon: string; run: () => void; group: string };

/** Ctrl/⌘+K launcher: jump to any screen, find an enquiry, switch theme. */
export default function CommandPalette({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: { href: string; label: string; icon: string }[] }) {
  const router = useRouter();
  const { can } = useAuth();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { data } = useApiData<Inbox>(open && can("sales:read") ? "/enquiries" : null);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (href: string) => () => { router.push(href); onClose(); };
    const term = q.trim().toLowerCase();
    const nav: PaletteItem[] = pages.map((p) => ({ id: p.href, label: p.label, icon: p.icon, run: go(p.href), group: "Go to" }));
    const actions: PaletteItem[] = [
      { id: "theme-day", label: "Switch to day theme", icon: "settings", run: () => { applyTheme("light"); onClose(); }, group: "Actions" },
      { id: "theme-night", label: "Switch to night theme", icon: "settings", run: () => { applyTheme("dark"); onClose(); }, group: "Actions" },
    ];
    const leads: PaletteItem[] = term.length >= 2 && data
      ? data.rows
          .filter((e) => [e.name, e.company, e.phone, e.city, e.product].some((v) => v?.toLowerCase().includes(term)))
          .slice(0, 6)
          .map((e) => ({ id: e.id, label: e.name + (e.company ? ` · ${e.company}` : ""), hint: `${TYPE_LABEL[e.type] ?? e.type} · ${e.status}`, icon: "inbox", run: go(`/pipeline?open=${e.id}`), group: "Enquiries" }))
      : [];
    const match = (i: PaletteItem) => !term || i.label.toLowerCase().includes(term);
    return [...leads, ...nav.filter(match), ...actions.filter(match)];
  }, [q, data, pages, router, onClose]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus(), 10);
    return () => clearTimeout(t);
  }, [open]);

  if (!open) return null;
  const pick = Math.min(active, Math.max(0, items.length - 1));

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}
        className="crm-card w-full max-w-xl overflow-hidden animate-[crm-pop_.18s_ease-out]">
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
          <Icon name="search" className="text-[var(--muted)]" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === "Enter") items[pick]?.run();
            }}
            placeholder="Search screens, enquiries by name, phone or city…"
            aria-label="Search"
            className="h-14 flex-1 bg-transparent text-base outline-none !bg-transparent placeholder:text-[var(--muted)]"
          />
          <span className="crm-kbd">Esc</span>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-[var(--muted)]">No matches for “{q}”</li>}
          {items.map((item, i) => (
            <li key={item.id} role="option" aria-selected={i === pick}>
              {(i === 0 || items[i - 1].group !== item.group) && <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">{item.group}</p>}
              <button type="button" onMouseEnter={() => setActive(i)} onClick={item.run}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === pick ? "bg-[var(--brand-soft)] text-[var(--foreground)]" : ""}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${i === pick ? "bg-[var(--brand)] text-[#161616]" : "bg-[var(--surface-2)] text-[var(--muted)]"}`}><Icon name={item.icon} size={16} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{item.label}</span>{item.hint && <span className="block truncate text-xs text-[var(--muted)]">{item.hint}</span>}</span>
                {i === pick && <span className="crm-kbd">↵</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
