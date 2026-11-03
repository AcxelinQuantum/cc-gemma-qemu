"use client";
import { useState, useEffect, useCallback } from "react";

export type Attestation = {
  status?: string;
  verified?: boolean;
  sev_snp?: string;
  pcr23?: string;
  vcek?: string;
  launch_measurement?: string;
  tcb?: Record<string, unknown> | string;
  chip_id?: string;
  verified_at?: string;
  raw_report?: string;
  vcek_chain?: string;
  nonce?: string;
  fetched_at?: string;
};

export type AttState = {
  attest: Attestation | null;
  error: boolean;
  verified: boolean;
  hwDetected: boolean;
  label: string;
  color: string;
  agoText: string;
  ts: number | null;
  refresh: () => void;
};

/** Polls the backend /api/attestation endpoint and derives display state. */
export function useAttestation(intervalMs = 30000): AttState {
  const [attest, setAttest] = useState<Attestation | null>(null);
  const [error, setError] = useState(false);
  const [ts, setTs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/attestation", { cache: "no-store" });
      if (!res.ok) throw new Error("bad status");
      const data = (await res.json()) as Attestation;
      setAttest(data); setTs(Date.now()); setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, intervalMs);
    return () => clearInterval(id);
  }, [load, intervalMs]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // "Verified" means the Certifier proof actually ran (backend gemmaReady),
  // NOT merely that SEV-SNP hardware was detected.
  const verified = !!attest && (attest.verified === true || attest.status === "verified");
  const hwDetected = !!attest && /real/i.test(attest.sev_snp || "");
  const label = verified
    ? "Verified"
    : (attest
        ? (attest.status === "pending" ? "Awaiting first request" : (attest.status || "Unknown"))
        : (error ? "Offline" : "Checking…"));
  const color = verified
    ? "var(--success)"
    : (error && !attest ? "var(--danger)" : "var(--warn)");
  const agoText = ts
    ? `updated ${Math.max(0, Math.round((nowMs - ts) / 1000))}s ago`
    : (error ? "service offline" : "connecting…");

  return { attest, error, verified, hwDetected, label, color, agoText, ts, refresh: load };
}

/** Copy text to the clipboard, with an HTTP-safe fallback (navigator.clipboard
 *  only exists on HTTPS/localhost). Calls onDone when the copy is attempted. */
export function copyText(text: string, onDone?: () => void) {
  const done = () => { try { onDone?.(); } catch {} };
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      return;
    }
  } catch {}
  fallbackCopy(text, done);
}

function fallbackCopy(text: string, done: () => void) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  } catch {}
  done();
}

export function tcbToStr(tcb: Attestation["tcb"]): string {
  if (!tcb) return "";
  if (typeof tcb === "string") return tcb;
  return Object.entries(tcb).map(([k, v]) => `${k}: ${v}`).join("  ·  ");
}

export function downloadReport(data: unknown, name = "attestation-report") {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${stamp}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Dark/light theme with persistence; writes data-theme on <html>. */
export function useTheme() {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    let d = true;
    try { const s = localStorage.getItem("cg-theme"); if (s) d = s === "dark"; } catch {}
    setDark(d);
    document.documentElement.dataset.theme = d ? "dark" : "light";
  }, []);
  const toggle = () => setDark((d) => {
    const nd = !d;
    document.documentElement.dataset.theme = nd ? "dark" : "light";
    try { localStorage.setItem("cg-theme", nd ? "dark" : "light"); } catch {}
    return nd;
  });
  return { dark, toggle };
}
