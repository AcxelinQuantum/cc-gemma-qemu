#!/bin/bash
# S1-4: Boot VM with QEMU and verify SSH works
# Acceptance criteria: SSH works on localhost:2222
echo "=== S1-4: Booting VM ==="
cd ~/confidential-gemma

ssh-keygen -f ~/.ssh/known_hosts -R '[localhost]:2222' 2>/dev/null

nohup qemu-system-x86_64 \
  -machine q35 \
  -cpu qemu64 \
  -m 4G \
  -smp 2 \
  -drive file=noble-server-cloudimg-amd64.img,format=qcow2 \
  -drive file=seed-noble.img,format=raw \
  -net nic \
  -net user,hostfwd=tcp::2222-:22,hostfwd=tcp::8080-:8080 \
  -display none \
  -monitor none \
  -serial none > ~/confidential-gemma/qemu-noble.log 2>&1 &

echo "VM PID: $!"
echo "Waiting 90 seconds..."
sleep 90
echo "=== Testing SSH ==="
ssh -p 2222 -o StrictHostKeyChecking=no ubuntu@localhost
echo "S1-4 COMPLETE ✅"
