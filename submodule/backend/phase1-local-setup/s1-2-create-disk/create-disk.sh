#!/bin/bash
# S1-2: Create 20GB VM disk image
# Acceptance criteria: confidential-gemma.qcow2 exists
echo "=== S1-2: Creating VM disk ==="
mkdir -p ~/confidential-gemma
cd ~/confidential-gemma
qemu-img create -f qcow2 confidential-gemma.qcow2 20G
ls -lh confidential-gemma.qcow2
echo "S1-2 COMPLETE ✅"
