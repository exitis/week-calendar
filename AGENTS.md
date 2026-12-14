# AGENTS.md

## Architecture
- `public/` is a zero-build, zero-framework portable static app using relative paths and `<script defer>` modules under the `window.WC` namespace so it works on Cloudflare Pages, GitHub Pages (including subpaths), Netlify, and direct `file://` opens.
- `public/js/dates.js`: UTC-midnight date math, cached `Intl.DateTimeFormat`, hemisphere-aware season phase. Never use local `Date` arithmetic.
- `public/js/colors.js`: OKLCH season colour computation with sRGB chroma gamut-clamping and WCAG AA >= 4.5:1 contrast.
- `public/js/state.js`: `localStorage['wk2']` persistence (with legacy `wk` migration), strict key/rating validation, deterministic `remapEntries()`, debounced `save()` / `saveNow()`, safe backup/restore, and full multi-tab sync.
- `public/js/gestures.js`: unified `pan()` gesture engine, `glide()`, rubberband physics, and `prefers-reduced-motion`.
- `public/js/app.js`: mounts shell once (`mountShell()`), updates year grid (`renderYearGrid()`) and current week (`renderCurrentWeek()`) independently, and patches single weeks via `syncWeek(key)`.

## Conventions
- Colour meaning is fixed: amber means *now*, season hues mean *when*, Okabe-Ito colours mean *rating*. Never reuse a channel for another meaning.
- Always call `store.remapEntries(oldMode, oldStart)` when week numbering mode or week start day changes.
- Respect `prefers-reduced-motion` in any new animation.
- Keep all asset/script paths relative (`./...`) so the app stays portable across subpaths and `file://`.
