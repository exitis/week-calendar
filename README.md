# Week Calendar

A continuous, week-by-week calendar designed for speed and clarity. There are no month blocks. The year runs as one unbroken list of weeks, and every week is coloured by what the Earth is doing at that time: the season, and how long the days are.

- **All weeks**: every week of the year as one continuous grid, with a year strip you can scrub, year navigation and a "This week" jump.
- **Current week**: today's date, the current season and the days until the next solstice or equinox, a large week number, notes for this week and year progress.
- **Week sheet**: tap any week to write notes, rate it (Rough / Okay / Strong) and swipe between weeks.
- **Settings**: week numbering (Jan 1 or ISO 8601), the first day of the week, theme, hemisphere for the season colours, and backup/restore.

Data is saved locally on your device (`localStorage`). Use **Settings -> Backup** to move it to another device.

## Tech & Portability

Zero frameworks, zero build step. Clean modular vanilla HTML/CSS/JS inside `public/` using relative paths and classic `<script defer>` files so it works everywhere:

- **GitHub Pages / Cloudflare Pages / Netlify**: publish `public/` directly (or root via GitHub Pages).
- **Local / Offline**: double-click `public/index.html` directly in any browser without needing a local server.

## Structure

- `public/index.html` — semantic shell, zero-flash theme boot, non-blocking variable font
- `public/styles.css` — theme tokens, layout, animations, reduced-motion support
- `public/js/dates.js` — UTC-midnight date math, cached `Intl.DateTimeFormat`, season math
- `public/js/colors.js` — perceptually uniform OKLCH season colour engine (WCAG AA >= 4.5:1)
- `public/js/state.js` — localStorage persistence, validation, deterministic remap, safe backup/restore, multi-tab sync
- `public/js/gestures.js` — unified pointer gesture engine and smooth scroll helpers
- `public/js/app.js` — targeted DOM rendering, bottom sheets, year scrubber, midnight rollover
