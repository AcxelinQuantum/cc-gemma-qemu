#!/bin/bash
# S1-6: Copy existing stack from laptop to VM
# Run on YOUR LAPTOP
echo "=== Copying Certifier Framework ==="
scp -P 2222 -r \
  ~/certifier-framework-for-confidential-computing \
  ubuntu@localhost:~/
echo "=== Copying tokenizer ==="
scp -P 2222 ~/tokenize_input.py ubuntu@localhost:~/
echo "=== Copying ONNX Runtime ==="
scp -P 2222 -r \
  ~/onnxruntime-linux-x64-1.18.1 \
  ubuntu@localhost:~/
echo "All files copied ✅"
