# Azure Frontend: Confidential Gemma web app

The web app for **Confidential Gemma** running on an Azure AMD SEV-SNP confidential VM. It lets users
log in, chat with Gemma while watching the enclave prove itself live, and check the hardware proof
themselves in the **Trust Center**.

| | |
| --- | --- |
| **Framework** | Next.js 14 (App Router), React, TypeScript |
| **Talks to** | The Go backend in `../../backend/phase7-azure-real-hardware` (port 8080 on the VM) |
| **Holds secrets?** | No. Every request is checked by the backend |

---

## How it fits together

```mermaid
flowchart LR
    U[User's browser] --> F[Next.js frontend]
    F -- "/api/* rewrite" --> B[Go backend :8080<br/>login, sessions, attestation]
    B --> L[llama-server 127.0.0.1:8127<br/>Gemma 2B in encrypted RAM]
    L --> B --> F --> U
```

The browser only ever talks to the frontend. Every `/api/...` call is passed to the Go backend by a
**rewrite** in `next.config.js`, so the browser never needs the backend's address or any secret.

---

## Folder map

```text
azure-frontend/
├── app/
│   ├── layout.tsx            Root layout shared by every page
│   ├── globals.css           Global styles
│   ├── page.tsx              Main page: the chat with live attestation steps
│   ├── trust/
│   │   └── page.tsx          Trust Center: check the AMD hardware proof
│   ├── components/
│   │   ├── AuthGate.tsx      Login and sign-up screen around the whole app
│   │   ├── Chrome.tsx        Top bar and side menu
│   │   └── Sparkle.tsx       Logo mark
│   └── lib/
│       ├── auth.ts           Session token and authenticated fetch
│       ├── useAttestation.ts Attestation polling and copy helper
│       └── markdown.tsx      Formats Gemma's replies
├── next.config.js            Rewrites /api/* to the Go backend
├── package.json              Dependencies and npm scripts
├── package-lock.json         Exact dependency versions
├── tsconfig.json             TypeScript settings
├── next-env.d.ts             Next.js type declarations (generated)
├── install.sh                Helper script to install the frontend
├── run-in-vm.sh              Helper script to run the frontend on the VM
└── .gitignore                Keeps node_modules, build output and env files out of git
```

---

## Pages

### `app/page.tsx`: the chat

The main screen, shown after login.

- **Live attestation steps.** While the enclave gets ready, the page polls `/api/progress` every
  **700 ms** and turns each step green as the backend reports it: hardware check, Certifier proof,
  key released from the TPM, Gemma loaded into encrypted RAM. If a request fails, the steps turn red
  and stop.
- **Long first answer.** The first chat after a restart runs the full secure startup, so requests wait
  up to **180 seconds** before timing out.
- **Attach a file.** Text files up to **200 KB** can be added to a message.
- **Copy button** on replies.
- **Per-session proof.** The first message of each login triggers a fresh attestation on the backend.

### `app/trust/page.tsx`: the Trust Center

Lets anyone check the hardware proof instead of trusting us:

- the live report fields from the AMD SEV-SNP report, including the **chip ID**
- the AMD certificate chain (ARK → ASK → VCEK)
- a **"verify like jwt.io"** panel showing the decoded report, the AMD key server address and the
  `snpguest` command to verify it yourself
- a button to **download the raw report**

---

## Components (`app/components/`)

| File | What it does |
| --- | --- |
| `AuthGate.tsx` | Wraps the whole app. Shows the login and self sign-up screen until the user has a valid session, then shows the app. Sign-up asks for a username of 3+ characters and a password of 8+ |
| `Chrome.tsx` | The top bar and slide-out menu: the signed-in user, a short session reference, links, and **Log out** |
| `Sparkle.tsx` | The sparkle logo used in the header |

---

## Helpers (`app/lib/`)

| File | What it does |
| --- | --- |
| `auth.ts` | Stores the session token after login and wraps `fetch` so every API call carries it as a bearer token. On a `401` (session expired or blocked) it raises a "session expired" event, clears the token, and the app asks the user to log in again |
| `useAttestation.ts` | A React hook that polls the backend for attestation progress and report data. Also provides `copyText`, which falls back to `execCommand` because the browser's clipboard API is unavailable over plain HTTP |
| `markdown.tsx` | Formats Gemma's replies (lists, bold, code and so on) for display |

---

## Configuration files

| File | What it does |
| --- | --- |
| `next.config.js` | **Rewrites `/api/:path*` to the Go backend.** Rewrites are fixed **at build time**, so after changing this file you must run `npm run build`; restarting is not enough |
| `package.json` | Dependencies (Next.js 14, React) and the `dev`, `build` and `start` scripts |
| `package-lock.json` | Pins every dependency to an exact version, for repeatable installs |
| `tsconfig.json` | TypeScript compiler settings |
| `next-env.d.ts` | Generated by Next.js; do not edit |
| `layout.tsx`, `globals.css` | The page shell and global look shared by every page |

---

## Run it

```bash
npm install          # install dependencies (or ./install.sh)
npm run build        # build; required after any change to next.config.js
npm start            # serve the built app
```

On the VM, `run-in-vm.sh` wraps the steps used there; check the script for the exact commands.
The backend service (`gemma-api`) must be running for login and chat to work.

---

## Session behaviour

| Event | What the user sees |
| --- | --- |
| Logs in | The chat opens; the first message runs a fresh attestation |
| 15 minutes idle, or 8 hours in total | "Your session expired, please log in again" |
| Account blocked by an admin | Logged out at the next request |

---

## Good to know

- **No secrets in the frontend.** It holds only the user's session token; the backend checks every request.
- **Plain HTTP in the demo.** That is why copying uses the `execCommand` fallback. Add HTTPS before real users.
- **Not in git:** `node_modules/`, `.next/` build output and `.env*` files.
