#!/usr/bin/env python3
"""End-to-end Playwright smoke & regression suite for Week Calendar."""

import functools
import http.server
import os
import socketserver
import threading
from playwright.sync_api import sync_playwright

PUBLIC_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public"))


class QuietServer(socketserver.TCPServer):
    allow_reuse_address = True

    def handle_error(self, request, client_address):
        pass


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    handler = functools.partial(QuietHandler, directory=PUBLIC_DIR)
    httpd = QuietServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    errors = []
    external_reqs = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # --------------------------------------------------------------
            # Suite A: Fresh install on 375x812 (Light) + mocked AndroidBridge
            # --------------------------------------------------------------
            page = browser.new_page(viewport={"width": 375, "height": 812})
            page.on(
                "console",
                lambda m: errors.append(f"console.{m.type}: {m.text}")
                if m.type == "error"
                else None,
            )
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on(
                "request",
                lambda r: external_reqs.append(r.url)
                if not r.url.startswith(base_url)
                else None,
            )
            page.add_init_script(
                """
                window.__bridgeCalls = [];
                window.AndroidBridge = {
                    setTheme(isDark) { window.__bridgeCalls.push({ fn: 'setTheme', isDark }); },
                    shareText(title, text) { window.__bridgeCalls.push({ fn: 'shareText', title, len: text.length }); return true; }
                };
                """
            )
            page.goto(f"{base_url}/index.html", wait_until="networkidle")

            # Zero horizontal overflow & no double safe-area on :root
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            assert page.evaluate("getComputedStyle(document.documentElement).paddingTop") == "0px"
            assert page.evaluate("getComputedStyle(document.documentElement).paddingBottom") == "0px"
            assert page.locator('meta[name="theme-color"]').get_attribute("content") == "#f4f2ec"

            # First-run walkthrough auto-shows and steps cleanly 1 -> 4 -> Get started
            page.wait_for_selector(".wt-ov", timeout=3000)
            assert page.locator("#wt-step").inner_text().upper() == "STEP 1 OF 4"
            page.focus("#wt-next")
            page.keyboard.press("Tab")
            assert page.evaluate("document.activeElement && document.activeElement.id") == "wt-skip"
            page.keyboard.press("Shift+Tab")
            assert page.evaluate("document.activeElement && document.activeElement.id") == "wt-next"
            for expected in ("STEP 2 OF 4", "STEP 3 OF 4", "STEP 4 OF 4"):
                page.click("#wt-next")
                page.wait_for_timeout(120)
                assert page.locator("#wt-step").inner_text().upper() == expected
            page.click("#wt-next")
            page.wait_for_timeout(260)
            assert page.locator(".wt-ov").count() == 0
            assert page.evaluate("JSON.parse(localStorage.getItem('wk2')).guideDone") == 1
            assert "guideDone" not in page.evaluate("WC.state.exportDataBackup()")
            assert "guideDone" not in page.evaluate("WC.state.exportSettingsBackup()")

            # Scrollable continuous grid truthful month-range header
            rows_count = page.locator("#list .row").count()
            assert rows_count >= 52
            page.evaluate("() => { const l = document.getElementById('list'); l.scrollTop = 0; l.dispatchEvent(new Event('scroll')); }")
            page.wait_for_timeout(80)
            top_header = page.locator("#moName").inner_text()
            assert ("Jan" in top_header or "Dec" in top_header), f"Unexpected top header: {top_header}"
            page.evaluate("() => { const l = document.getElementById('list'); l.scrollTop = l.scrollHeight; l.dispatchEvent(new Event('scroll')); }")
            page.wait_for_timeout(80)
            bot_header = page.locator("#moName").inner_text()
            assert "Dec" in bot_header, f"Unexpected bottom header: {bot_header}"

            # Settings: theme switch -> meta + AndroidBridge.setTheme, export -> AndroidBridge.shareText, App Guide replay
            page.click("button[data-a='set']")
            page.wait_for_selector("#set-title")
            page.wait_for_timeout(360)
            assert "-6px" in page.evaluate("getComputedStyle(document.querySelector('.sh-x'), '::after').inset")
            page.click("#t button[data-v='dark']")
            page.wait_for_timeout(120)
            assert page.locator('meta[name="theme-color"]').get_attribute("content") == "#0c0c0b"
            assert any(
                c["fn"] == "setTheme" and c["isDark"] is True
                for c in page.evaluate("window.__bridgeCalls")
            )
            page.click("button[data-dr='data-exp']")
            page.wait_for_timeout(240)
            page.click("#data-dl")
            page.wait_for_timeout(120)
            assert any(
                c["fn"] == "shareText" and c["title"].startswith("week-calendar-data-")
                for c in page.evaluate("window.__bridgeCalls")
            )
            page.click("#set-guide")
            page.wait_for_selector(".wt-ov", timeout=2000)
            page.wait_for_timeout(220)
            assert page.evaluate("WC.handleBack()") is True
            page.wait_for_timeout(260)
            assert page.locator(".wt-ov").count() == 0

            # Focus Note: Tab trap, >10k char truncation preserves <b>, counter + .warn sync, Back priority stack
            page.click("#t1")
            page.wait_for_timeout(420)
            page.click("#hn")
            page.wait_for_selector("#nf-ed")
            page.wait_for_timeout(120)
            page.focus("#nf-ed")
            page.keyboard.press("Tab")
            assert page.evaluate("document.activeElement && document.activeElement.id") == "nf-done"
            page.evaluate(
                """() => {
                    const ed = document.getElementById('nf-ed');
                    ed.innerHTML = '<b>Bold start</b> ' + 'x'.repeat(10020);
                    ed.dispatchEvent(new Event('input', { bubbles: true }));
                }"""
            )
            assert page.evaluate("!!document.querySelector('#nf-ed b')")
            assert page.evaluate("WC.richNote.toPlainText(document.getElementById('nf-ed').innerHTML).length") <= 10000
            assert page.evaluate("WC.handleBack()") is True  # closes Focus Note
            page.wait_for_timeout(260)
            assert "10,000" in page.locator("#hn-st").inner_text()
            assert page.evaluate("document.getElementById('hn-st').classList.contains('warn')")
            assert page.evaluate("document.activeElement && document.activeElement.id") == "hn"
            assert page.evaluate("WC.handleBack()") is True  # switches back to All Weeks
            page.wait_for_timeout(420)
            assert page.locator("#t0").get_attribute("aria-selected") == "true"

            # Week Sheet list toggle saves immediately & Back closes sheet then returns False at root
            page.evaluate("() => { const l = document.getElementById('list'); l.scrollTop = 0; l.dispatchEvent(new Event('scroll')); }")
            page.wait_for_timeout(60)
            page.locator("#list .row").first.click()
            page.wait_for_selector("#wk-title")
            page.wait_for_timeout(360)
            page.click("#nt")
            page.wait_for_selector("#nf-ed")
            page.wait_for_timeout(120)
            page.evaluate(
                """() => {
                    const ed = document.getElementById('nf-ed');
                    ed.innerHTML = 'Item one';
                    ed.dispatchEvent(new Event('input', { bubbles: true }));
                }"""
            )
            page.click(".nf-card .fmt-btn[data-cmd='insertUnorderedList']")
            page.wait_for_timeout(400)
            saved_html = page.evaluate(
                """() => {
                    const ed = document.getElementById('nf-ed');
                    if (ed) ed.dispatchEvent(new Event('input', { bubbles: true }));
                    if (WC.state && WC.state.saveNow) WC.state.saveNow();
                    const notes = WC.state.data.notes || {};
                    let html = '';
                    for (const k of Object.keys(notes)) {
                        const v = notes[k] || '';
                        if (v && (v.includes('<ul') || v.includes('<li>'))) return v;
                        if (v.length > html.length) html = v;
                    }
                    return html;
                }"""
            )
            assert "<ul" in saved_html or "<li>" in saved_html, f"List not saved: {saved_html!r}"
            assert page.evaluate("WC.handleBack()") is True  # closes Focus Note
            page.wait_for_timeout(260)
            assert page.evaluate("WC.handleBack()") is True  # closes Week Sheet
            page.wait_for_timeout(340)
            assert page.evaluate("WC.handleBack()") is False  # at root
            page.close()

            # --------------------------------------------------------------
            # Suite B: Existing user on 412x915 (Dark) skips auto walkthrough
            # --------------------------------------------------------------
            page2 = browser.new_page(viewport={"width": 412, "height": 915}, color_scheme="dark")
            page2.on(
                "console",
                lambda m: errors.append(f"console.{m.type}: {m.text}")
                if m.type == "error"
                else None,
            )
            page2.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page2.add_init_script(
                """
                localStorage.setItem('wk2', JSON.stringify({
                    start: 0, mode: 'jan1', theme: 'dark', hemi: 'in', lunar: 1, guideDone: 0,
                    notes: { '2026-1': 'Existing note' }, rate: {}, ts: 1000, v: 7
                }));
                """
            )
            page2.goto(f"{base_url}/index.html", wait_until="networkidle")
            page2.wait_for_timeout(650)
            assert page2.locator(".wt-ov").count() == 0
            assert page2.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"
            assert page2.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page2.close()

            browser.close()
    finally:
        httpd.shutdown()

    assert not external_reqs, f"Unexpected external requests: {external_reqs}"
    assert not errors, f"Console/Page errors: {errors}"
    print("ALL E2E TESTS PASSED (0 console errors, 0 external requests, 0 overflow)")


if __name__ == "__main__":
    main()
