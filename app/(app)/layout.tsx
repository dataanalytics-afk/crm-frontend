"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import CommandPalette from "@/components/CommandPalette";
import { Icon } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/lib/hooks";
import { ThemeToggle } from "@/lib/theme";
import { followUpDelta, isOpen, type Inbox } from "@/lib/enquiries";

type NavItem = { href: string; label: string; icon: string; permission?: string; badge?: "new" | "due" };
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Sales",
    items: [
      { href: "/pipeline", label: "Pipeline", icon: "pipeline", permission: "sales:read", badge: "new" },
      { href: "/follow-ups", label: "Follow-ups", icon: "bell", permission: "sales:read", badge: "due" },
      { href: "/enquiries", label: "Enquiries inbox", icon: "inbox", permission: "sales:read" },
      { href: "/customers/follow-ups", label: "Customer follow-ups", icon: "bell", permission: "customer:read" },
      { href: "/customers", label: "Customers", icon: "users", permission: "customer:read" },
      { href: "/crm-products", label: "CRM products", icon: "factory", permission: "crm_product:read" },
      { href: "/performance", label: "Sales performance", icon: "target", permission: "sales:read" },
      { href: "/customer-visits", label: "Customer visits", icon: "pin", permission: "sales:read" },
      { href: "/mittal", label: "Mittal sales", icon: "sheet", permission: "sales:read" },
      { href: "/industrial", label: "Industrial Ajay", icon: "factory", permission: "sales:read" },
      { href: "/industrial-lalit", label: "Industrial Lalit", icon: "factory", permission: "sales:read" },
    ],
  },
  {
    group: "Field operations",
    items: [
      { href: "/", label: "Daily dashboard", icon: "home" },
      { href: "/weekly", label: "Weekly evaluation", icon: "trophy" },
      { href: "/attendance", label: "Attendance", icon: "calendar" },
      { href: "/expenses", label: "Expenses", icon: "wallet" },
      { href: "/reports", label: "Reports", icon: "file" },
      { href: "/biometric", label: "Biometric attendance", icon: "clock" },
    ],
  },
  {
    group: "Admin",
    items: [
      { href: "/profile", label: "My profile", icon: "users" },
      { href: "/jobs", label: "Sync & jobs", icon: "sync" },
      { href: "/employees", label: "Employees", icon: "users", permission: "user:read" },
      { href: "/settings", label: "Settings", icon: "settings" },
      { href: "/settings/roles", label: "Roles & permissions", icon: "users", permission: "role:manage" },
    ],
  },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, can, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); if (menuOpen) setMenuOpen(false); }

  const hasDashboard = user?.role?.toLowerCase() === "telecaller" || user?.role?.toLowerCase() === "hr";
    const allowed = !loading && user !== null && (can("mis:read") || can("customer:read") || can("crm_product:read") || (hasDashboard && (can("sales:read") || can("user:read"))));
  const sales = allowed && can("sales:read");
  const { data: inbox } = useApiData<Inbox>(sales ? "/enquiries" : null);
  const badges = useMemo(() => ({
    new: inbox?.counts.new ?? 0,
    due: inbox?.rows.filter((e) => isOpen(e) && (followUpDelta(e.followUpAt) ?? 1) <= 0).length ?? 0,
  }), [inbox]);

  useEffect(() => {
    if (!loading && (!user || (!can("mis:read") && !can("customer:read") && !can("crm_product:read") && !(hasDashboard && (can("sales:read") || can("user:read")))))) router.replace("/login");
    else if (!loading && pathname === "/" && !can("mis:read") && !hasDashboard) router.replace(can("customer:read") ? "/customers" : "/crm-products");
  }, [loading, user, can, router, pathname, hasDashboard]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaletteOpen((v) => !v); }
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const sections = useMemo(() => NAV.map((s) => ({ ...s, group: s.group === "Field operations" && hasDashboard ? "Workspace" : s.group, items: s.items.filter((i) => (!i.permission || can(i.permission)) && (s.group !== "Field operations" || can("mis:read") || (i.href === "/" && hasDashboard)) && (i.href !== "/profile" || user?.role === "admin") && (!["/settings", "/jobs"].includes(i.href) || can("mis:read"))).map((i) => i.href === "/" && hasDashboard ? { ...i, label: "Dashboard" } : i) })).filter((s) => s.items.length), [can, user?.role, hasDashboard]);
  const pages = useMemo(() => sections.flatMap((s) => s.items), [sections]);

  // Render the page hidden until the session is confirmed (Next validates every segment).
  if (!allowed) {
    return (
      <>
        <div className="flex min-h-screen items-center justify-center gap-3 text-sm text-[var(--muted)]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent" /> Loading…
        </div>
        <div hidden>{children}</div>
      </>
    );
  }

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`) && !pages.some((page) => page.href !== href && page.href.startsWith(`${href}/`) && (pathname === page.href || pathname.startsWith(`${page.href}/`))));
  const current = pages.find((p) => isActive(p.href));
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.employeeCode;
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const wide = sidebarExpanded;
    const mobileTabs = [
      ...(can("mis:read") || hasDashboard ? [{ href: "/", label: "Today", icon: "home" }] : can("customer:read") ? [{ href: "/customers", label: "Customers", icon: "users" }] : [{ href: "/crm-products", label: "Products", icon: "factory" }]),
      ...(sales ? [{ href: "/pipeline", label: "Pipeline", icon: "pipeline" }, { href: "/follow-ups", label: "Follow-ups", icon: "bell" }] : []),
      ...(can("mis:read") ? [{ href: "/attendance", label: "Attendance", icon: "calendar" }] : []),
      ...(can("expense:update") || can("mis:approve") ? [{ href: "/expenses", label: "Expenses", icon: "wallet" }] : []),
    ].slice(0, 4);

  const sidebar = (mobile: boolean) => (
    <div className="flex h-full flex-col">
      <div className={`flex h-14 shrink-0 items-center gap-3 crm-rail-header border-b ${wide || mobile ? "px-4" : "justify-center px-2"}`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center border-t-2 border-[var(--accent-gold)] crm-rail-mark text-sm font-bold">O</span>
        {(wide || mobile) && <div className="min-w-0"><p className="font-[family-name:var(--font-display)] text-[14px] font-bold tracking-[.07em] crm-rail-title">OLT<span className="relative before:absolute before:-top-0.5 before:left-0 before:h-[2px] before:w-full before:bg-[var(--accent-gold)]">I</span>MO <span className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-[.15em] crm-rail-muted">CRM</span></p><p className="text-[10px] crm-rail-muted">Operations / India</p></div>}
        {mobile && <button type="button" onClick={() => setMenuOpen(false)} className="ml-auto grid h-9 w-9 place-items-center rounded-md crm-rail-muted hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-title)]" aria-label="Close menu"><Icon name="close" /></button>}
      </div>
      <nav className={`crm-rail-scroll min-w-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto py-5 ${wide || mobile ? "px-3" : "px-2"}`} aria-label="CRM">
        {sections.map((section) => (
          <div key={section.group}>
            {(wide || mobile) ? <p className="px-3 pb-1.5 text-[10.5px] font-bold uppercase tracking-[.14em] crm-rail-muted">{section.group}</p> : <div className="mx-3 mb-2 h-px bg-[var(--sidebar-border)]" />}
            <div className="space-y-1">
              {section.items.map((item) => {
                const count = item.badge ? badges[item.badge] : 0;
                return (
                  <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined} title={!wide && !mobile ? item.label : undefined}
                    className={`crm-nav-link ${!wide && !mobile ? "justify-center !px-0" : ""}`}>
                    <span className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center"><Icon name={item.icon} />{!wide && !mobile && count > 0 && <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[var(--sidebar)]" />}</span>
                    {(wide || mobile) && <span className="flex-1 truncate">{item.label}</span>}
                    {(wide || mobile) && count > 0 && <span className={`crm-rail-count rounded px-2 py-0.5 text-[11px] font-bold ${item.badge === "due" ? "crm-rail-count-due" : ""}`}>{count}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="crm-rail-footer border-t p-3">
        <button type="button" onClick={() => void logout().then(() => router.replace("/login"))} className={`crm-nav-link w-full ${!wide && !mobile ? "justify-center !px-0" : ""}`} title="Sign out"><Icon name="logout" />{(wide || mobile) && <span>Sign out</span>}</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className={`sticky top-0 hidden h-screen shrink-0 crm-rail overflow-hidden transition-[width] duration-200 ease-out lg:block ${wide ? "w-[220px]" : "w-[72px]"}`} onMouseEnter={() => setSidebarExpanded(true)} onMouseLeave={() => setSidebarExpanded(false)} onFocus={() => setSidebarExpanded(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSidebarExpanded(false); }} aria-label="Sidebar">{sidebar(false)}</aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-50 bg-black/50 transition-opacity lg:hidden ${menuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={() => setMenuOpen(false)} aria-hidden />
      <aside className={`fixed inset-y-0 left-0 z-50 w-[220px] max-w-[85vw] crm-rail transition-transform duration-300 ease-out lg:hidden ${menuOpen ? "translate-x-0" : "-translate-x-full"}`} inert={!menuOpen} aria-label="Menu">{sidebar(true)}</aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-5">
          <button type="button" className="crm-icon-btn lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}><Icon name="menu" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold sm:text-base">{pathname === "/" && hasDashboard ? "Dashboard" : current?.label ?? "Oltimo CRM"}</p>
          </div>
          <button type="button" onClick={() => setPaletteOpen(true)} className="hidden h-8 w-64 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-xs text-[var(--muted)] transition-colors hover:border-[var(--brand)] md:flex">
            <Icon name="search" size={16} /><span className="flex-1 text-left">Search or jump to…</span><span className="crm-kbd">Ctrl K</span>
          </button>
          <button type="button" onClick={() => setPaletteOpen(true)} className="crm-icon-btn md:hidden" aria-label="Search"><Icon name="search" /></button>
          {sales && <Link href="/follow-ups" className="crm-icon-btn relative" aria-label={`Follow-ups, ${badges.due} due`} title="Follow-ups due"><Icon name="bell" />{badges.due > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#f43f5e] px-1 text-[10px] font-bold text-white">{badges.due}</span>}</Link>}
          <ThemeToggle />
          <span className="ml-1 hidden h-9 w-9 place-items-center rounded-full bg-[var(--brand-soft)] text-xs font-extrabold text-[var(--brand-strong)] dark:text-[var(--brand)] sm:grid" title={`${name} · ${user.employeeCode}`}>{initials}</span>
        </header>

        <main key={pathname} className="crm-page min-w-0 flex-1 px-4 pb-20 pt-5 sm:px-6 lg:px-6 lg:py-6">{children}</main>
                <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-center justify-around border-t border-[var(--border)] bg-[var(--surface)] md:hidden" aria-label="Quick navigation">
                  {mobileTabs.map((tab) => <Link key={tab.href} href={tab.href} aria-current={isActive(tab.href) ? "page" : undefined}
                    className={`flex h-12 min-w-14 flex-col items-center justify-center gap-0.5 px-2 text-[10px] font-semibold ${isActive(tab.href) ? "text-[var(--brand-strong)]" : "text-[var(--muted)]"}`}>
                    <Icon name={tab.icon} size={17} />{tab.label}
                  </Link>)}
                </nav>
      </div>

      <CommandPalette open={paletteOpen} onClose={closePalette} pages={pages} />
    </div>
  );
}
