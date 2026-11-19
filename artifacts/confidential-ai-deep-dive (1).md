# Confidential AI — Deep Dive Notes

Covers: egress control, the Kubernetes/Kata/QEMU/CoCo orchestration stack, the MCP gateway (cMCP), Confidential A2A (cA2A), and OWASP Agentic Top 10 vs. the Agent Governance Toolkit (AGT).

---

## 1. Egress control — two independent walls

Two separate checks control where the VM can send or receive traffic. Both checks have to allow it, or it's blocked.

**Wall 1 — Azure NSG (Network Security Group).** This sits outside the VM, at the Azure level. It's a list of allow/deny rules. Each rule has a priority number — lower number is checked first, and the first match wins.

| Priority | Direction | Port | Address | Action |
|---|---|---|---|---|
| 100 | Inbound | 22 (SSH) | your IP only | Allow |
| 110 | Inbound | 443 (HTTPS) | Any | Allow |
| 4000 | Outbound | Any | Any | **Deny** |
| 65001 | Outbound | Any | Any | Allow *(Azure's built-in default — always last)* |

Priority is just the order of checking — it has nothing to do with port numbers. The deny-all rule at priority 4000 gets checked before Azure's own built-in "allow everything" rule at 65001, so the deny wins. That's how a VM that could normally reach the whole internet gets locked down by default.

**Wall 2 — the Squid egress checkpoint, inside the VM.** This sits inside the VM. It's a proxy that the app's traffic goes through first. Squid has its own allow-list of addresses. If an address isn't on that list, Squid blocks it right there, before the request even reaches Azure's rule.

```
   App inside VM
        |
        v
   [ Squid checkpoint ]  <-- Wall 2: "is this address on MY allow-list?"
        |  (only allowed addresses get this far)
        v
   [ Azure NSG outbound rule ]  <-- Wall 1: "does a priority rule allow this?"
        |
        v
   Internet (only the specific allowed destination)
```

The two lists should be kept in sync by hand: whatever address you add to Squid's allow-list should also be present in the Azure outbound rule (or the Azure rule should allow general HTTPS egress so it doesn't become a third, redundant gate). They're enforcing the same intent from two different layers — Squid for "which specific destinations," Azure NSG for "is outbound even possible at all."

**Inbound rules** exist for a different reason — they're not about where the VM can go, they're about who's allowed to *reach* the VM from outside. Without an inbound allow rule for port 443, nobody on the internet could even open the HTTPS login page. The inbound rule for port 22 restricted to your own IP is what keeps random internet scanners from even attempting SSH login.

"Private network, no route out" is achieved by: no inbound rule opens a port to the public internet except the one you explicitly allow (443), and no outbound rule allows the app to leave except to the handful of addresses Squid is configured to forward to. The app effectively lives on a private island with one guarded door in and one guarded door out.

---

## 2. Orchestration stack — Kubernetes, Kata Containers, QEMU, CoCo

**The stack, bottom to top:**

```
 ┌───────────────────────────────────────────┐
 │   CoCo (Confidential Containers)           │  <- adds per-pod attestation + key release
 ├───────────────────────────────────────────┤
 │   Kata Containers (runtime class)          │  <- wraps each pod in its own micro-VM
 ├───────────────────────────────────────────┤
 │   Kubernetes scheduler                     │  <- decides which pod runs where, creates pods
 ├───────────────────────────────────────────┤
 │   QEMU / KVM                               │  <- the actual virtualization engine (hypervisor)
 ├───────────────────────────────────────────┤
 │   Bare-metal server with AMD SEV-SNP CPU   │  <- real hardware root of trust
 └───────────────────────────────────────────┘
```

**Build order (once real bare metal is bought):** install QEMU/KVM directly on the bare-metal server first → install Kubernetes (k3s is the lightweight option) on top of that same machine → install Kata Containers as a Kubernetes RuntimeClass (`kata-deploy` YAML) so that pods *of your choosing* get wrapped in their own QEMU micro-VM instead of a plain container → install CoCo on top of Kata so that each micro-VM gets real SEV-SNP attestation and a real sealed-key release tied to that attestation.

