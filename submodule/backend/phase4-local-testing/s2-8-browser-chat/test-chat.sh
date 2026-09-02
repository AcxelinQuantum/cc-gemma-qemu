#!/bin/bash
# S2-8: Test browser chat end to end
# Run INSIDE the VM
echo "=== Testing chat API ==="

echo "Test 1: hi"
curl -s -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "hi"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['message'])"

echo ""
echo "Test 2: 5+5=?"
curl -s -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "5+5=?"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['message'])"

echo ""
echo "S2-8 COMPLETE ✅"
