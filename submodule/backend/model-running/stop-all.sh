#!/bin/bash
pkill -f llama-server 2>/dev/null
pkill -f "./server" 2>/dev/null
pkill -f "next dev" 2>/dev/null
echo "All stopped ✅"
