import type { GlobalFilterState } from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "firstoption_access_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function buildFilterQuery(f: GlobalFilterState, extra?: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  if (f.date_from) params.set("date_from", f.date_from);
  if (f.date_to) params.set("date_to", f.date_to);
  if (f.year) params.set("year", f.year);
  if (f.branch) params.set("branch", f.branch);
  if (f.sales_person) params.set("sales_person", f.sales_person);
  if (f.product) params.set("product", f.product);
  if (f.product_category) params.set("product_category", f.product_category);
  if (f.customer_category) params.set("customer_category", f.customer_category);
  if (f.customer_status) params.set("customer_status", f.customer_status);
  if (f.data_mode === "sample") {
    params.set("only_sample", "true");
  } else if (f.data_mode === "all") {
    params.set("include_sample", "true");
  }
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== "") params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setToken(null);
    const data = await res.json().catch(() => ({ detail: "Session expired." }));
    throw new ApiError(data.detail || "Authentication required.", 401);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({ detail: res.statusText }));
    throw new ApiError(data.detail || `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ detail: "Export failed." }));
    throw new ApiError(data.detail || "Export failed.", res.status);
  }
  const blob = await res.blob();
  const disp = res.headers.get("Content-Disposition") || "";
  const match = disp.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : fallbackName;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
