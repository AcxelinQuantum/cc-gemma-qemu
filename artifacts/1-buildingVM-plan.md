# WHAT CONFIDENTIAL.AI is having in their demo link and how we are replicating the model as similar using OPEN-SOURCE-CODES by CCC
**what Confidential.ai has in their demo**

- Confidential.ai runs an LLM (Llama 3B) inside a real AMD SEV-SNP confidential VM on their own cloud infrastructure. Their demo has three things:

- Secure chat — you type a message, it goes to the LLM running inside the sealed enclave, response comes back encrypted
- Trust Center page — live attestation verification showing cryptographic proof that the service is genuinely running inside real AMD SEV-SNP hardware
- Real hardware attestation — the AMD chip itself signs the proof, verified in real time

- They own the infrastructure, they own the stack, and you trust them to run it correctly. It is a proprietary service.

**How we are replicating it using CCC open-source tools**
| Their component | Our open-source equivalent |
|----------------|---------------------------|
| Proprietary attestation service | Certifier Framework (CCC) |
| Hardware attestation verification | VirTEE / snpguest (CCC) |
| Sealed LLM inference | llama.cpp + Gemma inside our own VM image |
| Trust Center page | Our attestation verification page |
| Their cloud infrastructure | Our own VM image deployed anywhere |

The key difference: their service runs on their terms and their infrastructure.
Our stack is built entirely from CCC open-source projects — Certifier Framework
for attestation and key release, VirTEE for real AMD hardware proof, llama.cpp
for inference. The same VM image we build locally deploys on Azure, Oracle, or
any EPYC server. We control every layer, we are not locked to any vendor, and
anyone can audit the code.
# what is the difference from DEMO-POC VS FULL-POC
| Key Differences | Their Plan | Your Plan |
|----------------|-----------|-----------|
| Local VM tool | Vagrant + VirtualBox | QEMU + OVMF |
| Attestation | go-sev-guest + custom keybroker | Certifier Framework (CCC) |
| Key management | Keybroker on laptop (trusted side) | Certifier Framework inside VM |
| Model encryption | AES-256-GCM, key on laptop | Key released after attestation |
| Model | Gemma (Google LLM) | DistilBERT / Llama |
| VM image | Not creating a custom image | Creating own .qcow2 image |
| Azure deployment | Direct CVM creation | Upload your own image to Azure |
| Stack ownership | Partial (keybroker is theirs) | Full (every layer is yours) |

**using my approach**
```
VM / Azure CVM:
  └── Certifier Framework handles attestation + key release
  └── Everything inside — no dependency on laptop being online
  └── VM proves itself to its own Certifier Service
  └── Key released internally after attestation
  └── Entire stack self-contained
```
# How Certifier Framework and VirTEE work in this model

**In simulation (your laptop):**

```
Gemma VM boots (inside QEMU)
  ↓
gobackend generates ephemeral X25519 keypair
  ↓
Certifier Framework generates MOCK attestation report
  → "I am genuine" (simulated, not real hardware)
  ↓
Certifier Service (running in same VM) verifies mock proof
  → Policy matched → app certified
  ↓
Key released to the VM (internally)
  ↓
Gemma model decrypted from gemma.gguf.enc → loaded into memory
  ↓
llama.cpp serves inference on loopback
  ↓
Go API routes encrypted chat requests to llama.cpp
```

**On Azure real hardware (DC4as_v5):**

```
Gemma CVM boots on real AMD EPYC
  ↓
VirTEE reads the SNP report from AMD chip
  → Real hardware proof signed by silicon
  → Cannot be faked by anyone including Microsoft
  ↓
Certifier Framework sends real proof to Certifier Service
  ↓
Certifier Service verifies real hardware proof
  → Uses AMD certificate chain (VCEK → ASK → ARK)
  ↓
Key released ONLY after real hardware attestation passes
  ↓
Gemma model decrypted → loaded into encrypted RAM
  ↓
Inference runs inside hardware-sealed memory
```

 - The difference: in simulation, the proof is software-generated (fake but proves
the code works). On real hardware, VirTEE gets the proof from the actual AMD
chip — cryptographically unfakeable.

# BULDING PLAN IN PHASES 
- Phase 1 : Local Setup (laptop, free)
Install QEMU and cloud tools. Create a 20GB Ubuntu VM disk. Boot it locally with QEMU in simulation mode. This is the foundation — a VM running on your laptop.

- Phase 2 :  Install the Stack Inside the VM SSH into the running VM and install everything: build tools, Certifier Framework (attestation + key release), VirTEE (for real hardware later), llama.cpp (Gemma inference engine), Go API server, Next.js frontend. Download Gemma 2B and encrypt it with AES-256-GCM so it only exists as ciphertext on disk.

- Phase 3 : Wire the Trust Chain Configure the Certifier Service as the key broker. Set up the attestation flow: VM boots → generates proof → Certifier Service verifies → key released → Gemma decrypted into memory → llama.cpp loads it. In simulation, the proof is mocked. On real hardware, VirTEE generates the real AMD proof.

- Phase 4 : Test Locally in Simulation Reboot the VM and verify the complete flow: open browser, send a chat message, the VM attests (mock), key released, Gemma decrypts and loads, response comes back encrypted. Confirm the model only exists in plaintext inside RAM — never on disk.

- Phase 5 : Package the Image Shut down the VM. The .qcow2 disk file is the complete confidential VM image — everything pre-installed, auto-starts on boot.

- Phase 6 : SEV-SNP Launch Configuration Write the QEMU launch script with SEV-SNP flags (for real hardware). Write the attestation verification script using VirTEE to verify the AMD certificate chain. Test the script locally in simulation — proves the launch configuration is correct before spending money.

- Phase 7 :  Measure and Choose Azure Size Check actual RAM usage inside the running VM. Based on measurement, confirm DC4as_v5 (16GB) is the right size. Rule: Azure RAM = 2x actual usage.

- Phase 8 : Deploy on Azure (~$2-3) , Convert the .qcow2 image to Azure VHD format. Upload to Azure Storage. Create a DC4as_v5 confidential VM from our image. On first boot, VirTEE reads the real AMD SNP report, Certifier Service verifies it using the AMD certificate chain, key released, Gemma decrypts inside sealed hardware memory. Real confidential AI- data never readable otside the enclave
