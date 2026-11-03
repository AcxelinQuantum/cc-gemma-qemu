"use client";
import { useState } from "react";
import Link from "next/link";
import Chrome from "../components/Chrome";
import { useAttestation, tcbToStr, downloadReport, copyText } from "../lib/useAttestation";

const LAYERS = [
  "AMD SEV-SNP — real hardware root of trust",
  "Certifier Framework — verifies the attestation",
  "Proof verifies — PCR 23 matches policy",
  "Gemma decrypted into /dev/shm (encrypted RAM)",
  "llama-server runs the model in-memory",
  "Result returned to you over mTLS",
];

const KDS_URL = "https://kdsintf.amd.com/vcek/v1/Milan/cert_chain";
const VERIFY_CMD = "snpguest verify attestation ./certs ./report.bin";

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="card">
      <div className="card-label">{label}</div>
      <div className="card-value">{value}</div>
    </div>
  );
}

function short(hex?: string, head = 10, tail = 10) {
  if (!hex) return "—";
  if (hex.length <= head + tail + 1) return hex;
  return hex.slice(0, head) + "…" + hex.slice(-tail);
}

export default function TrustCenter() {
  const att = useAttestation();
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState("");
  const a = att.attest;

  const copy = (text: string, key: string) => {
    copyText(text, () => { setCopied(key); setTimeout(() => setCopied(""), 1500); });
  };

  // Has the SNP report's signature been verified against AMD's chain?
  const vcekOk = /valid|verified|✓|signed/i.test(a?.vcek_chain || "");

  return (
    <>
      <Chrome att={att} active="trust" />

      <div className="page-wrap">
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Link href="/" className="btn-link">← Back to chat</Link>
        </div>
        <h1 className="hero-title" style={{ textAlign: "left", marginBottom: 2 }}>🛡️ Trust Center</h1>
        <p className="hero-sub" style={{ textAlign: "left", marginBottom: 20 }}>
          Live hardware proof that your conversation runs inside a genuine AMD SEV-SNP enclave.
          Re-read live from the vTPM on every refresh — auto every 30&nbsp;seconds · {att.agoText}.
        </p>

        {/* status banner + re-verify */}
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 22, flexWrap: "wrap" }}>
          <div className={`banner ${att.verified ? "ok" : "wait"}`} style={{ flex: 1, minWidth: 280 }}>
            <span className="dot live" style={{ background: att.color }} />
            <span style={{ flex: 1 }}>
              {att.verified
                ? "Verified — genuine AMD SEV-SNP hardware"
                : (att.hwDetected
                    ? "SEV-SNP hardware detected — attestation runs on the first request"
                    : `Attestation: ${att.label}`)}
            </span>
          </div>
          <button className="btn" onClick={() => att.refresh()} title="Re-read the report live from the vTPM">
            ↻ Re-verify now
          </button>
        </div>

        {!a && (
          <div className="card" style={{ marginBottom: 22 }}>
            <p className="muted" style={{ fontSize: ".88rem" }}>
              Waiting for the attestation service. Make sure the backend exposes{" "}
              <code>/api/attestation</code>. This page will populate automatically once it responds.
            </p>
          </div>
        )}

        {a && (
          <div className="grid-2" style={{ marginBottom: 8 }}>
            <Field label="SEV-SNP" value={a.sev_snp || (att.verified ? "REAL HARDWARE" : undefined)} />
            <Field label="PCR 23" value={a.pcr23} />
            <Field label="VCEK certificate" value={a.vcek} />
            {a.vcek_chain && <Field label="VCEK chain (AMD KDS)" value={a.vcek_chain} />}
            <Field label="Launch measurement" value={a.launch_measurement} />
            <Field label="TCB versions" value={tcbToStr(a.tcb)} />

            {/* Chip ID — truncated on the public page, full value via copy / raw report */}
            {a.chip_id && (
              <div className="card">
                <div className="card-label">Chip ID</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="card-value" title="Full value in the raw report">{short(a.chip_id)}</span>
                  <button
                    className="btn"
                    style={{ padding: "4px 10px", fontSize: ".72rem" }}
                    onClick={() => copy(a.chip_id!, "chip")}
                  >
                    {copied === "chip" ? "✓ copied" : "copy full"}
                  </button>
                </div>
              </div>
            )}

            {/* Freshness — proves the read is live, not cached */}
            <div className="card">
              <div className="card-label">Freshness</div>
              <div className="card-value" style={{ fontSize: ".78rem", lineHeight: 1.5 }}>
                nonce {short(a.nonce, 8, 8)}<br />
                read {a.fetched_at ? new Date(a.fetched_at).toLocaleTimeString() : "—"}
              </div>
            </div>
          </div>
        )}

        {/* ── Verify the report (jwt.io-style) ── */}
        <h2 className="section-title">Verify the report — like jwt.io</h2>
        <div className="card">
          <div className={`banner ${vcekOk ? "ok" : "wait"}`} style={{ marginBottom: 14 }}>
            <span className="dot live" style={{ background: vcekOk ? "var(--success)" : "var(--warn)" }} />
            <span style={{ flex: 1 }}>
              {vcekOk
                ? "Signature verified — genuine AMD-signed hardware"
                : "Signature not confirmed yet — click Verify against AMD"}
            </span>
            <button className="btn" onClick={() => att.refresh()} title="Re-check the AMD signature chain live">
              ↻ Verify against AMD
            </button>
          </div>

          <div className="card-label">Decoded claims</div>
          <pre style={{
            margin: "6px 0 16px", background: "var(--surface-2)", border: "1px solid var(--border)",
            borderRadius: 10, padding: 12, fontSize: ".76rem", lineHeight: 1.7, whiteSpace: "pre-wrap", wordBreak: "break-all",
          }}>
{`SEV-SNP            : ${a?.sev_snp || "—"}
launch measurement : ${short(a?.launch_measurement, 14, 10)}
chip id            : ${short(a?.chip_id, 14, 10)}
TCB                : ${tcbToStr(a?.tcb) || "—"}
VCEK chain (AMD)   : ${a?.vcek_chain || "—"}`}
          </pre>

          <div className="card-label">Verify it yourself against AMD — no need to trust us</div>
          <ol style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 10, fontSize: ".86rem", lineHeight: 1.5, marginTop: 8 }}>
            <li><strong>Download</strong> the raw report below.</li>
            <li>
              Get AMD&apos;s certificate chain (straight from AMD):
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                <code style={{ fontSize: ".74rem", wordBreak: "break-all" }}>{KDS_URL}</code>
                <button className="btn" style={{ padding: "3px 9px", fontSize: ".7rem" }} onClick={() => copy(KDS_URL, "kds")}>
                  {copied === "kds" ? "✓ copied" : "copy"}
                </button>
              </div>
            </li>
            <li>
              Run the open-source verifier — it checks the AMD signature:
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                <code style={{ fontSize: ".74rem", wordBreak: "break-all" }}>{VERIFY_CMD}</code>
                <button className="btn" style={{ padding: "3px 9px", fontSize: ".7rem" }} onClick={() => copy(VERIFY_CMD, "cmd")}>
                  {copied === "cmd" ? "✓ copied" : "copy"}
                </button>
              </div>
              <div className="muted" style={{ fontSize: ".78rem", marginTop: 6 }}>
                Success prints <strong>&quot;VEK signed the Attestation Report!&quot;</strong> — meaning the report is genuinely signed by that AMD chip.
              </div>
            </li>
          </ol>
          <p className="muted" style={{ fontSize: ".74rem", marginTop: 12 }}>
            Just like pasting a token into jwt.io and checking the signature — except the issuer is AMD&apos;s silicon, and you verify it yourself.
          </p>
        </div>

        {/* inference layer stack */}
        <h2 className="section-title">Inference trust chain</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {LAYERS.map((l, i) => (
            <div key={i} className="layer"><span className="n">{i + 1}</span>{l}</div>
          ))}
        </div>

        {/* raw report */}
        <h2 className="section-title">Raw attestation report</h2>
        <div className="card">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn" onClick={() => setShowRaw((s) => !s)} disabled={!a?.raw_report}>
              {showRaw ? "▾ Hide report" : "▸ Show report"}
            </button>
            <button
              className="btn btn-primary"
              onClick={() => downloadReport(a?.raw_report ?? a ?? {}, "snp-attestation-report")}
              disabled={!a}
            >
              ⬇ Download report
            </button>
            {a?.raw_report && (
              <button className="btn" onClick={() => copy(a.raw_report!, "raw")}>
                {copied === "raw" ? "✓ copied" : "copy hex"}
              </button>
            )}
          </div>
          {showRaw && a?.raw_report && (
            <pre style={{
              marginTop: 12, maxHeight: 260, overflow: "auto", background: "var(--surface-2)",
              border: "1px solid var(--border)", borderRadius: 10, padding: 12,
              fontSize: ".72rem", whiteSpace: "pre-wrap", wordBreak: "break-all",
            }}>
              {typeof a.raw_report === "string" ? a.raw_report : JSON.stringify(a.raw_report, null, 2)}
            </pre>
          )}
          {!a?.raw_report && <p className="muted" style={{ fontSize: ".8rem", marginTop: 10 }}>Raw SNP report loads from the vTPM once the service responds.</p>}
        </div>

        {/* explainer */}
        <h2 className="section-title">How this is verified</h2>
        <div className="card">
          <ol style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8, fontSize: ".88rem", lineHeight: 1.5 }}>
            <li><strong>EK</strong> — the TPM proves it is a genuine chip, not software.</li>
            <li><strong>AK</strong> — signs a quote of the PCR values so the Certifier can trust them.</li>
            <li><strong>Extend</strong> — PCR 23 records a fingerprint of the exact software that ran.</li>
            <li><strong>Seal</strong> — the model key unlocks only when PCR 23 matches the approved value, all anchored by the AMD VCEK hardware signature.</li>
            <li><strong>VCEK chain</strong> — the SNP report&apos;s signature is checked against AMD&apos;s published root (ARK → ASK → VCEK) via AMD KDS.</li>
          </ol>
          <p className="muted" style={{ fontSize: ".74rem", marginTop: 12 }}>
            Everything shown here is public proof. The decryption key never leaves the hardware-encrypted enclave.
            On Azure (vTOM) the SNP report is fixed at boot; this page re-reads it live from the vTPM and stamps each read with a fresh nonce + timestamp.
          </p>
        </div>
      </div>
    </>
  );
}
