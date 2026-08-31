#!/bin/bash
mkdir -p /dev/shm/gemma
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in /home/ubuntu/models/gemma.gguf.enc \
  -out /dev/shm/gemma/gemma.gguf \
  -pass file:/home/ubuntu/models/gemma.key
echo "Gemma decrypted ✅"
ls -lh /dev/shm/gemma/
