# Confidential Gemma: source code

This folder holds all the source code for **Confidential Gemma**, a private AI chat. The Gemma 2B model
runs inside an **AMD SEV-SNP confidential VM**, where the CPU encrypts the VM's memory. The model's key
is released only after the VM proves it is genuine, so nobody outside the VM, not even the cloud
operator, can read the prompts or the model.

The project was built in phases: first locally, then under QEMU, and finally (Phase 7) on a **real
confidential VM in Azure**. Each phase has its own folder, so you can follow how it was built.

---

## Folder layout

```text
submodule/
├── backend/
│   ├── phase1-local-setup/             Phase 1: local development environment
│   ├── phase2-stack-installation/      Phase 2: installing the software stack
│   ├── phase3-trust-chain/             Phase 3: building the chain of trust
│   ├── phase4-local-testing/           Phase 4: end-to-end testing on a local machine
│   ├── phase5-package-image/           Phase 5: packaging the VM image
│   ├── phase6-sevsnp-launch-config/    Phase 6: SEV-SNP launch configuration
│   ├── phase7-azure-real-hardware/     Phase 7: running on a real Azure confidential VM  ← current
│   ├── backend/                        Backend source from before Phase 7
│   └── tokenizer/                      Tokenizer files for the model
└── frontend/
    ├── app/, next.config.js, …         Frontend from before Phase 7
    └── azure-frontend/                 Frontend for the Azure deployment  ← current
```

**Which version is current?** The **Azure versions** are the latest working code:
`backend/phase7-azure-real-hardware/` and `frontend/azure-frontend/`. The top-level `backend/backend/`
and the files at the top of `frontend/` are the earlier versions, kept for history.

Each current folder has its own detailed README:

| Folder | README covers |
| --- | --- |
| `backend/phase7-azure-real-hardware/` | Every subfolder and file: backend code, attestation, TPM sealing, Certifier patch, certificates, llama-server |
| `frontend/azure-frontend/` | Every page, component, helper and configuration file of the web app |

---

## How the project grew, phase by phase

| Phase | Folder | What the phase was for |
| --- | --- | --- |
| 1 | `phase1-local-setup/` | Setting up a local development environment for the project |
| 2 | `phase2-stack-installation/` | Installing the software stack: the Certifier Framework, TPM tools, llama.cpp and the Go backend |
| 3 | `phase3-trust-chain/` | Building the chain of trust: attestation, and sealing the model key so only a trusted VM can release it |
| 4 | `phase4-local-testing/` | Testing the whole flow locally, with a software TPM in place of real hardware |
| 5 | `phase5-package-image/` | Packaging everything into a VM image |
| 6 | `phase6-sevsnp-launch-config/` | Configuring the VM to launch as an AMD SEV-SNP confidential guest (under QEMU) |
| **7** | **`phase7-azure-real-hardware/`** | **Running on a real AMD SEV-SNP confidential VM in Azure**, with Azure's virtual TPM |

Phases 1 to 6 are summarized from their folder names and the project history; each folder's own files
hold the exact details.

---

## What changed when we moved to Azure (Phase 7)

Before Azure, the TPM and the confidential hardware were emulated or configured locally. On Azure they
are real, which brought three changes:

| | Before Azure (phases 1 to 6) | On Azure (Phase 7) |
| --- | --- | --- |
| **Confidential hardware** | SEV-SNP launch configured under QEMU | Real AMD SEV-SNP hardware: Azure **Standard DC4as v5** VM |
| **TPM** | Software TPM simulator for local testing | Azure's **virtual TPM** at `/dev/tpmrm0` |
| **TPM endorsement (EK) certificate** | Read from the TPM | Azure **locks** that TPM area, so we supply our own EK certificate, and a small **patch to the Certifier Framework** treats the locked read as a warning |
| **Hardware proof** | Not available locally | A real **AMD-signed SEV-SNP report**, read from the vTPM and checkable against AMD's own certificates |
| **Model key** | Sealed in the simulated TPM | Sealed in Azure's vTPM to **PCR 23** |

The parts that make Azure work (the Certifier patch, our EK and root certificates, and the exact
llama.cpp build) are all saved in `phase7-azure-real-hardware/`.

---

## How the code works on Azure, end to end

### The parts

