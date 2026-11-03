#!/bin/bash
set -e

SEALED_DIR="/home/azureuser/tpm_sealed"
KEY="${GEMMA_KEY}"

if [ -z "$KEY" ]; then
    echo "ERROR: Set GEMMA_KEY env var"
    exit 1
fi

echo "[ TPM ] Creating sealed directory..."
mkdir -p "$SEALED_DIR"

echo "[ TPM ] Creating primary key..."
tpm2_createprimary -C o -g sha256 -G rsa -c "$SEALED_DIR/primary.ctx"

echo "[ TPM ] Creating PCR policy..."
tpm2_createpolicy --policy-pcr -l sha256:0,4,7 -L "$SEALED_DIR/pcr.policy"

echo "[ TPM ] Sealing key to PCR 0+4+7..."
echo -n "$KEY" | tpm2_create -C "$SEALED_DIR/primary.ctx" \
    -i - \
    -u "$SEALED_DIR/sealed.pub" \
    -r "$SEALED_DIR/sealed.priv" \
    -L "$SEALED_DIR/pcr.policy"

echo "[ TPM ] Loading sealed object..."
tpm2_load -C "$SEALED_DIR/primary.ctx" \
    -u "$SEALED_DIR/sealed.pub" \
    -r "$SEALED_DIR/sealed.priv" \
    -c "$SEALED_DIR/sealed.ctx"

echo "[ TPM ] Testing unseal..."
UNSEALED=$(tpm2_unseal -c "$SEALED_DIR/sealed.ctx" -p "pcr:sha256:0,4,7")

if [ "$UNSEALED" = "$KEY" ]; then
    echo "[ TPM ] ✅ Key sealed and verified successfully!"
else
    echo "[ TPM ] ❌ Unseal test FAILED"
    exit 1
fi
