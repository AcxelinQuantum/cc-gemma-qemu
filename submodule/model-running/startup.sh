#!/bin/bash
echo "=== Confidential Gemma VM Starting ==="

# Kill old processes
pkill -f "./server" 2>/dev/null
pkill -f llama-server 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 2

# Start Go API only
echo "[1/2] Starting Go API..."
cd ~
nohup ./server > /tmp/api.log 2>&1 &
echo "Go API started ✅ (PID: $!)"
sleep 2

# Start frontend only
echo "[2/2] Starting frontend..."
cd ~/frontend
nohup npm run dev -- --hostname 0.0.0.0 --port 3000 > /tmp/frontend.log 2>&1 &
echo "Frontend started ✅ (PID: $!)"
sleep 5

echo ""
echo "============================================================"
echo " SERVICES READY ✅"
echo "============================================================"
echo " Chat UI:  http://localhost:3000"
echo " API:      http://localhost:8080/api/chat"
echo "============================================================"
echo " Attestation + Gemma + llama-server starts"
echo " automatically on FIRST user message"
echo "============================================================"
