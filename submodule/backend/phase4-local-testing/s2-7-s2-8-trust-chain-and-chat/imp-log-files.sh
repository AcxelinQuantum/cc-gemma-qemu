# llama-server logs
tail -f /tmp/llama.log

# Go API logs (trust chain layers)
tail -f /tmp/api.log

# Frontend logs
  ssh -p 2222 ubuntu@localhost "tail -f /tmp/frontend.log"

# Certifier attestation logs
tail -f /tmp/attest.log


 
