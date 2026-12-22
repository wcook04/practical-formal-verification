"""The /break page in a browser: a press on a symbol, the tests, the zoom to
the end, the race of random inputs, the address, keys, reduced motion, the
narrow page, and that nothing moves under the reader.

    python frontend/tests/break_page.py --base http://127.0.0.1:8767 --out DIR [--shots]

--shots also keeps the pictures of each state in both themes and sizes.
"""

from __future__ import annotations

import argparse
import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

CLOCK = "/break?of=affinity_clock_distance"
STATE = "document.querySelector('.bk-verdict')?.dataset.state"
WIDTH = "Number(document.querySelector('.bk-wide__n').textContent.replace(/\\D/g, ''))"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8767")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--shots", action="store_true")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    results: list[bool] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        results.append(bool(ok))
        print(("ok   " if ok else "FAIL ") + name + ("" if ok or not detail else f"  [{detail}]"), flush=True)

    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Exception:
            browser = pw.chromium.launch()
        errors: list[str] = []

        def page_at(size, scheme="dark", motion="no-preference", scale=1):
            context = browser.new_context(viewport={"width": size[0], "height": size[1]}, color_scheme=scheme, reduced_motion=motion, device_scale_factor=scale, permissions=["clipboard-read", "clipboard-write"])
            page = context.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            return page

        def opened(page, path):
            page.goto(args.base + path, wait_until="load", timeout=60000)
            page.wait_for_selector(".bk-verdict[data-state]", timeout=60000)
            page.wait_for_function("document.querySelector('.bk-pic').style.getPropertyValue('--side')", timeout=30000)
            page.wait_for_timeout(300)

        def shot(page, name):
            if args.shots:
                page.screenshot(path=str(args.out / f"{name}.png"))

        words = lambda page, sel: " ".join(page.locator(sel).first.text_content().split())

        # At rest, then one press, then the whole story, at the reference size.
        page = page_at((1440, 790))
        opened(page, CLOCK)
        shot(page, "rest-1440-dark")
        fold = page.evaluate("[...document.querySelectorAll('.bk-first .btn, .bk-code, .bk-pic, .bk-title, .bk-detail')].every((e) => e.getBoundingClientRect().bottom <= innerHeight)")
        check("the title, the code, the button, the statement and the picture are on the first screen at 1440x790", fold)
        check("the rule is on the first screen in the prover's own words", page.locator(".bk-code").get_by_text("coincidence").is_visible() or "ensures" in words(page, ".bk-code"))
        check("it says how many inputs the proof covers", "18,446,744,073,709,551,616 pairs" in words(page, ".bk-detail"))
        page.wait_for_function("/43 changes/.test(document.querySelector('.bk-acts').textContent)", timeout=60000)
        check("the page counts the changes that slip past", "Of the 43 changes you can make, 10 pass every worked example" in words(page, ".bk-acts"), words(page, ".bk-acts"))
        place = "(() => { const s = document.querySelectorAll('.bk-sym'); return [scrollY, ...[...s].slice(0, 2).concat([...s].slice(-2)).map((e) => Math.round(e.getBoundingClientRect().top)), Math.round(document.querySelector('.bk-pic__canvas').getBoundingClientRect().top), Math.round(document.querySelector('.bk-more').getBoundingClientRect().top)]; })()"
        at_rest = page.evaluate(place)
        page.locator(".bk-first .btn").click()
        page.wait_for_function(f"{WIDTH} === 4294967296", timeout=60000)
        page.wait_for_timeout(700)
        check("all nine tests are ticked before the picture draws back", page.locator('.bk-tick[data-ok="true"]').count() == 9)
        shot(page, "all-1440-dark")
        check("nothing has moved while it runs", page.evaluate(place)[:-1] == at_rest[:-1], f"{at_rest} {page.evaluate(place)}")
        page.wait_for_function(f"{WIDTH} < 60000", timeout=60000)
        shot(page, "middle-1440-dark")
        page.wait_for_function(f"{STATE} === 'found'", timeout=60000)
        page.wait_for_timeout(400)
        shot(page, "found-1440-dark")
        check("it ends on 1,439 wrong pairs out of all of them", words(page, ".bk-big") == "1,439 wrong pairs out of 18,446,744,073,709,551,616", words(page, ".bk-big"))
        check("the broken rule is given with its values", "the rule exact requires 0. The changed function returns 1." in words(page, ".bk-detail"), words(page, ".bk-detail"))
        check("nothing has moved at the end", page.evaluate(place) == at_rest, f"{at_rest} {page.evaluate(place)}")
        check("the buttons stand on the first screen at the end", page.evaluate("document.querySelector('.bk-acts').getBoundingClientRect().bottom <= innerHeight"))
        check("the new symbol stands in the line and the old one is kept with it", page.locator(".bk-sym.is-changed").text_content() == ">" and page.locator(".bk-sym.is-changed").get_attribute("data-was") == ">=")
        check("the address holds the function and the change", page.url.endswith("?of=affinity_clock_distance&change=1"), page.url)
        page.get_by_role("button", name="Copy link").click()
        page.wait_for_timeout(200)
        check("the link is copied", page.evaluate("navigator.clipboard.readText()") == page.url)

        # The race.
        page.get_by_role("button", name="Try random inputs").click()
        page.wait_for_function("Number(document.querySelector('.bk-count')?.textContent.replace(/\\D/g, '')) > 100000", timeout=60000)
        page.wait_for_function(f"{WIDTH} === 4294967296", timeout=30000)  # specks land once every input is in view
        page.wait_for_timeout(1500)
        shot(page, "race-1440-dark")
        check("specks land on the picture of every input", page.evaluate("(() => { const c = document.querySelector('.bk-pic__dust'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n += 1; return n; })()") > 1500)
        page.get_by_role("button", name="Stop").click()
        stopped = words(page, ".bk-big")
        page.wait_for_timeout(700)
        check("Stop ends the search and keeps the count", stopped == words(page, ".bk-big") and "tried, none wrong" in stopped, stopped)
        check("nothing has moved after the race", page.evaluate(place) == at_rest, f"{at_rest} {page.evaluate(place)}")
        page.get_by_role("button", name="Back to the wrong inputs").click()
        page.wait_for_function(f"{STATE} === 'found' && {WIDTH} < 100", timeout=60000)

        # The ladder, the picture under the pointer, a tick, and back to the proved function.
        page.locator(".bk-rung").first.press("ArrowDown")
        page.wait_for_function(f"{WIDTH} === 1000000000", timeout=30000)
        check("the arrow keys go from width to width", True)
        page.get_by_role("button", name="Put it back").click()
        page.wait_for_function(f"{STATE} === 'rest'", timeout=30000)
        check("Put it back gives the proved function and its address", page.locator(".bk-sym.is-changed").count() == 0 and "change=" not in page.url, page.url)
        page.locator(".bk-tick").nth(2).hover()
        check("a tick says what its example asks", "Worked example 3: a = 0, b = 721 must give 719" in words(page, ".bk-hint"), words(page, ".bk-hint"))

        # A press the examples notice, by key.
        page.locator('.bk-sym[tabindex="0"]').focus()
        for _ in range(9):
            page.keyboard.press("ArrowRight")
        here = page.evaluate("document.activeElement.textContent")
        page.keyboard.press("Enter")
        page.wait_for_function(f"['caught', 'found', 'none'].includes({STATE})", timeout=60000)
        check("a symbol changes by key and keeps the focus", page.evaluate("document.activeElement.classList.contains('is-changed')"), here)
        shot(page, "key-1440-dark")
        page.context.close()

        # A shared link lands on the end at once, and Back leaves the page.
        page = page_at((1440, 790), "light")
        page.goto(args.base + "/contracts", wait_until="load", timeout=60000)
        page.locator('[data-nav="break"]').click()
        page.wait_for_selector(".bk-verdict[data-state]", timeout=60000)
        page.wait_for_timeout(1200)
        shot(page, "rest-1440-light")
        page.go_back()
        page.wait_for_url("**/contracts", timeout=30000)
        check("Back leaves the page", page.locator(".bk").count() == 0 or page.wait_for_selector(".bk", state="detached", timeout=20000) is None)
        opened(page, CLOCK + "&change=1")
        check("a shared link opens on the end", page.evaluate(STATE) == "found" and "1,439 wrong pairs" in words(page, ".bk-big"))
        shot(page, "found-1440-light")
        if args.shots:
            page.get_by_role("button", name="Play it again").click()
            page.wait_for_function(f"{WIDTH} < 60000 && {WIDTH} > 100", timeout=60000)
            shot(page, "middle-1440-light")
            page.get_by_role("button", name="Go to the end").click()
            page.get_by_role("button", name="Try random inputs").click()
            page.wait_for_timeout(6000)
            shot(page, "race-1440-light")
        page.context.close()

        # Reduced motion: the end state at once.
        page = page_at((1440, 790), motion="reduce")
        opened(page, CLOCK)
        page.locator(".bk-first .btn").click()
        page.wait_for_timeout(500)
        check("with reduced motion a press gives the end at once", page.evaluate(STATE) == "found")
        page.context.close()

        # The narrow page, and the wide one.
        page = page_at((390, 844), scale=2)
        opened(page, CLOCK)
        shot(page, "rest-390-dark")
        check("no sideways scroll at 390", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        page.locator(".bk-sym").nth(1).scroll_into_view_if_needed()
        page.locator(".bk-sym").nth(1).click()
        page.wait_for_function(f"{WIDTH} < 60000 && {WIDTH} > 3000 && {STATE} === 'run'", timeout=60000)
        page.wait_for_timeout(100)
        both = page.evaluate("(() => { const a = document.querySelector('.bk-line.is-changed:not(.is-broken)').getBoundingClientRect(), b = document.querySelector('.bk-pic__canvas').getBoundingClientRect(); return [a.top, a.bottom, b.top, b.bottom, innerHeight].map(Math.round); })()")
        check("at 390 the changed line and the whole picture are both in view during the zoom", both[0] >= 40 and both[3] <= both[4], str(both))
        shot(page, "middle-390-dark")
        page.wait_for_function(f"{STATE} === 'found'", timeout=60000)
        page.wait_for_timeout(400)
        shot(page, "found-390-dark")
        check("no sideways scroll at 390 at the end", page.evaluate("document.documentElement.scrollWidth <= innerWidth"), str(page.evaluate("document.documentElement.scrollWidth")))
        # Every frame, out to every input and until the count has eight figures.
        page.evaluate("() => { window.widest = 0; const look = () => { widest = Math.max(widest, document.documentElement.scrollWidth); requestAnimationFrame(look); }; look(); }")
        page.locator(".bk-acts").get_by_text("Try random inputs").click()
        page.wait_for_function(f"{WIDTH} === 4294967296 && Number(document.querySelector('.bk-count').textContent.replace(/\\D/g, '')) > 1e7", timeout=90000)
        page.wait_for_timeout(500)
        shot(page, "race-390-dark")
        check("at 390 the race shows its whole picture and its count together", page.evaluate("(() => { const top = document.querySelector('.topbar').getBoundingClientRect().bottom, a = document.querySelector('.bk-pic__stage').getBoundingClientRect(), b = document.querySelector('.bk-big').getBoundingClientRect(); return a.top >= top && b.bottom <= innerHeight; })()"))
        check("no sideways scroll at 390 in any frame of the race", page.evaluate("widest") <= 390, str(page.evaluate("widest")))
        if args.shots:
            page.screenshot(path=str(args.out / "found-390-full.png"), full_page=True)
        page.context.close()
        for size in ((2560, 1313), (1024, 768)):
            page = page_at(size)
            opened(page, CLOCK + "&change=1")
            check(f"no sideways scroll at {size[0]}", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            shot(page, f"found-{size[0]}-dark")
            page.context.close()

        # Every other shape of contract: yes-or-no inputs only, codes, nothing to change; and a change the tests notice.
        names = page_at((1440, 790))
        names.goto(args.base + "/contracts", wait_until="load", timeout=60000)
        table = names.evaluate("fetch(location.pathname.replace(/contracts$/, '') + 'api/v1/rattle/texts').then((r) => r.json()).then(({ data: { contracts } }) => { const all = Object.entries(contracts), of = (t) => all.find(([, c]) => t(c, Object.values(c.inputs)))?.[0]; return { yesno: of((c, i) => i.length === 4 && i.every((t) => t === 'bool')), codes: all.find(([n]) => n.startsWith('body_'))?.[0], one: of((c, i) => i.length === 1 && i[0] === 'u32') }; })")
        for kind, name in table.items():
            if not name:
                continue
            opened(names, f"/break?of={name}")
            shot(names, f"{kind}-rest-1440-dark")
            symbols = names.locator(".bk-sym")
            if symbols.count():
                symbols.first.click()
                names.wait_for_function(f"['caught', 'found', 'none'].includes({STATE})", timeout=60000)
                names.wait_for_timeout(700)
                shot(names, f"{kind}-end-1440-dark")
            check(f"{name} opens and answers a press", names.evaluate(STATE) in ("caught", "found", "none", "rest"))
        names.goto(args.base + "/break?of=no_such_contract", wait_until="load", timeout=60000)
        names.wait_for_selector("main h1", timeout=30000)
        check("an unknown name says so", "No contract has this name" in names.locator("main h1").text_content())
        errors[:] = [e for e in errors if "404" not in e]
        names.context.close()

        # The still for shared links.
        page = page_at((1440, 790))
        opened(page, "/break")
        data = page.evaluate(f"import('{args.base}/src/break-share.js').then((m) => m.shareStill()).then((c) => [c.width, c.height, c.toDataURL('image/png')])")
        check("the picture for shared links draws at 2400 by 1260", data[:2] == [2400, 1260])
        (args.out / "share.png").write_bytes(base64.b64decode(data[2].split(",")[1]))
        page.context.close()

        check("no script errors", not errors, "; ".join(errors[:3]))
        browser.close()

    print(f"{sum(results)} of {len(results)} checks passed")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
