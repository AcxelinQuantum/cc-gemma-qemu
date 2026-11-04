# Phase 7: Confidential Gemma on an Azure Confidential VM (real AMD hardware)

This folder holds everything that runs **Confidential Gemma** on real AMD SEV-SNP hardware in Azure:
the Go backend, the attestation flow, the TPM key sealing, the Certifier fix needed for Azure's vTPM,
the certificates, and the exact llama.cpp build that serves the model.

Earlier phases (`phase1` to `phase6`) built and tested the stack locally and under QEMU. **Phase 7 is
the move to a real confidential VM in the cloud.**

| | |
| --- | --- |
| **VM** | `confidential-gemma-vm`, Azure Standard DC4as v5 (4 vCPU, 16 GiB), East US |
| **Hardware protection** | AMD SEV-SNP: the CPU encrypts the VM's memory |
| **Model** | Gemma 2B, served by llama.cpp's `llama-server` |
| **Trust path** | AMD hardware report + self-hosted Certifier Framework + vTPM (no Azure Key Vault) |
| **Frontend** | `../../frontend/azure-frontend` (Next.js) |

---

## The big picture

The model file is stored **encrypted** on disk. Its key is **sealed** inside the VM's virtual TPM chip.
The key is only released after the VM proves, with an AMD-signed report and our own Certifier check,
that it is a genuine, unmodified confidential VM. The model is then decrypted straight into **encrypted
RAM** and served only inside the VM.

```mermaid
flowchart TD
    A[User sends first chat] --> B[STEP 1: VM and API ready]
    B --> C[vTPM check: AMD SEV-SNP real hardware<br/>/dev/tpmrm0]
    C --> D[STEP 2: Certifier Framework runs<br/>reads PCR 23]
    D --> E[STEP 3: Certifier verifies proof<br/>'Proof verifies']
    E --> F[STEP 4: tpm2_unseal releases the key<br/>never written to disk]
    F --> G[openssl decrypts gemma.gguf.enc<br/>into /dev/shm encrypted RAM]
    G --> H[STEP 5: llama-server loads Gemma<br/>on 127.0.0.1:8127]
    H --> I[Answer returned to the user]
```

### What you see in the log

`journalctl -u gemma-api -f` shows each step as it happens:

```text
 FIRST REQUEST — STARTING ATTESTATION
[ STEP 1 ] VM booted — API ready ✅
[ vTPM  ] SEV-SNP: REAL HARDWARE ✅            /dev/tpmrm0 (Azure vTPM)
           ReadNvPublic FAILED (NV locked)  → loaded ek_cert.der  → tpm2_support.cc patch: warning only
[ STEP 2 ] Certifier Framework running...      PCR 23: 0x000…000   first_pass succeeded ✅
[ STEP 3 ] Certifier verified proof            ValidateTpmEvidence: Proof verifies ✅
[ STEP 4 ] Unsealing key from TPM chip...      tpm2_unseal -c sealed.ctx -p pcr:sha256:23
           Key unsealed from TPM ✅ (never on disk)
           openssl dec gemma.gguf.enc → /dev/shm/gemma/gemma.gguf   Gemma decrypted into RAM ✅
[ STEP 5 ] llama-server loading from RAM...    llama-server ready ✅   Listening on 127.0.0.1:8127
 ATTESTATION FLOW COMPLETE ✅
[ TOKENS ] prompt=10  generated=15  total=25
```

The full secure startup takes about 20 to 40 seconds. Most of that is decrypting the 1.6 GB model.

---

## Folder map

```text
phase7-azure-real-hardware/
├── backend/            Go backend: startup flow, attestation, login, chat API
├── attestation/        Certifier attestation script
├── tpm/                Script that seals the model key into the vTPM
├── systemd/            Service file that runs the backend
├── certifier-patch/    Our fix to the Certifier Framework for Azure's vTPM
├── ek-cert/            EK and root certificates used by Certifier on Azure
├── llama-server/       Exact llama.cpp version, how to rebuild it, model fingerprint
└── .gitignore          Keeps keys, sealed objects, models and user data out of git
```

---

## `backend/`: the Go backend

Plain Go `net/http`. It runs on the VM as the systemd service **`gemma-api`** and listens on
**`localhost:8080`**.

| File | What it does |
| --- | --- |
| `main.go` | The heart of the system: the secure startup flow (steps 1 to 5), the chat handler, the HTTP routes, and the calls to llama-server |
| `auth.go` | Accounts, password hashing, login sessions, session expiry and account blocking |
| `go.mod` | Go module definition and dependencies |
| `go.sum` | Checksums that pin every dependency to an exact version |

### How `main.go` works

**Secure startup (`ensureGemmaReady`)** runs once, on the **first chat request** after the service
starts. It sets a ready flag so later requests skip straight to answering. Its steps:

