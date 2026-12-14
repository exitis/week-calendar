---
schema: week-calendar-changelog/v1
version: 1.0.0
release_candidate: v1.0.8
release_date: 2026-12-14
timezone_verified: Asia/Kolkata
viewport_verified: 375x812
baseline:
  repo: https://github.com/exitis/week-calendar
  commit: 31c5370
  files: 14
  bytes: 87149
  lines: 2954
release:
  files_tracked: 19
  bytes_tracked: 211381
  lines_tracked: 6227
  delta_files: +5
  delta_bytes: +124232
  delta_lines: +3273
  added: 5
  modified: 13
  identical: 1
data_schema:
  storage_key: wk2
  legacy_key: wk
  schema_version: 7
  backup_types:
    - week-calendar-data
    - week-calendar-settings
service_worker:
  file: public/sw.js
  cache_name: week-calendar-v12
  precached_assets: 14
target_platforms:
  - web-static
  - pwa-offline
  - android-tauri-v2
  - windows-tauri-v2
---

# Changelog — Week Calendar v1.0.0

**Release Date:** Monday, December 14, 2026  
**Baseline:** `exitis/week-calendar@31c5370` (`14` files · `87,149 bytes` · `2,954 lines`)  
**Release Build (`v1.0.0` / `v1.0.8 RC`):** `19` core files (`211,381 bytes` · `6,227 lines`) — `+5` added, `13` modified, `1` identical (`+124,232 bytes` · `+3,273 lines`)  
**Data Schema:** `localStorage['wk2']` (Schema `v7`, automatic migration from legacy `wk`)  
**Target Platforms:** Zero-build Static Web (GitHub Pages, Cloudflare Pages, Netlify, `file://`), Offline PWA (`week-calendar-v12`), Android `.apk` (Tauri v2 + Rust + Kotlin notifications), Windows `.exe`/`.msi` (Tauri v2)

This document is structured for both human engineers and AI coding agents. It records the complete baseline-to-release file inventory, non-negotiable architectural and design invariants, and the full chronological engineering log from `v1.0.0` through `v1.0.8` on December 14, 2026.

---

## 1. Complete File-by-File Inventory

