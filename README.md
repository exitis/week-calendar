# Week Calendar

A minimal, continuous week-by-week calendar that replaces month grids with one unbroken ribbon of weeks. Every week is coloured by Earth's season and day length, giving you a calm, visual sense of where you are in the year.

**Live Demo:** [exitis.github.io/week-calendar](https://exitis.github.io/week-calendar/)

---

## Features

- **All Weeks View:** See the entire year as one continuous, gapless grid of weeks with a scrubbable season ribbon at the bottom, quick year navigation, and a **This week** jump button.
- **Current Week Focus:** Displays today's date, current season, days remaining until the next solstice or equinox, a large week number, quick notes, and a full-year daylight progress bar.
- **Week Sheet (Notes & Ratings):** Tap any week to write notes, rate how the week felt (**Rough / Okay / Strong**), and swipe smoothly between adjacent weeks.
- **Customisable Settings:** Switch between **Jan 1 = Week 1** and **ISO 8601**, choose Sunday or Monday as the first day of the week, toggle **Auto / Dark / Light** themes, and pick **Auto / Northern / Southern** hemisphere season colours.
- **Private & Local-First:** All notes and ratings stay on your device (`localStorage`) with zero accounts, tracking, or servers. Use **Settings → Backup** to copy and restore your data safely across devices.

---

## How to Use

1. **Browse your year:** Open **All weeks** to scroll through the year, or drag along the coloured **year strip** at the bottom to scrub rapidly to any week.
2. **Log notes & ratings:** Tap any week row to open its sheet. Write notes (auto-saved as you type) and rate past or current weeks. Swipe left/right inside the sheet (or use arrow keys on desktop) to move between weeks.
3. **Check today at a glance:** Swipe or tap **Current week** to see today's season countdown, this week's days, your current notes, and year progress.
4. **Move data to another device:** Open **Settings** (top-right icon) → **Copy my data**, then paste it into **Restore** on your other device.

---

## Design Philosophy

- **Season hues = When:** Week numbers are computed in perceptually uniform **OKLCH**, mapping hue to the astronomical season and lightness/chroma to day length while maintaining **WCAG 2.2 AA** contrast (≥ 4.5:1). Lived weeks are solid; future weeks are soft tints.
- **Warm amber = Now:** Reserved exclusively for today, the current week, and the active tab.
- **Okabe–Ito palette = Rating:** Colour-blind-safe vermillion, slate, and bluish-green tint the day cells (never the week number) so *how a week felt* never competes with *when it happened*.

---

## Tech Stack & Project Structure

Built with **zero frameworks, zero dependencies, and zero build steps**—pure vanilla HTML, CSS, and modular JavaScript using relative paths so it runs identically on any static host or directly from your hard drive.

```text
week-calendar/
├── index.html                  # Root redirect to ./public/index.html
├── netlify.toml                # Optional Netlify build & cache headers
└── public/
    ├── index.html              # App shell, zero-flash theme boot, Manrope variable font
    ├── styles.css              # Design tokens, light/dark themes, color-mix fallbacks, 100dvh
    ├── icon.svg                # App icon
    ├── manifest.webmanifest    # Web app manifest
    ├── _headers                # Cache & security headers for Cloudflare Pages
    └── js/
        ├── dates.js            # UTC-midnight date math, cached Intl formatters, season phase
        ├── colors.js           # OKLCH -> sRGB gamut-clamped colour engine & cache
        ├── state.js            # localStorage persistence, key normalization, remap, backup/sync
        ├── gestures.js         # Unified pointer gesture engine with pointercancel safety
        ├── sheet.js            # Reusable modal bottom sheet, circular focus trap, rollText
        ├── week-sheet.js       # Week inspector/editor, swipe carousel, bounded navigation
        ├── settings-sheet.js   # Settings controls, export, two-step restore confirmation
        └── app.js              # Shell, pager, year grid, O(1) scrubber, unified state transitions
```

---

## Run Locally or Deploy Free

### 1. Run on Your PC (No Server Needed)
Download or clone this repository and double-click `public/index.html` (or root `index.html`)—it opens and works immediately in any modern browser.

### 2. Deploy Free on GitHub Pages
1. Fork this repository to your GitHub account.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Your site will be live in about a minute at `https://<your-username>.github.io/week-calendar/`.

### 3. Deploy Free on Cloudflare Pages
1. Sign in to [Cloudflare Pages](https://pages.cloudflare.com/) and connect your GitHub repository.
2. Leave **Build command** empty and set **Build output directory** to `public`.
3. Deploy—every future push to `main` updates automatically with global CDN caching.

### 4. Deploy Free on Netlify
Connect the repository in Netlify; `netlify.toml` is already configured to publish `public/` automatically.
