 grep -E "Proof verifies|Status: succeeded|SSL client read" /tmp/trust_chain_test.txt
echo "Exit code: $?"
