#!/bin/bash
# S3-3: Launch Confidential Gemma VM in simulation mode
# Run on YOUR LAPTOP
# Usage: ./launch-sim.sh

echo "============================================================"
echo " CONFIDENTIAL GEMMA — SIMULATION MODE"
echo " AMD SEV-SNP: SIMULATED"
echo "============================================================"

# Kill any existing QEMU
pkill -f qemu 2>/dev/null
sleep 2

# Remove old SSH known hosts
ssh-keygen -f ~/.ssh/known_hosts -R '[localhost]:2222' 2>/dev/null

# Boot VM
cd ~/confidential-gemma
nohup qemu-system-x86_64 \
  -machine q35 \
  -cpu qemu64 \
  -m 8G \
  -smp 4 \
  -drive file=noble-server-cloudimg-amd64.img,format=qcow2 \
  -drive file=seed-noble.img,format=raw \
  -net nic \
  -net user,hostfwd=tcp::2222-:22,hostfwd=tcp::8080-:8080,hostfwd=tcp::3000-:3000 \
  -display none \
  -monitor none \
  -serial none > ~/confidential-gemma/qemu-noble.log 2>&1 &

echo "VM PID: $!"
echo "Waiting 90 seconds for boot..."
sleep 120

echo "Starting services..."
ssh -p 2222 -o StrictHostKeyChecking=no ubuntu@localhost "~/startup.sh"

echo ""
echo "============================================================"
echo " VM READY ✅"
echo " Chat UI:  http://localhost:3000"
echo " API:      http://localhost:8080/api/chat"
echo "============================================================"
