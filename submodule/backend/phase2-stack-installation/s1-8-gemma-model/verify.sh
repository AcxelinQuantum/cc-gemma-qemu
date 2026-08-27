#!/bin/bash
# Run INSIDE the VM
echo "=== S1-8 Verification ==="
ls -lh ~/models/
[ -f ~/models/gemma.gguf.enc ] && echo "gemma.gguf.enc EXISTS ✅" || echo "MISSING ❌"
[ ! -f ~/models/gemma-2-2b-it-Q4_K_M.gguf ] && echo "Plaintext DELETED ✅" || echo "WARNING ❌"
