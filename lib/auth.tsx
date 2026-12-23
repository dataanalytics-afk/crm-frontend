"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, tokens } from "./api";

export type CrmUser = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  employeeCode: string;
  role: string;
};

type AuthState = {
  user: CrmUser | null;
  permissions: string[];
  loading: boolean;
  can: (permission: string) => boolean;
  login: (employeeCode: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

type Me = { user: CrmUser; permissions: string[] };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CrmUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const me = await api<Me>("/auth/me");
    setUser(me.user);
    setPermissions(me.permissions);
  }, []);

  // Restore the session once on mount; all state is set in the request's callbacks
  useEffect(() => {
    let cancelled = false;
    const hasSession = Boolean(tokens.access || tokens.refresh);
    const request = hasSession ? api<Me>("/auth/me") : Promise.resolve(null);
    request
      .then((me) => {
        if (cancelled || !me) return;
        setUser(me.user);
        setPermissions(me.permissions);
      })
      .catch(() => tokens.clear())
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (employeeCode: string, password: string) => {
      const res = await api<{ accessToken: string; refreshToken: string }>("/auth/login", {
        method: "POST",
        body: { employeeCode, password },
        auth: false,
      });
      tokens.set(res.accessToken, res.refreshToken);
      await loadMe();
    },
    [loadMe],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh;
    if (refreshToken) {
      await api("/auth/logout", { method: "POST", body: { refreshToken }, auth: false }).catch(() => {});
    }
    tokens.clear();
    setUser(null);
    setPermissions([]);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      permissions,
      loading,
      can: (p) => permissions.includes(p),
      login,
      logout,
    }),
    [user, permissions, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
