#!/bin/bash
set -e

export CERTIFIER_ROOT=/home/azureuser/certifier
export EXAMPLE_DIR=$CERTIFIER_ROOT/sample_apps/simple_app_under_tpm
export LD_LIBRARY_PATH=/usr/local/lib:$CERTIFIER_ROOT/certifier_service/teelib:$CERTIFIER_ROOT/certifier_service/tpmlib

APP=$EXAMPLE_DIR/tpm_example_app.exe
LOG=/home/azureuser/certifier_attest.log
> $LOG

echo "[ vTPM ] SEV-SNP: REAL HARDWARE"
echo "         /dev/tpmrm0 (Azure vTPM)"

pkill simpleserver 2>/dev/null || true
sleep 1

cd $EXAMPLE_DIR

echo "[ STEP 1 ] cold-init..."
$APP --data_dir=./app2_data/ --domain_name=dom0 --operation=cold-init \
  --tpm_device=/dev/tpmrm0 \
  --seal_hierarchy_file_name=seal_hierarchy.bin \
  --quote_hierarchy_file_name=quote_hierarchy.bin \
  --policy_key_file=./provisioning/policy_key_file.dom0 \
  --quote_cert_file=./provisioning/quote_cert.crt \
  --measurement_file=./provisioning/measurement \
  --endorsement_cert_chain_file=./provisioning/ekchain.bin \
  --endorsement_cert_file_name=./provisioning/ek_cert.der \
  --policy_store_file=policy_store.dom0 \
  --print_all=true >> $LOG 2>&1
if [ $? -ne 0 ]; then
    echo "FAIL: cold-init"
    tail -5 $LOG
    exit 1
fi
echo "           cold-init succeeded"

echo "[ STEP 2 ] Starting simpleserver..."
cd $EXAMPLE_DIR/service
$CERTIFIER_ROOT/certifier_service/simpleserver \
    --policy_key_file=policy_key_file.dom0 \
    --policy_cert_file=policy_cert_file.dom0 \
    --trustedRootsFile=trustedRoots.bin >> $LOG 2>&1 &
SIMSERVER_PID=$!
sleep 3
cd $EXAMPLE_DIR

echo "[ STEP 3 ] get-certified..."
$APP --data_dir=./app2_data/ --domain_name=dom0 --operation=get-certified \
  --tpm_device=/dev/tpmrm0 \
  --seal_hierarchy_file_name=seal_hierarchy.bin \
  --quote_hierarchy_file_name=quote_hierarchy.bin \
  --policy_key_file=./provisioning/policy_key_file.dom0 \
  --quote_cert_file=./provisioning/quote_cert.crt \
  --measurement_file=./provisioning/measurement \
  --endorsement_cert_chain_file=./provisioning/ekchain.bin \
  --endorsement_cert_file_name=./provisioning/ek_cert.der \
  --policy_store_file=policy_store.dom0 \
  --print_all=true >> $LOG 2>&1
CERT_EXIT=$?

kill $SIMSERVER_PID 2>/dev/null || true
pkill simpleserver 2>/dev/null || true
sleep 1

if [ $CERT_EXIT -ne 0 ]; then
    echo "FAIL: get-certified exit $CERT_EXIT"
    tail -5 $LOG
    exit 1
fi

if grep -q "ValidateTpmEvidence: Proof verifies" $LOG; then
    echo "           ValidateTpmEvidence: Proof verifies"
else
    echo "FAIL: Proof did not verify"
    tail -10 $LOG
    exit 1
fi

if grep -q "Status: succeeded" $LOG; then
    echo "           Status: succeeded"
else
    echo "FAIL: Status not succeeded"
    exit 1
fi

echo "[ ATTESTATION COMPLETE ]"
exit 0
