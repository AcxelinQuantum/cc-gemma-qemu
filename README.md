<div align="center">

# 🔒 Confidential Gemma

**A private AI chat where the model, the prompts and the answers stay encrypted — even while running.**

Gemma 2B runs inside an **AMD SEV-SNP confidential VM**: the CPU encrypts the VM's memory, the model is
stored encrypted, and its key is released only after the VM cryptographically proves it is genuine and
unmodified. Nobody outside the VM — not the host, not the cloud operator, not another tenant — can read
what runs inside. And anyone can verify that proof for themselves.

![status](https://img.shields.io/badge/status-live_on_Azure-brightgreen)
![hardware](https://img.shields.io/badge/hardware-AMD_SEV--SNP-red)
![cloud](https://img.shields.io/badge/cloud-Azure_DC4as_v5-blue)
![model](https://img.shields.io/badge/model-Gemma_2B-orange)
![attestation](https://img.shields.io/badge/attestation-Certifier_Framework-purple)

</div>

---

## Table of contents

- [What this is](#what-this-is)
- [Why it matters](#why-it-matters)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Architecture](#architecture)
- [Request lifecycle](#request-lifecycle)
- [Trust boundary](#trust-boundary)
- [Security model](#security-model)
- [Data protection at a glance](#data-protection-at-a-glance)
- [The journey: QEMU to Azure](#the-journey-qemu-to-azure)
- [Getting started](#getting-started)
- [Where to read next](#where-to-read-next)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)

---

## What this is

Confidential Gemma is a full, working **confidential-computing application**: a chat UI, an API, an
attestation pipeline, and a model server, all running inside one hardware-encrypted VM. It started life
on QEMU (hence the repo name `cc-gemma-qemu`) and is now deployed on a **real Azure confidential VM**.

| | |
| --- | --- |
| **Status** | Live on Azure AMD SEV-SNP hardware (demo served over plain HTTP) |
| **VM** | `confidential-gemma-vm` — Azure Standard **DC4as v5** (4 vCPU, 16 GiB), East US |
| **Model** | **Gemma 2B**, served by llama.cpp `llama-server` (v0.5.0-dev, build 11186) |
| **Trust path** | AMD SEV-SNP report **+** self-hosted **Certifier Framework** **+** virtual TPM — *no Azure Key Vault* |
| **Current code** | `submodule/backend/phase7-azure-real-hardware/` and `submodule/frontend/azure-frontend/` |

---

## Why it matters

Standard cloud encryption protects data **at rest** (on disk) and **in transit** (on the network), but
not **in use** — while the CPU is actually processing it. That gap is where real breaches happen:
attackers scrape secrets straight out of memory because everything else is already encrypted.

Confidential computing closes that gap. With AMD SEV-SNP, the CPU keeps the VM's memory encrypted the
whole time it runs, and produces a hardware-signed proof that the VM is genuine. This project turns that
capability into a usable product: a private LLM whose weights and whose users' prompts are never exposed
in cleartext outside the enclave.

---

## Technology stack

| Layer | Technology | Role |
| --- | --- | --- |
| Confidential hardware | **AMD SEV-SNP** (EPYC, via Azure DC-series) | Encrypts VM memory; produces the attestation report |
| Virtual TPM | **Azure vTPM** (`/dev/tpmrm0`) | Seals the model key; exposes the SEV-SNP report |
| Attestation | **Certifier Framework** (self-hosted) | Verifies the hardware evidence against policy |
| Backend | **Go** (`net/http`) | Secure startup, login, sessions, chat API |
| Model server | **llama.cpp** `llama-server` | Serves Gemma 2B over a local OpenAI-compatible API |
| Frontend | **Next.js 14** (React, TypeScript) | Chat UI, live attestation, Trust Center |
| Crypto tooling | **tpm2-tools**, **OpenSSL**, **snpguest** | Seal/unseal, encrypt/decrypt, verify the AMD report |
| Service management | **systemd** | Runs the backend at boot, captures logs |

---

## Repository layout

```text
cc-gemma-qemu/
├── README.md                     ← this file
│
├── .claude/                      Claude skills and settings used while building the project
│
├── artifacts/                    Design docs, cost reports, the demo prototype
│   ├── 1-buildingVM-plan.md          Build plan
│   ├── 2-DeliveryTimeline-VM.md      Delivery timeline
│   ├── azure-setup-AMDepychardware.md   Azure AMD EPYC confidential-VM setup
│   ├── azure-plan-pack (1).md        Azure plan pack
│   ├── azure-handover-admin (2).md   Admin handover
│   ├── azure-servicesHARDWRAE-cost.md   Hardware/service costs
│   ├── cost-comparison-azure-aws.md  Azure vs AWS pricing
│   ├── docker-use-poc.md             Docker app-platform proof of concept
│   ├── updated-architecture.md       Current architecture notes
│   ├── .qcow2-file-functions.md      qcow2 disk-image tooling (QEMU phase)
│   ├── IMP REPORTS/
│   │   ├── Confidential_VM_Cost_and_Outside_Data.pdf
│   │   └── Any_App_from_One_Docker_Image.pdf
│   └── prototype/
│       ├── confidential-gemma-prototype (8).html   Clickable platform simulation
│       └── Confidential_VM_demo_walkthrough.pdf    Presenter walkthrough
│
├── submodule/                    All source code
│   ├── backend/
│   │   ├── phase1-local-setup/ … phase6-sevsnp-launch-config/   Build history (local → QEMU)
│   │   ├── phase7-azure-real-hardware/   ← CURRENT backend (Azure)
│   │   ├── backend/                  Pre-Azure backend source
│   │   └── tokenizer/                Model tokenizer files
│   ├── frontend/
│   │   ├── azure-frontend/           ← CURRENT web app (Azure)
│   │   └── app/, next.config.js, …   Pre-Azure frontend source
│   └── model-running/            Scripts that bring the whole stack up on the VM
│
├── Dockerfile                    ⚠️ QEMU simulator stage — NOT used on Azure
├── docker-compose.yml            ⚠️ QEMU simulator stage — NOT used on Azure
└── startup-docker.sh             ⚠️ QEMU simulator stage — NOT used on Azure
```

> **Where's the live code?** `submodule/backend/phase7-azure-real-hardware/` and
> `submodule/frontend/azure-frontend/`. Both have their own detailed READMEs. Earlier `phase*` folders
> are kept for history.

> **Docker files are legacy.** `Dockerfile`, `docker-compose.yml` and `startup-docker.sh` were written
> during the **QEMU simulator stage** to run the stack in a container locally. The Azure deployment runs
> **directly on the confidential VM** via the `model-running/` scripts, not through these files.

### What each top-level area is for

| Area | Think of it as | Contents |
| --- | --- | --- |
| `.claude/` | **How it was built** | Claude skills (reusable instructions) used to produce the reports, prototype and docs in a consistent style. Instructions only — no secrets, no keys. |
| `artifacts/` | **The thinking** | Plans, cost analyses, architecture notes, the key PDF reports, and a fully clickable demo of the planned platform. |
| `submodule/` | **The running system** | The backend, frontend and startup scripts that actually run on the VM. |

---

## Architecture

```mermaid
flowchart LR
    U["User browser"] --> F["Frontend<br/>Next.js · azure-frontend"]
    F -- "/api/* rewrite" --> B["Backend<br/>Go · gemma-api :8080"]
    B -- "1 attest" --> C["Certifier Framework<br/>+ AMD SEV-SNP report"]
    B -- "2 unseal (PCR 23)" --> T["Azure vTPM<br/>/dev/tpmrm0"]
    B -- "3 decrypt to RAM" --> M["gemma.gguf in /dev/shm<br/>(encrypted memory)"]
    B -- "4 chat" --> L["llama-server<br/>127.0.0.1:8127"]
    L --> M
    L --> B --> F --> U
```

Key design decisions:

- **The browser only ever talks to the frontend.** Every `/api/*` call is rewritten to the Go backend,
  so the browser never needs the backend's address or any secret.
- **The model is never reachable from outside.** `llama-server` binds to `127.0.0.1` only; the backend
  is the single caller.
- **Trust is self-hosted.** Attestation runs on the VM's own Certifier Framework and vTPM — there is no
  Azure Key Vault and no third-party key service in the trust path.
- **Secrets live only in RAM.** The model key is unsealed and piped straight into decryption; the
  cleartext model exists only in `/dev/shm`, which SEV-SNP keeps encrypted.

---

## Request lifecycle

What happens the first time a user sends a message after the service starts:

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend
    participant B as Backend (Go)
    participant T as vTPM + Certifier
    participant L as llama-server

    U->>F: Log in
    F->>B: POST /api/login
    B-->>F: Session token (15m idle / 8h max)
    U->>F: First message
    F->>B: POST /api/chat (Bearer token)
    Note over B: gemmaReady == false, run secure startup
    B->>T: Verify AMD SEV-SNP hardware (/dev/tpmrm0)
    B->>T: Certifier proof, "Proof verifies"
    B->>T: tpm2_unseal -c sealed.ctx -p pcr:sha256:23
    Note over B: Key piped into openssl, writes /dev/shm/gemma/gemma.gguf
    B->>L: Start llama-server, poll /health until ready
    F->>B: GET /api/progress (every 700 ms)
    B-->>F: Step 1..5, UI turns each step green
    B->>L: POST /v1/chat/completions
    L-->>B: Gemma reply
    B-->>F: Reply
    F-->>U: Answer + verified attestation steps
```

Subsequent messages skip the startup and answer directly. **Every new login** re-runs attestation
(about 5 to 8 s, no model reload), so each session gets a fresh proof.

> Cold start takes about 20 to 40 s, dominated by decrypting the 1.6 GB model into RAM.

### API surface

| Method & path | Auth | Purpose |
| --- | --- | --- |
| `POST /api/register` | — | Create an account (username at least 3, password at least 8) |
| `POST /api/login` | — | Authenticate; returns a session token |
| `POST /api/logout` | yes | End the session |
| `POST /api/chat` | yes | Send a message to Gemma |
| `GET /api/progress` | — | Secure-startup progress (steps 1 to 5) for the live UI |
| `GET /api/attestation` | — | AMD report fields for the Trust Center |

---

## Trust boundary

```mermaid
flowchart TB
    subgraph OUT["Outside the trust boundary (untrusted)"]
        OP["Cloud operator / host OS / hypervisor"]
        NET["Network"]
        OTHER["Other tenants"]
    end
    subgraph VM["Confidential VM, AMD SEV-SNP (trusted, memory encrypted)"]
        BK["Go backend"]
        LL["llama-server + Gemma (encrypted RAM)"]
        TP["vTPM: sealed model key (PCR 23)"]
        CF["Certifier Framework"]
    end
    OP -. "cannot read memory" .-x VM
    OTHER -. "isolated" .-x VM
    NET --> BK
```

**Inside** the boundary (trusted): the model, the key once unsealed, the backend and the attestation
logic — all in CPU-encrypted memory. **Outside** (untrusted): the host OS, the hypervisor, the cloud
operator and other tenants. SEV-SNP guarantees they cannot read the VM's memory, and attestation proves
to a remote user that the VM really is a genuine, unmodified enclave before any secret is released.

---

## Security model

| Control | Mechanism | Protects against |
| --- | --- | --- |
| **Memory encryption** | AMD SEV-SNP encrypts VM RAM in hardware | Host/operator reading data or model weights in use |
| **Remote attestation** | AMD-signed SEV-SNP report + Certifier proof, checked **before** any key release | Running on fake/tampered hardware; silent code changes |
| **Sealed key** | Model key sealed in the vTPM to **PCR 23**, unsealed only in-enclave, never on disk | Key theft from disk, snapshots or backups |
| **Self-hosted trust** | Certifier Framework + vTPM on the VM, no external KMS | Depending on (or trusting) a third-party key service |
| **Model isolation** | `llama-server` bound to `127.0.0.1:8127` | Direct access to the model from outside |
| **AuthN/sessions** | bcrypt password hashes; in-memory tokens; 15 m idle / 8 h cap; login throttling; account blocking | Credential stuffing, stale sessions |
| **Secret hygiene** | `.gitignore` keeps keys, sealed objects, the model and the user DB out of git | Secret leakage through source control |
| **Verifiability** | Trust Center exposes the report, chip ID and AMD cert chain + `snpguest` command | "Trust us", users check the hardware themselves |

---

## Data protection at a glance

| State | Where | How it's protected |
| --- | --- | --- |
| **At rest** | `gemma.gguf.enc` on disk | Encrypted; key sealed in the vTPM, never stored beside it |
| **In use** | `/dev/shm/gemma/gemma.gguf` (RAM) | AMD SEV-SNP keeps RAM encrypted; readable only inside the enclave |
| **The key** | vTPM, PCR 23 | Released only after attestation; piped straight into decryption, never written to disk |
| **In transit (internal)** | Backend to llama-server | Loopback only (`127.0.0.1`), never leaves the VM |
| **In transit (external)** | Browser to frontend | HTTP today (demo); HTTPS + attested TLS planned |

---

## The journey: QEMU to Azure

The backend was built in seven phases. The first six established the stack and the trust chain locally
and under QEMU; **Phase 7 moved it onto real Azure confidential hardware.**

| Phase | Folder | Focus |
| --- | --- | --- |
| 1 | `phase1-local-setup` | Local development environment |
| 2 | `phase2-stack-installation` | Install the stack (Certifier, TPM tools, llama.cpp, Go backend) |
| 3 | `phase3-trust-chain` | Attestation + sealing the model key |
| 4 | `phase4-local-testing` | End-to-end test with a software TPM |
| 5 | `phase5-package-image` | Package the VM image |
| 6 | `phase6-sevsnp-launch-config` | Configure the SEV-SNP guest (QEMU) |
| **7** | **`phase7-azure-real-hardware`** | **Run on a real Azure SEV-SNP VM with the Azure vTPM** |

What changed at Phase 7:

| Aspect | Phases 1 to 6 (local / QEMU) | Phase 7 (Azure) |
| --- | --- | --- |
| Hardware | SEV-SNP configured under QEMU | Real AMD SEV-SNP (Azure DC4as v5) |
| TPM | Software TPM simulator | Azure vTPM (`/dev/tpmrm0`) |
| EK certificate | Read from the TPM | Azure locks it, we supply our own EK cert + a small Certifier patch |
| Hardware proof | Not available | Real AMD-signed SEV-SNP report, verifiable against AMD's CA |

The Azure-specific pieces (Certifier patch, EK/root certs, exact llama.cpp build) live under
`phase7-azure-real-hardware/`.

---

## Getting started

The model, its key and the sealed TPM objects exist **only on the VM**, so the full system runs there.

```bash
# Bring the whole stack up on the VM, in order:
cd submodule/model-running
./startup.sh        # or run start-vm, decrypt-gemma, start-llama-server, start-go-api, start-frontend

# Rebuild the backend after a change:
cd submodule/backend/phase7-azure-real-hardware/backend
go build -o gemma-api . && sudo systemctl restart gemma-api

# Rebuild the frontend after a change:
cd submodule/frontend/azure-frontend
npm install && npm run build && npm start   # next.config.js rewrites are baked at build time

# Watch the secure startup + attestation live:
journalctl -u gemma-api -f
```

**Prerequisites** (already provisioned on the live VM): an Azure SEV-SNP VM with a vTPM, tpm2-tools,
OpenSSL, Go, Node.js, a built `llama-server`, and the Certifier Framework.

---

## Where to read next

1. **`submodule/README.md`** — source layout and phase history
2. **`submodule/backend/phase7-azure-real-hardware/README.md`** — the Azure backend in depth
3. **`.../backend/main.go`** — the secure startup and chat handler
4. **`.../backend/auth.go`** — login, sessions, blocking
5. **`.../attestation/run_attestation.sh`** — how the VM proves itself
6. **`.../certifier-patch/`** — why Certifier needed an Azure fix
7. **`submodule/frontend/azure-frontend/README.md`** — the web app
8. **`artifacts/updated-architecture.md`** and **`artifacts/IMP REPORTS/`** — design and cost analysis

---

## Troubleshooting

| Symptom | Likely cause | What to check |
| --- | --- | --- |
| Model fingerprint / `/dev/shm/gemma` empty | Gemma not loaded yet | Send one chat message; the first request runs the startup |
| Chat hangs ~30 s on first message | Cold start decrypting the model | Normal; the frontend waits up to 180 s |
| `Proof verifies` never appears | Attestation failing | `journalctl -u gemma-api -f`; check `run_attestation.sh` and the vTPM |
| `ReadNvPublic FAILED (NV locked)` | Azure locks the EK NV area | Expected, the Certifier patch treats it as a warning and uses our EK cert |
| Frontend can't reach the API | Rewrites not rebuilt | Re-run `npm run build` after editing `next.config.js` |
| Login works but chat 401s | Session expired (15 m idle / 8 h) | Log in again; the first message re-attests |

---

## Roadmap

- **Docker app platform** — run *any* app from a Docker image with the same guarantees as Gemma: its
  secrets sealed with their own TPM key, decrypted into encrypted RAM, in a locked-down container.
  *(See `artifacts/IMP REPORTS/Any_App_from_One_Docker_Image.pdf`, `artifacts/docker-use-poc.md`.)*
- **Per-customer access & admin console** — an admin console (reachable only from inside the VM) deploys
  apps and grants each customer access to only their own; apps are sealed off from one another.
- **HTTPS + attested TLS** — terminate TLS inside the VM and bind the attestation to the TLS certificate,
  so a user knows the proof came from the exact VM they're talking to.
- **PCR 23 measured boot** — extend PCR 23 with real software measurements before unsealing, then lock
  it, so the sealed key measures the running code rather than acting only as a gate.
- **Five-layer insider defense** — auto-lockout, tamper log, intruder blocker, locked read-only model,
  self-healing watchdog. *(Walked through in the prototype.)*
- **Controlled outside-data access** — for apps needing external data (e.g. market data), one narrow,
  audited egress path via Azure inbound/outbound rules.
  *(See `artifacts/IMP REPORTS/Confidential_VM_Cost_and_Outside_Data.pdf`.)*
- **Packet analysis & second VM** — verify nothing leaves the VM unexpectedly; scale to a second
  confidential VM as the platform grows.

---

<div align="center">

**Built on AMD SEV-SNP · Azure Confidential Computing · Certifier Framework**

*Keys, sealed TPM objects, the model and the user database never leave the VM — enforced by `.gitignore`.*

</div>
