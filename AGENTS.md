# AGENTS.md

## Architecture
- `public/` is a zero-build, zero-framework portable static app using relative paths and `<script defer>` modules under the `window.WC` namespace so it works on Cloudflare Pages, GitHub Pages (including subpaths), Netlify, and direct `file://` opens.
- `public/js/dates.js`: UTC-midnight date math, cached `Intl.DateTimeFormat`, year bounds (`1900–2199`), hemisphere-aware season phase.
- `public/js/colors.js`: OKLCH season colour computation with sRGB chroma gamut-clamping and WCAG AA >= 4.5:1 contrast.
- `public/js/state.js`: `localStorage['wk2']` persistence (with legacy `wk` migration), key normalization (`"2026-01"` -> `"2026-1"`), whitelisted load, deterministic `remapEntries()`, silent export flush, and safe multi-tab sync.
- `public/js/gestures.js`: unified `pan()` gesture engine with `pointercancel` safety, `glide()`, rubberband physics, and `prefers-reduced-motion`.
- `public/js/sheet.js`: reusable modal bottom sheet, circular `Tab` focus trap, duplicate-overlay protection, and `rollText`.
- `public/js/week-sheet.js`: week inspector/editor sheet with swipe carousel and live sync hook.
- `public/js/settings-sheet.js`: settings toggles, backup export, two-step restore confirmation, and Done button.
- `public/js/app.js`: shell mount, O(1) scrubber & scroll caching, targeted grid/current-week updates, unified `applyStateTransition()`, and midnight rollover.

## Conventions
- Colour meaning is fixed: amber means *now*, season hues mean *when*, Okabe-Ito colours mean *rating*. Never reuse a channel for another meaning.
- Always call `store.remapEntries(oldMode, oldStart)` when week numbering mode or week start day changes.
- Respect `prefers-reduced-motion` in any new animation.
- Keep all asset/script paths relative (`./...`) so the app stays portable across subpaths and `file://`.
