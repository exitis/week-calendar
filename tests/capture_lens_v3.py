#!/usr/bin/env python3
"""Capture lens-v3 season & moon screenshots (full viewport with frosted scrim)."""
import os
import sys

from playwright.sync_api import sync_playwright

PUBLIC_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public"))
STORE_MEDIA = "/cursor/stores/bc-f024e4bb-5f9b-41a7-80eb-70153b2bd241/media"
ARTIFACTS = "/opt/cursor/artifacts"
PORT = int(os.environ.get("PORT", "8771"))
BASE = f"http://127.0.0.1:{PORT}"


def init_script(theme: str, now_ms: int | None = None) -> str:
    freeze = ""
    if now_ms is not None:
        freeze = f"""
const __WC_NOW = {now_ms};
const __WC_NativeDate = Date;
Date = class extends __WC_NativeDate {{
  constructor(...args) {{
    if (args.length === 0) super(__WC_NOW);
    else super(...args);
  }}
  static now() {{ return __WC_NOW; }}
}};
"""
    return (
        freeze
        + f"""
localStorage.setItem('wk2', JSON.stringify({{
  v: 7, guideDone: 1, lunar: 1, theme: '{theme}',
  mode: 'iso', start: 1, hemi: 'n', entries: {{}}
}}));
navigator.serviceWorker.getRegistrations().then(function (rs) {{ rs.forEach(function (r) {{ r.unregister(); }}); }});
"""
    )


def find_krishna_anchor(page):
    return page.evaluate(
        """
        () => {
          const L = WC.lunar;
          for (let d = 0; d < 400; d++) {
            const day = Date.UTC(2026, 0, 1) + d * 864e5;
            for (let h = 8; h < 20; h++) {
              const now = day + h * 360e5;
              const lun = L.liveInfo(day, now);
              if (lun.label === 'Krishna Ashtami' && lun.illum >= 52 && lun.illum <= 58) {
                return { ms: now, label: lun.label, illum: lun.illum, el: L.elongationAt(now) };
              }
            }
          }
          const day = WC.dates.todayUtcMs();
          return { ms: Date.now(), label: 'Moon', illum: 50, el: L.elongationAt(Date.now()) };
        }
        """
    )


def capture_lens(page, tile_rt: str, wheel_sel: str, out_name: str):
    page.wait_for_selector(tile_rt, timeout=8000)
    page.click(tile_rt)
    page.wait_for_selector(f".rh-lens.is-open {wheel_sel}", timeout=5000)
    page.wait_for_timeout(360)
    blur_on = page.evaluate(
        """() => {
          const bg = document.querySelector('.rh-lens.is-open .rh-lens-bg');
          if (!bg) return false;
          const f = getComputedStyle(bg).backdropFilter || getComputedStyle(bg).webkitBackdropFilter;
          const plate = document.querySelector('.rh-dial-plate');
          const pBg = plate ? getComputedStyle(plate).backgroundColor : '';
          return !!(f && f.includes('blur') && plate);
        }"""
    )
    assert blur_on, "backdrop blur or dial plate missing"
    path = os.path.join(ARTIFACTS, out_name)
    os.makedirs(ARTIFACTS, exist_ok=True)
    page.locator(".rh-lens.is-open").screenshot(path=path)
    store_path = os.path.join(STORE_MEDIA, out_name)
    os.makedirs(STORE_MEDIA, exist_ok=True)
    with open(path, "rb") as src, open(store_path, "wb") as dst:
        dst.write(src.read())
    return path


def session(browser, theme: str, moon_ms=None):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.add_init_script(init_script(theme, moon_ms))
    page.goto(f"{BASE}/index.html", wait_until="networkidle")
    page.wait_for_timeout(350)
    if page.locator(".wt-ov").count():
        skip = page.locator("#wt-skip")
        if skip.count():
            skip.click()
        page.wait_for_timeout(250)
    page.click('button[data-t="1"]')
    page.wait_for_timeout(200)
    if theme == "dark":
        assert page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"
    return ctx, page


def main():
    moon_only = "--moon-only" in sys.argv
    with sync_playwright() as p:
        browser = p.chromium.launch()
        probe = browser.new_context()
        probe_page = probe.new_page()
        probe_page.add_init_script(init_script("light"))
        probe_page.goto(f"{BASE}/index.html", wait_until="networkidle")
        moon_info = find_krishna_anchor(probe_page)
        probe.close()

        paths = []
        for theme, suffix in (("light", "light"), ("dark", "dark")):
            ctx, page = session(browser, theme, moon_info["ms"])
            if not moon_only:
                paths.append(capture_lens(page, '.rt-tile[data-rt="season"]', ".rh-wheel--season", f"lens-v3-season-{suffix}.png"))
                page.keyboard.press("Escape")
                page.wait_for_timeout(280)
            paths.append(capture_lens(page, '.rt-tile[data-rt="moon"]', ".rh-wheel--moon", f"lens-v3-moon-{suffix}.png"))
            ctx.close()

        for path in paths:
            print(path)
    return 0


if __name__ == "__main__":
    sys.exit(main())