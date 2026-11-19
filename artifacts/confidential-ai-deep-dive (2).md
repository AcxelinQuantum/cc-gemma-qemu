# Confidential AI — Deep Dive Notes

Covers: egress control, the Kubernetes/Kata/QEMU/CoCo orchestration stack, the MCP gateway (cMCP), Confidential A2A (cA2A), and OWASP Agentic Top 10 vs. the Agent Governance Toolkit (AGT).

---

## 1. Egress control — two independent walls

Think of the VM like a locked room with one door in and one door out. Two separate guards check that door — one guard outside (Azure), one guard inside (Squid). Both guards must say yes, or nothing passes.

**Guard 1 — Azure NSG (Network Security Group).** This is a setting in the Azure portal, outside the VM. It's just a list of rules saying "allow this" or "block this." Each rule has a priority number, and Azure checks them in that order — lowest number first, first match wins.

| Priority | Direction | Port | Address | Action |
|---|---|---|---|---|
| 100 | Inbound | 22 (SSH) | your IP only | Allow |
| 110 | Inbound | 443 (HTTPS) | Any | Allow |
| 4000 | Outbound | Any | Any | **Deny** |
| 65001 | Outbound | Any | Any | Allow *(Azure's built-in default — always last)* |

- **Inbound 443 (HTTPS) — Allow:** this is the door that lets normal users reach the website to log in and chat. Without this rule open, nobody could even load the login page.
- **Inbound 22 (SSH) — Allow, but only from your own IP:** this is the admin door, for you to log in and manage the server. It's locked to your IP specifically so random people on the internet can't even try to knock on it.
- **Outbound — Deny (everything):** this blocks the VM from calling out to the internet on its own. Why that's useful: if the AI or the server ever got compromised, or just misbehaved, this stops it from silently sending your data out, "phoning home" to some other server, or downloading something it shouldn't. By default, nothing leaves.

Priority is just the order of checking — it has nothing to do with the port number. The outbound deny-all rule at priority 4000 gets checked before Azure's own built-in "allow everything" rule at 65001, so the deny wins. That's the trick: it turns a VM that could normally reach the whole internet into one that, by default, can't reach anywhere.

**Guard 2 — Squid, inside the VM.** Squid is a free, widely-used proxy tool. We run it inside the VM as the second guard. Every time the app wants to call out to some address on the internet, that request has to pass through Squid first. Squid keeps its own simple list of addresses it's allowed to forward to. If an address isn't on that list, Squid blocks it immediately — the request doesn't even get as far as the Azure rule above.

```
   App inside VM
        |
        v
   [ Squid checkpoint ]  <-- Guard 2: "is this address on MY allow-list?"
        |  (only allowed addresses get this far)
        v
   [ Azure NSG outbound rule ]  <-- Guard 1: "does a priority rule allow this?"
        |
        v
   Internet (only the specific allowed destination)
```

So why have both guards instead of just one? Azure's rule is a blunt on/off switch for the whole VM — useful, but it can't say "allow this one AI-provider address, nothing else." Squid is more precise — it works address-by-address. Together: Squid decides exactly *which* few addresses the app is allowed to reach, and Azure makes sure *nothing at all* gets out unless it's one of those. Whatever address you add to Squid's list should also be allowed through on the Azure side, or Squid's allow never gets the chance to matter.

In short: one door in for logins (443), one door in for admin (22, your IP only), and no door out by default — except for the small list of addresses Squid is told to trust. Everything else, in both directions, is blocked.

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

**Build order (once real bare metal is bought):** install QEMU directly on the bare-metal server first → install Kubernetes (k3s is the lightweight option) on that same machine → add Kata Containers so the pods you choose run in their own QEMU micro-VM instead of a normal container → add CoCo on top so each micro-VM gets real attestation and a real key release.

**The real-vs-simulated limitation.** Here's the catch today: QEMU on the Azure VM can already create child VMs. But real hardware attestation needs the CPU itself to sign the report, and that only works when QEMU talks directly to real SEV-SNP hardware. Inside an Azure VM, that hardware is already virtualized one layer down — there's no real chip underneath for a nested VM to get genuine attestation from. So today's setup is fine for testing the orchestration (scheduler, Kata wrapping, pod lifecycle) but the attestation it produces is simulated, not real. Once the same stack is installed directly on a bare-metal SEV-SNP server — no nesting — the attestation becomes real, with no software changes needed.

You don't need to reinstall QEMU differently later — it's the same QEMU, same Kubernetes, same Kata setup. Only the hardware underneath changes, from a nested cloud VM to real silicon, and that's what makes the attestation real instead of simulated.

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

Each app runs in its own separate micro-VM. If one app is compromised, it can't see into the other's. Each one also goes through its own simulated attestation and key release, independently.

---

## 3. The MCP gateway — inside or outside the TEE?

**Short answer:** the gateway runs *inside* the TEE. The AI agent runs *outside* it. "Confidential MCP" (cMCP) and "the MCP gateway" are the same thing — just two names for one component.

**Why it's safe for the agent to be outside:** the agent never touches sensitive data or tools directly. Every tool call has to go through the gateway — there's no other way in. Since only the gateway ever touches the sensitive stuff, only the gateway needs to be sealed in hardware. It doesn't matter if the agent itself is visible to the operator, because the agent never holds anything sensitive — just a request, and later, a filtered answer.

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

**The rules — Cedar policy.** The rules are written in Cedar, an open-source policy language originally built by AWS. It uses simple permit/forbid statements, like:
- "Forbid calling `salesforce.export_all`."
- "Permit reading a customer record only for the customer tied to this workflow."
- "Forbid sending anything tagged PII to an external tool."

| Decision | What happens |
|---|---|
| allow | call is forwarded to the tool, result returned normally |
| deny | call is blocked, returns HTTP 403 |
| redact | call proceeds, but sensitive fields are stripped from the result |

**Why hardware matters, not just the rules:** the policy file's hash gets baked into the attestation report. If anyone — even an admin — swaps the policy file, the hash changes, and the attestation shows the rules were tampered with. The decision engine itself also runs inside the TEE, so it can't be secretly changed by the OS or hypervisor. So three things are locked together: the rules (Cedar), the checkpoint (the gateway), and the hardware (TEE) that makes both tamper-proof.

---

## 4. Confidential A2A — the same mechanism, run twice

**What problem it solves:** cMCP handles one agent talking to tools/data it owns. Confidential A2A (cA2A) is for when two agents from *different organizations* — say, a bank and a hospital — need to talk directly. Neither trusts the other's systems, so one side's gateway alone isn't enough.

**Is it a different design?** No — checked by reading the actual `agentrust-io/ca2a` code, not guessed. cA2A uses the *same* building blocks as cMCP (TEE support, Cedar policy engine, audit log, sealed channel) — it just runs the same cMCP idea **in both directions at once**, instead of just one.

```
 cMCP (one direction):
   Agent ----request----> [ Gateway in TEE ] ----> Tool/data
                (only ONE side is sealed & verified)

 cA2A (two directions — same mechanism, run twice):
   Org A Agent <--mutual attestation--> [ Gateway A in TEE ] <--sealed channel--> [ Gateway B in TEE ] <--mutual attestation--> Org B Agent
                (BOTH sides attest each other; BOTH sides enforce policy on their own data)
```

Each side runs its own cMCP-style gateway inside its own TEE, enforcing its own rules on its own data. The two gateways check each other before any data moves, instead of one side just trusting the other.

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

**Where attestation happens and how it's protected:** it happens *inside* each TEE. The hardware chip signs the report using a key that's burned into the chip at the factory — that key never leaves the chip. The signed report then travels over the normal network, out in the open. It doesn't need to be secret — it's protected by being impossible to fake, not by being hidden. The other side checks the signature against the chip maker's public certificates (like AMD's). This is the same method cMCP uses for its one-way attestation — cA2A just does it twice, once each way, before opening the sealed channel.

