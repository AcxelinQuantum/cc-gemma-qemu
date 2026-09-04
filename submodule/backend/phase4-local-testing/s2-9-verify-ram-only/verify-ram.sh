echo "=== S2-9: Verify model only in RAM ==="
echo ""
echo "=== RAM (/dev/shm) — plaintext model ==="
ls -lh /dev/shm/gemma/
echo ""
echo "=== Disk (~/models) — only ciphertext ==="
ls -lh ~/models/
echo ""
if [ -f /dev/shm/gemma/gemma.gguf ]; then
  echo "Gemma in RAM ✅"
else
  echo "Gemma NOT in RAM ❌"
fi
if [ ! -f ~/models/gemma-2-2b-it-Q4_K_M.gguf ]; then
  echo "Plaintext NOT on disk ✅"
else
  echo "WARNING: Plaintext on disk ❌"
fi
