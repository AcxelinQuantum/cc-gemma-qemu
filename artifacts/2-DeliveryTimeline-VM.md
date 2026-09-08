# TIMELINE FOR BUILDING OUR OWN CONFIDENTAIL VM FULLY OPEN-SOURCED
- there are 8 phases I dividied into weeks of building so each week contains two phases that need to be completed
## Sprint Overview

| Sprint | Week | Phases Covered | Goal |
|--------|------|---------------|------|
| **Sprint 1** | Week 1 | Phase 1 + Phase 2 | Local VM running with full stack installed |
| **Sprint 2** | Week 2 | Phase 3 + Phase 4 | Trust chain wired and tested end to end |
| **Sprint 3** | Week 3 | Phase 5 + Phase 6 | Image packaged and SEV-SNP scripts ready |
| **Sprint 4** | Week 4 | Phase 7 + Phase 8 | Azure sized, deployed, verified, done |
## SPRINT 1 — Week 1
**Goal: Local VM running with complete stack installed**
**Phases: Phase 1 (Local Setup) + Phase 2 (Stack Installation)**

### Epic: EPIC-1 — Local Infrastructure + Stack

| Story | Title | Acceptance Criteria | Days |
|-------|-------|-------------------|------|
| S1-1 | Install QEMU + OVMF + cloud tools | `qemu-system-x86_64 --version` works | Day 1 |
| S1-2 | Create 20GB VM disk image | `confidential-gemma.qcow2` exists | Day 1 |
| S1-3 | Download Ubuntu 24.04 cloud image | Image downloaded, seed.img created | Day 1 |
| S1-4 | Boot VM locally with QEMU | SSH works on `localhost:2222` | Day 1 |
| S1-5 | Install build tools inside VM | gcc, cmake, go, python3, nodejs all working | Day 2 |
| S1-6 | Install and build Certifier Framework | `Proof verifies` + `Status: succeeded` | Day 2-3 |
| S1-7 | Install and build llama.cpp | `llama-server` binary works | Day 3 |
| S1-8 | Download and encrypt Gemma 2B model | Only `gemma.gguf.enc` on disk | Day 4 |
| S1-9 | Install VirTEE (snpguest) | `snpguest --help` works | Day 4 |
| S1-10 | Install Go API server | `POST /api/chat` responds on port 8080 | Day 5 |
| S1-11 | Install Next.js frontend | `localhost:3000` loads in browser | Day 5 |

### Sprint 1 — Definition of Done
- VM boots locally with one QEMU command
- All tools installed and verified
- Gemma model exists only as ciphertext on disk
- Go API and frontend both running inside the VM
- All work committed to `cc-gemma-qemu` repo

---

## SPRINT 2 — Week 2
**Goal: Complete trust chain wired and end-to-end chat working in simulation**
**Phases: Phase 3 (Wire Trust Chain) + Phase 4 (Test Locally)**

### Epic: EPIC-2 — Trust Chain + Validation

| Story | Title | Acceptance Criteria | Days |
|-------|-------|-------------------|------|
| S2-1 | Configure Certifier Service as key broker | Certifier Service holds and manages Gemma key | Day 1 |
| S2-2 | Wire boot attestation flow | VM boots → proof generated → Certifier verifies | Day 1-2 |
| S2-3 | Wire key release to model decryption | Key released → Gemma decrypted into `/dev/shm` | Day 2 |
| S2-4 | Wire llama.cpp to load from `/dev/shm` | llama-server loads Gemma from RAM on boot | Day 2 |
| S2-5 | Wire Go API to llama.cpp loopback | Chat request routes to llama-server on `:8127` | Day 3 |
| S2-6 | Create auto-start script (startup.sh) | All 5 services start automatically on VM boot | Day 3 |
| S2-7 | Test full trust chain end to end | All 7 layers show in demo output | Day 4 |
| S2-8 | Test browser chat end to end | Browser → chat → Gemma responds | Day 4 |
| S2-9 | Verify model only in RAM never on disk | `/dev/shm` has plaintext, disk has only `.enc` | Day 5 |
| S2-10 | Save demo output as proof | Terminal output saved to repo | Day 5 |

### Sprint 2 — Definition of Done
- Full trust chain working: attestation → certification → key release → Gemma decrypts → chat works
- Browser chat tested with multiple messages
- Confirmed plaintext model only in RAM
- Demo output saved and committed to repo

---

## SPRINT 3 — Week 3

**Goal: VM image packaged and SEV-SNP launch configuration ready**  
**Phases: Phase 5 (Package Image) + Phase 6 (SEV-SNP Launch Config)**

### Epic: EPIC-3 — Image Packaging + Launch Scripts

