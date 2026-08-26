# S1-6 — Install and Build Certifier Framework

## Status: ✅ COMPLETE
## Acceptance Criteria: Proof verifies + Status: succeeded ✅

## What Certifier Framework does
- Attestation: app proves it is genuine
- Certification: Certifier Service verifies the proof
- Key release: key released only after valid attestation

## Scripts
- copy-to-vm.sh — copy files from laptop to VM (run on laptop)
- fix-protobuf.sh — fix protobuf library (run inside VM)
- test-trust-chain.sh — run full trust chain test (inside VM)
- run-test.sh — actual Certifier run script
- prepare-test.sh — generates policy keys
- example_app.cc — main enclave app source code
- simpleserver.go — Certifier Service source code
- certifier.mak — Certifier library build file
- trust-chain-output.txt — proof the trust chain works

## Run order
```bash
# On laptop:
./copy-to-vm.sh

# Inside VM:
./fix-protobuf.sh
./test-trust-chain.sh
```
