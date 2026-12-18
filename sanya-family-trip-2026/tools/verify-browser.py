#!/usr/bin/env python3
"""Run the requested assertions over HTTP, then capture desktop and mobile evidence.

Uses the existing system Playwright and a supervised, isolated Chrome process.
No packages are installed. The server and owned Chrome terminate in finally.
"""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import signal
import subprocess
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright

PAGE = Path(__file__).resolve().parents[1]
ROOT = PAGE.parent
CHROME = os.environ.get("E2E_CHROME_BIN", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
SUPERVISOR = Path.home() / "Bumbrain/dev/scripts/run-browser-task.py"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=str(Path(tempfile.gettempdir()) / "sanya-page-evidence"))
    parser.add_argument("--reference", action="store_true")
    args = parser.parse_args()
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    assertions = (PAGE / "e2e-assertions.js").read_text()
    report = {"viewports": [], "source": "HTTP + Chrome + e2e-assertions.js"}
    try:
        with tempfile.TemporaryDirectory(prefix="sanya-chrome-") as profile:
            with (output / "chrome.log").open("w") as log:
                process = subprocess.Popen([
                    "python3", str(SUPERVISOR), "--timeout", "120", "--", CHROME,
                    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
                    "--disable-features=MacAppCodeSignClone", "--remote-debugging-port=0",
                    f"--user-data-dir={profile}", "about:blank",
                ], stdout=log, stderr=log)
                browser = None
                try:
                    port_file = Path(profile) / "DevToolsActivePort"
                    for _attempt in range(150):
                        if port_file.exists():
                            break
                        if process.poll() is not None:
                            raise RuntimeError(f"Chrome exited before startup: {process.returncode}; see {output / 'chrome.log'}")
                        time.sleep(0.1)
                    if not port_file.exists():
                        raise RuntimeError("Chrome did not expose its temporary debugging port")
                    port = port_file.read_text().splitlines()[0]
                    with sync_playwright() as playwright:
                        browser = playwright.chromium.connect_over_cdp(f"http://127.0.0.1:{port}")
                        for width, height in [(1280, 900), (390, 844)]:
                            context = browser.new_context(viewport={"width": width, "height": height}, locale="ko-KR", timezone_id="Asia/Seoul")
                            page = context.new_page()
                            errors = []
                            page.on("pageerror", lambda error: errors.append(str(error)))
                            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
                            page.goto(f"{base}/{PAGE.name}/", wait_until="networkidle")
                            page.wait_for_function("document.body.dataset.ready === 'true'")
                            page.screenshot(path=str(output / f"sanya-initial-{width}.png"), full_page=False)
                            page.evaluate(f"async () => {{ {assertions} }}")
                            overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                            if errors or overflow > 0:
                                raise AssertionError(f"{width}px: errors={errors}, overflow={overflow}")
                            page.screenshot(path=str(output / f"sanya-{width}.png"), full_page=False)
                            # Fixed navigation can overlap stitched, tall element screenshots.
                            # Keep the real viewport above, then isolate section content for visual QA.
                            capture_style = page.add_style_tag(content=".section-nav,.bottom-nav,.skip-link{visibility:hidden!important}html{scroll-behavior:auto!important}")
                            page.locator("#budget").screenshot(path=str(output / f"sanya-budget-{width}.png"))
                            page.locator("#places").screenshot(path=str(output / f"sanya-places-{width}.png"))
                            page.locator("#ritz-crib-check").screenshot(path=str(output / f"sanya-ritz-{width}.png"))
                            page.select_option("#hotel", "ritz")
                            page.select_option("#basis", "official")
                            page.locator("#room-summary").screenshot(path=str(output / f"sanya-room-difference-{width}.png"))
                            page.locator("#reset-budget").click()
                            if width == 390:
                                page.screenshot(path=str(output / "sanya-full-390.png"), full_page=True)
                            capture_style.evaluate("element => element.remove()")
                            if width == 1280:
                                (output / "page-text.txt").write_text(page.locator("body").inner_text())
                                checked_copy = page.evaluate("""() => [...document.querySelectorAll(
                                    '#recommendation-title, #hero-basis, .route-price-table, #ritz-room-gap, #fx-note, #places-title, .place-card'
                                )].map(element => {
                                    const copy = element.cloneNode(true);
                                    copy.querySelectorAll('a').forEach(anchor => {
                                        if (anchor.href.startsWith('https://www.google.com/maps/')) anchor.remove();
                                        else anchor.replaceWith(`${anchor.textContent} ${anchor.href}`);
                                    });
                                    return copy.textContent;
                                }).join('\\n\\n')""")
                                (output / "source-check.txt").write_text(checked_copy)
                            report["viewports"].append({"width": width, "height": height, "horizontalOverflow": overflow, "consoleErrors": errors, "assertionsPassed": True})
                            context.close()
                        if args.reference:
                            context = browser.new_context(viewport={"width": 1280, "height": 900})
                            page = context.new_page()
                            page.goto(f"{base}/sydney-family-trip-final/#tripBudget", wait_until="domcontentloaded")
                            page.locator("#tripCostDetails").evaluate("details => { details.open = true; }")
                            page.locator("#tripBudget").screenshot(path=str(output / "sydney-reference-budget.png"), timeout=20000)
                            context.close()
                        browser.close()
                        browser = None
                finally:
                    if browser:
                        try:
                            browser.close()
                        except Exception:
                            # Playwright may already have unwound on assertion failure.
                            # The supervisor below still stops the exact owned process group.
                            pass
                    if process.poll() is None:
                        process.send_signal(signal.SIGTERM)
                    try:
                        exit_code = process.wait(timeout=15)
                    except subprocess.TimeoutExpired as error:
                        raise RuntimeError("Temporary Chrome supervisor did not confirm cleanup") from error
                    if exit_code in (125, 126):
                        raise RuntimeError(f"Temporary Chrome supervisor failed with status {exit_code}")
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    (output / "browser-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(report, ensure_ascii=False))
    print(f"Evidence: {output}")


if __name__ == "__main__":
    main()
