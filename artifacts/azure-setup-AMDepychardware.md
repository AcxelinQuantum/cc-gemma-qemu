# STEPS TO DO TE SETUP
- **Step 1** — Convert qcow2 to VHD (laptop terminal first)
bash
cd ~/confidential-gemma
qemu-img convert \
  -f qcow2 \
  -O vpc \
  noble-server-cloudimg-amd64.img \
  confidential-gemma.vhd
echo "VHD created ✅"
ls -lh confidential-gemma.vhd
- **Step 2** — Create Resource Group (portal)
1. Go to portal.azure.com
2. Login
3. Search "Resource groups" in top search bar
4. Click "+ Create"
5. Fill in:
   Subscription: your subscription
   Resource group: confidential-gemma-rg
   Region: East US
6. Click "Review + Create"
7. Click "Create"
   
- **Step 3** — Create Storage Account (portal)
1. Search "Storage accounts" in top search bar
2. Click "+ Create"
3. Fill in:
   Resource group: confidential-gemma-rg
   Storage account name: ccgemmastorage
   Region: East US
   Performance: Standard
   Redundancy: LRS
4. Click "Review + Create"
5. Click "Create"
   
- **Step 4**— Create Storage Container (portal)
1. Go to your storage account (ccgemmastorage)
2. Left sidebar → "Containers"
3. Click "+ Container"
4. Name: vhd-images
5. Access level: Private
6. Click "Create"
   
- **Step 5** — Upload VHD (terminal — CLI faster for large file)

Install Azure CLI first:

bash
curl -sL https://aka.ms/InstallAzureCLIDeb | sudo bash
az login

Then upload:

bash
az storage blob upload \
  --account-name ccgemmastorage \
  --container-name vhd-images \
  --name confidential-gemma.vhd \
  --file ~/confidential-gemma/confidential-gemma.vhd \
  --type page
echo "VHD uploaded ✅"

- **Step 6** — Create Image from VHD (portal)
1. Search "Images" in top search bar
2. Click "+ Create"
3. Fill in:
   Resource group: confidential-gemma-rg
   Name: confidential-gemma-image
   Region: East US
   OS type: Linux
   VM generation: Gen 1
   Storage blob: 
     paste VHD URL from storage account
4. Click "Review + Create"
5. Click "Create"
   
- **Step 7** — Create Confidential VM (portal)
1. Search "Virtual machines" in top search bar
2. Click "+ Create" → "Azure virtual machine"
3. Fill in:

   BASICS tab:
   Resource group: confidential-gemma-rg
   VM name: confidential-gemma-vm
   Region: East US
   Image: confidential-gemma-image (your custom image)
   Size: Standard_DC4as_v5 ← IMPORTANT
   Authentication: SSH public key
   Username: ubuntu

   SECURITY tab:
   Security type: Confidential virtual machine ← IMPORTANT
   OS disk confidential encryption: VMGuestStateOnly

   NETWORKING tab:
   Allow inbound ports:
     ✅ SSH (22)
     ✅ HTTP (80)
     ✅ Custom: 8080
     ✅ Custom: 3000

4. Click "Review + Create"
5. Click "Create"
6. Download SSH key when prompted
   
- **Step 8** — Get VM IP and SSH
1. Go to your VM in portal
2. Copy Public IP address
3. SSH from terminal:
bash
ssh -i ~/Downloads/confidential-gemma-vm.pem \
  ubuntu@<PUBLIC_IP>
  
- **Step 9** — Run startup inside Azure VM
bash
~/startup.sh

- **Step 10** — Verify real SEV-SNP
bash
~/verify-attestation.sh

You should see:

[ STEP 1 ] SEV-SNP: AVAILABLE ✅  ← real hardware!
[ STEP 2 ] snpguest 0.10.0
[ STEP 3 ] Proof verifies ✅
           Status: succeeded ✅
- **Step 11** — Test chat
Open browser:
http://<PUBLIC_IP>:3000

Type a message — full confidential Gemma running on real AMD SEV-SNP hardware! ✅

- **Step 12** — Deallocate VM when done (saves cost)
1. Go to VM in portal
2. Click "Stop"
3. Confirm deallocate

Or via CLI:

bash
az vm deallocate \
  --resource-group confidential-gemma-rg \
  --name confidential-gemma-vm
