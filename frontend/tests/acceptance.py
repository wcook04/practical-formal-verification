"""Browser acceptance run for the component explorer (docs/guides/frontend-implementation.md).

Needs Playwright for Python and a running explorer with its backend:

    python3 frontend/serve.py --start-backend          # in one terminal
    python3 frontend/tests/acceptance.py --base http://127.0.0.1:8767 --out /tmp/explorer-acceptance

Real responses are used wherever the API can produce the state; stale cursors,
revision changes, slow searches, network failure and schema mismatch use
controlled responses through request interception. Each check prints PASS or
FAIL and the run writes report.json and screenshots to --out.
"""

import argparse
import json
import re
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

SCHEMA = "plectis_component_http_v1"


def guide_checks(browser, base, check, out):
    """How it works: drag, step, switch and read the page at three widths."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 790}, color_scheme="dark")
    page = ctx.new_page()
    errors, bad = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: bad.append(r.url) if r.status >= 400 else None)
    page.goto(f"{base}/guide", wait_until="load")
    page.wait_for_selector(".gd-stage .gd-clock__number")
    number = lambda: page.locator(".gd-stage .gd-clock__number").first.text_content()
    check("the guide opens on the clock with the short way, 40 minutes", number() == "40", number())
    fits = page.evaluate("() => [...document.querySelectorAll('.gd-title, .gd-stage__under, .gd-stage .gd-clock__knob')].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })")
    check("the guide's first screen holds the title, both hands and the proved statement", fits)
    sig = page.locator(".gd-stage .gd-sig a")
    check("the statement under the clock is the contract's own text and opens it",
          "ensures bounded { result ≤ 720 }" in sig.text_content() and "/contracts/affinity_clock_distance" in sig.get_attribute("href"), sig.text_content())

    # A hand by mouse, then by keyboard.
    face = page.locator(".gd-stage .gd-clock").bounding_box()
    cx, cy, r = face["x"] + face["width"] / 2, face["y"] + face["height"] / 2, face["width"] * 0.4
    knob = page.locator(".gd-stage .gd-clock__hand--b .gd-clock__knob").bounding_box()
    page.mouse.move(knob["x"] + knob["width"] / 2, knob["y"] + knob["height"] / 2)
    page.mouse.down()
    page.mouse.move(cx, cy + r, steps=6)
    page.mouse.up()
    check("dragging the second hand to the foot of the clock sets noon",
          page.locator(".gd-stage .gd-clock__hand--b").get_attribute("aria-valuetext") == "12:00" and number() == "700", number())
    page.locator(".gd-stage .gd-clock__hand--a").focus()
    page.keyboard.press("PageUp")
    page.keyboard.press("ArrowLeft")
    check("the arrow keys move a hand by a minute and Page Up by an hour", page.locator(".gd-stage .gd-clock__hand--a").get_attribute("aria-valuetext") == "01:19")

    def to(step):
        page.locator(f".gd-strip a[data-step={step}]").click()
        page.wait_for_function("s => document.querySelector('.gd-strip a[aria-current]').dataset.step === s", arg=step)
        page.wait_for_timeout(900)

    # The square: a worked example, the broken corner, and both readings.
    to("tests")
    page.locator(".gd-ex tr[role=button]").nth(2).click()
    check("pressing a worked example puts it on the clock and the square", number() == "719" and "worked example 3" in page.locator(".gd-says").first.text_content(), page.locator(".gd-says").first.text_content())
    check("the page's address names the step", page.url.endswith("/guide#tests"), page.url)
    to("mistake")
    page.wait_for_selector(".gd-stage .gd-sq[data-painted]", timeout=60000)
    page.wait_for_function("() => getComputedStyle(document.querySelector('.gd-stage .gd-sq')).getPropertyValue('--marks') === '1.000'", timeout=30000)
    check("all nine worked examples pass on the changed function", "9 of 9" in page.locator(".gd-pass").text_content())
    field = page.locator(".gd-stage .gd-sq__field").bounding_box()
    page.mouse.click(field["x"] + field["width"] * 180.5 / 1440, field["y"] + field["height"] * (1 - 1200.5 / 1440))
    says = page.locator(".gd-stage .gd-versus").inner_text().split()
    check("a pair in the red corner reads right and wrong side by side", {"420", "right", "wrong"} <= set(says) and number() != "420", " ".join(says))
    page.locator(".gd-stage .gd-sq__point").focus()
    before = page.locator(".gd-stage .gd-sq__point").get_attribute("aria-valuetext")
    page.keyboard.press("ArrowUp")
    check("the point on the square moves by keyboard", page.locator(".gd-stage .gd-sq__point").get_attribute("aria-valuetext") != before)
    here = page.evaluate("() => [scrollY, document.querySelector('.gd-stage .gd-sq__field').getBoundingClientRect().top]")
    page.locator(".gd-version [role=radio]").first.click()
    page.wait_for_timeout(1200)
    check("the switch back to the function as written mends the corner without moving anything",
          number() == "419" or number() == "420" or number() == "421", number())
    check("nothing moves when the copy is switched", here == page.evaluate("() => [scrollY, document.querySelector('.gd-stage .gd-sq__field').getBoundingClientRect().top]"))
    page.screenshot(path=str(out / "guide-mistake.png"))
    to("rule")
    page.locator(".gd-rule__head").nth(1).click()
    check("pressing a rule shows it on the square", page.locator(".gd-rule.is-on").count() == 1 and "720" in page.locator(".gd-stage__title").text_content())
    page.locator(".gd-version [role=radio]").nth(1).click()
    check("the first rule reads false for the changed function at a wrong pair", "false" in page.locator(".gd-rule__verdict").first.text_content())

    # One call, stepped through.
    to("program")
    tall = page.locator(".gd-path").bounding_box()["height"]
    nexts = page.locator(".gd-path [aria-label^='On one']")
    lit = set()
    for _ in range(int(page.locator('.gd-path .playbar__count').text_content().split()[-1]) - 1):
        nexts.click()
        lit |= set(page.eval_on_selector_all(".gd-path .gd-code__row.is-on", "rows => rows.map(r => r.dataset.no)"))
    check("stepping the call lights the component, the generated Python and the proved lines", {"399", "59", "1093", "470"} <= lit, ", ".join(sorted(lit)))
    check("the figure keeps its height through the call", page.locator(".gd-path").bounding_box()["height"] == tall)
    check("a band joins each proved line to its generated lines", page.locator(".gd-band").count() == 7)

    # All 877.
    to("many")
    bars = [int(t) for t in page.locator(".gd-kind__bar b").all_text_contents()]
    check("the kinds add up to 877", sum(bars) == 877, str(bars))
    page.wait_for_selector(".gd-kind__rule")
    page.locator(".gd-comps__plot").focus()
    page.keyboard.press("End")
    check("a component's count is read by keyboard", "6 contracts" in page.locator(".gd-comps__says").text_content(), page.locator(".gd-comps__says").text_content())
    served = page.evaluate("""async () => {
      const [{ LINES }, reply] = await Promise.all([import('/src/guide-figures.js'), fetch('/api/v1/programs').then(r => r.json())]);
      const { files, programs, shared } = reply.data, own = new Set(programs.flatMap(p => p.files)), using = new Set();
      for (const [file, line] of [...programs.flatMap(p => p.uses), ...shared.uses.filter(u => own.has(u[0]))]) using.add(`${file}:${line}`);
      return [LINES.all === programs.flatMap(p => p.files).reduce((n, k) => n + files[k].lines, 0), LINES.using === using.size, using.size];
    }""")
    check("the guide's count of Python lines is the served one", served[0] and served[1], str(served))
    check("the command carries the reader's pair", re.search(r'decide\("affinity_clock_distance", \d+, \d+\)', page.locator(".gd-cmd").first.text_content()) is not None)
    page.goto(f"{base}/guide#term-mir", wait_until="load")
    page.wait_for_selector("#term-mir")
    page.wait_for_timeout(600)
    top = page.locator("#term-mir").bounding_box()["y"]
    check("a link to a word lands on it, below the header", 90 < top < 700, str(top))
    check("the guide has no errors and no failed requests", not errors and not bad, "; ".join(errors + bad)[:300])
    ctx.close()

    for width, height in ((390, 844), (820, 1100), (2560, 1313)):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme="light", reduced_motion="reduce")
        page = ctx.new_page()
        page.goto(f"{base}/guide", wait_until="load")
        page.wait_for_selector(".gd-stage .gd-clock__number")
        page.wait_for_timeout(500)
        over = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
        check(f"the guide has no sideways scroll at {width}", over <= 0, str(over))
        clash = page.evaluate("""() => [...document.querySelectorAll('.gd-inline')].filter(box => {
          const next = box.nextElementSibling, r = box.getBoundingClientRect();
          const low = Math.max(...[...box.querySelectorAll('.gd-stage > *')].filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect().bottom));
          return next && low > next.getBoundingClientRect().top + 1;
        }).length""")
        check(f"no figure of the guide covers the words after it at {width}", clash == 0, str(clash))
        ctx.close()


def list_checks(browser, base, check, out):
    """The lists of contracts and components, and the coverage chart, used as a reader uses them."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark", reduced_motion="reduce")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    # The figure: every contract once, whichever way it is sorted.
    page.goto(f"{base}/contracts", wait_until="load")
    page.wait_for_selector(".fld__head", timeout=60000)
    page.wait_for_function("document.querySelector('.fld__xtitle').textContent.includes('different pictures')", timeout=60000)
    for way in ("What the rule says", "Kind", "Family"):
        page.locator(".fld").get_by_role("radio", name=way, exact=True).click()
        page.wait_for_timeout(150)
        heads = [int(t) for t in page.locator(".fld__headn").all_inner_texts()]
        check(f"the contracts sorted by {way.lower()} add up to 877", sum(heads) == 877, str(heads))
    page.locator(".fld").get_by_role("radio", name="What the rule says", exact=True).click()
    tall = page.locator(".fld").bounding_box()["height"]
    page.locator('.fld__head[data-id="any"]').click()
    page.wait_for_timeout(200)
    lit = int(page.locator('.fld__head[data-id="any"] .fld__headn').inner_text())
    check("a heading of the figure filters the list and the address", "rule=any" in page.url
          and page.locator(".lb-count").inner_text() == f"{lit} of 877 match" and page.locator('.fld__head[data-id="every"].is-empty').count() == 1, page.url)
    check("the figure keeps its height while filtered", page.locator(".fld").bounding_box()["height"] == tall)
    check("a pressed heading keeps the keyboard's place", page.evaluate("document.activeElement?.dataset?.id") == "any")
    page.locator(".fld__plot").focus()
    page.keyboard.press("ArrowRight")
    first = page.locator(".fld__card .fld__cardname").inner_text()
    page.keyboard.press("ArrowUp")
    page.keyboard.press("ArrowRight")
    second = page.locator(".fld__card .fld__cardname").inner_text()
    check("arrow keys read one picture after another", first and second and first != second, f"{first}, {second}")
    page.keyboard.press("Escape")
    check("Escape lets go of the picture", page.locator(".fld__card").is_hidden())
    page.keyboard.press("ArrowRight")
    named = page.locator(".fld__card .fld__cardname").inner_text()
    page.keyboard.press("Enter")
    page.wait_for_selector(".back-pill")
    check("Enter opens the contract the card named", page.url.split("?")[0].endswith(f"/contracts/{named}"), page.url)
    page.go_back()
    page.wait_for_selector(".fld__head", timeout=60000)
    check("Back returns to the filtered list", "rule=any" in page.url and page.locator(".lb-pick--rule.is-set").count() == 1)

    # The pointer finds a picture and its link.
    page.goto(f"{base}/contracts", wait_until="load")
    page.wait_for_selector(".fld__head", timeout=60000)
    page.wait_for_timeout(600)
    plot = page.locator(".fld__plot").bounding_box()
    page.mouse.move(plot["x"] + 12, plot["y"] + plot["height"] - 12)
    page.wait_for_selector(".fld__card:not([hidden])")
    named = page.locator(".fld__card .fld__cardname").inner_text()
    check("the picture under the pointer is a link to the contract its card names", f"/contracts/{named}" in (page.locator(".fld__go").get_attribute("href") or ""))
    page.screenshot(path=str(out / "contracts-card.png"))

    # Show more, open a row far down, and come back to it.
    before = page.locator(".ct-list .row").count()
    page.locator(".ctl-more button").click()
    after = page.locator(".ct-list .row").count()
    focus = page.evaluate("[...document.querySelectorAll('.ct-list .row a')].indexOf(document.activeElement)")
    check("more rows join the list and the keyboard goes to the first of them", after > before and focus == before, f"{before} then {after}, focus on row {focus + 1}")
    opened = page.locator(".ct-list .row").nth(before + 20)
    row_id = opened.get_attribute("id")
    opened.locator("a").click()
    page.wait_for_selector(".back-pill")
    page.go_back()
    page.wait_for_selector(f"#{row_id}")
    page.wait_for_timeout(500)
    top, bar = page.evaluate("id => [document.getElementById(id).getBoundingClientRect().top, document.querySelector('.lb').getBoundingClientRect().bottom]", row_id)
    check("Back shows as many rows as before, with the opened one in view", page.locator(".ct-list .row").count() == after and bar - 1 <= top < 900, f"top {top}, bar {bar}")
    page.goto(f"{base}/contracts#{row_id}", wait_until="load")
    page.reload(wait_until="load")
    page.wait_for_selector(f"#{row_id}")
    page.wait_for_timeout(500)
    top, bar = page.evaluate("id => [document.getElementById(id).getBoundingClientRect().top, document.querySelector('.lb').getBoundingClientRect().bottom]", row_id)
    check("a link to a row lands on it, clear of the bar", bar - 1 <= top < 700, f"top {top}, bar {bar}")

    page.fill("#ct-find", "zzzz")
    page.wait_for_selector(".ctl-empty")
    page.locator(".ctl-empty button").last.click()
    check("an empty search says so and can be undone from there", page.locator(".lb-count").inner_text() == "877 contracts" and page.evaluate("document.activeElement.id") == "ct-find")

    # Components: order, and the way back.
    page.goto(f"{base}/catalogue", wait_until="load")
    page.wait_for_selector(".cat-row")
    page.locator(".lb-pick--sort button").click()
    page.keyboard.press("m")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    counts = [int(t) for t in page.locator(".cat-stack__n").all_inner_texts()]
    check("the components sort by their contracts from the keyboard", "sort=contracts" in page.url and counts == sorted(counts, reverse=True), str(counts[:5]))

    # The coverage chart: read, sort and open a column.
    page.goto(f"{base}/coverage", wait_until="load")
    page.wait_for_selector(".cov-col")
    tall = page.locator(".covfig").bounding_box()["height"]
    page.locator(".cov-plot").focus()
    page.keyboard.press("ArrowRight")
    title = page.locator(".cov-read__title strong").inner_text()
    page.keyboard.press("ArrowDown")
    says = page.locator(".cov-read__say").inner_text()
    check("the chart is read by keyboard, a column and a row at a time", title and "Python functions" in says, f"{title}: {says}")
    check("reading a column moves nothing", page.locator(".covfig").bounding_box()["height"] == tall)
    page.locator(".covfig").get_by_role("radio", name="Contracts", exact=True).click()
    order = page.evaluate("() => [...document.querySelectorAll('.cov-col')].map(c => [c.transform.baseVal[0].matrix.e, c.querySelectorAll('.cov-cell').length]).sort((a, b) => a[0] - b[0]).map(c => c[1])")
    check("the columns sort by contracts, most first", order == sorted(order, reverse=True), str(order[:5]))
    page.locator(".cov-plot").focus()
    page.keyboard.press("ArrowRight")
    title = page.locator(".cov-read__title strong").inner_text()
    page.keyboard.press("Enter")
    page.wait_for_selector(".back-pill")
    check("Enter opens the component the column stands for", page.locator("h1").inner_text().strip() == title, title)
    check("the lists have no script errors", not errors, "; ".join(errors[:3]))
    ctx.close()

    for width, height in ((390, 844), (820, 1100), (2560, 1313)):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme="light", reduced_motion="reduce")
        page = ctx.new_page()
        for path, ready in (("contracts", ".fld__head"), ("catalogue", ".cat-row"), ("coverage", ".covtab")):
            page.goto(f"{base}/{path}", wait_until="load")
            page.wait_for_selector(ready, timeout=60000, state="attached")
            page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(f"/{path} has no sideways scroll at {width}", over <= 0, str(over))
        ctx.close()


