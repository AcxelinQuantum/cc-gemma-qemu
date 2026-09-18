# Azure Confidential Gemma — Plan Pack (Marketplace Image Approach)

## Project Overview

| Item | Value |
|------|-------|
| Project | Confidential Gemma POC |
| Hardware | AMD SEV-SNP (Confidential VM) |
| Cloud | Microsoft Azure |
| Region | East US |
| Deployment method | Marketplace Ubuntu image + manual setup |

---

## Resource Plan

| Resource | Name | Details |
|----------|------|---------|
| Resource Group | confidential-gemma-rg | East US |
| Virtual Machine | confidential-gemma-vm | Ubuntu 24.04 LTS (marketplace image) |
| VM Size | Standard_DC4as_v5 | Required for SEV-SNP |
| OS Disk | Auto-created | 30GB minimum |
| Public IP | Auto-assigned | Standard SKU |

**Not needed with this approach:**
- ~~Storage Account~~
- ~~Storage Container (vhd-images)~~
- ~~VHD conversion~~
- ~~Custom VM Image~~

---

## VM Specifications

| Spec | Value | Reason |
|------|-------|--------|
| VM Size | Standard_DC4as_v5 | Has real AMD SEV-SNP |
| vCPUs | 4 | Enough for Gemma 2B inference |
| RAM | 16GB | 2x rule: Gemma needs 8GB |
| OS Disk | 30GB | Ubuntu + stack |
| Image | Ubuntu 24.04 LTS | Azure Marketplace |
| Security Type | Confidential VM | Required for SEV-SNP |
| Encryption | VMGuestStateOnly | RAM encryption |
| Authentication | SSH public key | Username: ubuntu |
| Region | East US | DCasv5 available here |

---

## Disk Size Calculation

```
Ubuntu OS:          4GB
Certifier Framework: 1GB
llama.cpp binary:    500MB
Gemma model (enc):   1.6GB
Go API + Frontend:   500MB
Logs + temp:         2GB
Buffer:              20GB
─────────────────────────
Total recommended:   30GB minimum
```

---

## Network Ports Required

| Port | Protocol | Purpose |
|------|----------|---------|
| 22 | TCP | SSH access |
| 80 | TCP | HTTP |
| 3000 | TCP | Next.js frontend |
| 8080 | TCP | Go API |

---

## Cost Estimate

| Item | Cost |
|------|------|
| DC4as_v5 running | ~$0.50/hour |
| Public IP | ~$0.004/hour |
| Setup + test window (~7 hrs) | ~$3.50 total |
| Deallocated VM | $0/hour |

No storage account cost, since no VHD is stored.

---

## Engineer Access Required

| Permission | Reason |
|-----------|--------|
| Contributor | Create/manage all resources (RG, VM, networking) |

That's the only role needed — no Storage Blob Data Contributor, since there's no VHD upload.

---

## Build Steps Inside VM (after SSH)

1. Install build tools (gcc, cmake, go, node, python, protobuf, etc.)
2. Clone `cc-gemma-qemu` repo
3. Build Certifier Framework (2–3 hrs)
4. Build llama.cpp (30–60 mins)
5. Download Gemma model (30–60 mins)
6. Encrypt Gemma model
7. Install VirTEE snpguest
8. Build Go API
9. Install frontend (npm install)
10. Copy `startup.sh` and `verify-attestation.sh`
11. Run startup, verify SEV-SNP attestation
12. Test chat at `http://<PUBLIC_IP>:3000`

---

## Files Needed

| File | Location | Size |
|------|----------|------|
| SSH key | Downloaded during VM creation | - |
| verify-attestation.sh | Inside VM ~/verify-attestation.sh (from repo) | - |
| startup.sh | Inside VM ~/startup.sh (from repo) | - |

---

## Timeline

| Step | Task | Time |
|------|------|------|
| 1–2 | VM creation + SSH | 15 mins |
| 3 | Install build tools | 10 mins |
| 4 | Clone repo | 2 mins |
| 5 | Build Certifier Framework | 2–3 hrs |
| 6 | Build llama.cpp | 30–60 mins |
| 7 | Download Gemma | 30–60 mins |
| 8 | Encrypt model | 5 mins |
| 9 | Install VirTEE snpguest | 10 mins |
| 10 | Build Go API | 5 mins |
| 11 | Install frontend | 10 mins |
| 12 | Copy scripts | 2 mins |
| 13–15 | Run startup, verify, test chat | 10 mins |
| **Total** | | **~5–7 hours** |

| Day | Task |
|-----|------|
| Day 1 | Create resource group + VM, SSH in, install build tools, clone repo, start Certifier Framework build |
| Day 2 | Finish builds (llama.cpp, Gemma download/encrypt, Go API, frontend), copy scripts |
| Day 3 | Run attestation, test chat, deallocate VM |
