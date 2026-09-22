# Cost Range — Azure vs AWS (Confidential Gemma Hardware Testing)
**Project:** AcxelinQuantum / Confidential Gemma  
**Purpose:** Cost reference for customer-facing queries about hardware testing infrastructure

---

## Quick Answer for Customer

> "To test Confidential Gemma on real SEV-SNP hardware, the cloud infrastructure cost is approximately **$128–$137/month** on both Azure and AWS (CPU + auto-created storage disk). If the VM is stopped when not in use (e.g. testing only a few days a week), cost drops to **$2.40–$5/month** (storage only — disk is always billed)."

---

## Azure vs AWS Cost Comparison

| Item | Azure (Standard_DC4as_v5) | AWS (m6a.xlarge) |
|---|---|---|
| **vCPU / RAM** | 4 vCPU / 16 GB | 4 vCPU / 16 GB |
| **SEV-SNP** | ✅ Enabled by default | ✅ Enabled at launch |
| **VM image** | Ubuntu 24.04 — Azure Marketplace | Ubuntu 24.04 — AWS Marketplace |
| **Region** | East US / North Europe | us-east-2 (Ohio) |
| **Data transfer** | Outbound first 100 GB free | Inbound free; outbound first 100 GB free |
| | | |
| **CPU + RAM rate (hourly)** | ~$0.1808/hr | ~$0.1728/hr |
| **CPU + RAM (monthly, running 24/7)** | ~$132/mo | ~$126/mo |
| | | |
| **Storage — OS/root EBS disk (auto-created, &billed when vm launch)** | 30 GB — ~$0.17/GB-mo | 30 GB — $0.08/GB-mo |
| **Storage monthly cost(billed even when VM stopped** | ~$5/mo | ~$2.40/mo |
| | | |
| **Total (CPU + Storage, running 24/7)** | **~$137/mo** | **~$128/mo** |
| **Total (Storage only, VM stopped)** | **~$5/mo** | **~$2.40/mo** |

---

## Cost Scenarios for Customer

### Scenario 1 — Active Testing (VM running all month)
| Cloud | CPU + RAM | Storage (auto) | Total |
|---|---|---|---|
| Azure | ~$132/mo | ~$5/mo | **~$137/mo** |
| AWS | ~$126/mo | ~$2.40/mo | **~$128/mo** |

### Scenario 2 — Occasional Testing (VM stopped when not in use)
| Cloud | CPU + RAM | Storage (auto) | Total |
|---|---|---|---|
| Azure | $0 | ~$5/mo | **~$5/mo** |
| AWS | $0 | ~$2.40/mo | **~$2.40/mo** |

> Storage is always billed whether VM is running or stopped — it is auto-created and cannot be removed unless the VM is deleted.

### Scenario 3 — Sprint Testing (VM running ~10 days/month)
| Cloud | CPU + RAM | Storage (auto) | Total |
|---|---|---|---|
| Azure | ~$44/mo | ~$5/mo | **~$49/mo** |
| AWS | ~$42/mo | ~$2.40/mo | **~$44/mo** |

> **Note:** These costs are for the VM infrastructure only — the hardware testing environment. They do not include any application hosting, production deployment, or additional services.

---

## Key Points to Tell the Customer

- Both Azure and AWS cost roughly the **same** for equivalent SEV-SNP hardware
- This is a **testing/development VM** — not a production server
- The VM can be **stopped between test sessions** — storage persists, cost drops to near zero
- **No additional storage account or blob storage needed** — image comes directly from Marketplace on both clouds
- Costs are **on-demand** (pay per hour) — no upfront commitment required

---

## Reference
- Azure VM: `Standard_DC4as_v5` — [Azure Pricing](https://azure.microsoft.com/en-us/pricing/details/virtual-machines/linux/)
- AWS VM: `m6a.xlarge` — [AWS EC2 Pricing](https://aws.amazon.com/ec2/pricing/on-demand/)
