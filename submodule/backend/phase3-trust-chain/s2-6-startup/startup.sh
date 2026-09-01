#!/bin/bash
echo "=== Confidential Gemma VM Starting ==="

# Step 1: Attestation + Key Release + llama-server
echo "[1/3] Running attestation and starting llama-server..."
~/key-broker/attest-and-release.sh
sleep 5

# Step 2: Start Go API
echo "[2/3] Starting Go API..."
pkill -f "./server" 2>/dev/null
sleep 1
cd ~
nohup ./server > /tmp/api.log 2>&1 &
echo "Go API started ✅ (PID: $!)"
sleep 2

# Step 3: Start frontend
echo "[3/3] Starting frontend..."
pkill -f "next dev" 2>/dev/null
sleep 1
cd ~/frontend
nohup npm run dev -- --hostname 0.0.0.0 --port 3000 > /tmp/frontend.log 2>&1 &
echo "Frontend started ✅ (PID: $!)"
sleep 5

echo ""
echo "============================================================"
echo " ALL SERVICES RUNNING ✅"
echo "============================================================"
echo " Chat UI:  http://localhost:3000"
echo " API:      http://localhost:8080/api/chat"
echo " llama:    http://127.0.0.1:8127 (loopback only)"
echo "============================================================"
