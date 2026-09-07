# HOW DOCKER IS USED 
- here we use two docker files one --compose file in laptop to auto run QEMU and boot VM and another docker --compose file inside VM to dockerize the all seervices used her
like Go api server , frontend server and llama server.
- but we can't dockerize the trust chain basically the security boundary the attestation part remain outside the docker containers because they need direct hardware access
- **docker container**: Shares Ubuntu kernel with host,  Kernel is shared = shared access , Container is just isolated process, NOT truly isolated from OS
- **AMD SEV-SNP / Certifier Framework:*** Needs direct kernel-level access, Needs /dev/sev-snp (hardware device), Needs /dev/sev-guest (hardware device)
  Cannot work through shared kernel
- **complete structure**:
```
  Ubuntu VM
┌─────────────────────────────────────────┐
│                                         │
│  Hardware layer:                        │
│  ├── AMD SEV-SNP chip                   │
│  ├── /dev/sev-snp (device)              │
│  ├── /dev/sev-guest (device)            │
│  └── /dev/shm (RAM filesystem)          │
│           ↑                             │
│           │ Direct access ✅            │
│           │                             │
│  NATIVE processes (trust chain):        │
│  ├── Certifier Framework ✅             │
│  │     reads /dev/sev-snp directly      │
│  ├── VirTEE snpguest ✅                 │
│  │     reads /dev/sev-guest directly    │
│  └── attest-and-release.sh ✅           │
│        writes to /dev/shm directly      │
│                                         │
│  ╔═════════════════════════════════╗    │
│  ║ Docker boundary                 ║    │
│  ║ (isolated from hardware)        ║    │
│  ║                                 ║    │
│  ║  Container: Go API              ║    │
│  ║  Container: Frontend            ║    │
│  ║  Container: llama-server        ║    │
│  ║                                 ║    │
│  ║  ❌ Cannot access /dev/sev-snp  ║    │
│  ║  ❌ Cannot access /dev/sev-guest║    │
│  ║  ✅ Can access /dev/shm via     ║    │
│  ║     volume mount only           ║    │
│  ╚═════════════════════════════════╝    │
└─────────────────────────────────────────┘
```


- also we didn't need to dockerize the attestaion because it store in **noble-server-cloudimg-amd64.img**
  cc-gemma-qemu/
```
│
├── docker-compose.yml          ← LAPTOP LEVEL
│     Installs QEMU
│     Boots VM
│     Forwards ports
│
├── vm-images/
│   ├── noble-server-cloudimg-amd64.img
|   |   - Ubuntu confidential stack(contains the certfier frmaework , virtee framewrok, attestation trust chain ,gemma model)
│   └── seed-noble.img
```
- basically Docker in our POC = just a service manager Starts Go API, Frontend, llama-server automatically ,Nothing to do with security or confidential computing
Just makes running services easier.

# COMPLETE WORKING OF DOCKER ARCHITECTURE
```

Your Windows Laptop
┌─────────────────────────────────────────────────────┐
│  WSL2                                               │
│  ┌───────────────────────────────────────────────┐  │
│  │  docker-compose.yml (LAPTOP LEVEL)            │  │
│  │  Installs QEMU + boots VM automatically       │  │
│  │  ┌─────────────────────────────────────────┐  │  │
│  │  │  QEMU                                   │  │  │
│  │  │  ┌───────────────────────────────────┐  │  │  │
│  │  │  │  Ubuntu 24.04 VM                  │  │  │  │
│  │  │  │  AMD SEV-SNP encrypts all memory  │  │  │  │
│  │  │  │                                   │  │  │  │
│  │  │  │  NATIVE (outside Docker):         │  │  │  │
│  │  │  │  ├── Certifier Framework          │  │  │  │
│  │  │  │  ├── VirTEE snpguest              │  │  │  │
│  │  │  │  ├── attest-and-release.sh        │  │  │  │
│  │  │  │  ├── startup.sh                   │  │  │  │
│  │  │  │  └── /dev/shm/gemma (RAM)         │  │  │  │
│  │  │  │        gemma.gguf (plaintext)      │  │  │  │
│  │  │  │                                   │  │  │  │
│  │  │  │  DOCKER (inside VM):              │  │  │  │
│  │  │  │  docker-compose.yml (VM LEVEL)    │  │  │  │
│  │  │  │  ┌─────────────────────────────┐  │  │  │  │
│  │  │  │  │ Container 1: Go API         │  │  │  │  │
│  │  │  │  │   port 8080                 │  │  │  │  │
│  │  │  │  │   shows trust chain         │  │  │  │  │
│  │  │  │  │   triggers attestation      │  │  │  │  │
│  │  │  │  ├─────────────────────────────┤  │  │  │  │
│  │  │  │  │ Container 2: Frontend       │  │  │  │  │
│  │  │  │  │   port 3000                 │  │  │  │  │
│  │  │  │  │   Next.js chat UI           │  │  │  │  │
│  │  │  │  ├─────────────────────────────┤  │  │  │  │
│  │  │  │  │ Container 3: llama-server   │  │  │  │  │
│  │  │  │  │   port 8127 (loopback only) │  │  │  │  │
│  │  │  │  │   loads from /dev/shm ✅    │  │  │  │  │
│  │  │  │  └─────────────────────────────┘  │  │  │  │
│  │  │  └───────────────────────────────────┘  │  │  │
│  │  └─────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

# HOW DOCKER IS USEFUL
- it makes our app to run locally in any PC it will basically install QEMU and will boot our VM
- By using docker containers for 3 services it help to run automatically so that we don't have to
  manually run: ./server ,  manually run: npm run dev and manually run: llama-server --model ...
- Confidentiality preserved ✅ Trust chain working ✅ andfAMD SEV-SNP protecting all 
  
