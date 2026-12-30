const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE.replace(/\/api\/v1$/, "");
const DEFAULT_REQUEST_TIMEOUT_MS = 30000;

export function getApiBaseUrl(): string {
  return API_BASE;
}

const AUTH_TOKEN_KEY = "novaerp_access_token";
const REFRESH_TOKEN_KEY = "novaerp_refresh_token";
export const USER_STORAGE_KEY = "novaerp_user";
export const USER_UPDATED_EVENT = "novaerp:user-updated";

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${API_ORIGIN}${trimmed}`;
  return `${API_ORIGIN}/${trimmed}`;
}

export function updateStoredUser(patch: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const current = getStoredUser<Record<string, unknown>>() || {};
  const next = { ...current, ...patch };
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: next }));
}

export function warmUpBackend(): void {
  if (typeof window === "undefined") return;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  fetch(`${API_ORIGIN}/health`, {
    method: "GET",
    mode: "no-cors",
    cache: "no-store",
    signal: controller.signal,
  })
    .catch(() => {})
    .finally(() => clearTimeout(timeoutId));
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setAuthSession(
  token: string,
  user: Record<string, unknown>,
  refreshToken?: string
) {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  // Evict cached HTML pages in SW on sign-out to preserve multi-tenant boundaries
  if ("serviceWorker" in navigator) {
    try {
      navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_PAGE_CACHE" });
    } catch {
      // Non-fatal
    }
  }
}

export function getStoredUser<T = Record<string, unknown>>(): T | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.access_token && data.user) {
      setAuthSession(data.access_token, data.user, data.refresh_token);
      return data.access_token as string;
    }
    return null;
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  const token = getStoredToken();
  const refreshToken = getStoredRefreshToken();
  try {
    if (token) {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    }
  } catch {
    // Ignore network errors during logout and always clear local session
  } finally {
    clearAuthSession();
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRetry = true,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "Request timed out. The server may still be waking up on Render — please wait a few seconds and try again."
      );
    }
    throw new Error(
      "Unable to reach the server. Please check that the backend service is running and CORS/API URL settings are configured."
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const isAuthEndpoint =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/verify-otp") ||
    path.startsWith("/auth/refresh");

  if (res.status === 401 && !isAuthEndpoint) {
    if (allowRetry) {
      const refreshed = await tryRefreshAccessToken();
      if (refreshed) {
        return apiRequest<T>(path, options, false, timeoutMs);
      }
    }
    clearAuthSession();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    const body = await res.json().catch(() => null);
    if (body && typeof body.detail === "string" && body.detail.trim()) {
      throw new Error(body.detail);
    }
    throw new Error(
      "Server is temporarily unavailable or waking up. Please wait 15–30 seconds and try again."
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Request failed. Please try again.");
  }
  return data as T;
}

export async function apiUploadFile<T>(
  path: string,
  file: File,
  fieldName = "file",
  allowRetry = true
): Promise<T> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append(fieldName, file);

  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers,
      body: formData,
    });
  } catch {
    throw new Error("Unable to upload image. Please check that the backend server is running.");
  }

  if (res.status === 401 && allowRetry) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return apiUploadFile<T>(path, file, fieldName, false);
    }
    clearAuthSession();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Image upload failed. Please try again.");
  }
  return data as T;
}
