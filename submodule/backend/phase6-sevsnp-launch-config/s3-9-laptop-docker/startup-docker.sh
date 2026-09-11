#!/bin/bash
echo "=== Installing packages ==="
apt-get update -qq
apt-get install -y qemu-system-x86 openssh-client sshpass

echo "=== Starting VM ==="
cd /vm
qemu-system-x86_64 \
  -machine q35 -cpu qemu64 -m 8G -smp 4 \
  -drive file=noble-server-cloudimg-amd64.img,format=qcow2 \
  -drive file=seed-noble.img,format=raw \
  -net nic \
  -net user,hostfwd=tcp::2222-:22,hostfwd=tcp::8080-:8080,hostfwd=tcp::3000-:3000 \
  -display none -monitor none -serial none &

echo "VM booting — waiting 150 seconds..."
sleep 150

echo "Starting services inside VM..."
sshpass -p confidential123 ssh \
  -o StrictHostKeyChecking=no \
  -p 2222 ubuntu@localhost \
  "~/startup.sh"

echo "All services started ✅"
echo "Open http://localhost:3000"
tail -f /dev/null
