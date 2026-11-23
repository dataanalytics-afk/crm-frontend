"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api, errorMessage } from "./api";
import { useAuth } from "./auth";
import { isoDay } from "./mis";

const noopSubscribe = () => () => {};

/**
 * Today's date (yyyy-MM-dd, browser time). Empty string during prerender, so
 * no `new Date()` runs while Next builds the static shell.
 */
export function useToday(): string {
  return useSyncExternalStore(noopSubscribe, () => isoDay(new Date()), () => "");
}

type State<T> = { key: string; data?: T; error?: string };

/**
 * GET `path` whenever it changes (null = don't fetch). State is only set from
 * the request's callbacks; `loading` is derived from whether the latest
 * request has answered. Previous data stays visible while the next loads.
 */
export function useApiData<T>(requested: string | null) {
  const { user } = useAuth();
  const path = user ? requested : null; // never fetch before sign-in is confirmed
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State<T> | null>(null);
  const key = path ? `${path}#${version}` : null;

  useEffect(() => {
    if (!path || !key) return;
    let cancelled = false;
    api<T>(path).then(
      (data) => !cancelled && setState({ key, data }),
      (err) => !cancelled && setState((prev) => ({ key, data: prev?.data, error: errorMessage(err) })),
    );
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  /** Local update after a successful mutation (no refetch) */
  const mutate = useCallback(
    (update: (data: T) => T) =>
      setState((prev) => (prev?.data !== undefined ? { ...prev, data: update(prev.data) } : prev)),
    [],
  );

  const settled = state !== null && state.key === key;
  return {
    data: state?.data,
    error: settled ? state?.error : undefined,
    loading: key !== null && !settled,
    reload,
    mutate,
  };
}
