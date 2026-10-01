# ARCHITECTURE OF MODEL
```

┌─────────────────────────────────────────────┐
│         EVIDENCE COLLECTION (PARALLEL)      │
│                                             │
│  ┌─────────────────┐  ┌─────────────────┐  │
│  │  AMD PSP SIDE   │  │   vTPM SIDE     │  │
│  │                 │  │                 │  │
│  │ PSP reads       │  │ JOB 1: EKCert   │  │
│  │ VCEK private    │  │  "I am genuine  │  │
│  │ key (in silicon)│  │   vTPM"         │  │
│  │                 │  │   signed by MS  │  │
│  │ Signs SNP       │  │   (self-signed  │  │
│  │ Attestation     │  │   in your case) │  │
│  │ Report:         │  │                 │  │
│  │  - chip ID      │  │ JOB 2: AKCert   │  │
│  │  - firmware ver │  │  "My AK signing │  │
│  │  - memory enc   │  │   key lives     │  │
│  │  - kernel hash  │  │   inside same   │  │
│  │                 │  │   vTPM as EK"   │  │
│  │                 │  │                 │  │
│  │                 │  │ JOB 3: PCR Quote│  │
│  │                 │  │  AK signs all   │  │
│  │                 │  │  PCR 0–23 values│  │
│  └────────┬────────┘  └────────┬────────┘  │
│           │                    │            │
└───────────┼────────────────────┼────────────┘
            │                    │
            └──────────┬─────────┘
                       ▼
         ╔═════════════════════════════╗
         ║  Certifier Framework        ║
         ║  ValidateTpmEvidence()      ║
         ║                             ║
         ║  1. VCEK cert from AMD KDS  ║
         ║     → verify SNP report ✅  ║
         ║                             ║
         ║  2. Check EKCert ✅         ║
         ║  3. Check AKCert ✅         ║
         ║  4. Verify PCR Quote ✅     ║
         ║     (AK signed it)          ║
         ║                             ║
         ║  "Genuine AMD hardware      ║
         ║   + genuine vTPM            ║
         ║   + real PCR values"        ║
         ╚═════════════════════════════╝
                       │
                       ▼
         ┌─────────────────────────────┐
         │  JOB 4 — Extend PCR 23     │
         │                             │
         │  tpm2_pcrextend pcr=23      │
         │  data = SHA256(snp_report)  │
         │                             │
         │  new_PCR23 = SHA256(        │
         │    00000...0000             │
         │    ||                       │
         │    SHA256(snp_report)       │
         │  ) = 80b22460...            │
         │                             │
         │  Locked forever this boot ✅│
         └─────────────────────────────┘
                       │
                       ▼
         ┌─────────────────────────────┐
         │  JOB 5 — Unseal Key        │
         │                             │
         │  tpm2_unseal --pcrs=23      │
         │                             │
         │  live PCR 23 = 80b22460...  │
         │  policy hash = 80b22460...  │
         │  MATCH ✅                   │
         │                             │
         │  vTPM releases Gemma key    │
         │  to RAM only (/dev/shm)     │
         └─────────────────────────────┘
                       │
                       ▼
            Gemma decrypted into /dev/shm
            llama-server starts
            Chat is live ✅
```
# HOW CHIP VERIFICATION IS DONE 
AMD PSP verification is used to prove genuine hardware.

Here's why it's mathematically impossible to fake:

AMD PSP verification proves ALL of this in one shot:

✅ Genuine AMD CPU die (chip_id burned in fuses)
✅ SEV-SNP firmware is authentic (not tampered)
✅ Memory encryption is ON (AES-128 active)
✅ Your exact kernel loaded (measurement hash)
✅ Azure cannot read your RAM (hypervisor excluded)

Why it's unfakeable:
```
VCEK private key
  │
  ├── lives inside AMD PSP silicon
  ├── burned during chip manufacturing
  ├── no export instruction exists in PSP firmware
  └── AMD derives it from chip fuses — unique per die
```