1. **Hardware check.** Confirms the VM is real AMD SEV-SNP hardware through the Azure vTPM at `/dev/tpmrm0`.
2. **Certifier proof.** Runs `attestation/run_attestation.sh` and reads PCR 23.
3. **Proof verified.** Waits for Certifier's `ValidateTpmEvidence: Proof verifies`.
4. **Key release and decrypt.** Runs `tpm2_unseal -c sealed.ctx -p pcr:sha256:23` and pipes the key
   straight into `openssl dec`, which writes the decrypted model to `/dev/shm/gemma/gemma.gguf`.
   `/dev/shm` lives in RAM, which SEV-SNP encrypts. The key never touches the disk.
5. **Model serving.** Starts `llama-server` (path set at the top of `main.go`):
   `/home/azureuser/llama.cpp/build/bin/llama-server -m /dev/shm/gemma/gemma.gguf --host 127.0.0.1 --port 8127`,
   then polls `http://127.0.0.1:8127/health` until it is ready.

It tracks progress in a counter from 1 to 5, which the frontend shows live as the attestation steps.

**Answering a chat.** The chat handler forwards the conversation to llama-server's
OpenAI-compatible endpoint, `http://127.0.0.1:8127/v1/chat/completions`, and returns the reply.
llama-server listens only on `127.0.0.1`, so nothing outside the VM can reach the model directly.

**Per-session re-attestation.** The first chat of every new login session re-runs the attestation
check (about 5 to 8 seconds, no model reload), so each login gets its own fresh proof.

**Logging.** The log records steps, session IDs and token counts (`[ TOKENS ] prompt=… generated=…`). It currently also prints the reply text in a `Result:` line; removing that line is a planned fix (see Known limits).

### API routes

| Route | Login needed | Purpose |
| --- | --- | --- |
| `POST /api/register` | No | Create an account (username at least 3 characters, password at least 8) |
| `POST /api/login` | No | Log in; returns a session token |
| `POST /api/logout` | Yes | End the session |
| `POST /api/chat` | Yes | Send a message to Gemma (protected by `authMiddleware`) |
| `GET /api/progress` | No | Secure-startup progress, step 1 to 5, for the live steps on screen |
| `GET /api/attestation` | No | Hardware report fields shown in the Trust Center |

### How `auth.go` works

- **Self sign-up.** Passwords are stored as **bcrypt** hashes in `/home/azureuser/cg_users.json`
  (kept out of git).
- **Slow failures.** A failed login waits 400 ms, to slow down password guessing.
- **Sessions.** Random tokens held in server memory. A session ends after **15 minutes idle** or
  **8 hours** in total. An expired session gets `401` with a reason, and the frontend asks the user to
  log in again.
- **Blocking.** `blockUser(username)` marks an account blocked, so `authMiddleware` refuses it.

### Build and run

```bash
cd backend
go build -o gemma-api .
sudo systemctl restart gemma-api
journalctl -u gemma-api -f        # watch the startup and attestation log
```

The Go files use **tabs** for indentation; keep tabs when editing.

---

## `attestation/`: proving the VM is genuine

| File | What it does |
| --- | --- |
| `run_attestation.sh` | Runs the self-hosted **Certifier Framework** attestation flow on the real vTPM and prints `Proof verifies` when the evidence matches policy |

### The two checks behind it

**1. The AMD hardware report.** On Azure, the SEV-SNP report is read through the vTPM:

