# S1-2 — Create 20GB VM Disk Image

## Status: ✅ COMPLETE
## Acceptance Criteria: confidential-gemma.qcow2 exists (20GB) ✅

## What this creates
A qcow2 virtual disk — the hard drive for the VM.
Everything installed in the VM gets saved into this file.
This file becomes the confidential VM image when complete.

## Run
```bash
./create-disk.sh
```
