# Frontend — Confidential Gemma Chat UI

Next.js chat interface for Gemma 2B running inside a TEE enclave.

## Features
- Time-based greetings:
  - Morning (5am-12pm): "Good Morning, Early Bird! 🌅"
  - Afternoon (12pm-5pm): "Hello Hustler! 💪"
  - Evening (5pm-9pm): "Good Evening! 🌆"
  - Night (9pm-5am): "Hey Night Owl! 🦉"
- Chat interface for Gemma 2B
- Shows trust chain status
- Connects to Go API on port 8080

## Files
- app/page.tsx — main chat UI with time-based greetings
- app/layout.tsx — root layout
- app/globals.css — global styles
- package.json — dependencies
- next.config.js — Next.js config
- install.sh — build and copy to VM (run on laptop)
- run-in-vm.sh — start frontend inside VM

## Run on laptop
```bash
./install.sh
```

## Run inside VM
```bash
./run-in-vm.sh
```

## Access
- http://localhost:3000 (Next.js dev server)
- http://localhost:8080 (served by Go API)