| Status | File Path | Baseline (`31c5370`) | Release (`v1.0.0`) | Delta | Role & Key Changes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADDED** | `public/js/lunar.js` | — | `11,836 B` (`306 L`) | `+11,836 B` (`+306 L`) | 25-term Meeus Ch. 25/47 + `ΔT (+69.2s)` + astronomical local sunrise + live Tithi transitions + Vriddhi/Kshaya + 100% Drik Panchang 2026 sync |
| **ADDED** | `public/js/settings-sheet.js` | — | `23,657 B` (`604 L`) | `+23,657 B` (`+604 L`) | Modular Settings sheet, Theme/Season/Lunar/Numbering/Week-start controls, zero-jump Backup & Sync drawer (Personal Data vs. Shareable Preset) |
| **ADDED** | `public/js/sheet.js` | — | `11,269 B` (`330 L`) | `+11,269 B` (`+330 L`) | Reusable swipe-to-dismiss & scroll-linked modal bottom sheet engine with circular `Tab` focus trap and `rollText` |
| **ADDED** | `public/js/week-sheet.js` | — | `15,083 B` (`399 L`) | `+15,083 B` (`+399 L`) | Interactive Week Detail sheet with prev/next swipe carousel, Dual-Twin Rhythm tiles, inline rating, and Rich Notes editor |
| **ADDED** | `public/sw.js` | — | `1,761 B` (`66 L`) | `+1,761 B` (`+66 L`) | Offline-first Service Worker (`week-calendar-v12`) pre-caching all 14 core local assets with stale-while-revalidate |
| **MODIFIED** | `public/js/app.js` | `39,724 B` (`1,110 L`) | `59,874 B` (`1,505 L`) | `+20,150 B` (`+395 L`) | Current Week hero, Dual-Twin Rhythm tiles, Rich Notes + Focus Modal, idempotent `sanitizeNoteHtml()`, Long-Press Peek Popover, optical `35%` scrubber, SW registration |
| **MODIFIED** | `public/styles.css` | `17,821 B` (`1,034 L`) | `46,791 B` (`1,927 L`) | `+28,970 B` (`+893 L`) | Warm Stone Light + Apple HIG 4-Step Warm Obsidian Dark Mode, 3-step day tile depth, continuous `56px` spine, unified `blur(16px)` & `--ez` tokens |
| **MODIFIED** | `public/js/state.js` | `7,148 B` (`241 L`) | `11,222 B` (`342 L`) | `+4,074 B` (`+101 L`) | `wk2` Schema `v7`, Personal Data vs. Shareable Settings Preset isolation, stale-timestamp (`nextTs < state.ts`) cross-tab guard, `12k`/`2MB` caps, `saveNow()` |
| **MODIFIED** | `public/js/colors.js` | `2,943 B` (`90 L`) | `6,356 B` (`166 L`) | `+3,413 B` (`+76 L`) | OKLCH perceptually uniform curves + sRGB chroma clamping + India 6 Ritus (IMD-calibrated) + Northern & Southern Hemisphere palettes |
| **MODIFIED** | `public/js/dates.js` | `4,702 B` (`132 L`) | `7,393 B` (`203 L`) | `+2,691 B` (`+71 L`) | 300-year audited (`1900–2199`) 3-mode week engine (`Jan 1 Sun`, `Jan 1 Mon`, `ISO 8601`), India 6 Ritus boundaries, `relativeWeekLabel()` |
| **MODIFIED** | `public/js/gestures.js` | `4,243 B` (`149 L`) | `4,988 B` (`167 L`) | `+745 B` (`+18 L`) | Unified `pan()` with `pointercancel` safety, adaptive scrubber damping (`0.20–0.46`, `260ms` settle), optical `35%` eye-level `centerTop()` |
| **MODIFIED** | `public/manifest.webmanifest` | `269 B` (`11 L`) | `444 B` (`18 L`) | `+175 B` (`+7 L`) | Full PWA standalone metadata (`scope: "./"`, `start_url: "./index.html"`, `any maskable` icon) |
| **MODIFIED** | `public/index.html` | `2,312 B` (`46 L`) | `2,143 B` (`47 L`) | `-169 B` (`+1 L`) | Zero-flash pre-paint theme script reading `wk2` + `<script defer>` loading for all 9 JS modules |
| **MODIFIED** | `AGENTS.md` | `1,525 B` (`15 L`) | `1,846 B` (`18 L`) | `+321 B` (`+3 L`) | Updated architecture map and coding conventions for new modules |
| **MODIFIED** | `README.md` | `4,992 B` (`77 L`) | `5,290 B` (`80 L`) | `+298 B` (`+3 L`) | Updated user guide, design philosophy, project structure, and deployment instructions |
| **MODIFIED** | `index.html` | `267 B` (`10 L`) | `297 B` (`10 L`) | `+30 B` (`0 L`) | Updated root redirect to `./public/index.html` |
| **MODIFIED** | `netlify.toml` | `512 B` (`23 L`) | `476 B` (`23 L`) | `-36 B` (`0 L`) | Updated publish and cache/security header rules |
| **MODIFIED** | `public/_headers` | `352 B` (`15 L`) | `316 B` (`15 L`) | `-36 B` (`0 L`) | Updated Cloudflare Pages cache and security headers |
| **IDENTICAL** | `public/icon.svg` | `339 B` (`1 L`) | `339 B` (`1 L`) | `0 B` (`0 L`) | Unchanged vector app icon |

---

## 2. Architectural & Design Invariants

Future AI agents and human contributors MUST preserve the following invariants:

### 2.1 Zero-Build Portable Frontend
- `public/` uses zero frameworks, zero bundlers, and zero external runtime dependencies.
- All modules attach to `window.WC` via IIFE and load with `<script defer>` in strict dependency order (`dates.js` → `lunar.js` → `colors.js` → `state.js` → `gestures.js` → `sheet.js` → `week-sheet.js` → `settings-sheet.js` → `app.js`).
- All asset, manifest, and Service Worker paths MUST remain relative (`./...`) so the app runs identically on GitHub Pages subpaths, Cloudflare Pages, Netlify, `file://`, and Tauri v2 `frontendDist`.

### 2.2 Fixed Color Channel Semantics & Accessibility
- **Warm Amber = Now:** Reserved exclusively for today, the current week, and the active tab. Never reuse amber for ratings or seasonal hues.
- **OKLCH Season Hues = When:** Computed in perceptually uniform OKLCH (`colors.js`) with sRGB chroma gamut-clamping (preserving lightness) so every lived solid badge and future text passes **WCAG 2.2 AA (`>= 4.5:1`)** across all 365 days in Light and Dark themes.
- **Okabe–Ito Palette = Rating:** Colorblind-safe vermillion, slate, and bluish-green (`Rough` / `Okay` / `Strong`) tint day cells only—never the week number.

