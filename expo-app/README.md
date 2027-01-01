# ReQR

**Scan. Save. Travel.**

ReQR is a lightweight, offline-first React Native + Expo mobile app (iOS & Android) designed to solve a real commuter problem: folded, creased, or damaged paper metro QR tickets that fail at entry/exit gates and cause long queues.

Scan your own physical ticket once (or import a photo from your gallery), verify that the regenerated digital QR decodes to the **exact same payload**, save it locally in SQLite, and display a crisp, high-contrast full-screen QR code on your phone.

> **Important Notice:** ReQR reproduces existing QR data verbatim and does **not** create, modify, or validate travel entitlements. Metro gate acceptance depends on your transit operator. Always keep your original physical ticket until your journey is complete.

---

## Features

- **100% Offline** — No backend, no accounts, no analytics, no advertisements, and no network dependency inside metro stations.
- **Real-Time QR Scanning** — Fast back-camera scanner with animated reticle, flashlight toggle, haptic feedback, permission handling, single-scan callback lock, and camera resource cleanup on blur/unmount.
- **Gallery Image Import** — Decode QR codes directly from local screenshots or photos using `expo-image-picker` and `expo-camera`'s native `scanFromURLAsync`.
- **Verbatim Replication & Round-Trip Verification** — Never trims or mutates the scanned payload. Re-encodes offline via `qrcode`, renders the matrix with a 4-module quiet zone, and decodes it back via `jsQR` to confirm an exact character-for-character match before saving.
- **Unsupported Payload Rejection** — Rejects empty strings, unpaired UTF-16 surrogates, non-printable binary/control characters, and payloads exceeding QR Version 40-M capacity (`2,331` UTF-8 bytes) rather than producing an incorrect QR code.
- **Local SQLite Storage** — Stores tickets strictly on-device (`expo-sqlite`) sorted by recently scanned, with SHA-256 `payload_hash` uniqueness to prevent accidental duplicates.
- **Ticket Management** — Rename tickets (updates label only; never modifies QR data), view details, delete individual tickets with confirmation, or clear all tickets from Settings.
- **Full-Screen Gate Presentation** — Pure `#FFFFFF` background, pure `#000000` QR modules, proper quiet zone, zero decorative clutter around the code, automatic brightness boost (with AppState-aware restoration on exit/background), and screen keep-awake.
- **Themes & Preferences** — Light, Dark, and System theme options, Inter typography, haptic feedback toggle, and automatic brightness toggle persisted in SQLite.

---

## Tech Stack

- **React Native** `0.79.6` + **Expo** SDK `53`
- **TypeScript** (`strict: true`)
- **Expo Router** (file-based navigation & tabs)
- **Expo Camera** (`CameraView` + `scanFromURLAsync`)
- **Expo Image Picker**
- **react-native-qrcode-svg** + `react-native-svg`
- **qrcode** + **jsqr** (offline matrix generation & round-trip verification)
- **Expo SQLite**
- **Expo Brightness** & **Expo Keep Awake**
- **Expo Haptics**
- **Lucide React Native** icons
- **@expo-google-fonts/inter** (bundled offline fonts)

---

## Project Architecture

```text
expo-app/
├── app/                   # Expo Router screens
│   ├── _layout.tsx        # Root font loading, SQLite init, ThemeProvider, Stack
│   ├── index.tsx          # Minimal splash screen -> auto-navigates to tabs
│   ├── (tabs)/
│   │   ├── _layout.tsx    # Bottom tabs: Home, My Tickets, Settings
│   │   ├── index.tsx      # Home screen
│   │   ├── tickets.tsx    # My Tickets list (sort, rename, delete, details)
│   │   └── settings.tsx   # Theme, haptics, auto-brightness, clear all, legal
│   ├── scanner.tsx        # Real-time camera QR scanner
│   ├── preview.tsx        # Digital QR preview & verification status
│   ├── fullscreen.tsx     # Distraction-free high-contrast full-screen QR
│   └── ticket/[id].tsx    # Saved ticket details
├── components/            # Reusable UI primitives (BrandLogo, AppButton, AppCard, QRCodeDisplay, modals...)
├── features/              # Feature-scoped UI (scanner overlay, ticket row, setting row)
├── hooks/                 # Custom hooks (useTheme, useSettings, useTickets, useGalleryImport, useFullscreenBrightness)
├── services/              # QR replication/verification, SHA-256 hash, gallery scan, brightness, haptics, in-memory handoff
├── database/              # SQLite schema, connection singleton, ticket & settings repositories
├── utils/                 # UTF-8 encoding, control-char/label validation, date formatting
├── constants/             # App metadata, QR limits, privacy policy, about text, notices
├── types/                 # Strongly typed Ticket, Settings, and QR interfaces
├── theme/                 # Centralized design tokens & ThemeContext
├── assets/                # App icon, adaptive icon, splash icon, favicon
└── tests/                 # Automated Node/TS unit tests (QR verification, SHA-256, helpers)
```