| Story | Title | Acceptance Criteria | Days |
|-------|-------|-------------------|------|
| S3-1 | Clean shutdown and verify image | VM shuts down cleanly, `.qcow2` intact | Day 1 |
| S3-2 | Test re-boot from packaged image | Reboot → all services auto-start → chat works | Day 1 |
| S3-3 | Write simulation launch script | `./launch-sim.sh` boots VM one command | Day 2 |
| S3-4 | Write SEV-SNP real hardware launch script | `./launch-cvm.sh` has correct SEV-SNP flags | Day 2 |
| S3-5 | Write attestation verification script | `./verify-attestation.sh` runs snpguest | Day 3 |
| S3-6 | Test launch-sim.sh locally | VM boots, services start, chat works | Day 3 |
| S3-7 | Test verify-attestation.sh in simulation | Script runs without errors | Day 4 |
| S3-8 | Dockerize services inside VM | `docker-compose.yml` starts Go API, Frontend, llama-server | Day 4 |
| S3-9 | Create laptop docker-compose.yml | `docker-compose up` installs QEMU + boots VM | Day 4 |
| S3-10 | Commit all scripts and image info to repo | All files pushed to repo | Day 5 |
| S3-11 | Final local simulation end-to-end test | Fresh boot, Docker services, full chat works | Day 5 |


### Sprint 3 — Definition of Done

- `confidential-gemma.qcow2` is the complete packaged image
- `./launch-sim.sh` boots it locally with one command
- `./launch-cvm.sh` ready with real SEV-SNP flags for Azure
- `./verify-attestation.sh` ready for hardware verification
- `docker-compose.yml` (VM level) starts all services automatically
- `docker-compose.yml` (laptop level) installs QEMU + boots VM on any PC
- All scripts committed to repo with clear README

---

### Sprint 3 — Expected Outcomes

- Anyone can boot the confidential Gemma VM with one command
- Full chat working after fresh boot automatically
- SEV-SNP launch script ready for Azure DCasv5 deployment
- Docker makes all services portable and reproducible
- Repo has complete documentation and scripts
- Ready to move to Sprint 4 — Azure deployment
---

## SPRINT 4 — Week 4
**Goal: Azure sized correctly, image deployed, real SEV-SNP verified, done**
**Phases: Phase 7 (Measure + Size) + Phase 8 (Deploy on Azure)**

### Epic: EPIC-4 — Azure Deployment + Verification

| Story | Title | Acceptance Criteria | Days |
|-------|-------|-------------------|------|
| S4-1 | Measure RAM + CPU inside running VM | `free -h`, `df -h`, `nproc` output recorded | Day 1 |
| S4-2 | Confirm Azure VM size selection | DC4as_v5 confirmed based on 2x RAM rule | Day 1 |
| S4-3 | Convert .qcow2 to Azure VHD format | `confidential-gemma.vhd` created successfully | Day 2 |
| S4-4 | Create Azure resource group + storage | Resource group and storage account ready | Day 2 |
| S4-5 | Upload VHD to Azure Storage | VHD uploaded as page blob without errors | Day 3 |
| S4-6 | Create Azure image from VHD | `az image create` succeeds | Day 3 |
| S4-7 | Create DC4as_v5 confidential VM | VM created with `--security-type ConfidentialVM` | Day 3 |
| S4-8 | Verify real SEV-SNP attestation on boot | `verify-attestation.sh` shows real AMD chain verified | Day 4 |
| S4-9 | Test browser chat on real hardware | Browser chat works end to end on Azure VM | Day 4 |
| S4-10 | Deallocate VM and verify cost under $3 | `az vm deallocate` done, cost confirmed under $3 | Day 5 |
| S4-11 | Save final Azure demo output to repo | Terminal output + screenshots committed | Day 5 |

### Sprint 4 — Definition of Done
- Real AMD SEV-SNP attestation verified on Azure hardware
- Browser chat working end to end on real confidential VM
- Total cost under $3
- VM deallocated — no ongoing charges
- All outputs saved and committed to `cc-gemma-qemu` repo

---

## Full 4-Week Summary

```
WEEK 1 (Sprint 1)
  Monday:    Install QEMU, create disk, boot Ubuntu VM
  Tuesday:   Install build tools, start Certifier Framework
  Wednesday: Complete Certifier Framework, start llama.cpp
  Thursday:  Install Gemma (encrypted), VirTEE tools
  Friday:    Install Go API + frontend, Sprint 1 demo

WEEK 2 (Sprint 2)
  Monday:    Configure Certifier as key broker
  Tuesday:   Wire boot attestation + key release flow
  Wednesday: Wire llama.cpp + Go API + auto-start
  Thursday:  End-to-end test — trust chain + browser chat
  Friday:    Verify RAM-only model, save demo output

WEEK 3 (Sprint 3)
  Monday:    Package image, test re-boot
  Tuesday:   Write launch-sim.sh + launch-cvm.sh
  Wednesday: Write verify-attestation.sh, test scripts
  Thursday:  Write README, final local simulation test
  Friday:    Commit everything to repo, Sprint 3 demo

WEEK 4 (Sprint 4)
  Monday:    Measure RAM/CPU, confirm Azure size
  Tuesday:   Convert .qcow2 to VHD, create Azure storage
  Wednesday: Upload VHD, create Azure image + VM
  Thursday:  Verify real attestation, test browser chat
  Friday:    Deallocate VM, verify cost, save outputs
```
