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


def swipe(page, photo, touch, direction):
    box = photo.bounding_box()
    x = box["x"] + box["width"] * (0.5 - direction * 0.2)
    y = box["y"] + box["height"] / 2
    dx = direction * box["width"] * 0.4
    if not touch:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y, steps=6)
        page.mouse.up()
        return
    session = page.context.new_cdp_session(page)
    try:
        for step in range(7):
            session.send("Input.dispatchTouchEvent", {
                "type": "touchMove" if step else "touchStart",
                "touchPoints": [{"x": x + dx * step / 6, "y": y}],
            })
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    finally:
        session.detach()


def check_gallery(page, output, width):
    touch = width == 390
    card = page.locator('[data-hotel="atlantis"] .gallery')
    photo = card.locator('.photo')
    viewer = page.locator('#viewer')
    large = viewer.locator('.gallery')
    photo.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
    assert card.get_attribute('data-index') == '0'
    swipe(page, photo, touch, -1)
    assert card.get_attribute('data-index') == '1' and not viewer.is_visible(), 'Swipe must advance without opening'
    photo.tap() if touch else photo.click()
    viewer.wait_for(state='visible', timeout=3000)
    assert large.get_attribute('data-index') == '1'
    swipe(page, viewer.locator('#picture'), touch, 1)
    assert large.get_attribute('data-index') == card.get_attribute('data-index') == '0'
    page.keyboard.press('ArrowRight')
    assert large.get_attribute('data-index') == '1'
    page.keyboard.press('ArrowLeft')
    assert large.get_attribute('data-index') == card.get_attribute('data-index') == '0'
    viewer.locator('img[data-side="0"]').evaluate('img => img.decode()')
    page.screenshot(path=str(output / f'viewer-{width}.png'), animations='disabled')
    viewer.locator('#view-all').click()
    assert large.get_attribute('data-gallery') == 'all'
    thumbs = large.locator('.thumbs img')
    count = thumbs.count()
    assert count == page.locator('#photo-credits li').count() and count > 22
    thumbs.evaluate_all("""imgs => Promise.all(imgs.map(img => {
        img.loading = 'eager';
        return img.decode();
    }))""")
    page.keyboard.press('Home')
    assert large.get_attribute('data-index') == '0'
    page.keyboard.press('Escape')
    viewer.wait_for(state='hidden', timeout=3000)
    assert card.get_attribute('data-index') == '0'
    return count


def check_places(page, output, width):
    cards = page.locator('#place-cards .place-card')
    assert cards.count() == 10
    assert cards.nth(1).bounding_box()['y'] == cards.first.bounding_box()['y']
    assert cards.nth(2).bounding_box()['y'] > cards.first.bounding_box()['y']
    assert cards.nth(5 if width == 1280 else 3).bounding_box()['y'] == cards.nth(2).bounding_box()['y']
    place = cards.first.get_attribute('data-place')
    button = cards.first.locator('.photo')
    button.tap() if width == 390 else button.click()
    viewer = page.locator('#viewer')
    assert viewer.locator('.gallery').get_attribute('data-gallery') == place
    assert viewer.locator('#place-info').is_visible()
    viewer.locator('#picture img[data-side="0"]').evaluate('img => img.decode()')
    notes = viewer.locator('#place-info .traveler-notes')
    assert notes.get_attribute('data-review') == place
    assert notes.locator('.rating').inner_text() == cards.first.locator('.rating').inner_text()
    page.screenshot(path=str(output / f'place-info-{width}.png'), animations='disabled')
    viewer.locator('#next').click()
    assert viewer.locator('.gallery').get_attribute('data-index') == '1'
    viewer.locator('#place-info [data-pin]').click()
    assert not viewer.is_visible()
    assert page.locator('#pin-info .gallery').get_attribute('data-gallery') == place
    assert 0 <= page.locator('#map').bounding_box()['y'] <= 110
    page.locator('[data-kind="명소"]').click()
    assert page.locator('#results .map-thumb').count() >= 1
    page.locator('#results').screenshot(path=str(output / f'places-map-{width}.png'))
    page.locator('[data-kind=""]').click()


