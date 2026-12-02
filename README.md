<div align="center">
  <img src="build/icon.png" alt="Token Dex Logo" width="84" height="84" />
  <h1>Token Dex</h1>
  <p><strong>A 100% offline Windows desktop vault for organizing, masking, and copying your AI &amp; developer API keys.</strong></p>

  <p>
    <a href="https://github.com/vedavyas1235/TokenDex/releases/latest">
      <img src="https://img.shields.io/badge/Download-Windows%20Installer%20(.exe)-2f81f7?style=for-the-badge&logo=windows&logoColor=white" alt="Download Windows Installer" />
    </a>
    <img src="https://img.shields.io/badge/Offline-100%25%20Zero%20Network-10b981?style=for-the-badge" alt="100% Offline" />
    <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(x64)-191a1f?style=for-the-badge" alt="Windows 10/11 x64" />
    <img src="https://img.shields.io/badge/License-MIT-6b7280?style=for-the-badge" alt="MIT License" />
  </p>

  <p>
    <a href="#-download">Download</a> •
    <a href="#-screenshots">Screenshots</a> •
    <a href="#-features">Features</a> •
    <a href="#-supported-providers">Providers</a> •
    <a href="#-security--offline-architecture">Security</a> •
    <a href="#%EF%B8%8F-development--building-from-source">Build from Source</a>
  </p>
</div>

---

## ✨ Overview

**Token Dex** is a local-first desktop API key manager built for engineers, researchers, and AI builders juggling credentials across multiple LLM providers, accounts, tiers, and projects.

Instead of scattering keys across `.env` files, plaintext notes, or cloud password managers, Token Dex stores your credentials locally in an encrypted `vault.tdex` file with **zero internet access** enforced at both the CSP and Electron network layers. Every entry includes its provider preset, account label, masked secret, base URL, tier (`Free` / `Paid`), budget, expiration tracking, searchable model restrictions, notes, and ready-to-paste SDK connection snippets.

---

## 📥 Download

