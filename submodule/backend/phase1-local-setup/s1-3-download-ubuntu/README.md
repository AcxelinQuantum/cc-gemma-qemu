# S1-3 — Download Ubuntu 24.04 Cloud Image

## Status: ✅ COMPLETE
## Acceptance Criteria: Image downloaded, seed.img created ✅

## Why Ubuntu 24.04
- Has GLIBC 2.39 — matches laptop GCC version
- All copied binaries work without recompiling
- Ubuntu 22.04 (GLIBC 2.35) caused library version errors

## Files
- user-data — cloud-init config (password + SSH)
- meta-data — VM hostname
- download-ubuntu.sh — downloads and prepares image

## Run
```bash
./download-ubuntu.sh
```
