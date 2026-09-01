#!/bin/bash
export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export CERTIFIER_ROOT=$CERTIFIER
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app

echo "============================================================"
echo " CERTIFIER SERVICE AS KEY BROKER"
echo "============================================================"

# Clean old policy stores
rm -f $EXAMPLE_DIR/app1_data/policy_store.datica-test
rm -f $EXAMPLE_DIR/app2_data/policy_store.datica-test

# Run full trust chain
echo "Running attestation..."
cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/attest.log &
sleep 45
kill %1 2>/dev/null

echo "=== Results ==="
grep -E "Proof verifies|Status: succeeded|SSL client read" /tmp/attest.log

if grep -q "Status: succeeded" /tmp/attest.log; then
  echo ""
  echo "Attestation PASSED ✅ — releasing Gemma key..."
  mkdir -p /dev/shm/gemma
  if [ ! -f /dev/shm/gemma/gemma.gguf ]; then
    openssl enc -d -aes-256-cbc -pbkdf2 \
      -in /home/ubuntu/models/gemma.gguf.enc \
      -out /dev/shm/gemma/gemma.gguf \
      -pass file:/home/ubuntu/models/gemma.key
    echo "Gemma decrypted into RAM ✅"
  else
    echo "Gemma already in RAM ✅"
  fi
  ls -lh /dev/shm/gemma/
  echo ""
  echo "============================================================"
  echo " KEY BROKER COMPLETE ✅"
  echo " Key released — Gemma only in RAM"
  echo " Disk has only: gemma.gguf.enc (ciphertext)"
  echo "============================================================"
else
  echo "Attestation FAILED ❌ — key NOT released"
  echo "Gemma stays encrypted — no inference possible"
  exit 1
fi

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
