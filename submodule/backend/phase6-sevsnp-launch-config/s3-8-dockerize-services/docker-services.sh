// DOCKER FOR GO API
cat > ~/app/Dockerfile.api << 'EOF'
FROM golang:1.21-alpine
WORKDIR /app
COPY server .
RUN chmod +x server
CMD ["./server"]
EOF

//DOCKER FOR FRONTEND
cat > ~/app/Dockerfile.frontend << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY frontend/package.json .
RUN npm install
COPY frontend/ .
RUN npm run build
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]
EOF

//DOCKER FOR LLAMA SERVER
cat > ~/app/Dockerfile.llama << 'EOF'
FROM ubuntu:24.04
WORKDIR /app
COPY llama.cpp/build/bin/llama-server .
RUN chmod +x llama-server
CMD ["./llama-server", \
     "--model", "/dev/shm/gemma/gemma.gguf", \
     "--host", "0.0.0.0", \
     "--port", "8127", \
     "--ctx-size", "2048"]
EOF
