#!/bin/bash
# S1-8: Download and encrypt Gemma 2B
# Run on YOUR LAPTOP

# Step 1: Download
HF_TOKEN="hf_YOUR_TOKEN"
mkdir -p ~/models
cd ~/models
wget --header="Authorization: Bearer $HF_TOKEN" \
  "https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf" \
  -O gemma-2-2b-it-Q4_K_M.gguf --show-progress

# Step 2: Encrypt
openssl rand -hex 32 > gemma.key
openssl enc -aes-256-cbc -pbkdf2 \
  -in gemma-2-2b-it-Q4_K_M.gguf \
  -out gemma.gguf.enc \
  -pass file:gemma.key

# Step 3: Delete plaintext
rm gemma-2-2b-it-Q4_K_M.gguf

# Step 4: Copy to VM
ssh -p 2222 ubuntu@localhost "mkdir -p ~/models"
scp -P 2222 ~/models/gemma.gguf.enc ubuntu@localhost:~/models/
scp -P 2222 ~/models/gemma.key ubuntu@localhost:~/models/

# Step 5: Verify
ssh -p 2222 ubuntu@localhost "ls -lh ~/models/"
echo "S1-8 COMPLETE ✅"
