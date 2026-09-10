pkill -f qemu
sleep 2
ps aux | grep qemu | grep -v grep && echo "Still running" || echo "QEMU stopped ✅"
