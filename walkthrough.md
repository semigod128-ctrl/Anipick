# Security Summary

## Reviewed Files

- `/index.html`
- `/app.js`
- `/data.js`
- `/src/firebase-client.ts`
- `/firestore.rules`
- `/styles.css`
- `/vite.config.ts`

## Issues Resolved

| Area | What We Found | How It Was Fixed |
| --- | --- | --- |
| Inline DOM event handlers | Poster, banner, gallery, and avatar `<img>` tags used inline `onload="..."` and `onerror="..."` attributes inside HTML template strings, weakening Content Security Policy compatibility. | Replaced all inline attributes with delegated capture-phase `load` and `error` listeners in `/app.js` that also perform automatic broken-poster recovery. |
| Inline style color validation | Swatch colors (which can be loaded from browser storage or imported JSON backups) were interpolated directly into `style="background-color:..."` without format validation. | Added `safeHexColor()` enforcing a strict 6-digit hex pattern (`/^#[0-9a-fA-F]{6}$/`) with a safe default fallback before every style interpolation and watchlist normalization. |
| Watchlist backup import validation | Adding portable JSON backup import introduces untrusted user file input into local state and cloud sync. | Enforced a 200 KB file size cap, strict JSON parsing, anime ID format checks, URL protocol filtering (`safeHttpUrl()`), hex swatch sanitization (`safeHexColor()`), numeric clamping, and a 100-item cap before saving or uploading. |

## Safeguards Verified

| Safeguard | Implementation |
| --- | --- |
| Output encoding | All dynamic titles, synopses, studios, genres, and user notes are HTML-escaped via `esc()` before rendering. |
| URL safety | External streaming links, trailers, posters, and avatars are restricted to `http://` and `https://` via `safeHttpUrl()` and open with `rel="noopener noreferrer"`. |
| Account & database isolation | Google Sign-In runs through the bundled Firebase Auth SDK with cascading persistence; Firestore rules enforce `request.auth.uid == userId`, strict field allowlists, type/size bounds, and immutable `ownerId`/`createdAt`. |
| Dependency health | Ran `bun audit` across all 441 installed packages with 0 vulnerabilities reported. |
| Live client security scan | Added an on-demand 8-point client security scan inside the footer **System & security** dialog to continuously verify transport security, HTML escaping, URL filtering, swatch CSS guarding, external link attributes, zero inline handlers, storage hygiene, and account isolation. |

## PoC Verification

### 1. Inline DOM Event Handler Elimination
1. Inspect rendered HTML templates across Discover cards, Pick of the day hero, Daily feed rows, Detail dialog, and Auth header in `/app.js`.
2. Confirm zero `onload=` or `onerror=` attributes remain in generated markup.
3. Open **System & security -> Security scan** and confirm **Zero inline event handlers** reports `Pass` (0 attributes across all DOM nodes).

### 2. Swatch CSS Injection Guard
1. Supply a crafted swatch value such as `"red; background:url(javascript:alert(1))"` to `safeHexColor()` (or via a tampered `anipick-watchlist` storage entry).
2. Confirm `safeHexColor()` rejects the input and returns the safe default `#24478F`, while valid 6-digit hex values such as `#24463C` pass through unchanged.
3. Open **System & security -> Security scan** and confirm **Color swatch CSS guard** reports `Pass`.

### 3. Untrusted Watchlist JSON Import Sanitization
1. Attempt to import a JSON file containing invalid IDs (e.g., `../admin`), `javascript:` image URLs, oversized notes (> 500 chars), or malformed swatch strings.
2. Confirm `importWatchlistBackupFile()` rejects invalid IDs, strips non-HTTP(S) URLs via `safeHttpUrl()`, clamps notes and numeric fields via `normalizeWatchlistEntry()`, and enforces the 200 KB file size limit.
