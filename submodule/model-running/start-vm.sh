#!/bin/bash
pkill -f qemu 2>/dev/null
sleep 2
cd ~/confidential-gemma
nohup qemu-system-x86_64 \
  -machine q35 -cpu qemu64 -m 4G -smp 4 \
  -drive file=noble-server-cloudimg-amd64.img,format=qcow2 \
  -drive file=seed-noble.img,format=raw \
  -net nic \
  -net user,hostfwd=tcp::2222-:22,hostfwd=tcp::8080-:8080,hostfwd=tcp::3000-:3000 \
  -display none -monitor none -serial none \
  > ~/confidential-gemma/qemu-noble.log 2>&1 &
echo "VM PID: $!"
sleep 90
ssh -p 2222 -o StrictHostKeyChecking=no ubuntu@localhost
