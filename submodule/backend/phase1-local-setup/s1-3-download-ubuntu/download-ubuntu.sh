#!/bin/bash
# S1-3: Download Ubuntu 24.04 cloud image and create seed
# Acceptance criteria: Image downloaded, seed.img created
echo "=== S1-3: Downloading Ubuntu 24.04 ==="
cd ~/confidential-gemma

wget https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img
qemu-img resize noble-server-cloudimg-amd64.img 20G

cloud-localds seed-noble.img user-data meta-data

echo "=== Verification ==="
ls -lh noble-server-cloudimg-amd64.img
ls -lh seed-noble.img
echo "S1-3 COMPLETE ✅"
