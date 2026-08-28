#!/bin/bash
# Run INSIDE the VM to start frontend
cd ~/frontend
npm install
npm run dev
# Opens on http://localhost:3000

// to check frontend files in VM
echo "=== Checking all S1-7 to S1-11 ==="

echo "S1-7 llama-server:"
ls -lh ~/llama.cpp/build/bin/llama-server 2>/dev/null && echo "OK ✅" || echo "MISSING ❌"

echo ""
echo "S1-8 Gemma model:"
ls -lh ~/models/ 2>/dev/null

echo ""
echo "S1-9 VirTEE:"
snpguest --version 2>/dev/null && echo "OK ✅" || echo "MISSING ❌"

echo ""
echo "S1-10 Go API:"
ls -lh ~/server 2>/dev/null && echo "OK ✅" || echo "MISSING ❌"

echo ""
echo "S1-11 Frontend:"
ls -lh ~/frontend/ 2>/dev/null

echo ""
echo "=== Disk space ==="
df -h /
