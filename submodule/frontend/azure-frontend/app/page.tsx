"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Chrome from "./components/Chrome";
import Sparkle from "./components/Sparkle";
import { useAttestation, copyText } from "./lib/useAttestation";
import { Markdown } from "./lib/markdown";

type Msg = { role: "user" | "gemma"; text: string; error?: boolean };
type ReqState = "idle" | "sending" | "ok" | "error" | "timeout";

const STEPS = [
  { t: "VM booted — API ready", s: "confidential-gemma-vm" },
  { t: "SEV-SNP: real hardware", s: "verified via vTPM (/dev/tpmrm0)" },
  { t: "Certifier — PCR 23 verified", s: "proof verifies" },
  { t: "Key released from TPM chip", s: "never written to disk" },
  { t: "Gemma loaded in encrypted RAM", s: "/dev/shm" },
  { t: "Response sealed over mTLS", s: "end-to-end" },
];

const SUGGESTIONS = [
  { t: "How do you keep my messages private?", d: "The short version of the hardware guarantee", send: "How do you keep my messages private?" },
  { t: "Summarize a paragraph", d: "Paste text and get the gist", send: "Summarize this for me:\n\n" },
  { t: "Write a Python function", d: "Ask for code — it renders with copy", send: "Write a Python function that checks if a string is a palindrome." },
  { t: "What can you help with?", d: "See what Gemma is good at", send: "What kinds of things can you help me with?" },
];

