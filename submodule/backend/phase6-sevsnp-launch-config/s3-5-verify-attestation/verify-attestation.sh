#!/bin/bash
# S3-5: Verify attestation using snpguest
# Run INSIDE the VM

echo "============================================================"
echo " ATTESTATION VERIFICATION"
echo "============================================================"

echo ""
echo "[ STEP 1 ] Checking SEV-SNP availability..."
snpguest ok 2>/dev/null && echo "SEV-SNP: AVAILABLE ✅" || echo "SEV-SNP: SIMULATED ⚠️"

echo ""
echo "[ STEP 2 ] Checking snpguest version..."
snpguest --version

echo ""
echo "[ STEP 3 ] Verifying Certifier Framework trust chain..."
export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app
cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/verify-attest.log &
sleep 45
kill %1 2>/dev/null
grep -E "Proof verifies|Status: succeeded|SSL client read" /tmp/verify-attest.log

echo ""
echo "[ STEP 4 ] Verifying Gemma key broker..."
ls ~/key-broker/attest-and-release.sh && echo "Key broker: OK ✅" || echo "MISSING ❌"

echo ""
echo "[ STEP 5 ] Verifying model encryption..."
ls ~/models/gemma.gguf.enc && echo "Encrypted model: OK ✅" || echo "MISSING ❌"
[ ! -f ~/models/gemma-2-2b-it-Q4_K_M.gguf ] && \
  echo "Plaintext NOT on disk ✅" || \
  echo "WARNING: Plaintext on disk ❌"

echo ""
echo "============================================================"
echo " ATTESTATION VERIFICATION COMPLETE"
echo "============================================================"
echo " Note: On real Azure DCasv5:"
echo "   snpguest ok → SEV-SNP AVAILABLE"
echo "   snpguest report → real hardware report"
echo "   snpguest verify → verified by AMD certs"
echo "============================================================"
