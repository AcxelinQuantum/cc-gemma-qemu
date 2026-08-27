# On laptop — clone and build
cd ~
git clone https://github.com/ggml-org/llama.cpp.git llama-laptop
cd llama-laptop
cmake -B build -DLLAMA_CURL=OFF
cmake --build build -j8

# Copy binary to VM
ssh -p 2222 ubuntu@localhost "mkdir -p ~/llama.cpp/build/bin"
scp -P 2222 \
  ~/llama-laptop/build/bin/llama-server \
  ubuntu@localhost:~/llama.cpp/build/bin/

# Verify inside VM
ssh -p 2222 ubuntu@localhost "ls -lh ~/llama.cpp/build/bin/llama-server"