**The real-vs-simulated limitation.** QEMU installed on an Azure VM today is already a hypervisor — it *can* create its own child VMs. But real SEV-SNP hardware attestation requires the CPU itself to measure and sign a report, and that only works when QEMU is talking directly to physical SEV-SNP silicon. Inside an Azure confidential VM, the "CPU" QEMU sees is itself virtualized one layer down (nested virtualization) — there is no second layer of real hardware underneath for a nested guest to get its *own* genuine attestation from. So today's QEMU-inside-Azure-VM setup is correct and useful for testing the orchestration (scheduler, Kata wrapping, pod lifecycle, simulated key release flow) but the attestation inside those nested micro-VMs is simulated, not hardware-rooted. Once you buy a bare-metal SEV-SNP server and install QEMU directly on it (no nesting), the exact same Kubernetes/Kata/CoCo stack starts producing real, hardware-rooted attestation with no software changes needed — only the underlying iron changes.

You do **not** need to reinstall QEMU "again" after buying bare metal in some different way — it's the same QEMU, same Kubernetes, same Kata YAML. What changes is simply that it now sits on real silicon instead of a nested cloud VM, so the attestation reports it produces become genuine instead of simulated.

**Two-test-app phased runbook (small steps, simulated hardware, no bare metal yet):**

```
Phase 1: Install k3s (lightweight Kubernetes) on the existing Azure VM with QEMU.
Phase 2: Apply kata-deploy YAML → register "kata-qemu" as a RuntimeClass.
Phase 3: Deploy Pod A (sentiment analysis) with runtimeClassName: kata-qemu.
Phase 4: Deploy Pod B (image classifier) with runtimeClassName: kata-qemu.
Phase 5: Confirm each pod actually got its own QEMU micro-VM (not a shared container).
Phase 6: Install CoCo attestation agent → confirm simulated key release happens per-pod.
```

```
        Kubernetes scheduler
               |
     ┌─────────┴─────────┐
     v                    v
 [ Micro-VM A ]       [ Micro-VM B ]
 Sentiment model      Image classifier
 own simulated         own simulated
 hardware enclave      hardware enclave
 own attestation       own attestation
 own key release       own key release
```

Each app gets its *own* isolated micro-VM — one app's compromise can't see into the other's — and each one goes through its own simulated attestation + simulated key release, independently.

---

## 3. The MCP gateway — inside or outside the TEE?

**Short answer:** the gateway runs *inside* the TEE. The AI agent itself runs *outside* the TEE. "Confidential MCP" (cMCP) and "the MCP gateway" are the same thing — two names for one component.

**Why the agent can live outside and still be confidential:** the agent never touches sensitive data or tools directly. Every tool call or data access it wants to make has to be routed through the gateway — there is no other path. Since the gateway is the only thing that ever actually touches the sensitive data/tools, that's the only thing that needs to be sealed in hardware. The agent being "exposed" to a curious operator or hypervisor doesn't matter, because the agent never has the sensitive thing in hand — it only has a request and, later, a filtered response.

**Full round trip:**

```
 [ AI Agent — outside TEE ]
        |  1. "I want to call tool X with argument Y"
        v
 [ MCP Gateway — inside TEE / hardware enclave ]
        |  2. Evaluate request against Cedar policy
        |  3. Decision: allow / deny / redact
        v
 [ Tool / sensitive data ]
        |  4. (if allowed) action executes, or data is read
        v
 [ MCP Gateway — inside TEE ]
        |  5. Filter/redact result per policy if needed
        v
 [ AI Agent — outside TEE ]
        6. Receives only the filtered, policy-approved result
```

**The rules — Cedar policy.** Cedar is an open-source policy language (originally built by AWS) using permit/forbid statements, e.g.:
- "Forbid calling `salesforce.export_all`."
- "Permit reading a customer record only for the customer tied to this workflow."
- "Forbid sending anything tagged PII to an external tool."

| Decision | What happens |
|---|---|
| allow | call is forwarded to the tool, result returned normally |
| deny | call is blocked, returns HTTP 403 |
| redact | call proceeds, but sensitive fields are stripped from the result |

