cat >> ~/key-broker/attest-and-release.sh << 'EOF'

# S2-4: Start llama-server loading from RAM
echo "Starting llama-server from /dev/shm..."
pkill -f llama-server 2>/dev/null
sleep 1
~/llama.cpp/build/bin/llama-server \
  --model /dev/shm/gemma/gemma.gguf \
  --host 127.0.0.1 \
  --port 8127 \
  --ctx-size 2048 > /tmp/llama.log 2>&1 &
echo "llama-server started ✅ (PID: $!)"
EOF

echo "Updated ✅"
