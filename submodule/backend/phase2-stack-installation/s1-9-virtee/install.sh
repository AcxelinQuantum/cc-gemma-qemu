#!/bin/bash
# S1-9: Install VirTEE (snpguest)
# Run on YOUR LAPTOP

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source ~/.cargo/env

# Clone and build snpguest
cd ~
git clone https://github.com/virtee/snpguest.git
cd snpguest
cargo build --release
ls -lh target/release/snpguest

# Copy to VM
scp -P 2222 \
  ~/snpguest/target/release/snpguest \
  ubuntu@localhost:~/

# Install in VM
ssh -p 2222 ubuntu@localhost \
  "sudo cp ~/snpguest /usr/local/bin/ && snpguest --help"

echo "S1-9 COMPLETE ✅"
