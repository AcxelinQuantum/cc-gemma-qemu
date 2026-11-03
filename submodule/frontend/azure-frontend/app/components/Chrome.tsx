"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useTheme, type AttState } from "../lib/useAttestation";
import { getToken, getUser, clearAuth } from "../lib/auth";
import Sparkle from "./Sparkle";

/** Top app bar + slide-in navigation drawer, shared across pages. */
export default function Chrome({ att, active, sessionVerified }: { att: AttState; active?: "chat" | "trust"; sessionVerified?: boolean }) {
  const [navOpen, setNavOpen] = useState(false);
  const { dark, toggle } = useTheme();

  // Signed-in user + a short, non-sensitive session reference (read after mount).
  const [user, setUser] = useState<string | null>(null);
  const [sref, setSref] = useState<string>("");
  useEffect(() => {
    setUser(getUser());
    const t = getToken();
    setSref(t ? t.slice(0, 12) : "");
  }, [navOpen]);

  const doLogout = async () => {
    try { await fetch("/api/logout", { method: "POST" }); } catch {}
    clearAuth();
    try { window.location.reload(); } catch {}
  };

  // On the chat page the pill reflects per-session state (sessionVerified);
  // elsewhere (Trust Center) it reflects the live backend poll.
  const sessionAware = sessionVerified !== undefined;
  const showVerified = sessionAware ? sessionVerified : att.verified;
  const pillColor = showVerified
    ? "var(--success)"
    : (att.error && !att.attest ? "var(--danger)" : "var(--warn)");
  const pillText = showVerified
    ? "Attestation: Verified"
    : (sessionAware ? "Attestation: Awaiting first request" : `Attestation: ${att.label}`);

  return (
    <>
      <header className="app-header">
        <button className="icon-btn" aria-label="Open menu" onClick={() => setNavOpen(true)}>
          <span /><span /><span />
        </button>

        <Link href="/" className="brand" aria-label="Confidential Gemma home">
          <Sparkle size={20} /> <span className="grad-text">Confidential Gemma</span>
        </Link>

        <div className="header-right">
          <Link
            href="/trust"
            className="status-pill"
            style={{ borderColor: pillColor, color: pillColor }}
            title="Open the Trust Center"
          >
            <span className="dot live" style={{ background: pillColor }} />
            {pillText}
          </Link>
          <button className="toggle" aria-label="Toggle theme" onClick={toggle}>
            {dark ? "🌙" : "☀️"}
          </button>
        </div>
      </header>

      {navOpen && <div className="overlay" onClick={() => setNavOpen(false)} />}

      <nav className={`nav-drawer ${navOpen ? "open" : ""}`} aria-hidden={!navOpen}>
        <div className="nav-head">
          <span className="brand"><Sparkle size={18} /> <span className="grad-text">Confidential&nbsp;Gemma</span></span>
          <button className="icon-btn close" aria-label="Close menu" onClick={() => setNavOpen(false)}>✕</button>
        </div>

        <Link href="/" className={`nav-link ${active === "chat" ? "active" : ""}`} onClick={() => setNavOpen(false)}>
          💬 Chat
        </Link>
        <Link href="/trust" className={`nav-link ${active === "trust" ? "active" : ""}`} onClick={() => setNavOpen(false)}>
          🛡️ Trust Center
        </Link>

        {/* Session info + logout */}
        <div style={{ marginTop: "auto" }}>
          <div className="nav-session">
            <div className="ns-row">
              <span className="ns-k">Signed in</span>
              <span className="ns-v">{user || "—"}</span>
            </div>
            <div className="ns-row">
              <span className="ns-k">Session</span>
              <span className="ns-v mono" title="A short reference to your current session">{sref ? sref + "…" : "—"}</span>
            </div>
          </div>
          <button className="nav-logout" onClick={doLogout}>⏻ Log out</button>
        </div>

        <div className="nav-note">
          Every reply is generated inside an AMD SEV-SNP enclave. The Trust Center shows live
          hardware proof — refreshed every 30&nbsp;seconds.
        </div>
      </nav>

      <style>{`
        .nav-session { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 10px 12px; margin: 0 0 10px; }
        .ns-row { display: flex; justify-content: space-between; gap: 10px; font-size: .78rem; padding: 3px 0; }
        .ns-k { color: var(--subtext); }
        .ns-v { color: var(--text); font-weight: 600; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ns-v.mono { font-family: ui-monospace, Menlo, monospace; font-weight: 500; }
        .nav-logout { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--danger) 45%, var(--border)); background: color-mix(in srgb, var(--danger) 10%, transparent); color: var(--danger); font-size: .86rem; font-weight: 600; cursor: pointer; transition: background var(--dur); }
        .nav-logout:hover { background: color-mix(in srgb, var(--danger) 18%, transparent); }
      `}</style>
    </>
  );
}
