#!/bin/bash
# S1-6: Fix protobuf library inside VM
# Run INSIDE the VM
sudo apt install -y libprotobuf-dev protobuf-compiler
sudo ldconfig
ls -la /usr/lib/x86_64-linux-gnu/libprotobuf.so*
echo "Protobuf fixed ✅"
