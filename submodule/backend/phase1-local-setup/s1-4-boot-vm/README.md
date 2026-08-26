# S1-4 — Boot VM Locally with QEMU

## Status: ✅ COMPLETE
## Acceptance Criteria: SSH works on localhost:2222 ✅

## Port forwarding
- localhost:2222 → VM port 22 (SSH)
- localhost:8080 → VM port 8080 (API later)

## SSH credentials
- Host: localhost — Port: 2222
- Username: ubuntu — Password: confidential123

## Run
```bash
./boot-vm.sh
```

## Reconnect anytime
```bash
ssh -p 2222 ubuntu@localhost
```
