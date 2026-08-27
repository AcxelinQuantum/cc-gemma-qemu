export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export CERTIFIER_ROOT=$CERTIFIER
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app

echo "=== S1-5 Build tools ==="
gcc --version | head -1
go version
python3 --version

echo ""
echo "=== S1-6 Certifier Framework ==="
ls $CERTIFIER/certifier_service/simpleserver && echo "simpleserver OK"
ls $EXAMPLE_DIR/example_app.exe && echo "example_app OK"

echo ""
echo "=== S1-6 Trust chain test ==="
cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/trust_chain_test.txt &
sleep 40
kill %1 2>/dev/null
grep -E "Proof verifies|Status: succeeded|SSL client read" /tmp/trust_chain_test.txt
echo "=== Ready for S1-7 ==="