def check_actions(page, output, width):
    # Only inspect links. Never submit an order or touch the system clipboard.
    panel = page.locator('#travel-actions')
    tasks = panel.locator('#action-list li')
    assert tasks.count() == 8
    page.evaluate("window.scrollTo(0,0)")
    page.screenshot(path=str(output / f"start-{width}.png"))
    panel.locator('[data-party="P2"]').click()
    tasks.first.locator('label').click()
    assert tasks.nth(1).get_attribute('aria-current') == 'step'
    assert panel.locator('#action-progress').evaluate("p=>p.value") == 1
    page.locator('[name=route][value=HK]').evaluate('el=>el.click()')
    page.select_option('#firstNights','1')
    page.select_option('#secondHotel','ritz')
    page.reload(wait_until='networkidle')
    page.wait_for_function("document.body.dataset.ready==='true'", timeout=8000)
    assert tasks.count() == 12
    assert panel.locator('[data-party="P2"]').get_attribute('aria-pressed')=='true'
    assert tasks.first.locator('input').is_checked()
    assert '7살과 4살' in panel.locator('#action-people').inner_text()
    assert '성인 2명, 아동 2명' in panel.locator('[data-task=disney]').inner_text()
    for link in panel.locator('a[href*="booking.com/hotel/"]').all():
        assert 'age=7&age=4' in link.get_attribute('href')
    assert '2026-12-29' in panel.locator('[data-task^=ritz] a').get_attribute('href')
    panel.screenshot(path=str(output / f"steps-hk-{width}.png"))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Stub only the copy destination within this isolated test page.
    page.evaluate("""() => Object.defineProperty(navigator,'clipboard',{configurable:true,
                  value:{writeText:async value=>{window.copiedRide=value}}})""")
    panel.locator('#copy-ride').click()
    note = page.evaluate('window.copiedRide')
    assert '2026-12-29' in note and 'Ritz-Carlton' in note and '7人' in note and '7岁、6岁、4岁' in note
    page.evaluate('delete navigator.clipboard')
    tasks.first.locator('label').click()
    panel.locator('[data-party="P1"]').click()
    page.locator('#reset-budget').click()
    assert tasks.count() == 8
    page.locator('#toggle-actions').click()
    assert not panel.locator('#action-body').is_visible()
    page.locator('#back-to-actions').click()
    assert panel.locator('#action-body').is_visible()
    assert page.locator('#start').bounding_box()['y'] <= 65
    page.evaluate("window.scrollTo(0,0)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=str(Path(tempfile.gettempdir()) / "sanya-page-evidence"))
    parser.add_argument("--reference", action="store_true")
    parser.add_argument("--live", action="store_true", help="Verify the published site")
    args = parser.parse_args()
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    if args.live:
        base = "https://bumchung.github.io/ok"
    assertions = (PAGE / "e2e-assertions.js").read_text()
    report = {"viewports": [], "source": "HTTP + Chrome + e2e-assertions.js"}
    try:
        with tempfile.TemporaryDirectory(prefix="sanya-chrome-") as profile:
            with (output / "chrome.log").open("w") as log:
                process = subprocess.Popen([
                    "python3", str(SUPERVISOR), "--timeout", "120", "--", CHROME,
                    "--headless=new", "--disable-gpu", "--disable-quic", "--no-first-run", "--no-default-browser-check",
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
                            context = browser.new_context(viewport={"width": width, "height": height}, locale="ko-KR", timezone_id="Asia/Seoul", has_touch=width == 390)
                            page = context.new_page()
                            errors = []
                            page.on("pageerror", lambda error: errors.append(str(error)))
                            page.on("console", lambda message: errors.append(message.text + str(message.location)) if message.type == "error" else None)
                            url = f"{base}/{PAGE.name}/" + ("#budget" if args.live else "")
                            page.goto(url, wait_until="networkidle")
                            page.wait_for_function("document.body.dataset.ready", timeout=8000)
                            if errors or page.locator('body').get_attribute('data-ready')!='true':
                                raise AssertionError(f'Page init: {errors}')
                            if args.live:
                                start = page.locator('#budget').bounding_box()['y']
                                assert 0 <= start <= 110, f"Budget anchor at {start}"
                            page.screenshot(path=str(output / f"sanya-initial-{width}.png"), full_page=False)
                            check_actions(page, output, width)
                            page.locator('#toast').wait_for(state='hidden', timeout=4000)
                            for section in ['budget','exchange','hotels','map','itinerary','places']:
                                page.locator('#'+section).evaluate('el=>el.scrollIntoView()')
                                page.wait_for_timeout(130)
                                page.screenshot(path=str(output / f'{section}-{width}.png'))
                            page.locator('#reviews tbody a').first.click()
                            page.wait_for_timeout(300)
                            top = page.locator('#review-atlantis').bounding_box()['y']
                            assert 0 <= top <= 120, f"Hotel review anchor at {top}"
                            page.screenshot(path=str(output / f'hotel-review-{width}.png'))
                            page.locator('#places').evaluate('el=>el.scrollIntoView()')
                            check_places(page, output, width)
                            photo_count = check_gallery(page, output, width)
                            page.evaluate('window.scrollTo(0,0)')
                            page.evaluate(f"async () => {{ {assertions} }}")
                            page.evaluate("""async () => {
                              for (const img of document.querySelectorAll('img')) img.loading='eager';
                              await Promise.all(Array.from(document.images, img => img.decode()));
                            }""")
                            page.locator('#reload-fx').click()
                            page.wait_for_function("!document.getElementById('reload-fx').disabled", timeout=12000)
                            assert page.locator('#series-actions').is_visible(), page.locator('#fx-status').inner_text()
                            page.locator('#latest-rate').click()
                            page.locator('#bank-series').click()
                            page.select_option('#firstNights','3')
                            assert 'ECB' in page.locator('#rate-now').inner_text()
                            page.locator('#reset-budget').click()
                            page.select_option('#secondHotel','edition')
                            page.locator('#map').evaluate('el=>el.scrollIntoView()')
                            page.screenshot(path=str(output / f"neighbors-{width}.png"))
                            page.locator('#reset-budget').click()
                            overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                            if errors or overflow > 0:
                                raise AssertionError(f"{width}px: errors={errors}, overflow={overflow}")
                            page.screenshot(path=str(output / f"sanya-{width}.png"), full_page=False)
                            # Fixed navigation can overlap stitched, tall element screenshots.
                            # Keep the real viewport above, then isolate section content for visual QA.
                            capture_style = page.add_style_tag(content=".section-nav,.bottom-nav,.skip-link{visibility:hidden!important}html{scroll-behavior:auto!important}")
                            page.locator("#budget").screenshot(path=str(output / f"sanya-budget-{width}.png"))
                            page.locator("#places").screenshot(path=str(output / f"sanya-places-{width}.png"))
                            page.locator("#ritz-room-check").screenshot(path=str(output / f"sanya-ritz-{width}.png"))
                            card = page.locator('[data-hotel="atlantis"]')
                            review = card.locator('details.family-review')
                            review.evaluate('el => el.open = true')
                            card.screenshot(path=str(output / f"swot-{width}.png"), animations='disabled')
                            review.evaluate('el => el.open = false')
                            card.screenshot(path=str(output / f"hotel-{width}.png"), animations='disabled')
                            page.select_option("#hotel", "ritz")
                            page.select_option("#basis", "official")
                            page.locator("#rooms").evaluate("details => { details.open=true; }")
                            page.locator("#room-summary").screenshot(path=str(output / f"sanya-room-difference-{width}.png"))
                            page.locator("#reset-budget").click()
                            if width == 390:
                                page.screenshot(path=str(output / "sanya-full-390.png"), full_page=True)
                            capture_style.evaluate("element => element.remove()")
                            if width == 1280:
                                (output / 'links.json').write_text(json.dumps(page.locator('main a').evaluate_all('els => els.map(a=>[a.innerText, a.href])'),ensure_ascii=False))
                                reviews = page.locator('.hotel-card details.family-review')
                                assert reviews.count() == 5
                                reviews.evaluate_all('els => els.forEach(el => el.open = true)')
                                (output / "page-text.txt").write_text(page.locator("body").inner_text())
                                reviews.evaluate_all('els => els.forEach(el => el.open = false)')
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
                            report["viewports"].append({"width": width, "height": height, "horizontalOverflow": overflow, "consoleErrors": errors, "assertionsPassed": True, "decodedPhotos": photo_count, "swipe": "touch" if width == 390 else "mouse"})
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
