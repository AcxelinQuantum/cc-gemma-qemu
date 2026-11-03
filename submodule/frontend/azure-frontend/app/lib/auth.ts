"use client";

// Token storage + a fetch wrapper that attaches the session token to every
// /api/ call and signals when the session has expired / been revoked.

const TOKEN_KEY = "cg_token";
const USER_KEY = "cg_user";

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function getUser(): string | null {
  try { return localStorage.getItem(USER_KEY); } catch { return null; }
}
export function setAuth(token: string, username: string) {
  try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, username); } catch {}
}
export function clearAuth() {
  try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); } catch {}
}

let installed = false;
export function installFetchAuth() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: any, init?: RequestInit) => {
    const url = typeof input === "string" ? input : (input instanceof URL ? input.href : "");
    const isApi = typeof url === "string" && url.includes("/api/");
    if (isApi) {
      const token = getToken();
      if (token) {
        const headers = new Headers((init && init.headers) || undefined);
        headers.set("Authorization", "Bearer " + token);
        init = { ...(init || {}), headers };
      }
    }
    const res = await orig(input, init);
    if (isApi && res.status === 401) {
      try {
        const data = await res.clone().json().catch(() => ({}));
        const code = (data && data.error) || "unauthorized";
        if (code === "session_expired" || code === "unauthorized" || code === "blocked") {
          clearAuth();
          window.dispatchEvent(new CustomEvent("cg-auth-expired", { detail: code }));
        }
      } catch {}
    }
    return res;
  };
}
