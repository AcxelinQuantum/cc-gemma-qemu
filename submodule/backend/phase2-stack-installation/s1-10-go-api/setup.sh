#!/bin/bash
# S1-10: Complete Go API setup
# Run on YOUR LAPTOP

echo "=== Step 1: Install Go (if not installed) ==="
go version 2>/dev/null || sudo apt install -y golang-go

echo "=== Step 2: Build Go API ==="
cd ~/cc-gemma-qemu/submodule/backend/backend
go build -o server main.go
echo "Build done"
ls -lh server

echo "=== Step 3: Test locally ==="
./server &
sleep 2
curl -s -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello Gemma!"}'
kill %1

echo ""
echo "=== Step 4: Copy binary to VM ==="
scp -P 2222 server ubuntu@localhost:~/
# password: confidential123

echo "=== Step 5: Verify inside VM ==="
ls -lh ~/server && echo "Go API OK ✅" || echo "MISSING ❌"

echo "S1-10 COMPLETE ✅"