If you don't have the real chip → you don't have VCEK private key
If you don't have VCEK private key → you cannot sign the SNP report
If SNP report is not signed correctly → Certifier rejects immediately
# KEY POINTS 
```
Certifier asks vTPM:
  "Give me a signed quote of your PCR bank"
        │
        ▼
vTPM internally:
  1. Reads all PCR values (PCR 0 through PCR 23)
  2. Packages them into a quote structure:
     {
       PCR 0:  abc123...   ← firmware measurement
       PCR 1:  def456...   ← BIOS config
       ...
       PCR 23: 80b22460... ← your SNP fingerprint
       nonce:  <fresh random> ← prevents replay
     }
  3. Signs the whole package with AK PRIVATE KEY
     signature = AK_private_key( SHA256(quote) )

        │
        ▼
vTPM returns:
  - quote data (all PCR values)
  - signature (AK private key signed it)
```

```
Certifier has AK PUBLIC KEY (from AKCert)

Certifier checks:
  verify( signature, quote_data, AK_public_key )
        │
        ▼
  If signature valid ✅
  → "These PCR values are genuine"
  → "They came from the real vTPM"
  → "Nobody tampered with them"
```
EK (Endorsement Key)
  → identity key — proves vTPM is genuine
  → never used for signing quotes directly
  → too sensitive to expose for signing

AK (Attestation Key)
  → created inside same vTPM
  → AKCert proves AK lives inside same vTPM as EK
  → designed specifically for signing quotes
  → safe to use repeatedly for signing
# PCR 23 
What PCR means:

PCR = Platform Configuration Register

vTPM has 24 of them: PCR 0 through PCR 23

PCR 0–7   → firmware/BIOS measurements    (set at boot)
PCR 8–15  → OS/kernel measurements        (set at boot)
PCR 16    → debug use
PCR 23    → APPLICATION defined           ← yours

PCR 23 starts at boot as:

PCR 23 = 0000000000000000000000000000000000000000000000000000000000000000
         (64 zeros — all zeroes)

What your code stores in PCR 23:

Certifier Framework takes the SNP report
  → computes SHA256(snp_report)
  → calls tpm2_pcrextend pcr=23 data=SHA256(snp_report)

vTPM computes:
  new_PCR23 = SHA256( 000...000 || SHA256(snp_report) )
            = 80b22460...   ← unique to THIS boot on THIS hardware

# KEY SERVICE
The key is locked to PCR 23. PCR 23 only gets the right value if genuine AMD hardware booted with genuine firmware. Wrong machine = wrong PCR 23 = key stays sealed
forever.

# future plan 
 Security & HTTPS
- Domain: confidentialgemma.com (~$10/year)
HTTPS / TLS via Let's Encrypt (free, auto-renews)
- Nginx reverse proxy — single port 443 to customers
- JWT auth + session TTL management
- Rate limiting per customer (prevent abuse)
  

Automation (Terraform)
- One terraform apply command spins up entire VM from scratch
- VM auto-start at 9am IST (Azure scheduled start)
- VM auto-stop at midnight IST — saves 60% cost
- Auto-restart on crash (systemd service already done ✅)
- Auto re-attestation every 24hrs (certifier cron job)
- Zero manual SSH needed after initial deploy
  
Live Attestation Page (Trust Certificate)

Public-facing page at /attestation showing in real time:

- Raw attestation report — unmodified bytes from AMD hardware
- PCR 23 value — proves Certifier Framework ran on this boot
- VCEK certificate — AMD's signature proving real SEV-SNP chip
- Launch measurement — hash of exact kernel + bootloader loaded
- TCB versions — bootloader / microcode / SNP firmware versions
- Chip ID — unique identifier of this exact AMD processor
- Timestamp — when attestation last verified
- Auto-refreshes every 30 seconds — always live, never cached

Commercial Layer(business perspective)
- Pricing page — per token / per month plans
- Customer dashboard — usage + billing
- API keys per customer (not session JWT)
- Stripe payment integration
- Privacy policy: "we log session ID + token count, never content"
- Terms of service — usage limits, API key rules
- Support email for contact 
            
