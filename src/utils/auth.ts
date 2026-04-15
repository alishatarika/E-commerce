// Dispatched after login / logout so Header and any other component can
// immediately re-read auth state without waiting for a route change.
// Always import this from auth.ts — never from a component file — to
// avoid circular dependencies that cause Vite 500 errors.
export const AUTH_CHANGE_EVENT = "auth:change";

const TOKEN_KEY = "access_token";
const USER_KEY  = "user";
const MAX_AGE   = 60 * 60 * 24 * 7; // 7 days

const SECURE = window.location.protocol === "https:";

function setCookie(name: string, value: string, maxAge = MAX_AGE): void {
  let cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  if (SECURE) cookie += "; Secure";
  document.cookie = cookie;
}

function getCookie(name: string): string | null {
  const key = encodeURIComponent(name) + "=";
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(key)) {
      return decodeURIComponent(trimmed.slice(key.length));
    }
  }
  return null;
}

function deleteCookie(name: string): void {
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; SameSite=Lax`;
}

export function setToken(token: string): void {
  setCookie(TOKEN_KEY, token);
}

export function getToken(): string | null {
  return getCookie(TOKEN_KEY);
}

export function removeToken(): void {
  deleteCookie(TOKEN_KEY);
}

export function setUser(user: object): void {
  setCookie(USER_KEY, JSON.stringify(user));
}

export function getUser<T = unknown>(): T | null {
  const raw = getCookie(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function removeUser(): void {
  deleteCookie(USER_KEY);
}

export function clearAuth(): void {
  removeToken();
  removeUser();
}

// Only attaches Authorization when a real token exists.
// Sending "Bearer " (empty string) causes an immediate 401 on every request.
export function authHeaders(): Record<string, string> {
  const token = getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}