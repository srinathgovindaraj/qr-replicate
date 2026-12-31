# ReQR

Scan folded, creased, or faded paper metro tickets and instantly replicate a razor-sharp, high-contrast digital QR code so gate scanners read it on the first try.

## Features

- **Live Camera & Photo Scanner** — combines native `BarcodeDetector` (when supported) with bundled `jsQR`, contrast stretching for faded thermal ink, and Bradley-Roth local adaptive thresholding (**Crease Boost**) to erase shadows across folded paper.
- **Exact Byte-for-Byte Replication** — preserves UTF-8 text, URLs, JSON, and raw binary QR payloads verbatim into crisp `#000000` on `#FFFFFF` vector SVG with a 4-module quiet zone.
- **Zero-Scroll Mobile Design (iPhone 17 ready)** — pure-white minimalist layout with Dynamic Island and Home Indicator safe areas, floating frosted-glass bottom dock (`Pass`, `Scan`, `History`, `Create`) plus quick Gate button, `16px` no-zoom inputs, and crisp duotone `180×180` Home Screen PNG icon.
- **Full-Screen Gate Mode** — pure-white `100dvh` overlay with `Small / Auto / Max` sizing and Screen Wake Lock.
- **Offline-First & Private** — all QR libraries are bundled locally (`public/vendor/qr-libs.js`), no external font/CDN requests, service worker offline fallback, and recent passes (last 10) stored strictly on-device in `localStorage`.
- **Save / Share PNG & Inspect** — native iOS Share Sheet support (fallback to 1024×1024 PNG download), Copy Data, Error Correction (`L / M / Q / H`), QR Size (`S / M / L`), and raw payload inspector.

## Run Locally

```bash
bun install      # or: npm install
bun run build    # rebuilds public/vendor/qr-libs.js (already committed)
npm start        # runs Node.js server at http://localhost:8080
```

## Live Deployment

Hosted at [qr-replicate-273532508265.asia-southeast1.run.app](https://qr-replicate-273532508265.asia-southeast1.run.app).
