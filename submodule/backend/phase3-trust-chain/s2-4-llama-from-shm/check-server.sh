pkill -f "./server" 2>/dev/null
pkill -f llama-server 2>/dev/null
rm -f /dev/shm/gemma/gemma.gguf
sleep 2
cd ~
./server
