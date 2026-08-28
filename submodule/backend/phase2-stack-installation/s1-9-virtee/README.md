# S1-9 — Install VirTEE (snpguest)

## Status: ✅ COMPLETE
## Acceptance Criteria: snpguest --help works ✅

## What VirTEE does
- CCC open-source project for AMD SEV-SNP
- Generates real hardware attestation reports from AMD chip
- Used when deploying on real EPYC hardware (Azure DCasv5)
- In simulation: not needed — Certifier Framework mocks attestation
- On real hardware: VirTEE reads real SNP report from AMD chip

## Scripts
- install.sh — build on laptop and copy to VM
- verify.sh — verify inside VM

## Run
```bash
# On laptop:
./install.sh

# Inside VM verify:
snpguest --help
snpguest ok  # checks if real SEV-SNP hardware available
```
