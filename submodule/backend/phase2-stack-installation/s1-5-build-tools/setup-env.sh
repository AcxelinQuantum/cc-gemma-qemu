#!/bin/bash
# S1-5: Set environment variables inside VM
echo 'export CERTIFIER=$HOME/certifier-framework-for-confidential-computing' >> ~/.bashrc
echo 'export CERTIFIER_ROOT=$HOME/certifier-framework-for-confidential-computing' >> ~/.bashrc
echo 'export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app' >> ~/.bashrc
echo 'export ONNX_INC=$HOME/onnxruntime-linux-x64-1.18.1/include' >> ~/.bashrc
echo 'export ONNX_LIB=$HOME/onnxruntime-linux-x64-1.18.1/lib' >> ~/.bashrc
echo 'export PATH=$PATH:$(go env GOPATH)/bin' >> ~/.bashrc
source ~/.bashrc
echo "Environment variables set ✅"
