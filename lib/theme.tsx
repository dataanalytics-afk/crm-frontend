"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Day / night theme. Stored per browser; defaults to the OS setting. */
export type Theme = "light" | "dark";
const KEY = "crm_theme";
const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    current,
    () => "light" as Theme,
  );
  const toggle = useCallback(() => applyTheme(current() === "dark" ? "light" : "dark"), []);
  return { theme, toggle, setTheme: applyTheme };
}

/** Runs before paint so the page never flashes the wrong theme. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";if(t==="dark")document.documentElement.classList.add("dark");document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch(e){}})()`;

export function ThemeToggle({ className = "crm-icon-btn" }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const night = theme === "dark";
  return (
    <button type="button" onClick={toggle} className={className} aria-label={night ? "Switch to day theme" : "Switch to night theme"} title={night ? "Day theme" : "Night theme"}>
      {night ? (
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></svg>
      ) : (
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M20 15.5A8 8 0 0 1 8.5 4a8 8 0 1 0 11.5 11.5Z" /></svg>
      )}
    </button>
  );
}