### 2.3 Surface Elevation, Theme & Calm Technology Grammar
- **Apple HIG 4-Step Warm Obsidian Dark Mode:** `#0c0c0b` canvas → `#181816` cards → `#22221f`–`#252521` elevated tiles → `#32322d` Today spotlight with `#f3f2ee` off-white text (zero pure `#000000`/`#ffffff` OLED halation).
- **Conscious 3-Step Day Tile Depth (Material Design 3 Tonal Elevation):** Past (`.d.p` recessed warm stone / `#131311`) → Upcoming (`.d` open runway `28% --bg` / `#22221f`) → Today (`.d.t` elevated spotlight `2px solid var(--ink)`).
- **Continuous Swiss-Ledger Spine:** Hairline vertical spine locked at `left: 56px` (`.row::after` aligned with `.wh-days::before`) from Week 1 to Week 52.
- **Glass & Motion Tokens:** Overlays (`.sh-top`, `.nf-ov`, `.peek-card`) use unified `backdrop-filter: blur(16px)` and `--ez` (`cubic-bezier(.2, 0, 0, 1)`). Respect `prefers-reduced-motion` in every animation.
- **Context Menu Restraint:** Hide unavailable actions (e.g., rating future weeks) instead of rendering disabled/dimmed controls.

### 2.4 Calendar, Panchang & Lunar Precision
- **UTC-Midnight Date Math (`dates.js`):** All calendar math uses UTC-midnight millisecond timestamps (`DAY_MS = 864e5`) and cached `Intl.DateTimeFormat` instances to prevent DST drift and per-frame allocations across `1900–2199`.
- **Remap on Structure Change:** Always call `WC.state.remapEntries(oldMode, oldStart)` whenever week numbering mode (`jan1` vs `iso`) or week start day (`0` Sun vs `1` Mon) changes.
- **Astronomical Panchang (`lunar.js`):** Uses 25-term Meeus Ch. 25/47 lunar/solar longitude + Terrestrial Time `ΔT (+69.2s)` + astronomical local sunrise (`IST +05:30` -> New Delhi `28.6139°N, 77.2090°E` when in IST) + binary-search Tithi transitions + Vriddhi/Kshaya detection + `liveInfo(nowMs)`.
- **Unambiguous Lunar Icon Polarity:** **Purnima** = filled luminous golden-amber disc (`#d99b26` Light / `#f5c451` Dark); **Amavasya** = clean hollow unlit ring (`transparent` center). Consistent across All Weeks legend, day micro-dots, Moon tile SVG, and Peek chips.

### 2.5 State Persistence, Sanitization & Backup Isolation (`wk2` Schema v7)
- **Zero-Loss Storage (`state.js`):** Primary key `wk2` (`SCHEMA_VERSION = 7`), automatic migration from legacy `wk`, key normalization (`"2026-01"` → `"2026-1"`), `12,000`-char note cap, `2 MB` JSON cap, and `saveNow()` synchronous flush before exports/rollovers.
- **Idempotent HTML Sanitization (`app.js`):** `sanitizeNoteHtml()` uses DOM-based parsing—never regex entity replacement—preventing `;AMP;AMP` / `;NBSP` corruption loops.
- **Cross-Tab Sync Guard:** `applyExternalSync()` rejects payloads with `nextTs < state.ts` to prevent stale tabs from overwriting newer edits.
- **Strict Backup Separation:** Personal Data Backup (`type: "week-calendar-data"`) exports/imports `notes` + `rate` only; Shareable Settings Preset (`type: "week-calendar-settings"`) exports/imports `theme`, `hemi`, `lunar`, `mode`, `start` only—zero personal data ever leaks into shareable presets.

---

## 3. Chronological Engineering & Design Log (Dec 14, 2026)

### `v1.0.0` — Modular Foundation & Zero-Build Architecture
- Extracted monolithic prototype into modular `window.WC` IIFE scripts (`dates.js`, `colors.js`, `state.js`, `gestures.js`, `sheet.js`, `week-sheet.js`, `settings-sheet.js`, `app.js`) with relative `./` paths and zero-flash pre-paint theme boot in `public/index.html`.
- Established OKLCH season color computation with sRGB chroma gamut-clamping and WCAG 2.2 AA (`>= 4.5:1`) contrast guarantees, plus Okabe–Ito rating colors.

