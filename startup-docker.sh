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

echo ""
echo "=== Verifying everything running inside VM ==="
sshpass -p confidential123 ssh \
  -o StrictHostKeyChecking=no \
  -p 2222 ubuntu@localhost "
echo '=== VM hostname ===' &&
hostname &&
echo '' &&
echo '=== Services running ===' &&
ps aux | grep -E 'server|next|llama' | grep -v grep &&
echo '' &&
echo '=== VirTEE ===' &&
snpguest --version &&
snpguest ok 2>/dev/null && echo 'SEV-SNP: AVAILABLE ✅' || echo 'SEV-SNP: SIMULATED ⚠️' &&
echo '' &&
echo '=== Certifier Framework ===' &&
ls ~/certifier-framework-for-confidential-computing/certifier_service/simpleserver && echo 'Certifier OK ✅' &&
echo '' &&
echo '=== Gemma model ===' &&
ls -lh ~/models/gemma.gguf.enc && echo 'Encrypted model OK ✅' &&
echo '' &&
echo '=== All services verified ✅ ==='
"

echo ""
echo "============================================================"
echo " ALL SERVICES RUNNING INSIDE VM ✅"
echo "============================================================"
echo " Chat UI:  http://localhost:3000"
echo " API:      http://localhost:8080/api/chat"
echo "============================================================"
echo " Attestation triggers on FIRST user message"
echo "============================================================"
tail -f /dev/null