def contract_instrument(page, base, check) -> None:
    """The contract page as something to use: run it, change a symbol in it, put it back."""
    before = page.viewport_size
    page.set_viewport_size({"width": 1440, "height": 790})
    ready = "!!document.querySelector('.ins-change__tally') && !/Trying/.test(document.querySelector('.ins-change__tally').textContent)"
    text = lambda selector: page.locator(selector).first.inner_text()
    page.goto(f"{base}/contracts/affinity_clock_distance", wait_until="load")
    page.wait_for_selector(".pic__edge", state="attached")
    page.wait_for_function(ready, timeout=60000)
    seen = page.evaluate("""() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const rules = [...document.querySelectorAll('.ins-line--rule')].map((e) => e.getBoundingClientRect().bottom);
      return { picture: box('.pic__fill'), stage: box('.pic__stage'), rules: Math.max(...rules), code: box('.ins-code'), result: box('.ins-result').bottom, height: innerHeight };
    }""")
    check("a contract's first screen holds the whole picture, every ensures clause, the running function and the result",
          seen["stage"]["width"] >= 420 and seen["picture"]["bottom"] <= seen["height"] and seen["rules"] < seen["height"]
          and seen["code"]["bottom"] <= seen["height"] and seen["result"] < seen["height"], json.dumps(seen)[:300])
    check("the domain is stated beside the inputs, with the limit on the Python that supplies them",
          "No precondition" in text(".ins-domain") and "has no proof" in text(".ins-domain"), text(".ins-domain"))
    check("the picture says how many inputs the proof covers and how many the examples try",
          "Proved on all 18,446,744,073,709,551,616 pairs" in text(".pic__says") and "try 9 of them" in text(".pic__says"), text(".pic__says"))

    page.locator(".ins-chip").nth(4).click()
    check("choosing a worked example runs it: 23:59 and 00:01 are 2 minutes apart",
          text(".ins-result__value") == "2" and page.locator(".ins-rule__state").all_inner_texts() == ["holds"] * 3, text(".ins-result"))
    ran = page.evaluate("[...document.querySelectorAll('.ins-line--body')].filter((e) => e.classList.contains('is-ran')).length")
    check("the lines that ran are marked and the others are not", 0 < ran < page.locator(".ins-line--body").count(), str(ran))
    faint = page.evaluate("""() => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const paint = (layers) => { probe.clearRect(0, 0, 1, 1); for (const c of layers) { probe.fillStyle = c; probe.fillRect(0, 0, 1, 1); } return [...probe.getImageData(0, 0, 1, 1).data]; };
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const low = [];
      for (const line of document.querySelectorAll('.ins-line')) for (const el of [line.querySelector('.dafny__text'), ...line.querySelectorAll('.dafny__text *, .ins-trace *')]) {
        if (!el.textContent.trim() || el.classList.contains('is-changed')) continue;
        const grounds = []; let see = 1;
        for (let e = el; e; e = e.parentElement) { grounds.unshift(getComputedStyle(e).backgroundColor); see *= Number(getComputedStyle(e).opacity); }
        const under = paint(grounds), ink = paint([...grounds, getComputedStyle(el).color]);
        const a = lum(under), b = lum(ink), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5 || see < 1) low.push(`${el.className} ${el.textContent.slice(0, 20)} ${ratio.toFixed(2)}`);
      }
      return low;
    }""")
    check("every line of the function is readable, whether it ran or not", not faint, "; ".join(faint[:5]))
    page.locator("#s-inputs input").first.fill("1440")
    page.keyboard.press("Enter")
    check("typing an input runs the function at once", text(".ins-result__value") == "0", text(".ins-result__value"))
    page.locator(".pic__stage").focus()
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(700)
    check("an arrow key on the picture moves the input", page.locator("#s-inputs input").first.input_value().replace(",", "") != "1440", page.locator("#s-inputs input").first.input_value())

    frame = "[...document.querySelectorAll('.ins-code, .ins-play, .ins-change, .pic__stage')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })"
    rest = page.evaluate(frame)
    page.locator(".ins-miss").click()
    page.wait_for_selector(".ins-diff")
    page.wait_for_timeout(900)
    verdict = text(".ins-change")
    check("a mistake the examples miss: they all pass, the input shown breaks a rule, and the page says Rattle would reject it",
          "Rattle would reject this function" in verdict and "All 9 worked examples still pass" in verdict
          and page.locator(".ins-rule.is-broken").count() >= 1 and "Striped" in text(".pic__says"), verdict[:300])
    check("showing the mistake moves nothing on the page", page.evaluate(frame) == rest, f"{rest} {page.evaluate(frame)}")
    page.locator(".ins-back").click()
    page.wait_for_timeout(300)
    check("putting it back restores the proved function",
          page.locator(".ins-diff").count() == 0 and page.locator(".ins-rule.is-broken").count() == 0 and page.locator(".ins-sym.is-changed").count() == 0)
    page.locator('.ins-sym[tabindex="0"]').focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    page.wait_for_selector(".ins-pick")
    page.locator(".ins-pick").nth(1).focus()
    page.keyboard.press("Enter")
    page.wait_for_selector(".ins-diff")
    check("a symbol can be changed from the keyboard alone", page.locator(".ins-sym.is-changed").count() == 1)
    page.locator(".ins-back").click()

    served = page.evaluate("async (u) => (await (await fetch(u)).json()).data", f"{base}/api/v1/rattle/rules/affinity_clock_distance")
    if (served.get("generated_python") or {}).get("text"):
        check("the call in the component and the Python version that runs stand side by side",
              'decide("affinity_clock_distance", a, b)' in text("#s-guards .is-call") and page.locator("#s-guards .ins-pane").count() == 2
              and "_checked_u32(1440 - _checked_u32(b - a))" in page.locator("#s-guards").inner_text(), page.locator("#s-guards").inner_text()[:200])
    else:
        check("without the source text the page still names the file and line of the call", f"line {served['line']}" in text("#s-guards"))
    said = "Two separate scripts read this line"
    check("a contract that was written by hand is not said to come from a Python line", said not in page.locator("main").inner_text())
    page.goto(f"{base}/contracts/body_public_reveal_walkthrough_walkthrough_budget_minutes_valid", wait_until="load")
    page.wait_for_selector("#s-python")
    about = text("#s-python")
    check("a compiled predicate says that a mistake in its Python line would be in both, and what happens to a value it does not cover",
          said in about and "would be in both" in about and "tested and has no proof" in about and "original Python line runs instead" in about, about[:200])
    page.set_viewport_size(before)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="http://127.0.0.1:8767")
    parser.add_argument("--out", type=Path, default=Path("explorer-acceptance"))
    args = parser.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    base = args.base.rstrip("/")
    results = []

    def check(name, ok, detail=""):
        results.append({"check": name, "ok": bool(ok), "detail": detail})
        print(("PASS " if ok else "FAIL ") + name + (f": {detail}" if detail else ""), flush=True)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 790}, color_scheme="dark")
        page = ctx.new_page()
        errors = []
        initial_requests = []
        page.on("request", lambda request: initial_requests.append(request.url))
        page.on("pageerror", lambda e: errors.append(str(e)))

        # 1. A real search with several pages, combined filters and an empty result.
        page.goto(f"{base}/catalogue?q=check", wait_until="load")
        page.wait_for_selector(".rows .row")
        # The list of components never loads the map's code.
        check("a catalogue visit loads no map code",
              not any("/src/map/" in url or "/src/views/explorer.js" in url for url in initial_requests))
        # Compact transport must preserve every model field and ordering.
        parity = page.evaluate("""async () => {
          const { build } = await import('/src/data.js');
          const [full, compact] = await Promise.all(['overview', 'overview?view=map']
            .map(path => fetch('/api/v1/' + path).then(response => response.json())));
          const canonical = value => value instanceof Map ? [...value].map(([key, item]) => [key, canonical(item)])
            : value instanceof Set ? [...value].map(canonical)
            : Array.isArray(value) ? value.map(canonical)
            : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, canonical(item)]))
            : value;
          return full.snapshot_revision === compact.snapshot_revision &&
            JSON.stringify(canonical(build(full.data, full.snapshot_revision))) ===
            JSON.stringify(canonical(build(compact.data, compact.snapshot_revision)));
        }""")
        check("compact transport preserves the entire map model and ordering", parity)
        cache_probe = page.evaluate("""async () => {
          const url = '/api/v1/overview?view=map';
          const first = await fetch(url).then(response => response.text());
          const second = await fetch(url).then(response => response.text());
          const last = performance.getEntriesByName(new URL(url, location.href).href).at(-1);
          return { same: first === second, transfer: last.transferSize, decoded: last.decodedBodySize };
        }""")
        check("unchanged API responses revalidate without downloading the body",
              cache_probe["same"] and cache_probe["transfer"] <= 1000
              and cache_probe["decoded"] > cache_probe["transfer"], str(cache_probe))
        status = page.locator(".lb [role=status]").inner_text()
        check("a component search shows every match at once and marks the word",
              status == f"{page.locator('.cat-row').count()} of 88 match" and page.locator(".cat-row").count() > 25
              and page.locator(".cat-row").count() == page.locator(".cat-row:has(mark.hit)").count(), status)
        # The paged reader (catalogue-core.js), on a list of its own.
        paged = page.evaluate("""async () => {
          const { createCatalogue } = await import('/src/views/catalogue-core.js');
          const host = document.createElement('div');
          document.body.append(host);
          const list = createCatalogue(host, { row: () => document.createElement('li') });
          await list.load({ q: 'check' });
          const first = host.querySelectorAll('.rows > li').length;
          [...host.querySelectorAll('button')].find((b) => b.textContent.includes('more')).click();
          for (let k = 0; k < 100 && host.querySelectorAll('.rows > li').length <= first; k += 1) await new Promise((r) => setTimeout(r, 100));
          const second = host.querySelectorAll('.rows > li').length;
          list.destroy(); host.remove();
          return [first, second];
        }""")
        check("search pages append within one revision", paged[0] == 25 and paged[1] > 25, f"{paged[0]} then {paged[1]} rows")
        page.goto(f"{base}/catalogue?q=check&family=agent_reliability_and_safety&evidence_class=algorithmic_projection", wait_until="load")
        page.wait_for_selector(".rows .row")
        combined = page.locator(".lb [role=status]").inner_text()
        page.reload(wait_until="load")
        page.wait_for_selector(".rows .row")
        check("combined filters survive reload", "match" in combined and page.locator(".lb-pick.is-set").count() == 2
              and page.locator(".lb [role=status]").inner_text() == combined, combined)
        page.goto(f"{base}/catalogue?q=no-such-words-anywhere", wait_until="load")
        page.wait_for_selector("text=No component matches “no-such-words-anywhere”")
        check("an unmatched search is an empty page, not an error", page.locator(".state--error").count() == 0)
        page.screenshot(path=str(args.out / "catalogue-empty.png"))

        # The names of families are the snapshot's own, on the list and the map.
        labels = ctx.new_page()
        label_requests = []
        labels.on("request", lambda request: label_requests.append(request.url))
        compact = ctx.request.get(f"{base}/api/v1/overview?view=map").json()
        for family in compact["data"]["explorer"]["component_filters"]["family"]:
            if family["value"] == "agent_reliability_and_safety":
                family["label"] = "Readable family from the API"
        labels.route("**/api/v1/overview*", lambda route: route.fulfill(
            status=200, content_type="application/json", body=json.dumps(compact)))
        labels.goto(f"{base}/catalogue?family=agent_reliability_and_safety", wait_until="load")
        labels.wait_for_selector(".rows .row")
        check("the list of components takes its family names from the snapshot, in one reading of it",
              labels.locator(".cat-family__name").all_inner_texts() == ["Readable family from the API"]
              and "Readable family from the API" in labels.locator(".lb-pick--family").inner_text()
              and not any("/api/v1/components?" in url for url in label_requests))
        labels.goto(f"{base}/?family=agent_reliability_and_safety", wait_until="load")
        labels.wait_for_selector("[data-start-example]")
        check("the map refreshes its filter sentence from snapshot labels",
              "Readable family from the API" in labels.locator('.filtered').inner_text())
        labels.close()

        # A cold component detail starts while the overview is still in flight.
        parallel = ctx.new_page()
        parallel.add_init_script("""(() => {
          const original = window.fetch;
          let release;
          window.detailWhileOverviewPending = false;
          window.fetch = (url, options) => {
            if (String(url).includes('/overview')) return new Promise(resolve => {
              release = () => { release = null; resolve(original(url, options)); };
              setTimeout(() => release?.(), 750);
            });
            if (String(url).includes('/components/mcp_tool_authority_replay')) {
              window.detailWhileOverviewPending = !!release;
              release?.();
            }
            return original(url, options);
          };
        })()""")
        parallel.goto(f"{base}/components/mcp_tool_authority_replay", wait_until="load")
        parallel.wait_for_selector("#s-contract")
        check("cold component details and overview load concurrently",
              parallel.evaluate("window.detailWhileOverviewPending"))
        parallel.close()

        # 2. Direct component links.
        page.goto(f"{base}/components/mcp_tool_authority_replay", wait_until="load")
        page.wait_for_selector("#s-contract")
        page.wait_for_selector("#s-writeup .writeup")
        check("a component with a proved part opens directly, with its write-up",
              page.get_by_role("link", name="Open the Dafny proof page").count() >= 1 and page.locator(".cp-plain").inner_text().startswith("Changes an automated assistant")
              and page.locator(".cp-lede").inner_text().strip() != "")
        writeup = page.locator("#s-writeup").inner_text()
        check("the write-up shows no file path or command", "src/" not in writeup and "PYTHONPATH" not in writeup and "--input" not in writeup)
        page.screenshot(path=str(args.out / "component-mcp.png"))
        page.goto(f"{base}/components/pattern_assimilation_step", wait_until="load")
        page.wait_for_selector("#s-records .run")
        absent = page.locator("#s-records .run.is-absent").count()
        linked = page.locator("#s-records .run.is-absent a").count()
        check("missing records are shown without a link", absent >= 2 and linked == 0, f"{absent} missing, {linked} links")
        page.goto(f"{base}/components/no_such_component", wait_until="load")
        page.wait_for_selector("h1")
        check("an unknown ID is a missing resource", page.locator("h1").inner_text() == "No component with this ID")

        # The workflow cores and component kernels use different detail routes.
        for proof_id, title in (("proof::dafny::mcp_authority", "MCP authority"), ("repair", "Repair")):
            page.goto(f"{base}/proofs/{proof_id}", wait_until="load")
            page.wait_for_selector("#s-writeup .writeup")
            check(f"{title} proof page reads its retained guide",
                  len(page.locator("#s-writeup .writeup").inner_text()) > 100)

        # 3. A stale cursor restarts the list once (controlled 409).
        stale = {"done": False}

        def stale_cursor(route):
            if "cursor=" in route.request.url and not stale["done"]:
                stale["done"] = True
                route.fulfill(status=409, content_type="application/json",
                              body=json.dumps({"schema_version": SCHEMA, "snapshot_revision": "changed",
                                               "error": {"code": "stale_cursor", "message": "snapshot changed; restart pagination"}}))
            else:
                route.continue_()

        page.route("**/api/v1/components?*", stale_cursor)
        page.goto(f"{base}/catalogue", wait_until="load")
        page.wait_for_selector(".rows .row")
        restarted = page.evaluate("""async () => {
          const { createCatalogue } = await import('/src/views/catalogue-core.js');
          const host = document.createElement('div');
          document.body.append(host);
          const list = createCatalogue(host, { row: () => document.createElement('li') });
          await list.load({ q: 'check' });
          [...host.querySelectorAll('button')].find((b) => b.textContent.includes('more')).click();
          for (let k = 0; k < 100 && !host.textContent.includes('started again from the first page'); k += 1) await new Promise((r) => setTimeout(r, 100));
          const out = [host.textContent.includes('started again from the first page'), host.querySelectorAll('.rows > li').length];
          list.destroy(); host.remove();
          return out;
        }""")
        check("a stale cursor restarts pagination once", restarted == [True, 25], str(restarted))
        page.unroute("**/api/v1/components?*")

        # 4. Parts of a page from two snapshots are never combined (controlled revision).
        def other_revision(route):
            response = route.fetch()
            body = response.json()
            body["snapshot_revision"] = "0" * 64
            route.fulfill(response=response, body=json.dumps(body))

        page.route("**/api/v1/components/mcp_tool_authority_replay", other_revision)
        page.goto(f"{base}/components/mcp_tool_authority_replay", wait_until="load")
        page.wait_for_selector("h1")
        check("a revision change is an explicit state", page.locator("h1").inner_text() == "The data changed while loading")
        page.goto(f"{base}/#o=comp%3Amcp_tool_authority_replay", wait_until="load")
        page.wait_for_function("document.querySelector('[data-limit]')?.textContent.includes('Reload the map')")
        check("a map card refuses details from another revision",
              "The index changed" in page.locator('[data-limit]').inner_text())
        page.unroute("**/api/v1/components/mcp_tool_authority_replay")

        # Old index details cannot silently read a newer guide from disk.
        def absent_guide(route):
            response = route.fetch()
            body = response.json()
            body["data"]["guide"] = {"ref": "paper_modules/mcp_tool_authority_replay.md", "availability": "unrecorded", "text": None}
            route.fulfill(response=response, body=json.dumps(body))

        page.route("**/api/v1/components/mcp_tool_authority_replay", absent_guide)
        page.goto(f"{base}/components/mcp_tool_authority_replay", wait_until="load")
        page.wait_for_selector("text=The write-up text is not retained in this snapshot")
        check("an old snapshot's missing guide stays explicitly absent",
              page.locator('#s-writeup .writeup').count() == 0)
        page.screenshot(path=str(args.out / "guide-unrecorded.png"))
        page.unroute("**/api/v1/components/mcp_tool_authority_replay")

        # 5. The list shows the last of two searches typed one after the other.
        page.goto(f"{base}/catalogue", wait_until="load")
        page.wait_for_selector(".rows .row")
        box = page.locator("#cat-find")
        box.fill("slow")
        box.fill("ownership")
        page.wait_for_function("document.querySelector('.lb [role=status]').textContent.includes('match')")
        titles = page.locator(".rows .row__title").all_inner_texts()
        check("a later search replaces an earlier one", page.url.endswith("q=ownership") and 1 <= len(titles) < 88
              and all("ownership" in t.lower() for t in page.locator(".cat-row").all_inner_texts()), f"{len(titles)} rows for 'ownership'")

        # 5b. Map match requests must be superseded even by an empty reset.
        match_probes = page.evaluate("""async () => {
          const { createCatalogue } = await import('/src/views/catalogue-core.js');
          const originalFetch = globalThis.fetch;
          const results = [];
          try {
            for (const scenario of ['text-reset', 'facet-reset', 'new-query', 'revision']) {
              let release;
              const observed = [];
              globalThis.fetch = async (url) => {
                const u = new URL(url, location.href);
                const old = u.searchParams.get('q') === 'old' || u.searchParams.has('family');
                const reply = () => new Response(JSON.stringify({
                  schema_version: 'plectis_component_http_v1',
                  snapshot_revision: scenario === 'revision' ? 'other' : 'held',
                  data: { items: [{ organ_id: old ? 'old-match' : 'new-match' }], total: 1, next_cursor: null }
                }), { headers: { 'Content-Type': 'application/json' } });
                if (old && u.searchParams.get('limit') === '100') {
                  return new Promise((resolve) => { release = () => resolve(reply()); });
                }
                return reply();
              };
              const host = document.createElement('div');
              const catalogue = createCatalogue(host, {
                row: () => document.createElement('li'), expectedRevision: () => 'held',
                onMatches: (ids, error) => observed.push({ ids: ids === null ? null : [...ids], error: error?.kind || null })
              });
              const first = scenario === 'facet-reset' ? { family: 'example' } : { q: scenario === 'revision' ? 'new' : 'old' };
              await catalogue.load(first);
              if (scenario !== 'revision') {
                await catalogue.load({ q: scenario === 'new-query' ? 'new' : '' });
                release();
              }
              await new Promise((resolve) => setTimeout(resolve, 0));
              results.push({ scenario, observed });
              catalogue.destroy();
            }
          } finally { globalThis.fetch = originalFetch; }
          return results;
        }""")
        for probe in match_probes:
            expected = [{"ids": None, "error": None}]
            if probe["scenario"] == "new-query":
                expected = [{"ids": ["new-match"], "error": None}]
            elif probe["scenario"] == "revision":
                expected = [{"ids": None, "error": "revision"}]
            check(f"map matches: {probe['scenario']}", probe["observed"] == expected, str(probe["observed"]))

        disposed = page.evaluate("""async () => {
          const { createCatalogue } = await import('/src/views/catalogue-core.js');
          const original = globalThis.fetch, pending = [], matches = [];
          const host = document.createElement('div');
          let catalogue;
          try {
            globalThis.fetch = (url, options) => new Promise(resolve => pending.push({ resolve, signal: options.signal }));
            catalogue = createCatalogue(host, {
              row: () => document.createElement('li'), onMatches: value => matches.push(value)
            });
            const loaded = catalogue.load({ q: 'held' });
            catalogue.destroy();
            for (const request of pending) request.resolve(new Response(JSON.stringify({
              schema_version: 'plectis_component_http_v1', snapshot_revision: 'held',
              data: { items: [{ organ_id: 'old' }], total: 1, next_cursor: null }
            })));
            await loaded;
            await new Promise(resolve => setTimeout(resolve, 0));
            return { requests: pending.length, aborted: pending.filter(request => request.signal.aborted).length,
              matches: matches.length, children: host.childElementCount };
          } finally { catalogue?.destroy(); globalThis.fetch = original; }
        }""")
        check("disposing a catalogue cancels both readers and withholds late results",
              disposed == {"requests": 2, "aborted": 2, "matches": 0, "children": 0}, str(disposed))

        # 6. A truncated graph, and the same relations as a list.
        page.goto(f"{base}/graph?type=organ&id=pattern_assimilation_step&depth=2&max_edges=60", wait_until="load")
        page.wait_for_selector(".edge-groups h3")
        listed = page.locator(".edge-groups li").count()
        check("a truncated graph says so and lists its relations", page.locator("text=Truncated at 60 edges").count() == 1 and listed == 60, f"{listed} listed")
        page.screenshot(path=str(args.out / "graph-truncated.png"))

        # 7. Network failure and schema mismatch (controlled).
        page.route("**/api/v1**", lambda route: route.abort())
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector("text=The data server is not running")
        check("a network failure is its own state", True)
        page.unroute("**/api/v1**")
        page.route("**/api/v1/overview*", lambda route: route.fulfill(status=200, content_type="application/json",
                                                                      body=json.dumps({"schema_version": "plectis_component_http_v2", "snapshot_revision": "x", "data": {}})))
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector("text=format this explorer cannot read")
        check("an incompatible schema is its own state", True)
        page.unroute("**/api/v1/overview*")

        # 8. Keyboard: skip link first, the map walks by arrow and lets go on Escape.
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector(".explorer__status", state="hidden", timeout=20000)
        page.keyboard.press("Tab")
        check("the skip link is the first tab stop", page.evaluate("document.activeElement.className") == "skip-link")
        page.locator("canvas").focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_selector(".card-title")
        picked = page.locator(".card-title").inner_text()
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        check("arrows choose a component and Escape lets it go", bool(picked) and page.locator(".card-title").count() == 0, picked)
        page.goto(f"{base}/#o=comp%3Amcp_tool_authority_replay", wait_until="load")
        page.wait_for_selector(".card-title", timeout=20000)
        page.wait_for_timeout(1400)
        page.screenshot(path=str(args.out / "map-selected.png"))
        check("a map selection is addressable", page.locator(".card-title").inner_text() == "MCP Tool Authority Replay")
        page.wait_for_selector(".component-summary")
        check("the card puts its proof action before map mechanics",
              page.locator(".component-summary").inner_text() != ""
              and page.evaluate("document.querySelector('.component-proof').compareDocumentPosition(document.querySelector('.readout')) & Node.DOCUMENT_POSITION_FOLLOWING")
              and page.locator(".component-card > details.fullwriteup").last.evaluate("(el) => !el.open"))
        page.locator(".plain-explanation > summary").click()
        check("the complete authored plain explanation stays available",
              page.locator("[data-plain]").inner_text().startswith("Changes an automated assistant")
              and "an approval and a way to undo it are recorded" in page.locator("[data-plain]").inner_text())
        page.locator(".plain-explanation > summary").click()
        page.locator(".explorer__body").click(position={"x": 8, "y": 8})
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        check("Escape lets go even when the panel has focus", page.locator(".card-title").count() == 0)

        # 8b. A real starting point and a compact preview with no guide prefetch.
        map_requests = []
        record_request = lambda request: map_requests.append(request.url)
        page.on("request", record_request)
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector(".explorer__status", state="hidden", timeout=20000)
        page.wait_for_selector(".overview .guide__name")
        check("the overview states the page's purpose once, then reads the map from the centre out",
              page.locator(".overview h1").is_visible()
              and page.locator(".guide__name").all_text_contents() == ["Proved in Dafny", "Shared contracts", "Components", "Proved contracts", "Functions with a contract", "10 rings", "Citations", "Principles"]
              and page.locator(".ring-key .ring-row").count() == 10)
        check("the unfiltered map does not request a hidden catalogue",
              not any("/api/v1/components?" in url for url in map_requests))
        page.locator("[data-start-example]").click()
        page.wait_for_selector(".card-title")
        check("a card has no permanent page title above it",
              page.locator(".explorer__title").count() == 0 and page.locator(".explorer__panel h1").count() == 1
              and page.locator(".explorer__panel h1.sr-only").count() == 1)
        check("a component card leads with identity, purpose, its limit and ten evidence rows",
              page.evaluate("""() => {
                const card = document.querySelector('.component-card');
                const order = ['.card-title', '.component-summary', '[data-limit]', '.component-rattle', '.evidence'].map((s) => card.querySelector(s));
                const rows = [...card.querySelectorAll('.evidence__row:not(.evidence__row--extra) .evidence__no')].map((e) => e.textContent);
                return order.every(Boolean) && order.every((el, i) => !i || order[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
                  && rows.join() === '01,02,03,04,05,06,07,08,09,10' && !/\\d+ of \\d+/.test(card.querySelector('.evidence').textContent);
              }"""))
        check("the newcomer example selects a real component",
              page.locator(".card-title").inner_text() == "Benchmark integrity replay"
              and "comp%3Aagent_benchmark_integrity_anti_gaming_replay" in page.url)
        # A contract opened from the map leads back to the map, to the same choice.
        try:
            page.wait_for_selector('.component-card a[href^="/contracts/"]', state="attached", timeout=20000)
        except Exception:
            pass
        back_from = page.evaluate("""async () => {
          const card = document.querySelector('.component-card');
          const link = card && card.querySelector('a[href^="/contracts/"]');
          return link ? link.getAttribute('href') : null;
        }""")
        if back_from:
            page.goto(f"{base}{back_from}", wait_until="load")
            page.wait_for_selector(".back-pill", timeout=20000)
            pill = page.locator(".back-pill").first
            check("a contract opened from the map leads back to the map and the same choice",
                  pill.inner_text().strip().endswith("Back to the map")
                  and pill.get_attribute("href") == "/#o=comp%3Aagent_benchmark_integrity_anti_gaming_replay")
            pill.click()
            page.wait_for_selector(".card-title", timeout=20000)
            check("following it reopens the map with that component chosen",
                  page.locator(".card-title").inner_text() == "Benchmark integrity replay")
        else:
            check("a contract opened from the map leads back to the map and the same choice", False)
        page.keyboard.press("Escape")
        page.wait_for_selector("[data-start-example]")
        # A search that matches contracts says so and links to the contracts list.
        page.locator("#map-find").fill("cache")
        try:
            page.wait_for_selector(".contract-hint a", timeout=20000)
            hint = page.locator(".contract-hint").inner_text()
            href = page.locator(".contract-hint a").get_attribute("href")
        except Exception:
            hint, href = "", ""
        check("a map search that matches contracts names how many and links to them",
              bool(re.search(r"\d+ contracts? match", hint)) and href == "/contracts?q=cache", hint)
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector("[data-start-example]", timeout=20000)
        map_requests.clear()
        page.wait_for_timeout(2600)
        box = page.locator("canvas").bounding_box()
        cx, cy, base_r = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, min(box["width"], box["height"]) / 2
        shown = False
        for f in [x / 100 for x in range(40, 80)]:
            page.mouse.move(cx + base_r * f, cy + 1)
            page.wait_for_timeout(110)
            if page.locator(".dock.is-on").count():
                shown = True
                break
        page.wait_for_timeout(500)
        check("hovering a component shows its name, purpose and counts in the dock",
              shown and page.locator(".dock__name").inner_text() != "" and len(page.locator(".dock__purpose").inner_text()) > 30
              and page.locator(".dock__counts li").count() >= 1)
        panel_box = page.locator(".explorer__panel").bounding_box()
        preview_box = page.locator(".dock").bounding_box()
        check("the preview dock sits in the panel, never over the map, and is readable by assistive tech",
              shown and preview_box["x"] + preview_box["width"] <= panel_box["x"] + panel_box["width"] + 1
              and preview_box["height"] <= panel_box["height"] * 0.42 + 2
              and page.locator(".dock").get_attribute("aria-hidden") is None
              and page.locator(".explorer__stage .peek").count() == 0)
        page.mouse.move(cx, cy - base_r * 2)
        page.wait_for_timeout(120)
        lingered = page.locator(".dock.is-on").count() == 1
        page.wait_for_timeout(500)
        check("the last preview stays briefly after the pointer leaves, then goes",
              lingered and page.locator(".dock.is-on").count() == 0)
        check("resting and hovering never prefetch guide bodies",
              not any("/guides/" in url or "/api/v1/components/" in url or "/api/v1/cores/" in url or "/api/v1/proofs/" in url for url in map_requests))
        page.remove_listener("request", record_request)
        check("the ring key names all ten rings, numbered from the component, and folds to a chip on the stage while the panel lists them",
              page.locator(".explorer__rings .ringkey__row").count() == 10
              and sorted(page.locator(".explorer__rings .ringkey__no").all_text_contents()) == [f"{i:02d}" for i in range(1, 11)]
              and page.locator(".explorer__rings").is_visible()
              and page.locator(".explorer__rings.is-compact").count() == 1)
        # Escape order: a preview first, then the choice, then the overview.
        page.evaluate("document.querySelector('[data-start-example]').click()")
        page.wait_for_selector(".card-title")
        page.wait_for_timeout(600)
        found = False
        for f in [x / 100 for x in range(40, 80)]:
            page.mouse.move(cx - base_r * f, cy + 3)
            page.wait_for_timeout(90)
            if page.locator(".dock.is-on").count():
                found = True
                break
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        first = (page.locator(".dock.is-on").count() == 0, page.locator(".card-title").count() == 1)
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        check("Escape dismisses the preview, then the choice, and the overview returns",
              found and first == (True, True) and page.locator(".card-title").count() == 0 and page.locator(".overview h1").is_visible(),
              f"preview found {found}; after first Escape {first}")
        page.mouse.move(2, 2)
        page.get_by_role("button", name="What do these mean?").first.click()
        page.wait_for_selector("dialog.explain[open]")
        rings = page.locator("dialog.explain .explain__ring").count()
        page.keyboard.press("Escape")
        page.wait_for_timeout(250)
        check("the key opens as a window that explains every ring and closes on Escape",
              rings == 10 and page.locator("dialog.explain[open]").count() == 0, f"{rings} rings explained")
        page.goto(f"{base}/coverage", wait_until="load")
        page.wait_for_selector(".cov-col")
        cells = page.evaluate("() => [...document.querySelectorAll('.cov-col')].map(c => c.querySelectorAll('.cov-cell').length)")
        rows = [int(t.replace(",", "")) for t in page.locator(".covbar__n").all_inner_texts()]
        check("the coverage chart has a column for each component and a cell for each contract, and the families add up to the same",
              len(cells) == 88 and sum(cells) == 824 and len(rows) == 7 and sum(rows) == 824, f"{len(cells)} columns, {sum(cells)} cells, families {rows}")

        # A superseded mount cannot install a hidden map or replace the new page.
        navigation = page.evaluate("""async () => {
          const { navigate } = await import('/src/main.js');
          const originalFetch = globalThis.fetch;
          let release, pendingSignal, began;
          const started = new Promise((resolve) => { began = resolve; });
          globalThis.fetch = (url, init) => {
            if (url === '/api/v1' && !release) {
              pendingSignal = init?.signal;
              began();
              return new Promise((resolve, reject) => {
                release = async () => {
                  try { resolve(await originalFetch(url, { ...init, signal: undefined })); }
                  catch (error) { reject(error); }
                };
              });
            }
            return originalFetch(url, init);
          };
          try {
            navigate('/');
            await started;
            await navigate('/catalogue');
            const aborted = pendingSignal?.aborted;
            await release();
            await new Promise((resolve) => setTimeout(resolve, 0));
            return { aborted, title: document.querySelector('h1')?.textContent,
                     maps: document.querySelectorAll('.explorer').length,
                     explorerMode: document.documentElement.classList.contains('is-explorer') };
          } finally { globalThis.fetch = originalFetch; }
        }""")
        check("navigation aborts a pending map mount and keeps the new route",
              navigation == {"aborted": True, "title": "Components", "maps": 0, "explorerMode": False}, str(navigation))

        # A route module may arrive after navigation. It must never mount then.
        import_context = browser.new_context(viewport={"width": 1440, "height": 790})
        delayed = import_context.new_page()
        held_imports = []
        delayed.route("**/src/views/explorer.js", lambda route: held_imports.append(route))
        with delayed.expect_request("**/src/views/explorer.js"):
            delayed.goto(f"{base}/", wait_until="domcontentloaded")
        delayed.locator('[data-nav="catalogue"]').click()
        delayed.wait_for_selector(".rows .row")
        for held in held_imports:
            held.continue_()
        after_import = delayed.evaluate("""async () => {
          await import('/src/views/explorer.js');
          await new Promise((resolve) => setTimeout(resolve, 0));
          return { title: document.querySelector('h1')?.textContent,
                   maps: document.querySelectorAll('.explorer').length,
                   path: location.pathname };
        }""")
        check("a delayed route import cannot mount after navigation",
              after_import == {"title": "Components", "maps": 0, "path": "/catalogue"}, str(after_import))
        import_context.close()

        # 8b. The Rattle contracts: a component's section, a contract page
        # opened from its row and from a direct link, the way back to the
        # exact row, the contracts list with search and filters kept in the
        # URL, an unknown name, keyboard use and phone width.
        page.goto(f"{base}/components/agent_benchmark_integrity_anti_gaming_replay", wait_until="load")
        page.wait_for_selector("#s-rattle .ct-row")
        lead = page.locator("#s-rattle .ct-lead").inner_text()
        check("a component page leads its Rattle section with the real counts",
              lead.startswith("8 proved contracts are called in this component: 2 decisions, 3 compiled predicates"), lead)
        first_row = page.locator("#s-rattle .ct-row > summary").first
        check("a closed contract row leads with what it checks, then its Python function and name in code",
              first_row.locator(".ct-row__claim").inner_text().strip()[:1].isupper()
              and first_row.locator(".ct-row__meta code").count() >= 1, first_row.inner_text()[:120])
        check("the component page introduces Rattle and states what is not proved in one framed block of at most three lines",
              "Rattle is a program prover" in page.locator("#s-rattle").inner_text()
              and page.locator("main .limit").count() == 1 and 1 <= page.locator("main .limit li").count() <= 3)
        check("the component page names both provers",
              page.locator("#h-rattle").inner_text() == "Proved in Rattle" and page.locator("dl.pc-facts").count() == 1)
        row = "#c-benchmark_held_out_guard_total"
        page.locator(f"{row} > summary").focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(150)
        check("a contract row opens from the keyboard", page.evaluate(f"document.querySelector('{row}').open"))
        page.locator(f"{row} a.btn").click()
        page.wait_for_selector(".back-pill")
        pill = page.locator(".back-pill").inner_text()
        check("a contract page opened from a row shows a way back to that component",
              "Back to Benchmark integrity replay" in pill and page.locator(".ctp-claim").inner_text().strip() != "", pill)
        check("a contract page shows its Rattle text with line numbers and its examples",
              page.locator(".ctp-excerpt .dafny__no").count() > 3 and page.locator(".ct-cases tbody tr").count() == 7)
        caption = page.locator("#s-cases .ct-caption").inner_text()
        check("the examples caption says where the examples come from, as the records do",
              "written by hand" in caption and "fixture" not in caption, caption[:120])
        check("how far the proof reaches sits under the figures, before the details",
              page.evaluate("document.querySelector('#s-reach').getBoundingClientRect().top < document.querySelector('#s-guards').getBoundingClientRect().top"))
        page.locator(".back-pill").click()
        page.wait_for_function(f"document.querySelector('{row}')?.open === true")
        page.wait_for_timeout(200)
        top = page.evaluate(f"document.querySelector('{row}').getBoundingClientRect().top")
        check("the way back returns to the exact row, open and in view below the header",
              page.url.endswith(row) and 40 < top < 400, f"{page.url} top={top}")
        page.goto(f"{base}/contracts/benchmark_held_out_guard_total", wait_until="load")
        page.wait_for_selector(".back-pill")
        direct = page.locator(".back-pill").get_attribute("href")
        check("a directly opened contract page returns to its owner's row",
              direct.endswith("/components/agent_benchmark_integrity_anti_gaming_replay#c-benchmark_held_out_guard_total"), direct)
        page.goto(f"{base}/contracts/body_agent_benchmark_integrity_anti_gaming_replay_benchmark_score_overclaimed", wait_until="load")
        page.wait_for_selector(".ct-inputs")
        supplied = page.locator(".ct-inputs tbody").inner_text()
        check("a compiled predicate's inputs name the Python fields they stand for",
              "row.get('benchmark_score_claimed')" in supplied
              and page.evaluate("[...document.querySelectorAll('.ins-key .ct-keytable tbody tr')].some((r) => r.cells[0].textContent === '7' && r.cells[1].textContent === 'true')"), supplied[:160])
        page.goto(f"{base}/contracts/no_such_contract", wait_until="load")
        page.wait_for_selector("h1")
        page.wait_for_function("document.querySelector('h1').textContent !== ''")
        check("an unknown contract name says so", page.locator("h1").inner_text() == "No contract with this name")
        page.goto(f"{base}/contracts/benchmark_held_out_guard_total?from=//evil.example/", wait_until="load")
        page.wait_for_selector(".back-pill")
        check("a way back to another site is refused",
              "evil" not in (page.locator(".back-pill").get_attribute("href") or ""))
        contract_instrument(page, base, check)
        page.goto(f"{base}/contracts", wait_until="load")
        page.wait_for_selector(".ct-list .row")
        total = page.locator(".ctl-head .ct-figure__n").first.inner_text()
        check("the contracts page states the total", total == "877", total)
        page.locator(".kk[data-kind=values]").click()
        page.fill("#ct-find", "total")
        page.wait_for_timeout(450)
        status = page.locator(".ctl-main [role=status]").inner_text()
        check("contract search and kind filter combine and are kept in the URL",
              "kind=values" in page.url and "q=total" in page.url and "match" in status, f"{page.url} {status}")
        page.reload(wait_until="load")
        page.wait_for_selector(".ct-list .row")
        check("a reload keeps the contracts search", page.input_value("#ct-find") == "total"
              and page.locator(".lb-pick.is-set").count() == 1 and page.locator(".kk[aria-pressed=true]").get_attribute("data-kind") == "values")
        page.goto(f"{base}/contracts?q=token%20estimate", wait_until="load")
        page.wait_for_selector(".ct-list .row")
        check("contract search matches the words of a claim", page.locator("#c-recipe_round_up_token_groups").count() == 1,
              page.locator(".ctl-main [role=status]").inner_text())
        order = page.evaluate("() => { const f = document.querySelector('.lb-pick--owner button'), r = document.querySelector('.ct-list .row a'); return !!(f.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING); }")
        check("the filters come before the list in keyboard order", order)
        page.get_by_role("button", name="Reset search and filters").click()
        page.locator(".lb-pick--owner button").click()
        crown = page.get_by_role("option", name="Shared code:").first
        crown.click()
        page.wait_for_timeout(200)
        names = page.locator(".ct-list .row").count()
        check("the component filter also selects a part of the shared code", "owner=" in page.url and page.locator(".ct-list .lg").count() == 1 and names >= 1, f"{page.url} {names}")
        page.goto(f"{base}/contracts?owner=crown", wait_until="load")
        page.wait_for_selector("#host-crown")
        check("a shared host's block opens when it is the chosen owner",
              page.evaluate("document.getElementById('host-crown').open"))
        page.goto(f"{base}/catalogue", wait_until="load")
        page.wait_for_selector(".cat-stack")
        tallies = [int(t) for t in page.locator(".cat-row .cat-stack__n").all_inner_texts()]
        check("each component's row counts its contracts, 824 in all", len(tallies) == 88 and sum(tallies) == 824, f"{len(tallies)} rows, {sum(tallies)} contracts")
        page.locator(".rows .row a").first.click()
        page.wait_for_selector(".back-pill")
        check("a component opened from the catalogue shows a way back to it", "Back to all components" in page.locator(".back-pill").inner_text())
        page.locator(".back-pill").click()
        page.wait_for_selector(".rows .row")
        check("the way back returns to the catalogue", "/catalogue" in page.url and "#cat-" in page.url, page.url)
        page.goto(f"{base}/components/agent_sandbox_policy_escape_replay", wait_until="load")
        page.wait_for_selector("#s-contract")
        page.get_by_role("link", name="Open the Dafny proof page").click()
        page.wait_for_selector(".back-pill")
        check("a Dafny proof page opened from its component shows a way back",
              "Back to Replay sandbox policy decisions" in page.locator(".back-pill").inner_text()
              and page.locator(".pf-id code").inner_text() == "proof::dafny::sandbox_policy"
              and page.locator(".pf-facts a[href$='/components/agent_sandbox_policy_escape_replay']").count() == 1)
        # Each proof page opens on the exact clauses and every rejected copy, nothing folded.
        for short in ("budget_packing", "dependency_reachability", "egress_policy", "evidence_diff", "information_flow", "mcp_authority", "navigation_metrics",
                      "ownership_classification", "premise_ranking", "sandbox_policy", "tactic_selection", "walkthrough_validation", "repair", "replay_admission", "compatibility", "views"):
            core = short in ("repair", "replay_admission", "compatibility", "views")
            page.goto(f"{base}/proofs/{short if core else 'proof::dafny::' + short}", wait_until="load")
            page.wait_for_selector(".pf-copy")
            clauses, copies = page.locator(".pf-rule__code .dafny__line"), page.locator(".pf-copy .pf-diff").count()
            served = page.request.get(f"{base}/api/v1/{'cores/' + short if core else 'proofs/proof%3A%3Adafny%3A%3A' + short}").json()["data"]
            rejected = len(served.get("proof", served)["negative_controls"])
            check(f"{short}: the first screen gives {clauses.count()} lines of Dafny and all {rejected} rejected copies",
                  clauses.count() >= 2 and clauses.first.is_visible() and page.locator(".pf-copy").count() == rejected and copies >= rejected)

        # An index from before the Rattle records still loads, and says so.
        def without_rattle(route):
            response = route.fetch()
            body = response.json()
            body["data"].pop("rattle", None)
            route.fulfill(response=response, json=body)
        old = browser.new_context(viewport={"width": 1440, "height": 900})
        old_page = old.new_page()
        old_page.route("**/api/v1/components/agent_benchmark_integrity_anti_gaming_replay", without_rattle)
        old_page.goto(f"{base}/components/agent_benchmark_integrity_anti_gaming_replay", wait_until="load")
        old_page.wait_for_selector("#s-rattle")
        missing = old_page.locator("#s-rattle").inner_text()
        check("an index without Rattle records says the records are missing", "carries no Rattle records" in missing, missing[:120])
        old.close()

        rattle_phone = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark", device_scale_factor=2)
        rp = rattle_phone.new_page()
        rp.on("pageerror", lambda e: errors.append(str(e)))
        for path in ("/components/agent_benchmark_integrity_anti_gaming_replay", "/contracts/benchmark_held_out_guard_total", "/contracts",
                     "/contracts/replay_producer", "/proofs/proof%3A%3Adafny%3A%3Asandbox_policy"):
            rp.goto(f"{base}{path}", wait_until="load")
            rp.wait_for_selector("main dl.facts, .pf-rules .dafny__line, .ct-list .row")
            name = path.strip("/").replace("/", "-")
            rp.screenshot(path=str(args.out / f"phone-{name}.png"))
            check(f"{path} reflows at phone width", not rp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        rattle_phone.close()

        # 9. Narrow screens read without the drawing.
        phone = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="light", device_scale_factor=3)
        mobile = phone.new_page()
        mobile.goto(f"{base}/", wait_until="load")
        mobile.wait_for_selector(".explorer__status", state="hidden", timeout=20000)
        mobile.wait_for_timeout(1800)
        mobile.screenshot(path=str(args.out / "phone-map.png"))
        mobile.evaluate("document.querySelector('[data-explorer-view=\"details\"]').click()")
        mobile.wait_for_timeout(200)
        mobile.locator("[data-start-example]").click()
        mobile.wait_for_selector(".card-title")
        mobile.wait_for_timeout(400)
        mobile.locator("[data-explorer-view=map]").click()
        mobile.wait_for_timeout(200)
        mobile.evaluate("document.querySelector('canvas').focus()")
        mobile.keyboard.press("ArrowRight")
        mobile.wait_for_timeout(600)
        sheet = mobile.evaluate("({ shown: document.querySelector('.explorer').dataset.explorerShown, sheet: document.querySelector('.explorer').dataset.explorerSheet, h: document.querySelector('.explorer__panel').getBoundingClientRect().height })")
        mobile.screenshot(path=str(args.out / "phone-sheet.png"))
        check("a phone choice keeps the map and opens a short sheet over it",
              sheet["shown"] == "map" and sheet["sheet"] == "peek" and sheet["h"] <= 240, str(sheet))
        mobile.keyboard.press("Escape")
        mobile.wait_for_timeout(300)
        mobile.get_by_role("button", name="Details").click()
        mobile.wait_for_timeout(300)
        mobile.screenshot(path=str(args.out / "phone-details.png"))
        wide = mobile.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        check("a phone switches between map and details without sideways scroll", not wide)
        mobile.goto(f"{base}/components/pattern_assimilation_step", wait_until="load")
        mobile.wait_for_selector("#s-records")
        check("a component page reflows at phone width", not mobile.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        mobile.screenshot(path=str(args.out / "phone-component.png"))
        phone.close()

        # 10. The three lists, worked by mouse and keyboard.
        list_checks(browser, base, check, args.out)

        # 11. How it works, worked by hand.
        guide_checks(browser, base, check, args.out)

        check("no script errors on any page", not errors, "; ".join(errors[:3]))
        browser.close()

    (args.out / "report.json").write_text(json.dumps(results, indent=2))
    failed = [r for r in results if not r["ok"]]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