**Why hardware matters here, not just the rules:** the Cedar policy bundle's hash is measured into the attestation report. If anyone — including a rogue admin — swaps the policy file, the hash changes and the attestation proves the rules were tampered with. The decision engine itself runs inside the TEE so it can't be flipped in memory by a compromised OS or hypervisor. So it's three things locked together: the rules (Cedar), the enforcement point (the gateway), and the hardware (TEE) that makes both of those tamper-evident.

---

## 4. Confidential A2A — the same mechanism, run twice

**What problem it solves:** cMCP governs one agent talking to one set of tools/data it owns. Confidential A2A (cA2A) is for when two agents belonging to *different organizations* (e.g., a bank and a hospital) need to talk to each other directly — neither trusts the other's infrastructure, so neither side's gateway alone is enough.

**Is cA2A a different architecture?** No — verified by reading the actual `agentrust-io/ca2a` repository (not inferred). cA2A is built from the *same* primitives as cMCP (TEE provider abstraction, Cedar policy engine, audit chain, sealed channel) — it just applies the cMCP "verify, then enforce at a boundary" pattern **mutually, in both directions**, instead of one direction only.

```
 cMCP (one direction):
   Agent ----request----> [ Gateway in TEE ] ----> Tool/data
                (only ONE side is sealed & verified)

 cA2A (two directions — same mechanism, run twice):
   Org A Agent <--mutual attestation--> [ Gateway A in TEE ] <--sealed channel--> [ Gateway B in TEE ] <--mutual attestation--> Org B Agent
                (BOTH sides attest each other; BOTH sides enforce policy on their own data)
```

Each side runs its own cMCP-style gateway, inside its own TEE, enforcing its own Cedar policy over its own data — and the two gateways mutually attest each other before any data flows, instead of one side simply trusting the other.

**Detailed example — bank talking to hospital:**

