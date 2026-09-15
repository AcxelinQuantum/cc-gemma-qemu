# AZURE SERVICES (Standard_DC4as_v5 VS Standard_DC8as_v5)
**FUNCTIONS**:
- Standard_DC4as_v5: it provides 4Vcpu cores and 16gb ram
- Standard_DC8as_v5: it provides 8Vcpu cores and 32gb ram

# OUR VM SPECS
- VCPUs-4
- RAM-8gb allocated (less then 3gb used while testing)
- disk size- 19 GB total virtual capacity (with about 7.5 GB actually consumed)
# COST ANALYSIS ROUGH ESTIMATED

| Resource Line Item | 4-Core (`Standard_DC4as_v5`) | 8-Core (`Standard_DC8as_v5`) |
| :--- | :--- | :--- |
| **Compute (The Server/CPU)** | ~$0.17 / hour | ~$0.34 / hour |
| **Storage (32GB Premium Disk)**| ~$0.01 / hour | ~$0.01 / hour |
| **Public IP Address** | ~$0.01 / hour | ~$0.01 / hour |
| **Total Hourly Cost** | **~$0.19 per hour** | **~$0.36 per hour** |

**WHAT IS THE USE OF STORAGE AND PUBLIC IP ADDRESS**:
once we use the azure service it provide three things:
- It allocates the AMD SEV-SNP compute hardware.
- It takes your uploaded VHD file and automatically creates the Premium SSD Managed Disk.(cost included)
- It automatically generates a Public IP address and wires it up to the server.(cost included)

# PREFERRED Standard_DC8as_v5
- Because you are not using a GPU, your Gemma model is relying on pure CPU inference. 4 vCPUs will generate text very slowly. 8 vCPUs will effectively double your token generation speed, making the browser chat UI much more responsive when we test it.
**ACTUAL PRICE**:
- Compute (Standard_DC8as_v5): $0.344 per hour 

- Storage (32GB Premium SSD): $0.007 per hour

- Public IP Address (Standard IPv4): $0.005 per hour 

- Total Exact Hourly Cost: $0.356 per hour
- **we can do our deployment along with test for 3hour it will take roughly $1.06 which is under $2 for testing**


