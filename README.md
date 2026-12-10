<div align="center">

<img src="./public/icon.svg" alt="VocalSnap logo" width="112" />

# VocalSnap

**100% offline-first video and voiceover auto-assembly studio for Windows, Android, and the browser.**

![License: MIT](https://img.shields.io/badge/License-MIT-F5B451.svg?style=flat-square)
![Offline Ready](https://img.shields.io/badge/Runtime-100%25%20Offline-7FE3F0.svg?style=flat-square)
![Targets](https://img.shields.io/badge/Targets-PWA%20%7C%20EXE%20%7C%20APK-EDF4F6.svg?style=flat-square)

</div>

VocalSnap is a zero-server, no-login video editor built around spoken voiceovers and long-form recordings. Drop a folder of clips, images, or full-day footage, match clip lengths directly to spoken sentences, cut dead air across all tracks, composite cutouts with WebGL transitions, and export without uploading media to any cloud server.

![VocalSnap quick start walkthrough](./docs/demo.svg)

## Table of Contents

- [Why I Built This](#why-i-built-this)
- [Core Features](#core-features)
- [Architecture](#architecture)
- [Downloading &amp; Installation](#downloading--installation)
- [Usage](#usage)
- [Available Scripts](#available-scripts)
- [Project Structure](#project-structure)
- [Build &amp; Deployment (PWA, EXE, APK)](#build--deployment-pwa-exe-apk)
- [Configuration &amp; Troubleshooting](#configuration--troubleshooting)
- [License](#license)

## Why I Built This

Most automated video editors force creators to upload gigabytes of raw footage, pay monthly subscriptions, or lock every image onto rigid 5-second timers.

VocalSnap runs directly on the user's hardware using browser Canvas/WebGL shaders, Web Audio waveforms, IndexedDB/OPFS local persistence, and optional localhost model bridges (`Ollama`, `ComfyUI`, `OpenCode`, `Claude Code`, `Antigravity`).

> **Heads up:** Core editing, timeline assembly, silence trimming, green-screen chroma-keying, WebGL transitions, and canvas export work offline with zero downloads or API keys. Optional local AI tiers only activate if you choose to connect or download them.

## Core Features

- **Full-Day Story Auto-Condenser**: Upload 1 to 8+ hours of morning-to-night footage and condense dead air to an exact `8 min`, `10 min`, `20 min`, or custom minute target while preserving Morning -> Afternoon -> Evening chronology.
- **Voiceover-Driven Clip Sizing**: Sizes each clip to its matching spoken sentence duration with `0%–100%` percentage-scaled Ken Burns keyframes (`Start / Mid / End`).
- **Auto-Trim Silence & Ripple Cutter**: Strips silent dead air from voiceovers and SFX cues and ripples video, overlay, and caption tracks together.
- **6-Track Multi-Pane Studio**: Resizable split-pane workspace (`react-resizable-panels`) with `Video`, `Overlay`, `Captions`, `VO`, `SFX`, and `BGM` tracks, `WaveSurfer.js` audio waveforms, J-K-L shuttle, `C` razor split, and `Ctrl+K` command palette.
- **WebGL Transitions & Spatial Canvas Fixes**: `gl-transitions` GLSL shaders at clip boundaries, `react-konva` spatial annotation boxes (double-click preview monitor to target cutout feathering or focus blur), and green-screen PiP obstacle avoidance.
- **Zero-Server QR P2P Sync & NLE Export**: Render WebM directly in-browser, export Premiere XML / DaVinci EDL / `.vocalsnap` portable backups, or pair desktop and phone via QR + 4-digit PIN.

## Architecture

Click any node in the diagram to jump straight to its source module.

```mermaid
flowchart LR
  UI["App Shell & Launch Flow<br/>src/App.tsx"] --> Panels["Resizable 6-Track Workbench<br/>src/components/TimelineWorkspaceView.tsx"]
  Panels --> Monitor["Live Preview & GLSL Stage<br/>src/components/PreviewMonitor.tsx"]
  Panels --> Wave["Web Audio Waveforms<br/>src/components/WaveSurferTrack.tsx"]
  UI --> Condenser["Full-Day Story Condenser<br/>src/engines/storyCondenserEngine.ts"]
  UI --> Timeline["Ripple, Keyframes & Fixes<br/>src/engines/timelineEngine.ts"]
  UI --> Matte["Subject Cutout & Chroma<br/>src/engines/subjectMatteEngine.ts"]
  UI --> Storage["IndexedDB + OPFS Auto-Save<br/>src/engines/storageEngine.ts"]
  UI --> Export["WebM Renderer & EXE/APK Guides<br/>src/components/ExportBridgeSyncView.tsx"]

  click UI "./src/App.tsx" "Open src/App.tsx"
  click Panels "./src/components/TimelineWorkspaceView.tsx" "Open TimelineWorkspaceView.tsx"
  click Monitor "./src/components/PreviewMonitor.tsx" "Open PreviewMonitor.tsx"
  click Wave "./src/components/WaveSurferTrack.tsx" "Open WaveSurferTrack.tsx"
  click Condenser "./src/engines/storyCondenserEngine.ts" "Open storyCondenserEngine.ts"
  click Timeline "./src/engines/timelineEngine.ts" "Open timelineEngine.ts"
  click Matte "./src/engines/subjectMatteEngine.ts" "Open subjectMatteEngine.ts"
  click Storage "./src/engines/storageEngine.ts" "Open storageEngine.ts"
  click Export "./src/components/ExportBridgeSyncView.tsx" "Open ExportBridgeSyncView.tsx"
```

## Downloading & Installation

### Option 1: Download the Project ZIP

1. In Google AI Studio Build, click the **Download App** icon (down-arrow button) in the top-right toolbar above the preview, or open the project menu (`⋮`) and select **Download as ZIP**.
2. Extract the downloaded `.zip` folder anywhere on your PC.
3. Open a terminal inside the extracted folder and install dependencies:

```bash
npm install
npm run dev
```

### Windows PowerShell

```powershell
if (!(Get-Command node -ErrorAction SilentlyContinue)) { winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements }; npm install; npm run dev
```

Open `http://localhost:3000` in your browser once Vite starts.

## Usage

1. On the entry screen, choose an optional offline Gemma tier or click **Skip & Continue Offline** to open a clean, blank project immediately.
2. Open **Media** to drop a master folder of clips/images or load long recordings into the **Full-Day Story & Long Footage Auto-Condenser**.
3. Switch to **Timeline** to inspect neighboring clips (`#N-1`, `#N`, `#N+1`), adjust `Start / Mid / End` keyframes, pick WebGL boundary transitions, or double-click the preview monitor to pin spatial fixes.
4. Open **Export** to render video in-browser, download Premiere XML / DaVinci EDL / `.vocalsnap` backups, or generate `.exe` and `.apk` installers.

## Available Scripts

- `npm run dev` — Start local development server on port `3000` (`vite --port=3000 --host=0.0.0.0`)
- `npm run build` — Build production web bundle into `dist/` (`vite build`)
- `npm run preview` — Preview the production build locally (`vite preview`)
- `npm run lint` — Type-check the TypeScript codebase (`tsc --noEmit`)
- `npm test` — Run all 23 unit tests across `timelineEngine`, `storyCondenserEngine`, `subjectMatteEngine`, and `megaAssetVault`
- `npm run build:electron-exe` — Build web bundle and package Windows `.exe` installer via `electron-builder`
- `npm run build:android-apk` — Build web bundle, sync Capacitor Android project, and compile release `.apk`
- `npm run clean` — Remove generated `dist` output (`rm -rf dist server.js`)

## Project Structure

```text
VocalSnap/
├── .github/
│   └── workflows/
│       └── release.yml            # Automated Windows .exe and Android .apk CI build
├── docs/
│   └── demo.svg                   # Animated SVG terminal quick-start walkthrough
├── electron/
│   └── main.cjs                   # Hardened Electron desktop window loader
├── public/
│   ├── icon.svg                   # VocalSnap play-waveform vector logo
│   ├── pwa-192x192.png            # PWA & mobile launcher icon
│   ├── pwa-512x512.png            # High-res PWA icon
│   └── pwa-maskable-512x512.png   # Android adaptive maskable icon
├── src/
│   ├── components/                # LaunchWizard, PreviewMonitor, TimelineWorkspaceView, WaveSurferTrack, etc.
│   ├── data/                      # Mega asset vault, templates library, blank/sample project factories
│   ├── engines/                   # Audio synth, GL transitions, media tagger, storage, story condenser, matte, timeline
│   ├── types/                     # Shared TypeScript interfaces (studio.ts)
│   ├── App.tsx                    # Top-level 3-zone header, history stack, shortcuts, and view routing
│   ├── index.css                  # Tailwind v4 theme tokens & Obsidian Black studio styles
│   └── main.tsx                   # React root mount
├── capacitor.config.ts            # Android Capacitor build config (com.vocalsnap.studio)
├── electron-builder.yml           # Windows NSIS + portable .exe target config
├── index.html                     # Entry HTML with fonts & PWA metadata
├── LICENSE                        # MIT License
├── package.json                   # Dependencies and build scripts
├── tsconfig.json                  # TypeScript compiler options
└── vite.config.ts                 # Vite + VitePWA offline precache config
```

## Build & Deployment (PWA, EXE, APK)

### Installable PWA (Chrome / Edge / Android)

Run `npm run build` and serve `dist/` over HTTPS (or `npm run preview` locally). Click the **Install** button in the top bar or browser address bar to install VocalSnap as a standalone offline app.

### Windows Desktop (`.exe`)

1. Install Node.js 22 LTS.
2. Run:
   ```bash
   npm install
   npx --yes electron electron-builder --version >/dev/null 2>&1 || npm install -D electron electron-builder
   npm run build:electron-exe
   ```
3. Output installers (`VocalSnap-1.0.0-win-x64.exe` NSIS setup + portable `.exe`) appear in `release/`.

### Android Mobile (`.apk`)

1. Install Java 21 (Temurin) and Android Studio / Android SDK.
2. Run:
   ```bash
   npm install
   npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npm run build
   npx cap sync android
   cd android && ./gradlew assembleDebug
   ```
3. The APK is output at `android/app/build/outputs/apk/debug/app-debug.apk`.
4. Alternatively, push this repository to GitHub and trigger `.github/workflows/release.yml` under **Actions** to build both `.exe` and `.apk` artifacts automatically in the cloud.

## Configuration & Troubleshooting

<details>
<summary>Environment Variables (.env.example)</summary>

VocalSnap requires **no environment variables** for offline editing. Optional `.env.example` entries exist only for hosted previews:

- `GEMINI_API_KEY` — Optional key if integrating external Gemini requests outside offline mode.
- `APP_URL` — Hosting URL used by external preview links.

</details>

<details>
<summary>Troubleshooting</summary>

- **Electron opens to a blank window**: Confirm `vite.config.ts` keeps `base: './'` and run `npm run build` before launching `electron .`.
- **Android Gradle fails on Java version**: Set `JAVA_HOME` to JDK 21 before running `./gradlew assembleDebug`.
- **Same folder/file does not re-trigger upload**: File inputs clear their selection automatically after import; re-select the folder or drag-and-drop directly onto the Media dropzone.
- **Tests or type-check fail after edits**: Run `npm test && npm run lint` to verify all 4 pure-logic test suites and TypeScript types.

</details>

## License

Released under the [MIT License](LICENSE).