**Honest caveat — current status.** Based on their own alpha release notes (`agentrust-io/ca2a`, v0.1.0a1 / v0.2.0), the policy engine, audit log, and encryption are real and working today. But true hardware attestation between two separate organizations is listed as **"under construction"** in their own docs. So the governance and crypto parts work now; the full hardware-proof part is still being built — the same real-vs-simulated gap as the QEMU/bare-metal point in §2.

---

## 5. OWASP Agentic Top 10 vs. the Agent Governance Toolkit (AGT)

**OWASP Agentic Top 10** is a published list of the top risks for AI agents. It's not a tool, just a checklist, roughly:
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

It answers: *"What could go wrong with an agent system?"* It's a plain list of threats that any agent governance system should defend against — not tied to any one vendor.

**Agent Governance Toolkit (AGT)** is an open-source tool, built by Opaque's Chief Platform Officer, that actually *checks* a live agent system against that same list. OWASP's list is the exam syllabus; AGT is the exam itself — it looks at a real, running system and tells you which of those ten risks are covered and which aren't.

**How they're used together:**
```
 OWASP Agentic Top 10          AGT
 ----------------------        ---------------------------------
 "Here are the 10 things       "Let me scan your actual agent
  that can go wrong with        system and tell you, for each
  an agent system"              of those 10 things, whether
                                you're exposed or covered"
```
In short: OWASP says *what* to defend against. AGT checks whether a real system *actually* defends against it, instead of just assuming it does.

