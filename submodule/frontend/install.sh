#!/bin/bash
# S1-11: Install and build Next.js frontend
# Run on YOUR LAPTOP

echo "=== Step 1: Install dependencies ==="
cd ~/cc-gemma-qemu/submodule/frontend
npm install

echo "=== Step 2: Build ==="
npm run build

echo "=== Step 3: Copy to VM ==="
ssh -p 2222 ubuntu@localhost "mkdir -p ~/frontend"
scp -P 2222 -r \
  ~/cc-gemma-qemu/submodule/frontend/app \
  ~/cc-gemma-qemu/submodule/frontend/package.json \
  ~/cc-gemma-qemu/submodule/frontend/next.config.js \
  ~/cc-gemma-qemu/submodule/frontend/tsconfig.json \
  ubuntu@localhost:~/frontend/

echo "=== Step 4: Verify inside VM ==="
ssh -p 2222 ubuntu@localhost "ls -lh ~/frontend/"
echo "S1-11 COMPLETE ✅"
# password: confidential123