const trunc = (s: string | undefined, n: number) => (s && s.length > n ? s.slice(0, n) + "…" : s || "—");

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [attachment, setAttachment] = useState<{ name: string; content: string } | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastUserRef = useRef<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const att = useAttestation();
  const [attOpen, setAttOpen] = useState(false);
  const [firstDone, setFirstDone] = useState(false);
  const [reqState, setReqState] = useState<ReqState>("idle");
  const [sessionAttested, setSessionAttested] = useState(false);
  const [liveStep, setLiveStep] = useState(0);
  const [revealStep, setRevealStep] = useState(0);

  // Ticks climb on EVERY session's first request. The client "reveal" timer
  // paces a smooth 1→6 climb, but we only ever show the MIN of it and the real
  // backend progress (/api/progress) — so on a warm re-login it climbs smoothly,
  // and on a true cold start it still follows the real (slower) attestation and
  // never shows a step done before the hardware actually reached it.
  const reqFailed = reqState === "error" || reqState === "timeout";
  const sessionVerified = sessionAttested && !reqFailed;
  const doneCount = reqFailed
    ? 0
    : sessionVerified
      ? STEPS.length
      : reqState === "sending"
        ? Math.min(revealStep, Math.max(liveStep, 0), 5)
        : (att.hwDetected ? 2 : 0);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  // While a request is in flight, mirror the backend's live attestation step.
  useEffect(() => {
    if (reqState !== "sending") return;
    let active = true;
    const poll = async () => {
      try {
        const r = await fetch("/api/progress", { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        if (active && typeof d.step === "number") setLiveStep(d.step);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 700);
    return () => { active = false; clearInterval(id); };
  }, [reqState]);

  // Client-side reveal pacing — gives a smooth climb even when the backend is
  // already warm (gated above by the real backend progress so it stays honest).
  useEffect(() => {
    if (reqState !== "sending") return;
    setRevealStep(0);
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setRevealStep(n);
      if (n >= 6) clearInterval(id);
    }, 450);
    return () => clearInterval(id);
  }, [reqState]);

  const autoResize = useCallback(() => {
    const el = taRef.current;
    if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 200) + "px"; }
  }, []);

  const send = useCallback(async (raw?: string) => {
    const base = (raw ?? input).trim();
    const hasAttach = raw === undefined && attachment !== null;
    if ((!base && !hasAttach) || loading) return;

    // What the user sees in their bubble vs. what the model receives.
    const display = hasAttach
      ? (base ? `${base}\n\n📎 ${attachment!.name}` : `📎 ${attachment!.name}`)
      : base;
    const toSend = hasAttach
      ? (base ? `${base}\n\n` : "") + `[Attached file: ${attachment!.name}]\n\n${attachment!.content}`
      : base;

    lastUserRef.current = toSend;
    setInput("");
    if (hasAttach) setAttachment(null);
    requestAnimationFrame(() => { if (taRef.current) taRef.current.style.height = "auto"; });
    setMessages((p) => [...p, { role: "user", text: display }]);
    setLoading(true);
    setReqState("sending");
    setLiveStep(0);
    setRevealStep(0);
    if (!firstDone) { setAttOpen(true); setFirstDone(true); }

    // The cold first request runs the full attestation + model-load flow (~35s),
    // so give it a generous window before giving up.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: toSend }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      setMessages((p) => [...p, { role: "gemma", text: String(data.response ?? "") }]);
      setReqState("ok");
      setSessionAttested(true);
    } catch (err) {
      clearTimeout(timeoutId);
      const aborted = err instanceof DOMException && err.name === "AbortError";
      setMessages((p) => [...p, {
        role: "gemma",
        text: aborted
          ? "The enclave is taking longer than usual to respond — it may still be processing inside the sealed enclave. Give it a moment, then retry."
          : "Couldn't reach the enclave. This request was not completed — please retry.",
        error: true,
      }]);
      setReqState(aborted ? "timeout" : "error");
    }
    setLoading(false);
    att.refresh();
  }, [input, loading, firstDone, att, attachment]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const copyMsg = (text: string, idx: number) => {
    copyText(text, () => { setCopiedIdx(idx); setTimeout(() => setCopiedIdx(-1), 1400); });
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!f) return;
    if (f.size > 200000) {
      setMessages((p) => [...p, { role: "gemma", text: "That file is too large to attach (text files up to ~200 KB).", error: true }]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAttachment({ name: f.name, content: String(reader.result || "").slice(0, 200000) });
    reader.onerror = () => setMessages((p) => [...p, { role: "gemma", text: "Couldn't read that file.", error: true }]);
    reader.readAsText(f);
  };

  const newChat = () => { setMessages([]); setInput(""); setLoading(false); setReqState("idle"); setSessionAttested(false); setAttachment(null); };

  const empty = messages.length === 0;

  return (
    <>
      <Chrome att={att} active="chat" sessionVerified={sessionVerified} />

      <main className="chat-root">
        <div className="conv-scroll">
          {!empty && (
            <div className="conv-topbar">
              <button className="newchat" onClick={newChat}>＋ New chat</button>
            </div>
          )}

          {empty ? (
            <div className="welcome">
              <span className="welcome-badge">🔒 Private by design · runs inside a sealed enclave</span>
              <h1 className="welcome-title">What can I help you with?</h1>
              <p className="welcome-sub">
                Gemma runs inside an AMD SEV-SNP enclave on verified hardware. Your messages are sealed —
                no one, not even the operator, can read them.
              </p>
              <div className="suggests">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    className="suggest"
                    onClick={() => {
                      if (s.send.endsWith("\n\n")) { setInput(s.send); taRef.current?.focus(); requestAnimationFrame(autoResize); }
                      else send(s.send);
                    }}
                  >
                    <div className="suggest-t">{s.t}</div>
                    <div className="suggest-d">{s.d}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="conv">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="msg-row user rise">
                    <div className="user-bubble">{m.text}</div>
                  </div>
                ) : (
                  <div key={i} className="msg-row assistant rise">
                    <div className="assistant-head">
                      <span className="ava"><Sparkle size={15} /></span>
                      <span className="ava-name">Gemma</span>
                      <span className="ava-tag">in enclave</span>
                    </div>
                    <div className="assistant-body">
                      {m.error ? (
                        <div className="err-note">
                          <span style={{ flex: 1 }}>{m.text}</span>
                          <button className="act-btn" onClick={() => send(lastUserRef.current)}>↻ Retry</button>
                        </div>
                      ) : (
                        <Markdown text={m.text} />
                      )}
                    </div>
                    {!m.error && (
                      <div className="msg-actions">
                        <button className="act-btn" onClick={() => copyMsg(m.text, i)}>
                          {copiedIdx === i ? "✓ copied" : "⧉ copy"}
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}

              {loading && (
                <div className="msg-row assistant">
                  <div className="assistant-head">
                    <span className="ava"><Sparkle size={15} /></span>
                    <span className="ava-name">Gemma</span>
                    <span className="ava-tag">in enclave</span>
                  </div>
                  <div className="thinking"><i></i><i></i><i></i>&nbsp;thinking inside the sealed enclave</div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="composer-wrap">
          <div className="composer">
            {attachment && (
              <div className="attach-chip">
                <span className="attach-name">📎 {attachment.name}</span>
                <button className="attach-x" onClick={() => setAttachment(null)} aria-label="Remove attachment">✕</button>
              </div>
            )}
            <div className="composer-box">
              <input
                ref={fileRef}
                type="file"
                onChange={handleFile}
                accept=".txt,.md,.markdown,.csv,.tsv,.json,.log,.xml,.yaml,.yml,.py,.js,.ts,.tsx,.jsx,.html,.css,.sh,text/*"
                style={{ display: "none" }}
              />
              <button className="attach-btn" onClick={() => fileRef.current?.click()} aria-label="Attach a text file" title="Attach a text file">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M21.44 11.05l-9.19 9.19a5 5 0 0 1-7.07-7.07l9.19-9.19a3.5 3.5 0 0 1 4.95 4.95l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <textarea
                ref={taRef}
                value={input}
                rows={1}
                placeholder="Message Gemma…"
                onChange={(e) => { setInput(e.target.value); autoResize(); }}
                onKeyDown={onKeyDown}
                aria-label="Message Gemma"
              />
              <button className="send-btn" onClick={() => send()} disabled={loading || (!input.trim() && !attachment)} aria-label="Send message">
                {loading ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite"/></path></svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 19V5M12 5l-6 6M12 5l6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                )}
              </button>
            </div>
            <div className="composer-foot">
              <span className="composer-hint">Enter to send · Shift+Enter for a new line</span>
              <span className="enclave-chip" onClick={() => setAttOpen(true)}>
                <span className="dot live" style={{ background: reqFailed ? "var(--danger)" : sessionVerified ? "var(--success)" : "var(--warn)" }} />
                {reqFailed ? "Not verified" : sessionVerified ? "Sealed · verified" : "Sealed in enclave"}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Attestation handle + drawer (preserved) */}
      {!attOpen && (
        <div className="att-handle" onClick={() => setAttOpen(true)} title="Show live attestation">🔒 Live Attestation</div>
      )}

      <aside className={`att-drawer ${attOpen ? "open" : ""}`} aria-hidden={!attOpen}>
        <div className="att-drawer-head">
          <strong style={{ fontSize: ".98rem" }}>🔒 Live Attestation</strong>
          <button className="icon-btn close" aria-label="Hide" onClick={() => setAttOpen(false)}>✕</button>
        </div>
        <div className="att-drawer-body">
          <div className={`banner ${reqFailed ? "err" : sessionVerified ? "ok" : "wait"}`} style={{ marginBottom: 16 }}>
            <span className="dot" style={{ background: reqFailed ? "var(--danger)" : sessionVerified ? "var(--success)" : "var(--warn)" }} />
            <span style={{ flex: 1 }}>
              {reqFailed
                ? (reqState === "timeout"
                    ? "Enclave did not respond in time — not confirmed for this request"
                    : "Enclave unreachable — this request was not attested")
                : sessionVerified ? "Hardware verified — this session" : (reqState === "sending" ? "Verifying this session…" : "Awaiting your first request")}
            </span>
            <span style={{ fontSize: ".72rem", fontWeight: 500, opacity: .8 }}>{reqFailed ? "stopped" : sessionVerified ? att.agoText : "not yet verified"}</span>
          </div>

          <div style={{ marginBottom: 18 }}>
            {STEPS.map((st, i) => {
              let state = "";
              if (reqFailed) state = i === 0 ? "failed" : "halt";
              else state = i < doneCount ? "done" : i === doneCount ? "active" : "";
              const icon = reqFailed ? (i === 0 ? "!" : i + 1) : (i < doneCount ? "✓" : i + 1);
              return (
                <div key={i} className={`step ${state}`}>
                  <span className="step-ic">{icon}</span>
                  <span className="step-txt">{st.t}<span className="step-sub">{reqFailed && i === 0 ? "could not reach the enclave" : st.s}</span></span>
                </div>
              );
            })}
          </div>

          <div className="card" style={{ marginBottom: 14 }}>
            <div className="field-row"><span className="k">PCR 23</span><span className="v">{trunc(att.attest?.pcr23, 18)}</span></div>
            <div className="field-row"><span className="k">VCEK</span><span className="v">{att.attest?.vcek || "—"}</span></div>
            <div className="field-row"><span className="k">Chip ID</span><span className="v">{trunc(att.attest?.chip_id, 16)}</span></div>
            <div className="field-row"><span className="k">Verified</span><span className="v">{att.attest?.verified_at ? new Date(att.attest.verified_at).toLocaleTimeString() : att.agoText}</span></div>
          </div>

          <button className="btn" style={{ width: "100%", marginBottom: 8 }} onClick={() => att.refresh()}>↻ Re-verify now</button>
          <Link href="/trust" className="btn btn-primary" style={{ width: "100%" }}>View full Trust Center →</Link>
          <p className="muted" style={{ fontSize: ".72rem", marginTop: 10, textAlign: "center" }}>
            Public proof only — the key never leaves the enclave.
          </p>
        </div>
      </aside>
    </>
  );
}
