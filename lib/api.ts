// Thin client for the backend API. Tokens live in localStorage (CRM origin only).

const configuredApiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/+$/, "");
const apiV1 = configuredApiBase.endsWith("/api/v1/crm") ? configuredApiBase : configuredApiBase.endsWith("/api/v1") ? `${configuredApiBase}/crm` : `${configuredApiBase}/api/v1/crm`;
const API_BASE = apiV1;

const ACCESS_KEY = "crm_access_token";
const REFRESH_KEY = "crm_refresh_token";

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const tokens = {
  get access() {
    return typeof window === "undefined" ? null : localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY);
  },
  set(access: string, refresh: string) {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokens.refresh;
  if (!refreshToken) return null;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        tokens.clear();
        return null;
      }
      const body = await res.json();
      tokens.set(body.data.accessToken, body.data.refreshToken);
      return body.data.accessToken as string;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
};

/** Calls the API and returns `data` from the { success, data } envelope */
export async function api<T>(path: string, { method = "GET", body, auth = true }: Options = {}): Promise<T> {
  const send = (token: string | null) =>
    fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res: Response;
  try {
    res = await send(auth ? tokens.access : null);
    if (res.status === 401 && auth) {
      const fresh = await refreshAccessToken();
      if (fresh) res = await send(fresh);
    }
  } catch {
    throw new ApiError("Cannot reach the server. Check that the backend is running.", 0);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      json.message || `Request failed (${res.status})`,
      res.status,
      Array.isArray(json.errors) ? json.errors : [],
    );
  }
  return json.data as T;
}

/** Upload a private file without JSON encoding or persisting its bytes in browser storage. */
export async function uploadBinary<T>(path: string, file: File): Promise<T> {
  const send = (token: string | null) => fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-File-Name": file.name,
      "X-File-Mime": file.type,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: file,
  });
  let res: Response;
  try {
    res = await send(tokens.access);
    if (res.status === 401) {
      const fresh = await refreshAccessToken();
      if (fresh) res = await send(fresh);
    }
  } catch {
    throw new ApiError("Cannot reach the server. Check that the backend is running.", 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.message || `Upload failed (${res.status})`, res.status, Array.isArray(json.errors) ? json.errors : []);
  return json.data as T;
}

/** Authenticated file download (e.g. XLSX); saves it with the server's filename */
export async function downloadFile(path: string, fallbackName: string) {
  const send = (token: string | null) =>
    fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  let res: Response;
  try {
    res = await send(tokens.access);
    if (res.status === 401) {
      const fresh = await refreshAccessToken();
      if (fresh) res = await send(fresh);
    }
  } catch {
    throw new ApiError("Cannot reach the server. Check that the backend is running.", 0);
  }
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new ApiError(json.message || `Download failed (${res.status})`, res.status);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function errorMessage(err: unknown, fallback = "Something went wrong") {
  return err instanceof Error && err.message ? err.message : fallback;
}