---

## 6. TRACE — the portable attestation proof, in simple language

**What TRACE is.** TRACE ("Trust, Runtime Attestation and Compliance Evidence") is an open spec — built by OPAQUE with AMD, Intel, Microsoft and TII, now run by the Linux Foundation. It creates one standard, portable proof of "this is what ran, on this hardware, under this policy." It's the proof format underneath both cMCP's and cA2A's attestation steps.

**Is the proof a "string"?** Yes, basically. It's just a plain text file (JSON) with a signature on it. Nothing about it is hidden — you could copy it, email it, send it anywhere. It doesn't need to stay secret to be trusted. It works like a signed cheque: anyone can read it, but only the real hardware chip could have signed it.

**Creating it.** When attestation happens, the system builds a record with what ran, what hardware it ran on, which policy was enforced, and the data type — then signs it with a key that exists only for that moment. That signed file *is* the portable proof. Getting an attestation basically means getting handed this one signed file, nothing fancier.

**Storing it.** Since it's just a signed text file, it's easy to save or move anywhere. The matching public key, used to check it later, is saved separately. The private signing key is thrown away right after signing.

**Can you still get/check the proof after the VM is stopped?**
- **Checking an old proof made before the VM stopped → Yes.** Once signed, it's a frozen snapshot, like a photo of a building taken before it was torn down. The photo survives even after the building is gone. You can still check it was really signed by that chip, anytime, even offline.
- **Creating a brand-new proof from a VM that's stopped now → No.** A new proof needs the chip running right now to sign it. No running chip, no new proof. The old one stays valid as history; a new one has to wait until the machine runs again.

**"Destroying" it — the honest gap.** TRACE has no step that deletes the proof. It just stops being treated as current:
- **Expiry** — every record has a freshness window (24 hours by default in the reference version). After that, it's still a valid record of the past, but shouldn't be trusted as proof of right now.
- **Revocation** — if the signing key gets revoked later, proofs signed by it become untrusted too, but this needs a separate check; the signature alone can't show a key was revoked afterward.

So the real lifecycle is: **create (sign a file) → store (keep that file, it travels anywhere) → go stale or get revoked** — never actually deleted, it just stops being trusted as current.
