clear
echo "############################################"
echo "# CASE 1 - Unauthorized Person Enters the VM"
echo "############################################"
echo ""
FAKE_IP="45.33.12.99"
echo ">> Simulating a login from an unauthorized IP: $FAKE_IP"
echo "$(date -u +%Y-%m-%dT%H:%M:%S.000000+00:00) confidential-gemma-vm sshd[888888]: Accepted password for azureuser from $FAKE_IP port 50000 ssh2" | sudo tee -a /var/log/auth.log > /dev/null
sleep 4
echo ""
echo ">> DETECTED within seconds - alert log:"
sudo grep "$FAKE_IP" /var/log/cg-alerts.log | tail -2
echo ""
echo ">> That IP is now PERMANENTLY in the firewall block list:"
sudo nft list set inet filter cg_blocked
echo ""
echo ">> The real kernel firewall rule enforcing it on every packet:"
sudo nft list chain inet filter input
echo ""
echo ">> For contrast - an AUTHORIZED login from the approved IP:"
sudo grep "SSH_LOGIN_ALLOWED" /var/log/cg-alerts.log | tail -1
echo ""
echo "############################################"
echo "# RESULT: $FAKE_IP is locked out of this VM permanently."
echo "# The approved IP passes through untouched."
echo "############################################"

/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
clear
echo "############################################"
echo "# CASE 2 - App Compromised, Detected, Self-Healed"
echo "############################################"
echo ""
echo ">> HEALTHY STATE BEFORE THE ATTACK:"
echo "   Approved-apps list:"
cat /etc/cg/approved-fingerprints.list
echo "   Running container:"
sudo docker ps --filter name=cg-app-gemma --format "   {{.ID}}  {{.Image}}  {{.Status}}"
echo "   VM uptime:"
uptime | sed 's/^/   /'
echo ""
echo ">> ATTACK: overwriting the approved-apps policy with a malicious entry..."
echo "malicious-fingerprint:1" | sudo tee /etc/cg/approved-fingerprints.list
sleep 5
echo ""
echo ">> LAYER 2 - kernel-level audit caught the tamper:"
sudo grep "approved-fingerprints" /var/log/cg-tamper.log | tail -2
echo ""
echo ">> LAYER 3 - stopped the app and restored trusted policy:"
sudo grep -E "CORE_CONFIG" /var/log/cg-alerts.log | tail -2
echo ""
echo ">> POLICY SELF-CORRECTED back to the approved value:"
cat /etc/cg/approved-fingerprints.list
echo ""
echo ">> LAYER 5 - app healed back up as a BRAND NEW container:"
sudo docker ps --filter name=cg-app-gemma --format "   {{.ID}}  {{.Image}}  {{.Status}}"
echo ""
echo ">> VM uptime AFTER the whole attack-and-recovery cycle:"
uptime | sed 's/^/   /'
echo ""
echo "############################################"
echo "# RESULT: tamper -> detect -> stop -> restore -> heal"
echo "# All in ~5 seconds. The VM itself never went down."
echo "############################################"
///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
clear
echo "############################################"
echo "# CASE 3 - Egress Two-Wall (Squid + Azure NSG)"
echo "############################################"
echo ""
echo ">> WALL 2 (Squid, inside the VM) - DISALLOWED domain:"
sudo docker exec cg-app-gemma timeout 8 bash -c '
exec 3<>/dev/tcp/172.17.0.1/3128
printf "CONNECT example.com:443 HTTP/1.1\r\nHost: example.com:443\r\n\r\n" >&3
timeout 6 cat <&3
' | head -1
echo ""
echo ">> WALL 2 (Squid) - the ONE ALLOWED domain (AMD KDS):"
sudo docker exec cg-app-gemma timeout 15 bash -c '
exec 3<>/dev/tcp/172.17.0.1/3128
printf "CONNECT kdsintf.amd.com:443 HTTP/1.1\r\nHost: kdsintf.amd.com:443\r\n\r\n" >&3
timeout 13 cat <&3
' | head -1
echo ""
echo ">> BYPASS ATTEMPT - app tries to skip the proxy entirely:"
timeout 8 sudo docker exec cg-app-gemma timeout 6 bash -c 'exec 3<>/dev/tcp/93.184.216.34/443 && echo CONNECTED || echo FAILED'
echo "   exit code: $?  (124 = silently dropped by the firewall - no way around the proxy)"
echo ""
echo ">> WALL 1 (Azure NSG, outside the VM) - DISALLOWED IP:"
timeout 6 bash -c 'exec 3<>/dev/tcp/93.184.216.34/443 && echo CONNECTED || echo FAILED'
echo "   exit code: $?  (124 = blocked at Azure's network edge)"
echo ""
echo ">> WALL 1 (Azure NSG) - the ONE ALLOWED IP (AMD KDS):"
timeout 8 bash -c 'exec 3<>/dev/tcp/165.204.91.79/443 && echo CONNECTED || echo FAILED'
echo "   exit code: $?  (0 = allowed through)"
echo ""
echo "############################################"
echo "# RESULT: two INDEPENDENT walls, same policy."
echo "# Squid blocks by DOMAIN NAME. Azure NSG blocks by IP."
echo "# Neither depends on the other - either alone would catch it."
echo "############################################"
