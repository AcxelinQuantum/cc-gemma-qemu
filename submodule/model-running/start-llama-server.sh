#!/bin/bash
~/llama.cpp/build/bin/llama-server \
  --model /dev/shm/gemma/gemma.gguf \
  --host 127.0.0.1 \
  --port 8127 \
  --ctx-size 2048