### `v1.0.1` — Hindu Panchang Engine, Dual-Twin Rhythm & Scrubber Damping
- Added `public/js/lunar.js` and synced 13/13 Purnimas and 12/12 Amavasyas (100% match) with Drik Panchang 2026.
- Added **Season** & **Moon** Dual-Twin Rhythm tiles on Current Week and Week Detail sheets.
- Added adaptive scrubber damping (`0.20–0.46`, `260ms` settle) in `gestures.js`.

### `v1.0.2` — Idempotent Notes Sanitizer & 25-Term Meeus Upgrade
- Fixed critical `;AMP;AMP` / `;NBSP` entity-escaping corruption bug by replacing regex sanitization with idempotent DOM-based `sanitizeNoteHtml()` in `app.js`.
- Upgraded `lunar.js` to 25-term Meeus Ch. 47 + `ΔT (+69.2s)` + astronomical local sunrise + `liveInfo(nowMs)` so evening Tithi transitions update live.

### `v1.0.3`–`v1.0.4` — Optical Scrubber, Zero-Jump Backup & UX Polish
- Tuned `centerTop()` in `gestures.js` to an optical `35%` eye-level reveal target.
- Tightened Settings rest space (`72px`), centered the Backup & Sync drawer with `0px` layout jump, added DRY `relativeWeekLabel()`, moved toast notifications to the top viewport edge, and set Sunday (`start: 0`) as default week start.

### `v1.0.5`–`v1.0.6` — 300-Year & 16-Year Audits, Concurrency Hardening & Apple HIG Dark Mode
- **300-Year Calendar Audit (`1900–2199`):** Verified `328,713` day-slots across all 3 week-numbering modes (`Jan 1 Sun`, `Jan 1 Mon`, `ISO 8601`) with `0` errors.
- **16-Year Lunar Audit (`2020–2035`):** Verified Purnima/Amavasya accuracy and Vriddhi/Kshaya Tithi edge cases with `0` errors.
- **Concurrency & Data Safety:** Added `nextTs < state.ts` rejection in `applyExternalSync()`, `12,000`-char note cap, `2 MB` JSON cap, and `saveNow()` flushes.
- **Apple HIG 4-Step Warm Obsidian Dark Mode:** Implemented 4-step luminance hierarchy (`#0c0c0b` → `#181816` → `#22221f`/`#252521` → `#32322d`) with `#f3f2ee` text, unified `WEEK XX` badge grammar, zero-border `.seg.compact` Dark Mode buttons, and refined scrubber grip pill.

### `v1.0.7` — Scrubber Headroom, Zero-Flash Lunar Toggle & Symmetric Tiles
- Added `15px` scrubber dot headroom to prevent top clipping.
- Fixed Lunar `On → Off` toggle flash (`changedAppearance = false` fast path).
- Standardized `40×54` Current Week day tiles, symmetric Dual-Twin badges, and reorganized the `203px` Long-Press Peek Popover (`0px` overlap, unavailable future ratings hidden).

### `v1.0.8` — Conscious Design Harmony, Lunar Icon Polarity & Offline PWA (`week-calendar-v12`)
- **Conscious 3-Step Day Tile Depth:** Distinct Past (`.d.p`) → Upcoming (`.d`) → Today (`.d.t`) tonal elevation in both Light and Dark modes.
- **Unambiguous Lunar Icon Polarity:** Filled golden-amber disc for Purnima vs. hollow unlit ring for Amavasya across all 4 UI surfaces.
- **Continuous `56px` Swiss-Ledger Spine & Calibrated Row Highlights:** Unbroken `left: 56px` vertical spine from Week 1 to 52; calibrated `.row.cur` (`10%` Light / `14%` Dark + `3.5px` accent rail) and `.row.hl::before` (`19%` Dark).
- **Copy, Season Naming & Surface Sync:** Reflective Notes placeholder (*"What matters most in Week XX? Capture your focus, small wins, or reflections…"*), `"India · 6 Seasons"` label, and unified `backdrop-filter: blur(16px)` + `--ez` motion tokens.
- **Offline PWA (`public/sw.js`):** Pre-cached all 14 core assets under `week-calendar-v12` with stale-while-revalidate.
- **Final Verification (`375×812` Chromium Light & Dark, `Asia/Kolkata`):** `10/10` JS checks passed (`node --check`), `0` console/runtime errors, `0px` horizontal overflow.
