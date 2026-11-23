"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

type NavItem = { href: string; label: string; permission?: string };
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Field operations",
    items: [
      { href: "/", label: "Daily dashboard" },
      { href: "/weekly", label: "Weekly evaluation" },
      { href: "/attendance", label: "Attendance" },
      { href: "/expenses", label: "Expenses" },
      { href: "/reports", label: "Reports" },
    ],
  },
  {
    group: "Sales",
    items: [
      { href: "/enquiries", label: "Enquiries", permission: "sales:read" },
      { href: "/performance", label: "Sales performance", permission: "sales:read" },
      { href: "/customer-visits", label: "Customer visits", permission: "sales:read" },
      { href: "/mittal", label: "Mittal sales", permission: "sales:read" },
      { href: "/industrial", label: "Industrial Ajay", permission: "sales:read" },
    ],
  },
  {
    group: "Admin",
    items: [
      { href: "/jobs", label: "Sync & jobs" },
      { href: "/settings", label: "Settings" },
    ],
  },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, can, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const allowed = !loading && user !== null && can("mis:read");

  useEffect(() => {
    if (!loading && (!user || !can("mis:read"))) router.replace("/login");
  }, [loading, user, can, router]);

  // Always render the page (Next validates every segment for instant
  // navigation); keep it hidden until the session is confirmed. Data hooks
  // don't fetch until there is a signed-in user.
  if (!allowed) {
    return (
      <>
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">Loading…</div>
        <div hidden>{children}</div>
      </>
    );
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-screen lg:flex">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <span className="font-semibold text-slate-900">Oltimo CRM</span>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="crm-nav"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>

      <aside
        id="crm-nav"
        className={`${menuOpen ? "block" : "hidden"} border-b border-slate-800 bg-slate-900 text-slate-300 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0`}
      >
        <div className="hidden px-5 py-5 lg:block">
          <p className="text-lg font-bold tracking-tight text-white">
            OLTIMO <span className="text-amber-400">CRM</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-400">Field operations</p>
        </div>
        <nav className="flex flex-col gap-4 overflow-y-auto px-3 py-3 lg:flex-1">
          {NAV.map((section) => {
            const items = section.items.filter((i) => !i.permission || can(i.permission));
            if (!items.length) return null;
            return (
              <div key={section.group}>
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{section.group}</p>
                <div className="flex flex-col gap-0.5">
                  {items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive(item.href) ? "bg-blue-600 text-white" : "hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 px-5 py-4 text-xs">
          <p className="truncate text-slate-200">{[user.firstName, user.lastName].filter(Boolean).join(" ")}</p>
          <p className="truncate text-slate-500">{user.email}</p>
          <button
            type="button"
            onClick={() => void logout().then(() => router.replace("/login"))}
            className="mt-3 text-rose-300 hover:text-rose-200"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
