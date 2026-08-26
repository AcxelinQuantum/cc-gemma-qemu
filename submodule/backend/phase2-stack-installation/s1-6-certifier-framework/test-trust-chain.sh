#!/bin/bash
# S1-6: Test Certifier Framework trust chain inside VM
# Run INSIDE the VM
export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export CERTIFIER_ROOT=$CERTIFIER
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app
echo "=== Running trust chain test ==="
cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/trust_chain_test.txt &
TEST_PID=$!
sleep 40
kill $TEST_PID 2>/dev/null
echo ""
echo "=== Results ==="
grep -E "Proof verifies|Status: succeeded|SSL client read|Hi from" \
  /tmp/trust_chain_test.txt
if grep -q "Proof verifies" /tmp/trust_chain_test.txt; then
  echo "S1-6 COMPLETE ✅"
else
  echo "S1-6 FAILED ❌"
fi
