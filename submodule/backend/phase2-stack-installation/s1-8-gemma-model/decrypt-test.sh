#!/bin/bash
# Run INSIDE the VM
mkdir -p /dev/shm/gemma
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in ~/models/gemma.gguf.enc \
  -out /dev/shm/gemma/gemma.gguf \
  -pass file:~/models/gemma.key
echo "RAM:"
ls -lh /dev/shm/gemma/
echo "Disk:"
ls -lh ~/models/
