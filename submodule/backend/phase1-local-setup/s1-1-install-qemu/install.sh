#!/bin/bash
# S1-1: Install QEMU + OVMF + cloud tools
# Acceptance criteria: qemu-system-x86_64 --version works
echo "=== S1-1: Installing QEMU and tools ==="
sudo apt install -y \
  qemu-system-x86 \
  qemu-utils \
  ovmf \
  cloud-image-utils \
  wget curl openssh-client

echo "=== Verification ==="
qemu-system-x86_64 --version
find /usr -name "OVMF.fd" 2>/dev/null | head -1
cloud-localds --version
echo "S1-1 COMPLETE ✅"