```
BANK SIDE                                          HOSPITAL SIDE
─────────                                          ─────────────

Bank Agent (OUTSIDE any TEE)                       Hospital Agent (OUTSIDE any TEE)
     │                                                    │
     │ "I need the claim status for patient X"            │
     ▼                                                    │
┌─────────────────────────────────┐                       │
│  BANK's cA2A runtime             │                       │
│  (INSIDE Bank's TEE)             │                       │
│                                   │                       │
│  STEP 1 — REQUEST ATTESTATION     │                       │
│  Bank asks Hospital:              │                       │
│  "send me your signed report"     │                       │
└──────────────┬───────────────────┘                       │
               │                                            │
               │        (request sent over network)         │
               └───────────────────────────────────────────►│
                                                              ▼
                                              ┌─────────────────────────────────┐
                                              │  HOSPITAL's OWN HARDWARE CHIP     │
                                              │  (AMD SEV-SNP / Intel TDX)        │
                                              │                                    │
                                              │  Chip creates a REPORT:           │
                                              │   - hash of exact code running    │
                                              │   - proof it's genuine hardware   │
                                              │   - SIGNED with a key burned      │
                                              │     into the chip at the factory  │
                                              │     (nobody can fake this)        │
                                              └──────────────┬────────────────────┘
                                                              │
                                              this signed report = THE ATTESTATION
                                                              │
               ┌──────────────────────────────────────────────┘
               │  (signed report sent back to Bank)
               ▼
┌─────────────────────────────────┐
│  BANK's cA2A runtime             │
│                                   │
│  STEP 2 — VERIFY THE SIGNATURE    │
│  checks the report's signature    │
│  against AMD's/Intel's OWN        │
│  PUBLIC certificates              │
│  (published by the chip maker,    │
│   publicly known, not secret)     │
│         │                         │
│   signature genuine? ──NO──► STOP, refuse, log it
│         │                         │
│        YES                        │
│         ▼                         │
│  "Hospital's enclave is proven    │
│   genuine — proceed"              │
│         │                         │
│         ▼                         │
│  STEP 3 — CEDAR POLICY CHECK      │
│  "Is Bank Agent allowed to ask    │
│   THIS, to THIS hospital?"        │
│         │                         │
│   allowed? ──NO──► STOP, refuse, log it
│         │                         │
│        YES                        │
│         ▼                         │
│  STEP 4 — KEY RELEASE             │
│  (X25519 key exchange)            │
│  a temporary key is created and   │
│  released, ONLY because the       │
│  attestation + policy BOTH        │
│  passed                           │
│         │                         │
│         ▼                         │
│  STEP 5 — SEAL THE CHANNEL        │
│  (HKDF-SHA256 → ChaCha20)         │
│  the request is encrypted with    │
│  that released key                │
└──────────────┬────────────────────┘
               │
               │   sealed, encrypted request sent over network
               └───────────────────────────────────────────►┤
                                                              ▼
                                              ┌─────────────────────────────────┐
                                              │  HOSPITAL's cA2A runtime          │
                                              │  (INSIDE Hospital's TEE)          │
                                              │                                    │
                                              │  STEP 6 — ATTESTATION, THE SAME    │
                                              │  WAY, BUT IN REVERSE               │
                                              │  Hospital's chip asks Bank for     │
                                              │  BANK's signed report, and         │
                                              │  verifies IT against AMD/Intel's   │
                                              │  public certs too                  │
                                              │         │                          │
                                              │   genuine? ──NO──► refuse           │
                                              │        YES                         │
                                              │         ▼                          │
                                              │  STEP 7 — CEDAR CHECK (Hospital's) │
                                              │  "Is this Bank allowed to ask      │
                                              │   this, under MY rules?"           │
                                              │         │                          │
                                              │   allowed? ──NO──► refuse           │
                                              │        YES                         │
                                              │         ▼                          │
                                              │  STEP 8 — UNSEAL                   │
                                              │  decrypt using the shared key,     │
                                              │  INSIDE the hospital's TEE only    │
                                              │         │                          │
                                              │         ▼                          │
                                              │  STEP 9 — DO THE LOOKUP            │
                                              │  fetch claim status, INSIDE the    │
                                              │  TEE (the real record never        │
                                              │  leaves the enclave)               │
                                              │         │                          │
                                              │         ▼                          │
                                              │  STEP 10 — SEAL THE RESULT         │
                                              │  encrypt the answer with the       │
                                              │  same shared key                   │
                                              └──────────────┬────────────────────┘
                                                              │
               ◄──────────────────────────────────────────────┘
               │   sealed, encrypted RESULT sent back
               ▼
┌─────────────────────────────────┐
│  BANK's cA2A runtime             │
│  STEP 11 — UNSEAL the result      │
│  INSIDE Bank's TEE                │
└──────────────┬────────────────────┘
               │
               ▼
     Bank Agent (OUTSIDE) receives the final answer
     (e.g. "claim approved" — not the raw hospital record)
```

