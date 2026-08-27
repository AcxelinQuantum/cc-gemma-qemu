export CERTIFIER=$HOME/certifier-framework-for-confidential-computing
export EXAMPLE_DIR=$CERTIFIER/sample_apps/simple_app

cd $EXAMPLE_DIR
./run-test.sh run 2>&1 | tee /tmp/trust_chain_output.txt
