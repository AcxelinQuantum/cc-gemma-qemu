#!/bin/bash
# S1-5: Install all build tools inside the VM
# Run INSIDE the VM after SSH
echo "=== S1-5: Installing build tools ==="
sudo DEBIAN_FRONTEND=noninteractive apt update -y
sudo DEBIAN_FRONTEND=noninteractive apt install -y \
  build-essential cmake make git curl wget \
  python3 python3-pip golang-go nodejs npm \
  openssl libssl-dev uuid-dev libgflags-dev \
  libgtest-dev protobuf-compiler libprotobuf-dev \
  pkg-config
echo "=== S1-5 Verification ==="
gcc --version | head -1
go version
python3 --version
node --version
cmake --version | head -1
echo "S1-5 COMPLETE ✅"