---

## Design System

- **Primary:** `#2563EB`
- **Light Background:** `#F8FAFC` / **Surface:** `#FFFFFF`
- **Dark Background:** `#0F172A` / **Surface:** `#1E293B`
- **Primary Text:** `#0F172A` (light) / `#F8FAFC` (dark)
- **Secondary Text:** `#64748B` (light) / `#94A3B8` (dark)
- **Success:** `#16A34A` · **Error:** `#DC2626`
- **Typography:** Inter (bundled locally)
- **Spacing:** 8-point grid
- **Radii:** Cards `16px` · Buttons `12px` · Min touch target `44px`

---

## Setup & Development

```bash
cd expo-app
npm install --legacy-peer-deps

# Start Expo dev server (local network)
npm start

# Start Expo dev server with tunnel (for remote device testing in Expo Go)
npm run tunnel

# Type-check TypeScript
npm run typecheck

# Run automated unit tests
npm test
```

---

## Building for Android & iOS

With [EAS CLI](https://docs.expo.dev/eas/) installed and logged in:

```bash
# Development client or preview APK/IPA
npx eas build --platform android --profile preview
npx eas build --platform ios --profile preview

# Production builds
npx eas build --platform android --profile production
npx eas build --platform ios --profile production
```

Or generate native projects locally with Expo Prebuild:

```bash
npx expo prebuild
npx expo run:ios
npx expo run:android
```

---

## Testing Checklist

Automated unit tests (`npm test`) verify:
- Numeric, URL (with query params, hashes, `+`, trailing spaces), signed JSON, multi-line (`LF`/`CR`/`TAB`), and UTF-8 multi-byte round-trip encode → decode integrity
- Rejection of empty, unsupported control-char/binary, unpaired-surrogate, and oversized (`> 2,331` bytes) payloads
- Deterministic SHA-256 duplicate detection (verified against NIST `"abc"` vector)
- Label validation, payload format detection, preview truncation, date formatting, and verbatim in-memory handoff

Device QA scenarios to verify on physical iOS and Android devices:
- Real-time scanning of intact, folded, or low-light paper tickets (with flashlight)
- Camera permission granted, denied (Open Settings fallback), and gallery import
- Offline airplane-mode ticket replication and persistence across app restart
- Automatic brightness boost in full-screen QR and restoration on exit / app background
- Light, Dark, and System theme switching
- Real metro gate acceptance (test only with transit operator permission)

---

## Known Limitations

- **Raw Binary QR Payloads:** React Native's camera barcode API delivers QR content as a UTF-16 string. Raw binary QR codes containing non-printable control bytes or unpaired surrogates cannot be reliably preserved verbatim and are intentionally rejected with an explanation rather than outputting a corrupted code.
- **Operator Acceptance:** Some transit systems use dynamic/rotating QR codes, encrypted binary payloads, or policies requiring the original paper ticket. Round-trip verification confirms accurate replication of the scanned string—it does not verify ticket validity, balance, or expiry.
- **Brightness Permissions:** `expo-brightness` adjusts the app window brightness without requiring Android `WRITE_SETTINGS` system permission; exact restoration behavior can vary slightly across OEM Android skins.
- **No Automated Camera E2E in Headless CI:** Camera scanning, flashlight, haptics, and brightness hardware APIs require testing on a physical device.
