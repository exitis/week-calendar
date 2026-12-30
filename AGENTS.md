# AGENTS.md

## Architecture
- `public/` is a zero-build, zero-framework portable static app using relative paths and `<script defer>` modules under the `window.WC` namespace so it works on Cloudflare Pages, GitHub Pages (including subpaths), Netlify, and direct `file://` opens.
- `public/js/dates.js`: UTC-midnight date math, cached `Intl.DateTimeFormat`, year bounds (`1900–2199`), hemisphere-aware season phase.
- `public/js/colors.js`: OKLCH season colour computation with sRGB chroma gamut-clamping and WCAG AA >= 4.5:1 contrast.
- `public/js/state.js`: `localStorage['wk2']` persistence (with legacy `wk` migration), key normalization (`"2026-01"` -> `"2026-1"`), whitelisted load, deterministic `remapEntries()`, silent export flush, and safe multi-tab sync.
- `public/js/gestures.js`: unified `pan()` gesture engine with `pointercancel` safety, `glide()`, rubberband physics, and `prefers-reduced-motion`.
- `public/js/sheet.js`: reusable modal bottom sheet, circular `Tab` focus trap, duplicate-overlay protection, and `rollText`.
- `public/js/week-sheet.js`: week inspector/editor sheet with swipe carousel and live sync hook.
- `public/js/settings-sheet.js`: settings toggles, backup export, two-step restore confirmation, Done button, and walkthrough replay.
- `public/js/walkthrough.js`: calm first-run & replayable 4-step interactive walkthrough overlay with focus trap and swipe navigation.
- `public/js/rhythm-detail.js`: tap `.rt-tile` opens a frameless frosted-blur lens (floating season or moon SVG wheel); backdrop/Escape/`WC.handleBack()` dismiss; season segments and moon phase marks are interactive previews.
- `public/js/app.js`: shell mount, O(1) scrubber & scroll caching, targeted grid/current-week updates, unified `applyStateTransition()`, `WC.handleBack()`, and midnight rollover.

## Conventions
- Colour meaning is fixed: neutral chrome for navigation/controls, `--ink`/slate spotlight for *now*, OKLCH season hues for *when*, Okabe-Ito colours for *rating*, and golden-amber/hollow dots for Purnima/Amavasya. Never reuse a channel for another meaning.
- Always call `store.remapEntries(oldMode, oldStart)` when week numbering mode or week start day changes.
- Respect `prefers-reduced-motion` in any new animation.
- **Motion:** CSS transitions use `--ez` and `--t1` / `--t2` / `--t3`. Pointer/glide and sheet `rollText` use `WC.motion` from `gestures.js` (different easing curve — intentional). With `prefers-reduced-motion`, walkthrough close uses opacity-only (no spatial slide).
- **Android chrome:** `--safe-top` / `--safe-bottom` wrap `env(safe-area-inset-*)`; sheet scrim uses `--scrim`. Keep `manifest.webmanifest` `theme_color` / `background_color` in sync with light-theme `--bg`.
- Lunar chrome colours use `--lun-full`, `--lun-full-border`, `--lun-full-glow` (Purnima dots and legend), not season `--s` tokens.
- Keep all asset/script paths relative (`./...`) so the app stays portable across subpaths and `file://`.
