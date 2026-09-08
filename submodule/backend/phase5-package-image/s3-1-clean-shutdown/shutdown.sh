#!/bin/bash
# S3-1: Clean shutdown of confidential Gemma VM
# Run INSIDE the VM
echo "=== Stopping all services ==="
pkill -f "./server" 2>/dev/null
pkill -f llama-server 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 2
echo "All services stopped ✅"
echo "Shutting down VM..."
// for complete shutdown from VM
sudo shutdown -h now
