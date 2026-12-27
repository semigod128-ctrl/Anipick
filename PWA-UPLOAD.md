# AniPick PWA Upload Checklist

All static files required for Progressive Web App (PWA) validation and app-store packaging (PWABuilder, Google Play Store TWA, Microsoft Store, and iOS Home Screen) are included in this project and emitted to `dist/` on build.

## Included Files

- **Web App Manifest**: `public/manifest.webmanifest` + `public/manifest.json` (linked from `index.html`, emitted to `dist/`)
  - Complete identity fields: `id`, `name`, `short_name`, `description`, `start_url`, `scope`, `display`, `display_override`, `orientation`, `lang`, `dir`, `categories`, `theme_color`, `background_color`, `prefer_related_applications`, `launch_handler`
  - App shortcuts: `Discover`, `Daily feed`, `Watchlist`
  - Separate `any` and `maskable` icons plus `wide` and `narrow` store screenshots
- **Service Worker**: `public/sw.js` (served at `/sw.js` in dev; compiled with Workbox precaching into `dist/sw.js` on build)
  - Precaches the app shell with zero duplicate entries
  - Runtime caching for Google Fonts, anime artwork (`cdn.myanimelist.net`, `s4.anilist.co`), and Jikan API responses
  - Excludes `/api/`, `/__/`, and `/.well-known/` from navigation fallback
- **Icons & Favicon**:
  - `public/icon.svg` (scalable vector icon)
  - `public/favicon.ico` (multi-size 16×16 & 32×32 ICO)
  - `public/apple-touch-icon.png` (180×180 opaque PNG for iOS Safari)
  - `public/pwa-192x192.png` (192×192 `purpose: "any"`)
  - `public/pwa-512x512.png` (512×512 `purpose: "any"`)
  - `public/pwa-maskable-192x192.png` (192×192 `purpose: "maskable"` with safe-zone margin)
  - `public/pwa-maskable-512x512.png` (512×512 `purpose: "maskable"` with safe-zone margin)
  - `public/pwa-1024x1024.png` (1024×1024 opaque store listing icon)
- **Store Preview Screenshots**:
  - `public/screenshots/desktop-wide.png` (1280×720, `form_factor: "wide"`)
  - `public/screenshots/mobile-narrow.png` (750×1334, `form_factor: "narrow"`)
- **Supporting Upload Files**:
  - `public/.well-known/assetlinks.json` (Android Digital Asset Links template)
  - `public/offline.html` (standalone offline fallback page)
  - `public/privacy-policy.html` (store-required privacy policy page)
  - `public/browserconfig.xml` (Windows / Edge tile config)
  - `public/robots.txt`

## Before Submitting to Google Play (TWA / APK)

1. Deploy this app with `npm run build` to your public HTTPS domain.
2. Package the live URL with [PWABuilder](https://www.pwabuilder.com) or Bubblewrap (`@bubblewrap/cli`) to generate your signed `.aab` / `.apk` and signing key.
3. Replace the placeholder `package_name` and `sha256_cert_fingerprints` values in `public/.well-known/assetlinks.json` with your real Play App Signing package name and SHA-256 fingerprint, then redeploy so Android removes the browser address bar inside the installed app.
4. Enter `<your-domain>/privacy-policy.html` as the Privacy Policy URL in your store listing.
