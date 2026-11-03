"use client";
import { useEffect, useState } from "react";
import { getToken, setAuth, clearAuth, installFetchAuth } from "../lib/auth";

function Spark() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ filter: "drop-shadow(0 0 4px color-mix(in srgb, var(--accent) 60%, transparent))" }}>
      <defs>
        <linearGradient id="agK" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3edff" /><stop offset="0.5" stopColor="#7cb0ff" /><stop offset="1" stopColor="#8b7cff" />
        </linearGradient>
      </defs>
      <g fill="url(#agK)" stroke="rgba(255,255,255,.55)" strokeWidth=".6" strokeLinejoin="round">
        <path transform="translate(0.5 0.5) scale(0.62)" d="M12 0 C12 6.6 6.6 12 0 12 C6.6 12 12 17.4 12 24 C12 17.4 17.4 12 24 12 C17.4 12 12 6.6 12 0 Z" />
        <path transform="translate(11 10.5) scale(0.42)" d="M12 0 C12 6.6 6.6 12 0 12 C6.6 12 12 17.4 12 24 C12 17.4 17.4 12 24 12 C17.4 12 12 6.6 12 0 Z" />
      </g>
    </svg>
  );
}

const MSG: Record<string, string> = {
  invalid_credentials: "Wrong username or password.",
  user_exists: "That username is already taken. Try signing in.",
  username_min_3_password_min_8: "Username needs 3+ characters and password 8+.",
  bad_json: "Something went wrong. Please try again.",
};

function AuthScreen({ expired, onAuthed }: { expired: boolean; onAuthed: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr(""); setBusy(true);
    try {
      const res = await fetch(mode === "in" ? "/api/login" : "/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u.trim(), password: p }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(MSG[data.error] || "Could not sign in. Please try again."); setBusy(false); return; }
      setAuth(data.token, data.username || u.trim());
      onAuthed();
    } catch {
      setErr("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="ag-wrap">
      <div className="ag-card rise">
        <div className="ag-brand"><Spark /> <span className="grad-text">Confidential Gemma</span></div>
        <p className="ag-sub">Private AI that runs inside a sealed, verified enclave.</p>

        {expired && <div className="ag-note warn">Your session expired for security. Please sign in again.</div>}

        <div className="ag-tabs" role="tablist">
          <button className={`ag-tab ${mode === "in" ? "on" : ""}`} onClick={() => { setMode("in"); setErr(""); }}>Sign in</button>
          <button className={`ag-tab ${mode === "up" ? "on" : ""}`} onClick={() => { setMode("up"); setErr(""); }}>Create account</button>
        </div>

        <form onSubmit={submit}>
          <label className="ag-label">Username
            <input className="ag-input" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" placeholder="your name" autoFocus />
          </label>
          <label className="ag-label">Password
            <input className="ag-input" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder={mode === "up" ? "8+ characters" : "your password"} />
          </label>
          {err && <div className="ag-note err">{err}</div>}
          <button className="btn btn-primary ag-submit" type="submit" disabled={busy || !u.trim() || !p}>
            {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account & continue"}
          </button>
        </form>

        <p className="ag-foot">
          {mode === "in" ? "New here? " : "Already have an account? "}
          <button className="btn-link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); }}>
            {mode === "in" ? "Create one" : "Sign in"}
          </button>
        </p>
      </div>

      <style>{`
        .ag-wrap { min-height: 100%; display: flex; align-items: center; justify-content: center; padding: 24px 16px; background: var(--bg); }
        .ag-card { width: min(400px, 94vw); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 30px 26px; box-shadow: var(--shadow); }
        .ag-brand { display: flex; align-items: center; justify-content: center; gap: 9px; font-weight: 750; font-size: 1.25rem; letter-spacing: -.02em; }
        .ag-brand .grad-text { background: var(--grad); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .ag-sub { text-align: center; color: var(--subtext); font-size: .88rem; margin: 8px 0 22px; line-height: 1.5; }
        .ag-tabs { display: flex; gap: 4px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-pill); padding: 4px; margin-bottom: 20px; }
        .ag-tab { flex: 1; padding: 8px 0; border: none; background: transparent; color: var(--subtext); font-weight: 600; font-size: .85rem; border-radius: var(--radius-pill); cursor: pointer; transition: background var(--dur), color var(--dur); }
        .ag-tab.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
        .ag-label { display: block; font-size: .78rem; font-weight: 600; color: var(--subtext); margin-bottom: 14px; }
        .ag-input { display: block; width: 100%; margin-top: 6px; padding: 11px 13px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text); font-size: .95rem; outline: none; transition: border-color var(--dur), box-shadow var(--dur); }
        .ag-input:focus { border-color: color-mix(in srgb, var(--accent) 60%, var(--border)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent); }
        .ag-submit { width: 100%; padding: 12px; margin-top: 4px; font-size: .92rem; }
        .ag-note { font-size: .82rem; border-radius: var(--radius-sm); padding: 9px 12px; margin-bottom: 14px; border: 1px solid; }
        .ag-note.err { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 55%, transparent); background: color-mix(in srgb, var(--danger) 10%, transparent); }
        .ag-note.warn { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 55%, transparent); background: color-mix(in srgb, var(--warn) 10%, transparent); }
        .ag-foot { text-align: center; font-size: .82rem; color: var(--subtext); margin-top: 18px; }
      `}</style>
    </div>
  );
}

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    installFetchAuth();
    setAuthed(!!getToken());
    setReady(true);
    const onExpired = () => { clearAuth(); setExpired(true); setAuthed(false); };
    window.addEventListener("cg-auth-expired", onExpired);
    return () => window.removeEventListener("cg-auth-expired", onExpired);
  }, []);

  if (!ready) return null;
  if (authed) return <>{children}</>;
  return <AuthScreen expired={expired} onAuthed={() => { setExpired(false); setAuthed(true); }} />;
}
