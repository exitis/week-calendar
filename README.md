# Week Calendar

A minimal, offline-first week-by-week calendar that replaces month grids with one unbroken ribbon of weeks. Every week is coloured by Earth's season and day length, paired with optional lunar Panchang tracking, weekly ratings, and private local-first notes.

**Live App:** [exitis.github.io/week-calendar](https://exitis.github.io/week-calendar/)

## Features

- **All Weeks View:** Browse the entire year as one continuous, gapless grid of weeks with a scrubbable season ribbon at the bottom, quick year navigation, and a **This week** jump button.
- **Current Week Focus:** Displays today's date, current season countdown, live lunar phase & Tithi (when enabled), a large week badge, quick rating, rich notes, and a full-year daylight progress bar.
- **Long-Press Week Peek:** Press and hold any week row for a contextual quick-peek popover showing relative timing, date range, season/lunar chips, note preview, and inline rating.
- **Week Sheet & Focus Notes:** Tap any week to open its detail sheet, rate past or current weeks (**Rough / Okay / Strong**), swipe between adjacent weeks, and write formatted notes (bold, italic, strikethrough, bullet/numbered lists) in a distraction-free focus editor.
- **Customisable Settings:** Switch between **Jan 1 = Week 1** and **ISO 8601**, choose Sunday or Monday as the first day of the week, toggle **Auto / Light / Dark** themes, enable or hide **Lunar rhythm** (Purnima, Amavasya, Tithi), and pick **India · 6 Seasons**, **Northern Hemisphere**, or **Southern Hemisphere**.
- **Private & Local-First with Isolated Backups:** All notes and ratings stay on your device (`localStorage`) with zero accounts, tracking, or servers. **Backup & Sync** separates **Personal Data** (notes & ratings) from **Settings Preset** (shareable theme, seasons, and calendar rules).
- **Offline-First PWA:** Pre-caches all core assets via Service Worker (`public/sw.js`) so the app loads and works reliably offline.

## Design System

- **Neutral Chrome + 3-Channel Color Discipline:** App chrome (`tabs`, buttons, settings, focus rings) stays strictly achromatic in Warm Stone (Light) and 4-step Warm Obsidian (Dark) so semantic data stands out clearly.
- **OKLCH Season Hues (`When`):** Week numbers and scrubbers are computed in perceptually uniform **OKLCH** with sRGB chroma gamut-clamping to maintain **WCAG 2.2 AA** contrast (`>= 4.5:1`) across all 365 days. Lived weeks are solid; future weeks are soft tints.
- **Okabe–Ito Palette (`Rating`):** Colourblind-safe vermillion, slate, and bluish-green tint the day cells only—never the week number.
- **Lunar Icon Polarity:** Filled golden-amber disc for **Purnima** (Full Moon) and hollow unlit ring for **Amavasya** (New Moon).

## Tech Stack & Project Structure

Built with **zero frameworks, zero dependencies, and zero build steps**—pure vanilla HTML, CSS, and modular JavaScript (`window.WC` IIFE modules) using relative `./` paths so it runs identically on any static host, offline PWA, or desktop/mobile webview wrapper.

```text
week-calendar/
├── index.html                  # Root redirect to ./public/index.html
├── AGENTS.md                   # Repository architecture & coding invariants
├── CHANGELOG.md                # Release history & file inventory
├── netlify.toml                # Optional Netlify build & cache headers
└── public/
    ├── index.html              # App shell, zero-flash theme boot, Manrope font
    ├── styles.css              # Design tokens, Light/Dark themes, color-mix fallbacks
    ├── icon.svg                # Vector app icon
    ├── manifest.webmanifest    # PWA manifest
    ├── sw.js                   # Offline-first Service Worker (week-calendar-v12)
    ├── _headers                # Cache & security headers for Cloudflare Pages
    └── js/
        ├── dates.js            # UTC-midnight date math, 3-mode weeks, season & Ritu phases
        ├── lunar.js            # 25-term Meeus lunar/solar engine, sunrise, Tithi & Paksha
        ├── colors.js           # OKLCH -> sRGB gamut-clamped colour engine & cache
        ├── state.js            # localStorage persistence (wk2 v7), remap, data/settings backup
        ├── gestures.js         # Unified pointer gesture engine with pointercancel safety
        ├── sheet.js            # Swipe-to-dismiss modal bottom sheet, focus trap, rollText
        ├── week-sheet.js       # Week inspector/editor, swipe carousel, Dual-Twin rhythm tiles
        ├── settings-sheet.js   # Theme, seasons, lunar, numbering & zero-jump backup drawer
        └── app.js              # Shell, pager, year grid, scrubber, peek card, rich notes, SW
```

## Run Locally or Deploy

### Run Locally
Clone or download this repository and open `public/index.html` (or serve `public/` over any static HTTP server for Service Worker support).

### GitHub Pages
1. Go to **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and save.

### Cloudflare Pages / Netlify
- **Cloudflare Pages:** Leave build command empty and set build output directory to `public`.
- **Netlify:** `netlify.toml` is pre-configured to publish `public/`.