**Where attestation happens and where it's protected:** attestation happens *inside* each TEE — the hardware chip (AMD/Intel, depending on platform) creates and cryptographically signs the report using a key that is burned into the chip at manufacture time and never leaves the chip. That signed report then travels over the ordinary network, in the open — it is **not** secret, and it doesn't need to be. It's protected by being *unforgeable* (nobody without that literal physical chip could have produced a validly-signed report), not by being hidden. The receiving side verifies the signature against the chip manufacturer's public certificate chain (e.g., AMD's Key Distribution Service). This is the same mechanism cMCP uses for its own single-sided attestation — cA2A just does it twice, once in each direction, before opening the sealed channel.

**Honest caveat — current status.** As of their own published alpha release notes (`agentrust-io/ca2a`, v0.1.0a1 / v0.2.0 on PyPI and GitHub), the library implements the policy engine, audit chain, and sealed-channel cryptography, but genuine **hardware cross-trust-domain attestation is explicitly listed as "under construction"** in their own limitations documentation. In other words: the governance/policy/crypto machinery is real and usable today; the full hardware-rooted mutual-attestation guarantee described above is the target architecture, not yet a shipped, verified feature. This mirrors the same real-vs-simulated distinction as the QEMU/bare-metal point in §2 — the design is sound, but the "proof" part is still being built out.

---

## 5. OWASP Agentic Top 10 vs. the Agent Governance Toolkit (AGT)

**OWASP Agentic Top 10** — a published checklist of the top risks specific to AI agents (not a tool, just a list), roughly:
1. Excessive agency/authority
2. Prompt injection
3. Insecure tool use
4. Data leakage
5. Supply-chain risk (compromised tools/models/dependencies)
6. Lack of human oversight
7. Poor identity/access boundaries between agents and resources
8. Insufficient logging/audit trail
9. Resource exhaustion / denial of service
10. Misaligned or deceptive agent behavior

It exists to answer: *"What should we be worried an agent system could do wrong?"* It's the checklist of threats, written in plain language, that any agent governance system should be designed to defend against — not specific to Opaque or any vendor.

**Agent Governance Toolkit (AGT)** — an open-source tool (built by Opaque's Chief Platform Officer) that actually *runs checks* against a live agent system and maps its findings directly onto the OWASP Agentic Top 10 categories above. Where OWASP's list is the "exam syllabus," AGT is the "exam" — it inspects a real, running agent deployment and tells you, category by category, which of those ten risks are and aren't mitigated.

**How they're used together:**
```
 OWASP Agentic Top 10          AGT
 ----------------------        ---------------------------------
 "Here are the 10 things       "Let me scan your actual agent
  that can go wrong with        system and tell you, for each
  an agent system"              of those 10 things, whether
                                you're exposed or covered"
```
In short: OWASP defines *what* to defend against; AGT is the tool that *checks* whether a given deployment (like the confidential-agent architecture described in §3–4) actually defends against each item on that list, rather than leaving it as an unverified claim.

---

## 6. TRACE — the portable attestation proof, in simple language

**What TRACE is.** TRACE ("Trust, Runtime Attestation and Compliance Evidence") is an open spec — built by OPAQUE with AMD, Intel, Microsoft and TII, now handed over to the Linux Foundation to govern — for producing one standard, portable proof of "this is what actually ran, on this hardware, under this policy." It's the proof format that sits underneath cMCP and cA2A's attestation steps.

**Is the proof a "string"?** Yes, basically. It's just a plain text file (JSON) — a signed note. There's nothing hidden-looking about it; it's just text with a cryptographic signature attached. You could copy it, paste it into an email, send it anywhere — it doesn't need to be kept secret to be trusted. It's protected the same way a signed cheque is: anyone can read it, but only the real hardware chip could have signed it that way.

**Creating it.** When the attestation happens, the system builds a record binding together: what model/code ran, what hardware it ran on, which policy was enforced, the data classification, and build provenance — then signs it with a key that only exists for that moment. That signed JSON file **is** the portable proof. "Getting the attestation" basically means "getting handed this one signed JSON file" — nothing fancier than that.

**Storing it.** Because it's just a signed text file, it's easy to save, download, or move anywhere. The matching public key (used to check the signature later) is saved separately. The private signing key is thrown away right after signing — it only ever existed for that one moment.

**Can you still get/check the proof after the VM is stopped?**
- **Checking an old proof that was already made before the VM stopped** → Yes. Once signed, it's a frozen snapshot — like a photo taken of a building before it was torn down. The photo (the file) survives even though the building (the VM) doesn't. You can still verify it was genuinely signed by that chip, anytime, anywhere, offline.
- **Creating a brand-new proof from a VM that's currently stopped** → No. A fresh proof needs the hardware chip actually running right now to sign it. No running chip, no new proof. The old one stays valid as history; a new one has to wait until the machine is running again.

**"Destroying" it — the honest gap.** TRACE doesn't define a step that deletes or shreds the proof. Instead, a proof just stops being accepted as current:
- **Expiry** — every record carries a freshness window (the reference default is 24 hours). Past that window, it's still a valid historical record, but a verifier is supposed to stop treating it as proof of the *present* state.
- **Revocation** — if the signing key itself is later revoked, proofs signed by it become untrusted going forward too — but this needs a separate revocation check; the signature alone can't tell you a key was revoked afterward.

So the real lifecycle is: **create (sign a JSON file) → store (keep that file, it's portable) → go stale/get revoked (never literally deleted, it just stops being trusted as "current").**