```mermaid
flowchart LR
    U[User's browser] --> F[Frontend<br/>azure-frontend, Next.js]
    F -- "/api/* rewrite" --> B[Backend<br/>Go, gemma-api, port 8080]
    B -- attestation --> C[Certifier Framework<br/>+ Azure vTPM + AMD report]
    B -- key release --> T[vTPM<br/>sealed key, PCR 23]
    B -- chat --> L[llama-server<br/>127.0.0.1:8127]
    L --> M[Gemma 2B<br/>decrypted in encrypted RAM]
```

| Part | Where the code is | Role |
| --- | --- | --- |
| Frontend | `frontend/azure-frontend/` | Login, chat with live attestation steps, Trust Center |
| Backend | `backend/phase7-azure-real-hardware/backend/` | Login and sessions, the secure startup, the chat API |
| Attestation | `backend/phase7-azure-real-hardware/attestation/` | Proves the VM is genuine (Certifier + AMD report) |
| Key sealing | `backend/phase7-azure-real-hardware/tpm/` | Seals the model key into the vTPM |
| Model server | `backend/phase7-azure-real-hardware/llama-server/` | Records which llama.cpp build serves Gemma |
| Service | `backend/phase7-azure-real-hardware/systemd/` | Runs the backend at boot |

### What happens when a user chats

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant T as vTPM and Certifier
    participant L as llama-server
    U->>F: Log in
    F->>B: /api/login
    B-->>F: Session token
    U->>F: First message
    F->>B: /api/chat (with token)
    Note over B: First request after start:<br/>run the secure startup
    B->>T: Check AMD SEV-SNP hardware
    B->>T: Certifier proof: "Proof verifies"
    B->>T: tpm2_unseal (PCR 23): release model key
    Note over B: Decrypt model into /dev/shm (encrypted RAM)
    B->>L: Start llama-server, wait until ready
    B->>L: Send the conversation
    L-->>B: Gemma's reply
    B-->>F: Reply
    F-->>U: Show reply and green attestation steps
```

**Step by step:**

1. **Log in.** The user signs up or logs in on the frontend. The backend (`auth.go`) checks the
   password against a bcrypt hash and returns a session token. Sessions end after 15 minutes idle or
   8 hours in total.
2. **First message after a start.** The backend (`main.go`) runs the **secure startup** once:
   1. confirms the VM is real AMD SEV-SNP hardware through the vTPM
   2. runs the Certifier attestation (`run_attestation.sh`) until it reports **"Proof verifies"**
   3. asks the vTPM to release the model key, which only works under the PCR 23 rule
   4. decrypts the model straight into `/dev/shm`, which lives in encrypted RAM; the key never touches the disk
   5. starts `llama-server` on `127.0.0.1:8127`, reachable only from inside the VM
3. **While that runs,** the frontend polls `/api/progress` every 700 ms and turns each attestation step
   green on screen.
4. **Answering.** The backend sends the conversation to llama-server and returns Gemma's reply.
5. **Every new login** repeats the attestation check (5 to 8 seconds, no model reload), so each
   session gets its own fresh proof.
6. **Anyone can verify.** The frontend's **Trust Center** shows the AMD-signed report, the chip ID and
   the certificate chain, with the command to verify them yourself.

---

## Where to start reading the code

1. `backend/phase7-azure-real-hardware/README.md`: the overview of the Azure backend
2. `backend/phase7-azure-real-hardware/backend/main.go`: the secure startup and the chat API
3. `backend/phase7-azure-real-hardware/backend/auth.go`: login and sessions
4. `backend/phase7-azure-real-hardware/attestation/run_attestation.sh`: how the VM proves itself
5. `backend/phase7-azure-real-hardware/certifier-patch/`: why Certifier needed a fix on Azure
6. `frontend/azure-frontend/README.md`, then `app/page.tsx` and `app/trust/page.tsx`: the user side

---

## Quick reference

| I want to… | Go to |
| --- | --- |
| Understand or change the backend | `backend/phase7-azure-real-hardware/backend/` |
| See how attestation works | `backend/phase7-azure-real-hardware/attestation/` |
| See how the model key is sealed | `backend/phase7-azure-real-hardware/tpm/` |
| Rebuild Certifier for Azure | `backend/phase7-azure-real-hardware/certifier-patch/` |
| Rebuild the exact llama-server | `backend/phase7-azure-real-hardware/llama-server/` |
| Change the web app | `frontend/azure-frontend/` |
| See how the earlier phases were done | `backend/phase1-…` to `backend/phase6-…` |

---

## What is never stored in git

Keys, sealed TPM objects (`sealed.ctx`), the model (plain or encrypted), the user database
(`cg_users.json`), environment files and build output stay on the VM only. Each current folder's
`.gitignore` enforces this.