> **Windows 10 / 11 (64-bit) Installer:**  
> [**⬇️ Download `Token Dex Setup 1.0.0.exe`**](https://github.com/vedavyas1235/TokenDex/releases/latest)
>
> *(Maintainer note: After pushing, upload `release/Token Dex Setup 1.0.0.exe` to a GitHub Release — or attach it in a GitHub Issue/PR and replace the `https://github.com/vedavyas1235/TokenDex/releases/latest` link above with the direct attachment URL.)*

### Quick Install Steps
1. Download **`Token Dex Setup 1.0.0.exe`** from the link above.
2. Run the NSIS installer (supports custom install location, Desktop shortcut, and Start Menu shortcut; does not delete your vault data on uninstall).
3. Launch **Token Dex** — no account sign-in or internet connection is required.

> **Note:** Local builds are unsigned (`cscInfo=null`), so Windows SmartScreen may show *"Windows protected your PC"* on first run. Click **More info → Run anyway** if you built or downloaded an unsigned build.

---

## 📸 Screenshots

### Dark Mode Vault & SDK Connection Snippets (16:9)
<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="Token Dex Dark Mode Dashboard and Connection Code" width="100%" />
</p>

### Add / Edit Key Modal with Multi-Account & Offline Model Search (16:9)
<p align="center">
  <img src="docs/screenshots/add-key-modal.png" alt="Token Dex New API Key Modal with Account Selector and Offline OpenRouter Model Catalog" width="100%" />
</p>

### Light Mode & Tray / Quick-Copy Settings (16:9)
<p align="center">
  <img src="docs/screenshots/settings-tray-light.png" alt="Token Dex Light Theme and Tray Quick Copy Settings" width="100%" />
</p>

### Quick-Copy Floating Popup (9:16)
<p align="center">
  <img src="docs/screenshots/quick-popup.png" alt="Token Dex Quick-Copy Floating Popup" width="300" />
</p>

---

## 🚀 Features

- **100% Offline Guarantee:**
  - Enforced Content Security Policy (`connect-src 'none'`) and Electron `session.defaultSession.webRequest.onBeforeRequest` blocking every external HTTP/WebSocket request outside local `file://`, `data:`, and `blob:` assets.
  - Chromium HTTP disk/memory cache is disabled (`disable-http-cache`).
- **Multi-Account Organization:**
  - Group keys under the same provider using per-provider saved accounts (`Default` plus any custom account names you add inline, such as `Personal`, `Work Prod`, or `Claude Team`).
  - See saved key counts per provider and account while adding new entries to avoid duplicate keys.
- **Offline Model Catalog (No Network Needed):**
  - Curated model presets for every built-in provider plus **all 469 OpenRouter models** bundled offline in [`src/vault-core/openrouter-models.json`](src/vault-core/openrouter-models.json).
  - Type-to-search dropdown with instant custom model entry if a brand-new model ID isn't listed yet.
- **Smart Entry Details & Code Blocks:**
  - **Masked Credentials:** Reveal/hide keys on demand, one-click copy for keys, base URLs, and individual model badges.
  - **Metadata Tracking:** `Free` / `Paid` tier badges, Budget field, Expiration Date picker (validates against past dates), and Additional Notes.
  - **Syntax-Highlighted Connection Snippets:** Built-in `highlight.js` code block generating provider-accurate snippets in `Python`, `JavaScript`, `TypeScript`, `Bash / cURL`, `HTTP`, and `JSON` — with a safe `Insert Key` / `Copy` toggle.
- **Quick-Copy Workflow (All Opt-In / Off by Default):**
  - **Run in Background:** Closing the main window releases its heavy renderer memory while keeping Token Dex alive in the Windows System Tray.
  - **Floating Quick-Copy Bubble:** Lightweight `48×48` edge-snapping desktop bubble that opens a compact Quick-Copy popup.
  - **Global Shortcut (`Ctrl+Shift+K`):** Summon the Quick-Copy popup from any app; keys stay masked to the last 2 characters (`••••••••••9b`) with icon-only Reveal (`Eye`) and `Copy` buttons plus smooth horizontal marquee scrolling for long key titles.
- **Encrypted Portable Backups (`.tdexbackup`):**
  - Export password-protected `.tdexbackup` files and inspect backup summaries (`Preview`) before importing in **Merge** or **Replace** mode.
- **Dark & Light Themes:**
  - Instant header toggle next to **Token Dex** and persisted across sessions (including the Quick-Copy popup).

---

## 🤖 Supported Providers

Token Dex includes **11 built-in provider presets** (with custom SVG badges, default base URLs, model catalogs, and official SDK connection templates) plus full **Custom Provider** support:

| Provider | Default Endpoint | Default Language |
| :--- | :--- | :--- |
| **OpenAI** | `https://api.openai.com/v1` | Python |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta` | Python |
| **Anthropic** | `https://api.anthropic.com/v1` | Python |
| **OpenRouter** *(469 offline models)* | `https://openrouter.ai/api/v1` | Python |
| **Groq** | `https://api.groq.com/openai/v1` | Python |
| **DeepSeek** | `https://api.deepseek.com` | Python |
| **Mistral AI** | `https://api.mistral.ai/v1` | Python |
| **Together AI** | `https://api.together.xyz/v1` | Python |
| **Hugging Face** | `https://router.huggingface.co/v1` | Python |
| **xAI (Grok)** | `https://api.x.ai/v1` | Python |
| **Ollama (Local)** | `http://localhost:11434` | Python |
| **Custom Provider** | Configurable | Configurable |

---

## 🔐 Security & Offline Architecture

| Layer | Implementation |
| :--- | :--- |
| **Encryption at Rest** | `AES-256-GCM` authenticated encryption (`TOKENDEX_VAULT_V1` in [`src/vault-core/crypto.ts`](src/vault-core/crypto.ts)) stored locally as `vault.tdex`. |
| **Local Mode (Password OFF)** | Random 256-bit key protected by **Windows DPAPI** via Electron's `safeStorage` ([`src/main/secret-protector.ts`](src/main/secret-protector.ts)). |
| **Password Mode & Backups** | Password-derived key using Node `crypto.scrypt` (`N=32768, r=8, p=1`) + random 16-byte salt + `AES-256-GCM` with magic header AAD. |
| **Renderer Isolation** | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; UI communicates solely over typed IPC in [`src/main/preload.ts`](src/main/preload.ts). |
| **Zero Network / Ports** | Production app loads via `file://` inside Electron (`app.isPackaged`) and opens **zero `localhost` ports**; external requests are canceled in `enforceOfflineNetworkPolicy()`. |

---

## 🧱 Project Structure

```text
TokenDex/
├── build/                        # Windows app icon assets (icon.ico, icon.png)
├── docs/screenshots/             # Showcase screenshots for README
├── src/
│   ├── vault-core/               # Pure Node/TypeScript core (decoupled from Electron/React)
│   │   ├── __tests__/            # Vitest unit tests for vault encryption & backups
│   │   ├── backup.ts             # .tdexbackup encrypted export/import helpers
│   │   ├── crypto.ts             # AES-256-GCM + scrypt key derivation
│   │   ├── openrouter-models.json# Bundled offline catalog of 469 OpenRouter models
│   │   ├── providers.ts          # 11 built-in provider presets & SDK code generators
│   │   ├── schema.ts             # Entry & settings validation and defaults
│   │   ├── types.ts              # Core TypeScript domain types
│   │   └── vault-service.ts      # Stateful vault lifecycle, merge/replace, accounts
│   ├── shared/
│   │   └── ipc.ts                # Typed IPC contract shared across main, preload, renderer
│   ├── main/
│   │   ├── index.ts              # Electron main process, tray, bubble/popup, IPC handlers
│   │   ├── preload.ts            # contextBridge API (window.tokenDex)
│   │   └── secret-protector.ts   # Electron safeStorage (Windows DPAPI) SecretProtector
│   └── renderer/
│       ├── components/           # React 19 UI components (KeyFormModal, QuickPopupView, etc.)
│       ├── utils/                # Browser preview bridge & formatting helpers
│       ├── App.tsx               # Main application shell
│       └── index.css             # Tailwind CSS v4 theme variables & custom styling
├── electron-builder.yml          # Windows NSIS x64 packaging configuration
├── package.json
├── vite.config.ts
└── vitest.config.ts
```

> Because [`src/vault-core/`](src/vault-core) has zero Electron or React dependencies, future planned v2 extensions (such as a browser extension using **Native Messaging** or offline local-sync clients) can reuse the exact encryption and vault format directly.

---

## 🛠️ Development & Building from Source

### Prerequisites
- **Node.js** `22+` and **npm**
- **Windows 10 / 11 (x64)** for packaging the Windows NSIS installer

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode (Vite localhost:5173 + Electron)
npm run dev

# 3. Typecheck both renderer and main TypeScript configs
npm run typecheck

# 4. Run vault-core unit tests (Vitest)
npm test

# 5. Build production renderer & main bundles
npm run build

# 6. Build the Windows NSIS installer (outputs to release/)
npm run package:win
```

*(Note on Browser Preview: Opening `http://localhost:5173` directly in a browser during `npm run dev` activates an in-memory `sessionStorage` preview bridge in [`browser-preview-bridge.ts`](src/renderer/utils/browser-preview-bridge.ts) for UI inspection only — use Electron or the packaged `.exe` for the encrypted `vault.tdex` disk vault.)*

---

## 📄 License

MIT © Token Dex (see [`package.json`](package.json))
