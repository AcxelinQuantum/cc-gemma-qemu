## DOCKER services 
- so we are not using docker run as it have shared memory basically it's kernel is shared and without any hardware and attestation features which is not a confidential at all .
- instead of that we are using QEMU boot command basically it cretae a confidential VM inside my PC and it has independent RAM , CPU , memory with encryption and with attestaion for trust chain and for this no host OS can access it  neither my PC as well.

## DOCKER .tar VS QEMU .qcow2
**qcow2**
-YOU create it , it's your VM disk file. When you ran this command: qemu-img create -f qcow2 confidential-gemma.qcow2 20G
- You created an empty .qcow2 file.
  **When you booted Ubuntu inside QEMU**: Everything you installed went INTO this file:
  - Ubuntu 24.04 OS
  - Certifier Framework
  - llama.cpp
  - Gemma model
  - Go API
  - Frontend
  - All scripts

- The .qcow2 file IS your VM disk. Everything inside the VM is saved in this file.
- It's like virtual hard disk format like PC have SSD/HDD but in confidential VM has .qcow2 file what ever write and store files goes to this file only and it can boot automatically by QEMU or azure
- .qcow2 run perfectly with sev-snp hardware and   QEMU is only open souced that support sev-snp and it creates a .qcow2
- .qcow2 has has smart fetaure of copy on write basically it changes that we changed instead of altering all files 

**.tar** 
- it need host OS to run and it shared memory and it cannot boot on its own it need docker daemon
- also docker contain small image file
- cannot used by sev-snp and no hardware and attestation is there so it is notconfidential at all.

## what we rae using docker--comose.yml file
- that basically wrapped our confidential VM made by the QEMU so that it can run in any PC it helps to install QEMU and run our stack

```
docker-compose.yml (just installs QEMU and runs it)
  └── QEMU (creates the actual VM)
        └── Ubuntu VM (our confidential stack)
              ├── Certifier Framework
              ├── VirTEE (snpguest)
              ├── llama.cpp
              ├── Gemma 2B encrypted
              ├── Go API
              └── Next.js frontend
```

## why we rae using ubuntu 24.04
- SEV-SNP requires Linux kernel 6.x minimum it is compatible with this only


