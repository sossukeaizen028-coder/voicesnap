# VocalSnap

Offline-first AI video and voiceover auto-assembly studio for Windows, Android, and Web PWA.

## Core Capabilities
- **100% Offline Core**: Voiceover-driven dynamic clip sizing, 0–100% Ken Burns motion, Auto-Trim Silence & Gap Cutter, Pause-at-Playhead Multi-Clip Inspector, 10 transitions + paired SFX, dual-mode Auto-Captions (Shorts Pop-Up vs YouTube Classic), Multi-Image Scene Compositor, and Green-Screen Presenter Obstacle Avoidance.
- **Optional Local AI & Agent Bridges**: Supports optional offline Google Gemma tiers or bridging to Ollama, ComfyUI, OpenCode, Claude Code, and Antigravity on localhost.
- **Zero-Server P2P QR Sync**: Transfer projects, scripts, and custom asset packs locally between desktop and phone using a QR code and 4-digit pairing PIN.

## Build Targets
- **Web / Installable PWA**: `npm install && npm run build`
- **Windows `.exe`**: `npm run build:electron-exe` (requires `electron` & `electron-builder` on Windows/CI)
- **Android `.apk`**: `npm run build:android-apk` (requires `@capacitor/core`, `@capacitor/android`, & Android SDK)
