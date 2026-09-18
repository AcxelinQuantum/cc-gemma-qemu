# Azure Handover Document — For Admin
## Confidential Gemma Project — Engineer Access Setup (Marketplace Image Approach)

---

## What This Is

This document tells you exactly what to do in Azure to give the engineer access to work on the Confidential Gemma project. This version uses a **marketplace Ubuntu image**, so it's simpler than before — no storage account or blob role needed. Follow each step exactly as written.

---

## Step 1 — Login to Azure Portal

```
1. Open browser
2. Go to: https://portal.azure.com
3. Login with your admin account
```

---

## Step 2 — Create Resource Group

```
1. In the search bar at top type: Resource groups
2. Click "Resource groups"
3. Click "+ Create" button
4. Fill in exactly:
   Subscription: (your subscription name)
   Resource group name: confidential-gemma-rg
   Region: East US
5. Click "Review + Create"
6. Click "Create"
7. Wait for "Your deployment is complete" message
```

---

## Step 3 — Add Engineer as Contributor to Resource Group

```
1. Go to "confidential-gemma-rg" resource group
2. Left sidebar → click "Access control (IAM)"
3. Click "+ Add" → "Add role assignment"
4. Role tab:
   Search: Contributor
   Select: Contributor
   Click "Next"
5. Members tab:
   Click "+ Select members"
   Search engineer email: (engineer's email address)
   Select their name
   Click "Select"
6. Click "Review + assign"
7. Click "Review + assign" again
8. Done ✅
```

This is the **only** role the engineer needs. Since there's no VHD upload with the marketplace image approach, Storage Blob Data Contributor is not required.

---

## Step 4 — Register Confidential VM Feature

```
This must be done by admin ONCE to enable
confidential VMs in the subscription.

1. Search bar → type: Subscriptions
2. Click your subscription
3. Left sidebar → "Resource providers"
4. Search: Microsoft.Compute
5. Click it → Click "Register"
6. Wait for status to show "Registered"
```

---

## Step 5 — Check DC4as_v5 Quota

```
1. Search bar → type: Quotas
2. Click "Quotas"
3. Select: Compute
4. Region: East US
5. Search: DCas
6. Check if "Standard DCSv5 Family vCPUs"
   has at least 4 available
7. If 0 → Click "Request quota increase"
   Request: 8 vCPUs
   Reason: Confidential computing POC
```

---

## Step 6 — Send Engineer Their Access Details

Send engineer this information:

```
Subject: Azure Access Ready — Confidential Gemma

Hi,

Your Azure access has been set up:

Subscription: (your subscription name)
Resource Group: confidential-gemma-rg
Region: East US
VM Size to use: Standard_DC4as_v5

You have been added as:
- Contributor on resource group confidential-gemma-rg

Portal: https://portal.azure.com

Next steps for you:
1. Login to portal.azure.com
2. Go to confidential-gemma-rg resource group
3. Create the VM yourself using:
   - Image: Ubuntu 24.04 LTS (marketplace)
   - Size: Standard_DC4as_v5
   - Security type: Confidential virtual machine
4. Follow the build steps in the plan pack to set up the environment

Let me know if you need anything.
```

---

## Engineer Commands Reference

These are the exact commands the engineer will run once they have access. You do not need to run these — this is for your reference only.

### SSH into the VM (after engineer creates it)
```bash
ssh -i ~/Downloads/confidential-gemma-vm.pem \
  ubuntu@<PUBLIC_IP>
```

### Deallocate VM when done (stops billing)
```bash
az vm deallocate \
  --resource-group confidential-gemma-rg \
  --name confidential-gemma-vm
```

---

## Important Notes for Admin

```
✅ Always deallocate VM when not in use
   (saves money — VM costs $0.50/hour when running)

✅ No storage account needed with this approach
   (no VHD to store, no blob role to assign)

✅ Delete resource group when project is done
   (deletes everything and stops all charges)

✅ VM size MUST be Standard_DC4as_v5
   (other sizes don't support confidential computing)

✅ Region MUST be East US
   (DC4as_v5 available in East US)

✅ Setup will take the engineer 5-7 hours
   (fresh Ubuntu + manual build, vs. 30 mins for a pre-built VHD)
```

---

## Delete Everything When Done

```
1. Go to resource group "confidential-gemma-rg"
2. Click "Delete resource group"
3. Type: confidential-gemma-rg
4. Click "Delete"
5. All resources deleted ✅
6. No more charges ✅
```

---

## Support

```
If something goes wrong:
  Azure Support: https://portal.azure.com/#blade/Microsoft_Azure_Support
  
  Common issues:
  - Quota not enough → request increase (Step 5)
  - Region not available → try East US 2
  - VM creation fails → check security type is ConfidentialVM
```