| Detail | Value |
| --- | --- |
| vTPM NV index | `0x01400001` (Azure's HCL report) |
| SNP report inside it | offset 32, length 1184 bytes |
| Useful fields | launch measurement at `0x90`, TCB at `0x180`, chip ID at `0x1A0` |
| Signed by | this exact AMD chip; chain ARK → ASK → VCEK from `https://kdsintf.amd.com/vcek/v1/Milan/cert_chain` |

```bash
sudo tpm2_nvread -C o 0x01400001 -o /tmp/hcl.bin           # read the report
snpguest verify attestation ./certs ./report.bin           # prints: VEK signed the Attestation Report!
```

**2. The Certifier proof.** `run_attestation.sh` drives Certifier's TPM sample app
(`tpm_example_app.exe`) on `/dev/tpmrm0`: it gets certified, checks the evidence against the policy,
and reports `Proof verifies`. No outside vendor sits in this trust path.

---

## `tpm/`: sealing the model key

| File | What it does |
| --- | --- |
| `seal_key.sh` | One-time setup: seals the Gemma model key into the vTPM so that only this VM's TPM can release it |

**How it is used.** The key is passed in through the `GEMMA_KEY` environment variable, never written
in the script. The script creates a TPM primary key, builds a policy tied to **PCR 23**, seals the key
under that policy, and stores the sealed objects in `/home/azureuser/tpm_sealed/`:

```bash
GEMMA_KEY='<the model key>' ./seal_key.sh
```

**At every startup** the backend releases it with:

```bash
tpm2_unseal -c sealed.ctx -p pcr:sha256:23 | openssl dec … > /dev/shm/gemma/gemma.gguf
```

The sealed objects (`sealed.ctx` and similar) only work inside this VM's TPM, and they are excluded
from git by `.gitignore`.

---

## `systemd/`: running the backend as a service

| File | What it does |
| --- | --- |
| `gemma-api.service` | Starts the Go backend at boot as `gemma-api` and sends its output to the system journal |

```bash
sudo systemctl status gemma-api       # is it running?
sudo systemctl restart gemma-api      # after rebuilding the backend
journalctl -u gemma-api -f            # live log
```

To install it on a new VM, copy it to `/etc/systemd/system/`, then run
`sudo systemctl daemon-reload && sudo systemctl enable --now gemma-api`.

---

## `certifier-patch/`: making Certifier work on Azure's vTPM

**The problem.** Certifier normally reads the TPM's endorsement (EK) certificate from the TPM's NV
memory. Azure's vTPM **locks that NV area** (`ReadNvPublic FAILED (NV locked)`), so unmodified
Certifier stops there.

**The fix.** A small change to Certifier's `src/tpm2/tpm2_support.cc` turns that failure into a
**warning** and continues, using our own EK certificate (see `ek-cert/`) instead.

| File | What it is |
| --- | --- |
| `tpm2_support-azure.patch` | Just our change, as a patch (19 lines) |
| `tpm2_support.cc` | The complete patched file, for reference |
| `certifier-version.txt` | The exact Certifier commit and source the patch applies to |

**To apply it on a fresh Certifier copy:**

```bash
cd certifier
git checkout <commit from certifier-version.txt>
git apply /path/to/certifier-patch/tpm2_support-azure.patch
# then rebuild Certifier as usual
```

**Known limit.** With this workaround, the EK certificate is ours rather than issued by the TPM's
maker, so trust in the hardware rests on the AMD SEV-SNP report rather than on the EK chain.
Replacing it with Azure's own EK certificate chain is a future improvement.

---

## `ek-cert/`: certificates Certifier uses on Azure

| File | What it is |
| --- | --- |
| `ek_cert.der` | The EK certificate given to Certifier (public). Subject `Azure-vTPM-EK`, issued by `AzurevTPM-Root`, valid 28 Sep 2026 to 25 Sep 2036 |
| `root.der` | Our root certificate, `AzurevTPM-Root` (public, self-signed), which signed `ek_cert.der` |
| `ek_cert-details.txt` | Readable details and SHA-256 fingerprints of both certificates |
| `ek_cert-commands.txt` | How Certifier is run with these certificates on the real vTPM |

Both are **public certificates**. The root's private key is never stored in this repo.

```bash
openssl x509 -inform der -in ek_cert.der -noout -subject -issuer -dates    # inspect a certificate
```

---

## `llama-server/`: the model server and the model

The program itself is not stored here, because it is built from open-source llama.cpp. These files
let anyone rebuild exactly the same version and check the model.

| File | What it holds |
| --- | --- |
| `llama-server-version.txt` | Version **0.5.0-dev (build 11186)**, llama.cpp commit `d81aef19941e145d04f88fb180ea89a67d052ab5` from `github.com/ggerganov/llama.cpp`, and the lines in `main.go` that start it |
| `build-commands.txt` | How to rebuild that exact llama-server (llama.cpp is used unchanged, so no patch is needed) |
| `model-info.txt` | The model's **SHA-256 fingerprint** (`e0aee850…288a7787`) and size (1.6 GB), so you can check the right model is loaded. The model itself is never stored in git |

```bash
sudo sha256sum /dev/shm/gemma/gemma.gguf    # compare with model-info.txt while Gemma is loaded
```

---

## What is deliberately not in git

`.gitignore` keeps all of these on the VM only:

| Kept out | Why |
| --- | --- |
| `sealed.ctx`, `*.priv`, `*.pub`, `*.key`, `*.pem`, `*.bin` | Sealed TPM objects and keys |
| `gemma.gguf`, `*.enc` | The model, plain or encrypted (1.6 GB, and tied to our key) |
| `cg_users.json` | User accounts and password hashes |
| `.env*`, `*.log`, `*.bak*`, `gemma-api` (binary) | Environment secrets, logs, backups, build output |

---

## Rules this code follows

- **No Azure Key Vault.** Trust comes only from the self-hosted Certifier Framework and the vTPM.
- **No secrets in the frontend.**
- **No chat content in logs (goal).** Only the session ID and token counts should be logged; one `Result:` line still needs removing.

## Known limits

- **PCR 23 is left at all zeros.** Sealing to it works as a gate on the attestation flow, not as a live
  measurement of the running code. Planned upgrade: extend PCR 23 with software measurements before
  unsealing, then lock it.
- **The demo is served over plain HTTP.** The `LAYER 6 … mTLS` log line describes the intended setup,
  not the current one.
- **The EK certificate is ours** (see `certifier-patch/`), not issued by the TPM's maker.
- **Reply text is still logged.** `main.go` prints each reply in a `Result:` line. Delete that `fmt.Printf` so the log holds only session IDs and token counts.
