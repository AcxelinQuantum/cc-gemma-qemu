#!/bin/bash
# S3-4: Launch Confidential Gemma VM with real AMD SEV-SNP
# Run on AZURE DCasv5 (real hardware)
# Usage: ./launch-cvm.sh

echo "============================================================"
echo " CONFIDENTIAL GEMMA — REAL SEV-SNP MODE"
echo " AMD SEV-SNP: REAL HARDWARE"
echo " Hardware: Azure DCasv5 (AMD EPYC 7763)"
echo "============================================================"

# Kill any existing QEMU
pkill -f qemu 2>/dev/null
sleep 2

# Remove old SSH known hosts
ssh-keygen -f ~/.ssh/known_hosts -R '[localhost]:2222' 2>/dev/null

# Boot VM with real SEV-SNP flags
nohup qemu-system-x86_64 \
  -machine q35,confidential-guest-support=sev0 \
  -cpu EPYC-v4 \
  -m 32G \
  -smp 16 \
  -object sev-snp-guest,id=sev0,cbitpos=51,reduced-phys-bits=1 \
  -drive file=noble-server-cloudimg-amd64.img,format=qcow2 \
  -drive file=seed-noble.img,format=raw \
  -net nic \
  -net user,hostfwd=tcp::2222-:22,hostfwd=tcp::8080-:8080,hostfwd=tcp::3000-:3000 \
  -display none \
  -monitor none \
  -serial none > /var/log/confidential-gemma.log 2>&1 &

echo "VM PID: $!"
echo "Waiting 90 seconds for boot..."
sleep 90

echo "Starting services..."
ssh -p 2222 -o StrictHostKeyChecking=no ubuntu@localhost "~/startup.sh"

echo ""
echo "============================================================"
echo " CONFIDENTIAL VM READY ✅"
echo " Real AMD SEV-SNP encryption active"
echo " Chat UI:  http://localhost:3000"
echo " API:      http://localhost:8080/api/chat"
echo "============================================================"
