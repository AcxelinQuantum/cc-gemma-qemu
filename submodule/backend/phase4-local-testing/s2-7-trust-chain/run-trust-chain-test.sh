#!/bin/bash
# S2-7: Test full trust chain end to end
# Run INSIDE the VM
export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app

cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/s2-7-output.txt &
sleep 45
kill %1 2>/dev/null

echo "=== Results ==="
grep -E "Proof verifies|Status: succeeded|SSL client read" /tmp/s2-7-output.txt
