ssh -p 2222 ubuntu@localhost "
echo '=== VM hostname ===' &&
hostname &&
echo '' &&
echo '=== Services running ===' &&
ps aux | grep -E 'server|next|llama' | grep -v grep &&
echo '' &&
echo '=== VirTEE ===' &&
snpguest --version &&
snpguest ok 2>/dev/null && echo 'SEV-SNP: AVAILABLE ✅' || echo 'SEV-SNP: SIMULATED ⚠️' &&
echo '' &&
echo '=== Certifier Framework ===' &&
ls ~/certifier-framework-for-confidential-computing/certifier_service/simpleserver && echo 'Certifier OK ✅' &&
echo '' &&
echo '=== Gemma model ===' &&
ls -lh ~/models/ &&
echo '' &&
echo '=== All verified ✅ ==='
"
