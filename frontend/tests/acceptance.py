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
    """How it works: change the report, move the dates, step the call and read the page at three widths."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 790}, color_scheme="dark")
    page = ctx.new_page()
    errors, bad = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: bad.append(r.url) if r.status >= 400 else None)
    page.goto(f"{base}/guide", wait_until="load")
    page.wait_for_selector(".gd-route__big")
    answer = lambda: page.locator(".gd-route__big").text_content()
    ran = lambda: page.eval_on_selector_all(".gd-route__part:nth-child(3) .gd-code__row.is-on", "rows => rows.map(r => r.dataset.no)")
    check("the guide opens on the whole project: 88 programs, 877 functions, and a report that is flagged",
          page.locator("h1").text_content() == "How 88 Python programs use 877 proved functions" and answer() == "Flagged", answer())
    fits = page.evaluate("() => [...document.querySelectorAll('.gd-title, .gd-route .rp-facts, .gd-route .gd-code, .gd-route__finding')].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })")
    check("the guide's first screen holds the report, the call, the function and what the program writes down", fits)
    check("the lines that ran for this report are lit", ran() == ["13", "14", "15"], str(ran()))

    # One report, by mouse and by keyboard.
    facts = page.locator(".gd-route [role=switch]")
    facts.nth(2).click()
    check("a report with nothing false isn't flagged", answer() == "Not flagged" and "all true" in page.locator(".gd-route__answer").inner_text(), answer())
    facts.nth(1).focus()
    page.keyboard.press("Space")
    check("Space turns a statement off, and a report that names another test is flagged",
          facts.nth(1).get_attribute("aria-checked") == "false" and answer() == "Flagged" and "15" not in ran(), f"{answer()} {ran()}")
    values = page.locator(".gd-route__part").nth(1).inner_text()
    check("the third value is False when the report names another test, as on line 301 of the program", len(re.findall(r"\bFalse\b", values)) == 2, values[-160:])

    def to(step):
        page.locator(f".gd-strip a[data-step={step}]").click()
        page.wait_for_function("s => document.querySelector('.gd-strip a[aria-current]').dataset.step === s", arg=step)
        page.wait_for_timeout(900)

    # All sixteen reports.
    to("rule")
    cells = page.locator(".rp-case")
    flagged = page.locator(".rp-case.is-flagged").count()
    check("the table holds all 16 combinations, 7 of them flagged",
          cells.count() == 16 and flagged == 7, f"{cells.count()} {flagged}")
    cells.nth(0).click()
    check("pressing a combination sets the report everywhere on the page",
          page.locator(".rp-now").inner_text().startswith("Not flagged.") and answer() == "Not flagged" and page.locator(".gd-route [role=switch][aria-checked=true]").count() == 4)
    check("the page's address names the section", page.url.endswith("/guide#rule"), page.url)

    # The dates of a forecast, by mouse and by keyboard.
    to("mistake")
    row = lambda n: page.locator(".fc-answers tr").nth(n).inner_text().split()
    cutoff, end = page.locator(".fc [data-handle=cutoff]"), page.locator(".fc [data-handle=end]")
    check("all nine worked examples pass on the changed function", "9 of 9" in page.locator(".gd-pass").inner_text())
    check("the changed function is wrong for the dates shown: 3, where the answer is 1",
          "1" in row(0) and row(0)[-1] == "right" and "3" in row(1) and row(1)[-1] == "wrong", f"{row(0)} {row(1)}")
    knob = page.locator(".fc__handle--cutoff .fc__knob").bounding_box()
    x, y = knob["x"] + knob["width"] / 2, knob["y"] + knob["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 420, y, steps=8)
    page.mouse.up()
    check("dragging the cutoff to before the event makes both answers 0", "0" in row(0) and "0" in row(1) and int(cutoff.get_attribute("aria-valuenow")) < 0, f"{row(0)} {row(1)}")
    was = int(end.get_attribute("aria-valuenow"))
    end.focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("PageUp")
    check("an arrow key moves a date by a day and Page Up by a week", int(end.get_attribute("aria-valuenow")) == was + 8, end.get_attribute("aria-valuetext"))
    field = page.locator(".fc").bounding_box()
    page.mouse.click(field["x"] + field["width"] * 0.9, field["y"] + field["height"] * 0.5)
    check("a press in the red area is a forecast the changed function gets wrong", row(1)[-1] == "wrong", str(row(1)))
    here = page.evaluate("() => [scrollY, document.querySelector('.fc').getBoundingClientRect().top]")
    page.locator(".fc-head [role=radio]").first.click()
    page.wait_for_timeout(500)
    check("the switch to the function as written moves nothing", here == page.evaluate("() => [scrollY, document.querySelector('.fc').getBoundingClientRect().top]"))
    page.locator(".fc-head [role=radio]").nth(1).click()
    page.screenshot(path=str(out / "guide-mistake.png"))

    # One call, stepped through, for the report the page opened with.
    facts.nth(2).click()
    to("program")
    tall = page.locator(".gd-path").bounding_box()["height"]
    nexts = page.locator(".gd-path [aria-label^='On one']")
    lit = set()
    for _ in range(int(page.locator(".gd-path .playbar__count").text_content().split()[-1])):
        lit |= set(page.eval_on_selector_all(".gd-path .gd-code__row.is-on", "rows => rows.map(r => r.dataset.no)"))
        if nexts.is_enabled():
            nexts.click()
    check("stepping the call lights the program, the Python copy and the proved lines", {"300", "301", "312", "319", "4815", "4817", "4819", "13", "14", "15"} <= lit, ", ".join(sorted(lit)))
    check("the figure keeps its height through the call", page.locator(".gd-path").bounding_box()["height"] == tall)
    check("a band joins each proved line to its copy", page.locator(".gd-band").count() > 0)

    # All 877.
    to("many")
    bars = [int(t) for t in page.locator(".gd-kind__bar b").all_text_contents()]
    check("the kinds add up to 877", sum(bars) == 877, str(bars))
    check("the detail of every section is closed when the page opens", page.locator(".gd .fold[open]").count() == 0 and page.locator(".gd .fold").count() >= 12)
    page.locator(".fold:has(.gd-comps__plot) > summary").click()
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
    command = page.locator(".gd-cmd").first
    check("the command carries the reader's four values", 'decide("flag_unchecked_test_pass", True, True, False, True)' in command.text_content(), command.text_content()[-120:])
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
        page.wait_for_selector(".gd-route__big")
        page.wait_for_selector(".fc .fc__area")
        page.wait_for_timeout(500)
        over = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
        check(f"the guide has no sideways scroll at {width}", over <= 0, str(over))
        # The names in the picture of the dates: inside it, and none over another.
        clash = page.evaluate("""() => { const svg = document.querySelector('.fc'), o = svg.getBoundingClientRect();
          const words = [...svg.querySelectorAll('text')].filter(t => t.textContent && getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).display !== 'none' && +getComputedStyle(t.parentNode).opacity).map(t => [t.textContent, t.getBoundingClientRect()]);
          const out = words.filter(([, r]) => r.left < o.left - 1 || r.right > o.right + 1).map(([t]) => t);
          for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const [a, r] = words[i], [b, q] = words[j];
            if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 4 && q.top < r.bottom - 4) out.push(`${a} / ${b}`); }
          return out; }""")
        check(f"no name in the picture of the dates is cut or covered at {width}", not clash, "; ".join(clash[:4]))
        split = page.evaluate("() => [...document.querySelectorAll('.gd .vs-o')].filter(e => e.textContent === '->' && e.getClientRects().length > 1).length")
        check(f"no arrow breaks across two lines at {width}", split == 0, str(split))
        if width == 390:
            order = page.evaluate("() => [...document.querySelectorAll('.gd-route__part')].map(e => Math.round(e.getBoundingClientRect().top))")
            check("on a phone the four parts of the example follow one another down the page", order == sorted(set(order)) and len(order) == 4, str(order))
            page.goto("about:blank")
            page.goto(f"{base}/guide#term-mir", wait_until="load")
            page.wait_for_selector("#term-mir[open]")
            check("on a phone the words are folded, and a link to one opens it", page.locator(".terms details[open]").count() == 1)
        # Backwards through the first five sections by keyboard: whatever takes the focus is clear of the strip above.
        page.evaluate("document.querySelector('.fold:has(.gd-comps__plot)').open = true")
        page.locator(".gd-comps__plot").focus()
        met = []
        for _ in range(90):
            page.keyboard.press("Shift+Tab")
            page.wait_for_timeout(40)
            under = page.evaluate("""() => { const e = document.activeElement, r = e.getBoundingClientRect(), strip = document.querySelector('.gd-strip');
              return strip.contains(e) ? null : [Math.round(r.top - strip.getBoundingClientRect().bottom), (e.getAttribute('aria-label') || e.textContent).slice(0, 50)]; }""")
            if under is None:
                break
            met.append(under)
        check(f"nothing that takes the focus lies under the strip of sections at {width}", len(met) > 15 and all(m[0] >= 0 for m in met), str([m for m in met if m[0] < 0][:4]))
        ctx.close()


# Every sixth pixel of the resting map: does the pointer select something there, and is anything drawn within 8 pixels?
SWEEP = """() => {
  const cv = document.querySelector('.explorer canvas'), box = cv.getBoundingClientRect(), k = cv.width / box.width;
  const { data } = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), at = (x, y) => { const i = (y * cv.width + x) * 4; return `${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`; };
  const seen = new Map(); for (let y = 0; y < cv.height; y += 7) for (let x = 0; x < cv.width; x += 7) seen.set(at(x, y), (seen.get(at(x, y)) || 0) + 1);
  const bare = [...seen].sort((a, b) => b[1] - a[1])[0][0], drawn = (x, y) => { for (let v = y - 8; v <= y + 8; v += 2) for (let u = x - 8; u <= x + 8; u += 1) if (u >= 0 && v >= 0 && u < cv.width / k && v < cv.height / k && at(Math.floor(u * k), Math.floor(v * k)) !== bare) return true; return false; };
  const move = (x, y) => cv.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', bubbles: true }));
  const out = { answered: 0, silent: 0, empty: [] };
  for (let y = 3; y < box.height; y += 6) for (let x = 3; x < box.width; x += 6) {
    const X = box.left + x, Y = box.top + y; if (document.elementFromPoint(X, Y) !== cv) continue;
    move(X, Y); if (cv.style.cursor !== 'pointer') { out.silent += 1; continue; }
    out.answered += 1; if (!drawn(x, y)) out.empty.push([X, Y]);
  }
  cv.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 1, pointerType: 'mouse' }));
  return out;
}"""


def map_checks(browser, base, check, out):
    """The map page, used as a reader uses it: pointer, keyboard, search, address, Back and a phone."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 790}, color_scheme="dark", reduced_motion="reduce")
    page = ctx.new_page()
    errors, asked = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: asked.append(r.url))

    def ready(p=page):
        p.wait_for_selector(".explorer__status", state="hidden", timeout=60000)
        p.wait_for_function("document.querySelector('.mhead__line b') || document.querySelector('.explorer:not([data-level=whole])')", timeout=60000)

    def title(p=page):
        return p.locator("h1").inner_text().strip()

    def level(name, p=page):
        p.wait_for_function("l => document.querySelector('.explorer').dataset.level === l", arg=name, timeout=20000)

    # At rest: one heading, one sentence with served numbers, two doors, the key.
    page.goto(f"{base}/", wait_until="load")
    ready()
    page.wait_for_timeout(1500)
    served = page.evaluate("""async () => {
      const get = async (path) => (await (await fetch(path)).json()).data;
      const programs = await get('/api/v1/programs'), rattle = await get('/api/v1/rattle');
      const mine = new Set(programs.programs.flatMap((p) => p.files));
      return { lines: [...programs.programs.flatMap((p) => p.files)].reduce((n, k) => n + programs.files[k].lines, 0), kinds: Object.fromEntries(rattle.kinds.map((k) => [k.id, k.count])), total: rattle.totals.contracts, shared: rattle.totals.shared_contracts };
    }""")
    said = [int(t.replace(",", "")) for t in page.locator(".mhead__line b").all_inner_texts()]
    check("the map states its purpose once, with the number of lit lines and of all lines from the served data",
          page.locator("h1").count() == 1 and title() == "88 Python programs, drawn line by line" and len(said) == 2 and said[1] == served["lines"] and 0 < said[0] < 1000, str(said))
    check("the head has one door, the walk; Break it stands in the navigation alone",
          page.locator(".mhead__acts .btn").all_inner_texts() == ["Take the walk"]
          and page.locator('.topbar a[href="/break"]').count() == 1, str(page.locator(".mhead__acts .btn").all_inner_texts()))
    counts = page.evaluate("Object.fromEntries([...document.querySelectorAll('.mkind')].map(b => [b.dataset.kind, Number(b.querySelector('[data-n]').textContent.replace(/,/g, ''))]))")
    check("the key counts every contract once and adds up to the total",
          all(counts[k] == n for k, n in served["kinds"].items()) and counts["shared"] == served["shared"]
          and sum(n for k, n in counts.items() if k != "dafny") == served["total"] == 877, str(counts))
    check("the head and the key take 140 px together, so the drawing keeps the rest",
          round(page.locator(".mhead").bounding_box()["height"] + page.locator(".mkey").bounding_box()["height"]) == 140)
    check("resting on the map asks for no list of components, write-up or proof",
          not any(p in url for url in asked for p in ("/api/v1/components?", "/guides/", "/api/v1/components/", "/api/v1/cores/", "/api/v1/proofs/")))
    small = page.evaluate("[...document.querySelectorAll('.explorer button, .mhead a.btn')].filter(e => e.offsetParent && Math.min(e.offsetWidth, e.offsetHeight) < 24 && !e.matches('.term, .linkish')).map(e => e.className)")
    check("every control on the map page is at least 24 px each way", not small, str(small))
    page.screenshot(path=str(out / "map-rest.png"))

    # A kind, lit and let go.
    page.locator(".mkind[data-kind=values]").click()
    link = page.locator(".mkey__lead a")
    check("pressing a kind lights it, says how many and links to the list of them",
          page.locator(".mkind[aria-pressed=true]").get_attribute("data-kind") == "values" and "99 lit" in page.locator(".mkey__lead").inner_text()
          and link.get_attribute("href") == "/contracts?kind=values" and "12 in shared code" in link.inner_text(), page.locator(".mkey__lead").inner_text())
    page.keyboard.press("Escape")
    check("Escape lets the kind go", page.locator(".mkind[aria-pressed=true]").count() == 0)

    # The keyboard: an arrow lights a program, Enter goes to it, Escape comes back a level at a time.
    page.locator(".explorer canvas").focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    level("program")
    first = title()
    page.locator(".mhead .mstep").last.click()
    page.wait_for_function("t => document.querySelector('h1').textContent.trim() !== t", arg=first)
    second = title()
    check("arrow and Enter go to a program, and the next one is a button away", first != second and "#o=comp%3A" in page.url, f"{first}, then {second}")
    page.locator(".explorer canvas").focus()
    page.keyboard.press("Escape")
    level("whole")
    check("Escape from a program opened on the whole map goes back to the whole map", "at=" not in page.url, page.url)
    page.go_back()
    level("program")
    page.locator(".mcrumbs button").nth(1).click()
    level("family")
    page.wait_for_timeout(700)
    family = title()
    totals = page.evaluate("[...document.querySelectorAll('.mkind:not([data-kind=dafny]) [data-n]')].reduce((n, e) => n + Number(e.textContent), 0)")
    lead = int(page.locator(".mkey__lead b").inner_text())
    check("Escape goes up to the family, whose key counts only its own contracts", totals == lead < 877, f"{family}: {totals}")
    page.keyboard.press("Escape")
    level("whole")
    check("Escape again shows the whole map", page.locator(".mcrumbs").is_hidden() and "#o=" not in page.url, page.url)

    # Back and Forward walk the same steps, on the same drawing.
    page.evaluate("document.querySelector('.explorer canvas').dataset.same = '1'")
    page.go_back()
    level("family")
    page.go_back()
    level("program")
    backed = title()
    page.go_forward()
    level("family")
    check("Back and Forward return level by level without redrawing the page",
          backed == second and title() == family and page.locator("canvas[data-same]").count() == 1, f"{backed}, {title()}")

    # An address opens its place; the page of a program and the way back.
    page.goto(f"{base}/#o=comp%3Aagent_benchmark_integrity_anti_gaming_replay", wait_until="load")
    ready()
    level("program")
    page.wait_for_function("document.querySelector('.mhead__facts').textContent.includes('lines of Python')", timeout=60000)
    check("a place on the map has an address, with its name, its counts and its page",
          title() == "Benchmark integrity replay" and "8 proved contracts" in page.locator(".mhead__facts").inner_text()
          and page.get_by_role("link", name="Open its page").get_attribute("href").startswith("/components/agent_benchmark_integrity_anti_gaming_replay"), page.locator(".mhead__facts").inner_text())
    page.locator(".mkind[data-kind=outcomes]").click()
    check("a kind lit inside a program links to that program's contracts of the kind",
          page.locator(".mkey__lead a").get_attribute("href") == "/contracts?kind=outcomes&owner=agent_benchmark_integrity_anti_gaming_replay" and page.locator(".explorer").get_attribute("data-level") == "program")
    page.keyboard.press("Escape")
    page.get_by_role("link", name="Open its page").click()
    page.wait_for_selector(".back-pill")
    page.locator(".back-pill").first.click()
    ready()
    level("program")
    check("the way back from a component page reopens the map at that program", title() == "Benchmark integrity replay", page.url)

    # One contract: what is proved, for how many inputs, and its page.
    page.goto(f"{base}/#o=contract%3Arecipe_kib_budget", wait_until="load")
    ready()
    level("contract")
    page.wait_for_function("document.querySelector('.mhead__line').textContent.includes('4,294,967,296')", timeout=60000)
    line = page.locator(".mhead__line").inner_text()
    check("a contract says what it is proved for, that nothing is assumed, and where the Python uses it",
          "all 4,294,967,296 values of budget" in line and "No precondition" in line and "Used at line" in line, line)
    check("the breadcrumbs name every level above", page.locator(".mcrumbs li button").count() == 3)
    question = page.evaluate("fetch('/api/v1/rattle').then((r) => r.json()).then((d) => d.data.rule_index.find((r) => r.name === 'recipe_kib_budget').question || '')")
    if question:
        page.wait_for_function("q => document.querySelector('h1').textContent.trim() === q", arg=question, timeout=60000)
        check("a contract is headed by the plain question it answers, and its name and kind end the breadcrumbs",
              "computed value" in page.locator(".mcrumbs [aria-current]").inner_text(), page.locator(".mcrumbs").inner_text())
    page.screenshot(path=str(out / "map-contract.png"))
    page.locator(".mcrumbs button").first.click()
    level("whole")
    check("the first breadcrumb shows the whole map", title().startswith("88 Python programs"))

    # Numbers from another snapshot are never put beside this one's.
    def other_revision(route):
        response = route.fetch()
        body = response.json()
        body["snapshot_revision"] = "0" * 64
        route.fulfill(response=response, body=json.dumps(body))
    page.route("**/api/v1/rattle/rules/benchmark_citations_ok", other_revision)
    page.goto(f"{base}/#o=contract%3Abenchmark_citations_ok", wait_until="load")
    ready()
    level("contract")
    page.wait_for_timeout(1200)
    line = page.locator(".mhead__line").inner_text()
    check("a contract read from another snapshot adds no number to the heading", "for every input" in line and "combinations" not in line, line)
    page.unroute("**/api/v1/rattle/rules/benchmark_citations_ok")

    # The search: programs, contracts and design rules, by keyboard.
    page.goto(f"{base}/", wait_until="load")
    ready()
    page.locator(".explorer canvas").focus()
    page.keyboard.press("/")
    page.keyboard.type("cache")
    page.wait_for_function("document.querySelector('.mresults a[href^=\"/contracts?q=\"]')", timeout=30000)
    hint = page.locator('.mresults a[href^="/contracts?q="]')
    check("a slash starts the search, which names its matches and links to the contracts it found",
          page.evaluate("document.activeElement.id") == "map-find" and page.locator("#map-found [role=option]").count() > 5
          and hint.get_attribute("href") == "/contracts?q=cache" and bool(re.search(r"\d+", hint.inner_text())), hint.inner_text())
    page.screenshot(path=str(out / "map-search.png"))
    page.keyboard.press("Escape")
    check("Escape clears the words first", page.input_value("#map-find") == "" and page.locator(".mresults").is_hidden())
    page.locator("#map-find").fill("benchmark integrity")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    page.wait_for_function("document.querySelector('.explorer').dataset.level !== 'whole'")
    check("Enter flies to the match", page.input_value("#map-find") == "", title())

    # The card at the side: the design rules, and every kind of check in words.
    page.goto(f"{base}/", wait_until="load")
    ready()
    page.locator("[data-view=about]").click()
    page.locator(".mside").get_by_role("button", name="Design rules").click()
    page.wait_for_selector(".mside .mrow")
    wide = page.locator(".explorer__stage").bounding_box()["width"]
    page.locator(".mside .mrow").first.click()
    page.wait_for_selector(".mside #mc-title")
    check("a design rule opens beside the map with a way back to the list, and is addressable",
          "#o=rule%3A" in page.url and page.locator(".mback").is_visible() and wide + page.locator(".mside").bounding_box()["width"] <= 1441, page.url)
    page.locator(".mside #mc-title").click()
    page.keyboard.press("Escape")
    page.wait_for_selector(".mside .mv__title")
    page.keyboard.press("Escape")
    page.wait_for_function("document.querySelector('.mside .mv__title')?.textContent === 'About this map'")
    page.keyboard.press("Escape")
    check("Escape from inside the card goes back to the list, to the panel it was opened from, then closes it", page.locator(".mside").is_hidden())
    page.locator("[data-view=about]").click()
    page.wait_for_selector(".mside .mlink")
    page.locator(".mside .mlink", has_text="check").first.click()
    page.wait_for_function("document.querySelectorAll('.mside .mfold').length >= 10")
    check("all ten kinds of recorded check are explained from the map", page.locator(".mside .mfold").count() == 10, str(page.locator(".mside .mfold").count()))

    # The label by the pointer.
    page.keyboard.press("Escape")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    box = page.locator(".explorer canvas").bounding_box()
    shown = ""
    for i in range(40):
        page.mouse.move(box["x"] + box["width"] * (0.15 + i * 0.018), box["y"] + box["height"] * 0.42)
        page.wait_for_timeout(60)
        if page.locator(".mlabel").is_visible():
            shown = page.locator(".mlabel").inner_text()
            break
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] - 60)
    page.wait_for_timeout(300)
    check("pointing at a program shows its name, its length and its use of contracts, and leaving takes it away",
          ("Python program" in shown or "contract" in shown) and not page.locator(".mlabel").is_visible(), shown)
    # Only what is drawn answers the pointer: never the empty ground above, below or beside it.
    swept = page.evaluate(SWEEP)
    check("only drawn lines, contracts and names answer the pointer, never the empty ground around them",
          swept["answered"] > 1000 and swept["silent"] > 500 and not swept["empty"], str(swept)[:400])
    check("the map has no script errors", not errors, "; ".join(errors[:3]))
    ctx.close()

    # Pressed before the walk's module has arrived, its door waits; it never goes elsewhere.
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark", reduced_motion="reduce")
    slow = ctx.new_page()
    held = []
    slow.route("**/src/tour.js", lambda route: held.append(route))
    slow.goto(f"{base}/", wait_until="domcontentloaded")
    ready(slow)
    door = slow.get_by_role("button", name="Take the walk")
    door.click()
    door.click()
    slow.wait_for_timeout(700)
    waits = (slow.url.rstrip("/") == base.rstrip("/"), door.get_attribute("aria-busy"), slow.locator(".tour").count())
    for route in held:
        route.continue_()
    slow.wait_for_selector(".tour", timeout=20000)
    check("the walk pressed early waits for its module, then starts once", waits == (True, "true", 0) and slow.locator(".tour").count() == 1, str(waits))
    held.clear()
    slow.goto("about:blank")
    slow.goto(f"{base}/", wait_until="domcontentloaded")
    ready(slow)
    slow.get_by_role("button", name="Take the walk").click()
    slow.locator('[data-nav="catalogue"]').click()
    slow.wait_for_selector(".rows .row")
    for route in held:
        route.continue_()
    slow.wait_for_timeout(700)
    check("a reader who has left before the walk arrives is not pulled back", "/catalogue" in slow.url and slow.locator(".tour").count() == 0, slow.url)
    ctx.close()

    # A phone: the drawing keeps the page, a card is a sheet, nothing scrolls sideways.
    for width, height in ((820, 1100), (1000, 700), (1024, 768), (1280, 720), (2560, 1313)):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme="light", reduced_motion="reduce")
        p = ctx.new_page()
        p.goto(f"{base}/", wait_until="load")
        ready(p)
        p.wait_for_timeout(600)
        cut = p.evaluate("""() => ({ side: document.documentElement.scrollWidth > innerWidth, down: document.documentElement.scrollHeight > innerHeight,
          out: [...document.querySelectorAll('.mhead button, .mhead a, .mkind')].filter(e => e.offsetParent && (e.getBoundingClientRect().right > innerWidth || e.scrollWidth > e.clientWidth + 2)).map(e => e.textContent.trim()),
          line: ['.mhead__line', '.mhead__title'].some((s) => (l => l.scrollWidth > l.clientWidth + 1 || l.scrollHeight > l.clientHeight + 3)(document.querySelector(s))) })""")
        check(f"at {width} by {height} the map fills the window and nothing is cut", not cut["side"] and not cut["down"] and not cut["out"] and not cut["line"], str(cut))
        p.screenshot(path=str(out / f"map-{width}.png"))
        ctx.close()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="light", device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion="reduce")
    phone = ctx.new_page()
    phone.goto(f"{base}/", wait_until="load")
    ready(phone)
    small = phone.evaluate("[...document.querySelectorAll('.explorer button, .mhead a.btn')].filter(e => e.offsetParent && e.offsetHeight < 40 && !e.matches('.term, .linkish')).map(e => e.className)")
    check("a phone's map controls are big enough to press", not small, str(small))
    phone.screenshot(path=str(out / "phone-map.png"))
    phone.locator(".mhead .mfindbtn").tap()
    phone.keyboard.type("P-1")
    phone.locator("#map-found [role=option]").first.tap()
    phone.wait_for_selector(".explorer[data-sheet] .mside #mc-title")
    half = phone.locator(".mside").bounding_box()["height"]
    phone.screenshot(path=str(out / "phone-sheet.png"))
    phone.locator(".msheet__grip").tap()
    phone.wait_for_timeout(300)
    full = phone.locator(".mside").bounding_box()["height"]
    check("on a phone a card is a sheet over the map that opens further and closes", half < full < 844, f"{half} then {full}")
    phone.locator(".mside__close").tap()
    check("closing the sheet gives the map back", phone.locator(".mside").is_hidden() and not phone.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    phone.goto("about:blank")
    phone.goto(f"{base}/#o=comp%3Aagent_benchmark_integrity_anti_gaming_replay", wait_until="load")
    ready(phone)
    level("program", phone)
    stage = phone.locator(".explorer__stage").bounding_box()
    check("inside a program the phone's head folds and the drawing has most of the page", stage["height"] > 480, f"{stage['height']}")
    phone.screenshot(path=str(out / "phone-program.png"))
    swipe = ctx.new_cdp_session(phone)
    def drag(start, end):
        swipe.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 300, "y": start}]})
        for i in range(1, 9):
            swipe.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 300, "y": start + (end - start) * i / 8}]})
            phone.wait_for_timeout(16)
        phone.wait_for_timeout(120)
        swipe.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        phone.wait_for_timeout(700)
    drag(800, 300)
    row = phone.locator(".mbar").bounding_box()
    check("scrolled, the phone's head leaves with the drawing and one row stays with the way up, the name and the search",
          bool(row) and row["height"] == 52 and phone.locator(".mhead").is_hidden() and phone.locator(".mbar__name").inner_text() == "Benchmark integrity replay", str(row))
    phone.screenshot(path=str(out / "phone-program-scrolled.png"))
    for _ in range(3):
        drag(260, 820)
    check("scrolled back to the top, the head returns", phone.locator(".mhead").is_visible() and phone.locator(".mbar").is_hidden())
    # By touch alone: from the groups to one contract, each tap one level closer.
    phone.goto("about:blank")
    phone.goto(f"{base}/", wait_until="load")
    ready(phone)
    under = lambda: phone.evaluate("Math.max(...[...document.querySelectorAll('.mhead, .mkey')].map(e => e.getBoundingClientRect().bottom))")
    check("on a phone the drawing begins in the first half of the first screen", under() < 844 / 2, str(under()))
    phone.touchscreen.tap(200, under() + 60)    # the question of one lit line stands first
    level("program", phone)
    check("on a phone one lit line's question stands over the drawing, and a press goes to its contract", "replace_best_bid" in phone.url, phone.url)
    phone.goto("about:blank")
    phone.goto(f"{base}/", wait_until="load")
    ready(phone)
    for name, x, down in (("family", 200, 280), ("program", 200, 90), ("contract", 280, 60)):
        phone.touchscreen.tap(x, under() + down)    # the head and the key lie over the drawing
        level(name, phone)
    view = phone.locator(".cloth-view")
    view.locator(".cloth-view__result").wait_for()
    read = lambda: view.locator(".cloth-view__inputs dd").all_inner_texts()
    top, first, moved = under(), read(), set()
    for x, y in ((130, 60), (330, 60), (130, 240), (330, 240)):
        phone.touchscreen.tap(x, top + y)
        moved.add(tuple(read()))
    check("on a phone three taps reach one contract, and a touch on its picture changes its inputs", len(moved) > 1, f"{first} then {moved}")
    check("one contract on a phone stays within the width and links to its page", not phone.evaluate("document.documentElement.scrollWidth > window.innerWidth") and view.locator("a[href*='/contracts/']").count() == 1)
    phone.screenshot(path=str(out / "phone-contract.png"))
    def pinch(start, end):
        touch = ctx.new_cdp_session(phone)
        at = lambda d: [{"x": 200, "y": 560 - d / 2, "id": 0}, {"x": 200, "y": 560 + d / 2, "id": 1}]
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": at(start)})
        for i in range(1, 11):
            touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": at(start + (end - start) * i / 10)})
            phone.wait_for_timeout(16)
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    pinch(260, 110)
    level("program", phone)
    pinch(260, 110)
    level("family", phone)
    check("two fingers brought together go out one level at a time", True)
    ctx.close()
    ctx = browser.new_context(viewport={"width": 2560, "height": 1313}, color_scheme="light")
    wide = ctx.new_page()
    wide.goto(f"{base}/#o=contract%3Arecipe_kib_budget", wait_until="load")
    ready(wide)
    rows = wide.locator(".cloth-view__examples button")
    rows.first.wait_for()
    rows.first.click()
    said = wide.locator(".cloth-view__inputs dd").first.inner_text(), wide.locator(".cloth-view__result").inner_text()
    check("on a large screen a contract lists its worked examples, and a press on one works it out", said == ("0", "0") and rows.count() == 4, str(said))
    check("a contract on a large screen needs no scrolling", wide.evaluate("(e => e.scrollHeight <= e.clientHeight + 1)(document.querySelector('.cloth-view'))"))
    ctx.close()


# What is cut at one stop of the walk: the drawing of all the programs ends
# inside its canvas at the right and at the foot; one program has all its
# functions in the light; the picture of the dates and the card hold their words.
WHOLE = """(stop) => {
  const out = [], box = (e) => e.getBoundingClientRect(), all = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent), ring = box(document.querySelector('.tour-ring'));
  const over = (e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, inRing = (b) => b.left >= ring.left - 1 && b.right <= ring.right + 1 && b.top >= ring.top - 1 && b.bottom <= ring.bottom + 1;
  for (const e of all('.tour, .tour__code, .tour__say, .tour__title')) if (over(e)) out.push(`${e.className} is cut`);
  const buttons = box(document.querySelector('.tour__foot'));
  for (const e of all('.tour__say, .tour__code, .tour__doors')) { const b = box(e); if (b.left < buttons.right && buttons.left < b.right && b.bottom > buttons.top + 1) out.push(`${e.className} meets the buttons`); }
  if ([1, 2, 6, 7].includes(stop)) {
    const c = document.querySelector('.explorer canvas'), ctx = c.getContext('2d'), k = c.width / c.clientWidth;
    const plain = (x, y, w, h) => new Set(new Uint32Array(ctx.getImageData(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)).data.buffer)).size === 1;
    if (!plain(c.clientWidth - 8, 0, 8, c.clientHeight)) out.push('the drawing runs off at the right');
    if (!plain(0, c.clientHeight - 2, c.clientWidth, 2)) out.push('the drawing runs off at the foot');
  }
  if (stop === 3) {
    const cards = all('.pw-card'), said = parseInt(document.querySelector('.tour__caption').textContent, 10);
    if (cards.length !== said) out.push(`${cards.length} of ${said} functions`);
    for (const e of cards) if (!inRing(box(e))) out.push(`"${e.textContent.slice(0, 40)}" is outside the light`);
  }
  if (stop === 4 || stop === 5) for (const e of document.querySelectorAll('.tour-dates *')) { const b = box(e); if (b.width && e.textContent.trim() && !inRing(b)) out.push(`"${e.textContent.trim().slice(0, 40)}" is outside the light`); }
  return out;
}"""


def walk_checks(browser, base, check, out):
    """The walk of the map: seven stops, one hole of light, and the page back as it was."""
    for name, width, height, scheme in (("walk", 1440, 790, "dark"), ("walk-small", 1000, 700, "dark"), ("walk-mid", 1280, 690, "light"), ("walk-large", 2560, 1313, "dark"), ("walk-phone", 390, 844, "light")):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme=scheme, reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector(".explorer canvas", timeout=60000)
        door = page.get_by_role("button", name="Take the walk")
        door.click()
        page.wait_for_selector(".tour:not([data-waiting])", timeout=60000)
        before = (page.url, page.evaluate("history.length"))
        page.wait_for_timeout(1500)
        titles, faults, places, cut = [], [], set(), []
        for stop in range(1, 8):
            page.wait_for_function("n => document.querySelectorAll('.tour__dots [data-done]').length === n - 1", arg=stop, timeout=20000)
            page.wait_for_function("() => { const r = document.querySelector('.tour-ring'); return r && !r.hidden && r.childElementCount; }", timeout=20000)
            page.wait_for_timeout(200)
            page.screenshot(path=str(out / f"{name}-{stop}.png"))
            at = page.evaluate("""() => {
              const box = (s) => document.querySelector(s).getBoundingClientRect(), c = box('.tour'), r = box('.tour-ring'), n = box('.tour__next');
              // How many colours stand in the top of the drawing: an empty band has one or two.
              const canvas = document.querySelector('.explorer canvas'), k = canvas.width / canvas.clientWidth;
              const top = new Uint32Array(canvas.getContext('2d').getImageData(0, 12 * k, canvas.width, 140 * k).data.buffer);
              return { colours: new Set(top).size, title: document.querySelector('.tour__title').textContent, next: `${Math.round(n.x)},${Math.round(n.bottom)}`,
                over: c.left < r.right && r.left < c.right && c.top < r.bottom && r.top < c.bottom,
                inside: c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight, wide: document.documentElement.scrollWidth > innerWidth };
            }""")
            titles.append(at["title"])
            places.add(at["next"].rsplit(",", 1)[0])
            if at["over"] or not at["inside"] or at["wide"] or at["colours"] < 6:
                faults.append((stop, at))
            if width > 700:
                cut += [f"stop {stop}: {what}" for what in page.evaluate(WHOLE, stop)]
            if stop < 7:
                page.keyboard.press("ArrowRight")
        check(f"{name}: seven stops, from the 88 programs to what isn't proved",
              titles[0] == "88 Python programs" and titles[4] == "One word typed wrongly" and titles[-1] == "What isn’t proved", "; ".join(titles))
        check(f"{name}: the drawing starts at the top, the card stays off what is lit, and Next keeps its place", not faults and len(places) == 1, f"{faults} {places}")
        if width > 700:
            check(f"{name}: every stop shows the whole of what its card describes", not cut, "; ".join(cut[:6]))
        check(f"{name}: the last stop opens How it works and one contract",
              [a.get_attribute("href").split("?")[0] for a in page.locator(".tour__door").all()] == ["/guide", "/contracts/forecast_split_finding_code"])
        page.keyboard.press("Escape")
        page.wait_for_selector(".tour", state="detached")
        page.wait_for_timeout(600)
        left = {"focus": page.evaluate("document.activeElement.outerHTML.slice(0, 90)"), "inert": page.locator("[inert]").count(),
                "address": page.url, "steps": page.evaluate("history.length")}
        check(f"{name}: Escape gives the page back, with the keyboard on the same button",
              door.evaluate("el => el === document.activeElement") and not left["inert"] and (left["address"], left["steps"]) == before, f"{left} {before}")
        check(f"{name}: no script errors", not errors, "; ".join(errors[:3]))
        ctx.close()


def controls_checks(browser, base, check, out):
    """The lift, the keys that work on every page, and the ways on from a contract and a list."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 790}, color_scheme="dark", reduced_motion="reduce")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def level(name):
        page.wait_for_function("l => document.querySelector('.explorer')?.dataset.level === l", arg=name, timeout=30000)

    def at():
        return int(page.locator(".lift__cabin").get_attribute("aria-valuenow"))

    # The lift, by dragging, by the wheel once pressed, and by keys.
    page.goto(f"{base}/#o=comp%3Aagent_benchmark_integrity_anti_gaming_replay", wait_until="load")
    level("program")
    page.wait_for_selector(".lift:not([hidden])", timeout=60000)
    box, rail = page.locator(".lift__cabin").bounding_box(), page.locator(".lift__rail").bounding_box()
    x = box["x"] + box["width"] / 2
    page.mouse.move(x, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.mouse.move(x, rail["y"] + rail["height"] * 0.8, steps=8)
    page.mouse.up()
    level("lines")
    check("dragging the lift down goes to the code of the same program", at() > 60 and "agent_benchmark_integrity" in page.url, f"{at()}, {page.url}")
    box = page.locator(".lift__cabin").bounding_box()
    page.mouse.click(x, box["y"] + box["height"] / 2)
    check("a press lights the lift", page.locator(".lift.is-on").count() == 1)
    page.mouse.move(700, 450)
    for _ in range(40):
        page.mouse.wheel(0, -120)
        page.wait_for_timeout(16)
        if page.locator(".explorer").get_attribute("data-level") == "whole":
            break
    level("whole")
    check("with the lift lit, the wheel travels from the code to the whole map", at() < 13, at())
    page.locator(".lift__cabin").focus()
    page.keyboard.press("Escape")
    check("Escape lets go of the lift", page.locator(".lift.is-on").count() == 0)
    page.keyboard.press("End")
    level("lines")
    check("End on the lift goes to the last line", at() == 100, at())

    # The arrows name what they reach, and Down in the code is the next contract below.
    page.goto("about:blank")
    page.goto(f"{base}/", wait_until="load")
    page.wait_for_function("document.querySelector('.mhead__line b')", timeout=60000)
    page.locator(".explorer canvas").first.focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_function("[...document.querySelectorAll('.mlabel:not([hidden])')].some((e) => /A Python program of/.test(e.textContent))", timeout=20000)
    check("an arrow key names the program it reached, and the address follows", "#o=comp%3A" in page.url, page.url)
    page.goto("about:blank")
    page.goto(f"{base}/#o=comp%3Abelief_state_process_reward_replay&at=lines&line=1951", wait_until="load")
    level("lines")
    page.locator(".explorer canvas").first.focus()
    page.keyboard.press("ArrowDown")
    page.wait_for_function("Number(new URLSearchParams(location.hash.slice(1)).get('line')) > 1951", timeout=20000)
    check("Down in the code goes to the next contract below", "contract%3A" in page.url, page.url)

    # One journey by the wheel is one entry in the history, so Back undoes it.
    page.goto("about:blank")
    page.goto(f"{base}/", wait_until="load")
    page.wait_for_function("document.querySelector('.mhead__line b')", timeout=60000)
    level("whole")
    page.mouse.move(700, 400)
    before = page.evaluate("history.length")
    for _ in range(40):
        page.mouse.wheel(0, -100)
        page.wait_for_timeout(40)
        if page.locator(".explorer").get_attribute("data-level") != "whole":
            break
    page.wait_for_timeout(800)
    closer, added = page.locator(".explorer").get_attribute("data-level"), page.evaluate("history.length") - before
    page.go_back()
    level("whole")
    check("Back after scrolling in returns to the whole map", closer != "whole" and added == 1, f"{closer}, {added} entries")

    # The same from a program chosen on the whole map, down to its code by the lift; a reload keeps the place too.
    page.locator(".explorer canvas").first.focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_function("location.hash.endsWith('&at=whole')", timeout=20000)
    chosen = page.url
    page.locator(".lift__cabin").focus()
    page.keyboard.press("End")
    level("lines")
    page.wait_for_timeout(800)
    check("the lift goes down into the program chosen on the whole map", chosen.split("#")[1].split("&")[0] in page.url, f"{chosen}, {page.url}")
    page.go_back()
    level("whole")
    check("Back from the code returns to the whole map, with the program still chosen", page.url == chosen, f"{chosen}, {page.url}")
    page.reload(wait_until="load")
    page.wait_for_function("document.querySelector('.mhead__line b')", timeout=60000)
    page.wait_for_timeout(800)
    check("a reload keeps the whole map and the chosen program", page.locator(".explorer").get_attribute("data-level") == "whole" and page.url == chosen, page.url)

    # Search and the list of controls on another page, and the switch for the single keys.
    page.goto(f"{base}/coverage", wait_until="load")
    page.wait_for_selector("h1", timeout=60000)
    page.keyboard.press("/")
    page.wait_for_selector("dialog[open] .msearch__input", timeout=30000)
    page.keyboard.type("budget")
    page.wait_for_selector("dialog[open] [role=option]", timeout=60000)
    page.screenshot(path=str(out / "search-panel.png"))
    page.keyboard.press("Enter")
    page.wait_for_function("!location.pathname.endsWith('/coverage')", timeout=30000)
    check("the search on another page opens what it found, on the map where it has no page", "#o=host%3Abudget" in page.url, page.url)
    page.goto(f"{base}/coverage", wait_until="load")
    page.wait_for_selector("h1", timeout=60000)
    page.keyboard.press("?")
    page.wait_for_selector("#single-keys", timeout=30000)
    page.screenshot(path=str(out / "controls-list.png"))
    page.locator("#single-keys").uncheck()
    page.keyboard.press("Escape")
    page.keyboard.press("?")
    page.wait_for_timeout(400)
    check("the switch turns the single keys off", page.locator("dialog[open]").count() == 0)
    page.evaluate("localStorage.removeItem('pfv-single-keys')")

    # A number out of range stays as typed, says why and changes nothing.
    page.goto(f"{base}/contracts/affinity_clock_distance", wait_until="load")
    page.wait_for_selector(".ctp-answer", timeout=60000)
    field, answer = page.locator(".numfield__input").first, page.locator(".ctp-answer")
    before = answer.inner_text()
    field.fill("5000000000")
    check("a number too large stays as typed, with the limits, and the answer is unchanged",
          field.input_value() == "5000000000" and "4,294,967,295" in page.locator(".numfield__why").first.inner_text() and answer.inner_text() == before, answer.inner_text())
    field.fill("700")
    page.keyboard.press("Tab")
    page.wait_for_url(re.compile(r"in=700\."), timeout=10000)
    changed = answer.inner_text()
    page.reload(wait_until="load")
    page.wait_for_function("t => document.querySelector('.ctp-answer')?.innerText === t", arg=changed, timeout=60000)
    check("the inputs are kept in the address", changed != before, changed)

    # A list by keyboard: to a row, into it, on to the next, and back to the row.
    page.goto(f"{base}/contracts?q=record&kind=decisions", wait_until="load")
    page.wait_for_selector(".ctl-row", timeout=60000)
    page.locator("#ct-find").focus()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowDown")
    row = page.evaluate("document.activeElement.closest('.ctl-row')?.id")
    page.keyboard.press("Enter")
    page.wait_for_selector(".ctp-steps__at", timeout=60000)
    check("a contract opened from a search says where it stands in it", page.locator(".ctp-steps__at").inner_text().startswith("2 of ") and "Back to your search" in page.locator(".back-pill").inner_text(), page.locator(".ctp-steps__at").inner_text())
    page.go_back()
    page.wait_for_function("id => document.activeElement?.closest('.ctl-row')?.id === id", arg=row, timeout=60000)
    check("Back puts the keyboard on the row that was opened", bool(row), row)
    check("no script errors while using the controls", not errors, "; ".join(errors[:3]))
    ctx.close()


def list_checks(browser, base, check, out):
    """The lists of contracts and components, and the coverage chart, used as a reader uses them."""
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark", reduced_motion="reduce")
    ctx.set_default_timeout(90000)   # the machine that runs this may be busy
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
    lit = int(page.locator('.fld__head[data-id="any"] .fld__headn').inner_text())
    page.locator('.fld__head[data-id="any"]').click()
    page.wait_for_timeout(200)
    check("a heading of the figure filters the list and the address", "rule=any" in page.url
          and page.locator(".lb-count").inner_text() == f"{lit} of 877 match", page.url)
    strip = page.locator(".fld__plot").bounding_box()["height"]
    check("a filter folds the figure to a strip, and the first result is in view", strip == 72 and page.locator(".fld").bounding_box()["height"] < tall
          and page.locator(".ctl-row").first.bounding_box()["y"] <= 380, f"strip {strip}, first row {page.locator('.ctl-row').first.bounding_box()['y']}")
    check("a pressed heading hands the keyboard to its filter in the bar", page.evaluate("!!document.activeElement.closest('.lb-pick--rule')"))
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
    page.wait_for_selector(".fld.is-folded", timeout=60000)
    page.wait_for_selector(".lb-pick--rule.is-set")
    check("Back returns to the filtered list", "rule=any" in page.url and page.locator(".lb-pick--rule.is-set").count() == 1)

    # The pointer finds a picture and its link.
    page.goto(f"{base}/contracts", wait_until="load")
    page.wait_for_selector(".fld__head", timeout=60000)
    page.wait_for_timeout(600)
    page.locator(".fld__heads").scroll_into_view_if_needed()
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

    # A row leads with the contract's question; the search reads it, and every unsearched row is as tall as the next.
    asked = page.evaluate("""async () => { const rows = (await (await fetch('/api/v1/rattle')).json()).data.rule_index;
      return rows.filter(r => r.question).sort((a, b) => b.question.length - a.question.length).slice(0, 10).map(r => [r.name, r.question]); }""")
    if asked:
        name, question = asked[0]
        page.fill("#ct-find", question)
        page.wait_for_selector(f"#c-{name}")
        check("a contract is found by the words of its question, which leads its row", page.locator(f"#c-{name} .row__title").inner_text() == question
              and page.locator(f"#c-{name} .ctl-meta__name").inner_text() == name, page.locator(f"#c-{name}").inner_text())
        page.locator(".lb-reset").click()
        talls = page.evaluate("[...new Set([...document.querySelectorAll('.ctl-row')].map(e => Math.round(e.getBoundingClientRect().height)))]")
        check("every row of the list has one height", max(talls) - min(talls) <= 1, str(talls))
    unasked = page.evaluate("async () => (await (await fetch('/api/v1/rattle')).json()).data.rule_index.filter(r => !r.question).map(r => r.name)")
    check("every contract has its question", not unasked, ", ".join(unasked[:5]))
    check("no row shows the name of a script object", "[object" not in page.locator("main").inner_text())
    page.wait_for_selector(".ctl-rule .rl", state="attached")
    page.fill("#ct-find", "result <= 720")
    page.wait_for_function("document.querySelector('.lb-count').textContent.includes('of 877')")
    check("the search reads the rules as they are written, with typed signs", page.locator("#c-affinity_clock_distance").count() == 1, page.locator(".lb-count").inner_text())
    page.fill("#ct-find", "zzzz")
    page.wait_for_selector(".ctl-empty")
    tried = re.findall("“([^”]+)”", page.locator(".ctl-empty").inner_text().split("Try", 1)[-1])
    found = {}
    for word in tried:
        page.fill("#ct-find", word)
        page.wait_for_selector(".ctl-row")
        found[word] = page.locator(".ctl-row").count()
    check("every word the empty page suggests finds a contract", len(tried) >= 2 and all(found.values()), str(found))
    page.fill("#ct-find", "zzzz")
    page.wait_for_selector(".ctl-empty")
    page.locator(".ctl-empty button").last.click()
    check("an empty search says so and can be undone from there", page.locator(".lb-count").inner_text() == "877 contracts" and page.evaluate("document.activeElement.id") == "ct-find")

    # Components: order, and the way back.
    page.goto(f"{base}/catalogue", wait_until="load")
    page.wait_for_selector(".cat-row")
    page.locator(".lb-pick--sort button").click()
    page.keyboard.press("n")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    counts = [int(t) for t in page.locator(".cat-n").all_inner_texts()]
    check("the components sort by their contracts from the keyboard", "sort=contracts" in page.url and counts == sorted(counts, reverse=True), str(counts[:5]))

    # A program's strip: the picture under the pointer names its rule and links to it.
    page.goto(f"{base}/catalogue", wait_until="load")
    page.wait_for_function("document.querySelector('canvas.cat-strip')?.folds?.[0].marks.length")
    spot = page.evaluate("""() => { const c = document.querySelector('canvas.cat-strip'), b = c.getBoundingClientRect(), m = c.folds[0].marks.find((x) => !x.dafny);
      return [b.x + m.at, b.y + c.sizes.strip + c.sizes.tie + 8, m.name, m.fileLine]; }""")
    page.mouse.move(spot[0], spot[1])
    page.wait_for_selector(".cat-card:not([hidden])")
    said = page.locator(".cat-card").inner_text()
    check("a picture under a program links to its contract and gives the line that calls it",
          f"/contracts/{spot[2]}" in (page.locator(".fld__go").get_attribute("href") or "") and f"Line {spot[3]:,} of" in said, said[:160])
    page.mouse.click(spot[0], spot[1])
    page.wait_for_selector(".back-pill")
    check("a press on it opens the contract, with the way back to the row", page.url.split("?")[0].endswith(f"/contracts/{spot[2]}")
          and "/catalogue#cat-" in page.locator(".back-pill").get_attribute("href"), page.url)

    # Coverage: the five standings, the bar of every function, then the contracts by component.
    page.goto(f"{base}/coverage", wait_until="load")
    page.wait_for_selector(".cov-col")
    counts = page.evaluate("async () => { const t = (await (await fetch('/api/v1/rattle')).json()).data.totals; return [t.functions_inventoried, t.functions_calling_a_contract]; }")
    head = page.locator(".cov").inner_text()
    check("the coverage page says first that no Python body is proved, and gives the functions on one scale",
          "No Python function body is itself proved." in head and all(f"{n:,}" in head for n in (counts[0], counts[1], counts[0] - counts[1])), f"{counts} {head[:200]}")
    before = page.evaluate("document.documentElement.scrollHeight")
    box = page.locator(".fbar__plot").bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.52, box["y"] + 30)
    page.wait_for_function("document.querySelector('.fbar__read').textContent.includes('line ')")
    said = page.locator(".fbar__read").inner_text()
    check("a stroke names its function and the contract it calls, and moves nothing", "line " in said and "It calls" in said and page.evaluate("document.documentElement.scrollHeight") == before, said)
    page.mouse.move(2, 2)
    check("the bar holds every function once", page.evaluate("document.querySelector('.fbar').dataset.strokes") == str(counts[0]))
    ways = page.locator(".way").all_inner_texts()
    check("the page counts what is proved, run and trusted apart", len(ways) == 5 and all(n in w for n, w in zip(("877", "16", "84", "4", "None"), ways)), " | ".join(ways)[:300])
    tall = page.locator(".covfig").bounding_box()["height"]
    page.locator(".cov-plot").focus()
    page.keyboard.press("ArrowRight")
    title = page.locator(".cov-read__title strong").inner_text()
    says = page.locator(".covfig").inner_text()
    check("the chart is read by keyboard, a column at a time", title and "functions call one" in says, f"{title}: {says[:200]}")
    check("reading a column moves nothing", page.locator(".covfig").bounding_box()["height"] == tall)
    page.locator(".covfig").get_by_role("radio", name="Contracts", exact=True).click()
    order = page.evaluate("() => [...document.querySelectorAll('.cov-col')].map(c => [c.transform.baseVal[0].matrix.e, c.querySelectorAll('.cov-cell').length]).sort((a, b) => a[0] - b[0]).map(c => c[1])")
    page.locator("#s-dafny > summary").click()
    check("the counts open to the components they include", [page.locator(f"#{i} .cov-names a").count() for i in ("s-dafny", "s-not-both", "s-lean")] == [12, 4, 4] and page.locator("#s-dafny .cov-names a").first.is_visible())
    check("the columns sort by contracts, most first", order == sorted(order, reverse=True), str(order[:5]))
    page.locator(".cov-plot").focus()
    page.keyboard.press("ArrowRight")
    title = page.locator(".cov-read__title strong").inner_text()
    page.keyboard.press("Enter")
    page.wait_for_url("**/components/*")
    page.wait_for_selector("#s-records")
    check("Enter opens the component the column stands for", page.locator("h1").inner_text().strip() == title, title)
    check("a component opened from the coverage page shows the way back to it", "coverage" in page.locator("a.back-pill").inner_text())
    check("the lists have no script errors", not errors, "; ".join(errors[:3]))
    ctx.close()

    for width, height in ((390, 844), (820, 1100), (2560, 1313)):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme="light", reduced_motion="reduce")
        page = ctx.new_page()
        for path, ready in (("contracts", ".fld__head"), ("catalogue", ".cat-row"), ("coverage", ".way--whole")):
            page.goto(f"{base}/{path}", wait_until="load")
            page.wait_for_selector(ready, timeout=60000, state="attached")
            page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(f"/{path} has no sideways scroll at {width}", over <= 0, str(over))
            if path != "coverage" and width < 1240:
                shut = page.locator(".lb-pick--family").is_visible()
                page.locator(".lb-more").click()
                check(f"at {width} the filters of /{path} open from one button, inside the window", not shut and page.locator(".lb-more").get_attribute("aria-expanded") == "true"
                      and page.locator(".lb-pick--family button").is_visible() and page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0)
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
    # What stands under a closed line is read once the line is opened.
    unfold = lambda part: page.locator(f"{part} > summary").click()
    unfold("#s-reach")
    check("the domain is stated beside the inputs, and what is proved and what is only tested stands under the name and with the proof",
          "No precondition" in text(".ins-domain") and "Proved in Rattle" in text(".ctp-trust") and "has no proof" in text(".ctp-trust")
          and "Python that reads the inputs and uses the answer is tested and not proved" in text("#s-reach"), text(".ctp-trust"))
    check("the picture says how many inputs the proof covers and how many the examples try",
          "Proved on all 18,446,744,073,709,551,616 pairs" in text(".pic__says") and "9 worked examples are among them" in text(".pic__says"), text(".pic__says"))
    named = page.evaluate("""() => ({ cases: document.querySelector('.pic').dataset.cases.split(' '),
      names: [...document.querySelectorAll('.pic__names [data-case], .pic__cases [data-case]')].map((e) => [e.dataset.case, e.textContent.replaceAll('\u2009', ' ')]) })""")
    check("each case of the rule is written on the picture, in its own region",
          all(any(k == i and words for i, words in named["names"]) for k in named["cases"])
          and all(any(want.replace(" ", "") in words.replace(" ", "") for _, words in named["names"]) for want in ("b − a", "1440 − (b − a)", "a − b", "1440 − (a − b)", "0, a ≥ 1440", "0, b ≥ 1440")), json.dumps(named)[:400])
    unfold("#s-words")
    page.evaluate("scrollTo(0, 0)")
    fill = page.locator(".pic__fill").bounding_box()
    page.mouse.move(fill["x"] + fill["width"] * 0.9, fill["y"] + fill["height"] * 0.5)
    page.wait_for_timeout(250)
    lit = page.evaluate("""() => ({ code: [...document.querySelectorAll('.ins-code .is-case')].map((e) => e.textContent).join(' '), row: [...document.querySelectorAll('.ins-cases tr.is-lit')].map((e) => e.textContent), veil: getComputedStyle(document.querySelector('.pic__veil')).opacity })""")
    check("pointing at a region lights its part of the ensures clause and its row in the rule table",
          "1440" in lit["code"] and len(lit["row"]) == 1 and lit["row"][0].startswith("0") and lit["veil"] == "0", json.dumps(lit))
    page.locator(".ins-cases tr").first.hover()
    page.wait_for_timeout(350)
    lit = page.evaluate("""() => ({ code: [...document.querySelectorAll('.ins-code .is-case')].map((e) => e.textContent).join(' '), names: [...document.querySelectorAll('.pic__names .is-lit')].map((e) => e.textContent), veil: getComputedStyle(document.querySelector('.pic__veil')).opacity })""")
    check("pointing at a row of the rule table lights its region and its part of the clause",
          lit["names"] == ["b − a"] and lit["veil"] == "1" and "b - a" in lit["code"], json.dumps(lit))
    page.mouse.move(2, 2)

    page.locator(".ins-chip").nth(4).click()
    check("choosing a worked example runs it: 23:59 and 00:01 are 2 minutes apart",
          text(".ins-result__value") == "2" and page.locator(".ins-rule__state").all_inner_texts() == ["holds"] * 3, text(".ins-result"))
    check("the answer under the headline is the instrument's, in the units the claim names",
          text(".ctp-answer") == "23:59 and 00:01: 2 minutes", text(".ctp-answer"))
    check("each rule stands as its words and its line, and the working on demand",
          page.locator(".ins-rule__sides:visible").count() == 0 and "line 53" in page.locator(".ins-rule").nth(1).inner_text())
    page.get_by_role("button", name="Show the working").click()
    check("the working says what the rule and the function give", page.locator(".ins-rule__sides:visible").count() == 3 and "function gives" in text(".ins-rule__sides"), text(".ins-rule__sides"))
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
    check("typing an input runs the function at once, and the answer under the headline follows",
          text(".ins-result__value") == "0" and text(".ctp-answer").endswith("0 minutes"), text(".ctp-answer"))
    page.locator(".pic__stage").focus()
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(700)
    check("an arrow key on the picture moves the input", page.locator("#s-inputs input").first.input_value().replace(",", "") != "1440", page.locator("#s-inputs input").first.input_value())

    frame = "[...document.querySelectorAll('.ins-code, .ins-play, .ins-change, .pic__stage')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)]; })"
    rest = page.evaluate(frame)
    mine = page.evaluate("[...document.querySelectorAll('#s-inputs input')].map((e) => e.value)")
    page.locator(".ins-miss").click()
    page.wait_for_selector(".ins-diff")
    page.wait_for_timeout(900)
    verdict = text(".ins-change")
    check("a mistake the examples miss: they all pass, the input shown breaks a rule, and the page says Rattle would reject it",
          "Rattle would reject this function" in verdict and "All 9 worked examples still pass" in verdict
          and page.locator(".ins-rule.is-broken").count() >= 1 and "Striped" in text(".pic__says"), verdict[:300])
    check("showing the mistake moves nothing on the page", page.evaluate(frame) == rest, f"{rest} {page.evaluate(frame)}")
    page.locator(".ins-back").first.click()
    page.wait_for_timeout(300)
    check("putting it back restores the inputs the reader had", page.evaluate("[...document.querySelectorAll('#s-inputs input')].map((e) => e.value)") == mine, str(mine))
    check("the function can be opened in Break it", page.locator(".ins-change__more a").get_attribute("href").endswith("/break?of=affinity_clock_distance&from=%2Fcontracts%2Faffinity_clock_distance"))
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
    page.locator(".ins-back").first.click()

    served = page.evaluate("async (u) => (await (await fetch(u)).json()).data", f"{base}/api/v1/rattle/rules/affinity_clock_distance")
    if served.get("question"):
        unfold("#s-claim")
        check("the headline is the question the function answers, and the recorded claim stands unchanged beside its rules",
              text("h1") == served["question"] and text("#s-claim .ctp-claim") == served["claim"], text("h1"))
    else:
        check("without a question the recorded claim is the headline", text("h1") == served["claim"], text("h1"))
    check("the page says in the open which line of Python calls it", f"line {served['line']}" in text(".ctp-caller"), text(".ctp-caller"))
    unfold("#s-guards")
    if (served.get("generated_python") or {}).get("text"):
        check("the call in the component and the Python version that runs stand side by side",
              'decide("affinity_clock_distance", a, b)' in text("#s-guards .is-call") and page.locator("#s-guards .ins-pane").count() == 2
              and "_checked_u32(1440 - _checked_u32(b - a))" in page.locator("#s-guards").inner_text(), page.locator("#s-guards").inner_text()[:200])
    else:
        check("without the source text the page still names the file and line of the call", f"line {served['line']}" in text("#s-guards"))
    said = "Two separate scripts read this line"
    check("a contract that was written by hand is not said to come from a Python line", said not in page.locator("main").inner_text())
    page.goto(f"{base}/contracts/spatial_placeable_actor_growth", wait_until="load")
    page.wait_for_selector(".pic__cellbox", state="attached")
    opened = text(".pic__says")
    page.locator("#s-inputs input").first.fill("90")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    check("the picture opens on a part that holds the input in the table, and moves to a number typed outside it",
          "every pair from 0 to" in opened and ", 0 in this part" not in opened and page.locator(".pic__cellbox").count() == 2
          and page.locator(".pic__bad").count() == 0 and text(".pic__says") != opened, f"{opened} / {text('.pic__says')}")
    page.goto(f"{base}/contracts/body_public_reveal_walkthrough_walkthrough_budget_minutes_valid", wait_until="load")
    page.wait_for_selector("#s-python")
    page.locator("#s-python summary").click()
    about = text("#s-python")
    check("a compiled predicate says that a mistake in its Python line would be in both, and what happens to a value it does not cover",
          said in about and "would be in both" in about and "tested and not proved" in about and "original Python line answers by itself" in about, about[:200])
    if page.evaluate("async (u) => Boolean((await (await fetch(u)).json()).data.input_plan)", f"{base}/api/v1/rattle/rules/body_public_reveal_walkthrough_walkthrough_budget_minutes_valid"):
        page.wait_for_function(ready, timeout=60000)
        unfold("#s-key")
        unfold("#s-cases")
        codes = text(".ct-keyparts")
        beside = page.locator(".ins-code .ct-stands").all_inner_texts()
        check("beside each number of a compiled predicate the code says what it stands for",
              len(beside) == 12 and {t.strip() for t in beside} == {"= 0", "= other integer", "= 0.0", "= other float", "= 10"}, str(beside))
        check("every number a compiled predicate takes is named, and one table gives the Python value, its numbers and the result",
              "any other integer" in codes and "above 0, up to 10" in codes and page.locator(".ct-plan tbody tr").count() == 7
              and "not sent to Rattle" in page.locator(".ct-plan tbody tr").last.inner_text(), codes[:200])
        page.evaluate("scrollTo(0, 0)")
        top = page.locator(".pic__stage").bounding_box()["y"]
        page.locator(".ins-miss").click()
        page.wait_for_selector(".ins-diff")
        page.wait_for_timeout(900)
        check("a mistake that shows only on numbers no Python value gives is said to be one, and the picture stays where it was",
              "No Python value gives these inputs" in text(".ins-change") and page.locator(".pic__stage").bounding_box()["y"] == top, text(".ins-change")[:300])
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
        labels.wait_for_function("document.querySelector('.explorer')?.dataset.level === 'family'")
        check("an older map address that named a family opens that family, by its name in the snapshot",
              labels.locator("h1").inner_text().lower() == "readable family from the api" and "family=" not in labels.url and "#o=family%3A" in labels.url, labels.url)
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
        page.locator(".secbar a", has_text="Write-up").click()
        page.wait_for_selector("#s-writeup .writeup")
        page.locator("#s-contract > summary").click()
        check("a component with a proved part opens directly, with its write-up",
              page.get_by_role("link", name="Open the Dafny proof page").count() >= 1 and page.locator(".cp-plain").inner_text().startswith("Changes an automated assistant")
              and page.locator(".cp-lede").inner_text().strip() != "")
        writeup = page.locator("#s-writeup").inner_text()
        check("the write-up shows no file path or command", "src/" not in writeup and "PYTHONPATH" not in writeup and "--input" not in writeup)
        page.screenshot(path=str(args.out / "component-mcp.png"))
        page.goto(f"{base}/components/pattern_assimilation_step", wait_until="load")
        page.locator("#s-records > summary").click()
        page.wait_for_selector("#s-records .pc-runs li")
        absent = page.locator("#s-records .pc-run").count()
        linked = page.locator("#s-records li:has(.pc-run) a").count()
        check("missing records are shown without a link", absent >= 2 and linked == 0, f"{absent} missing, {linked} links")
        page.goto(f"{base}/components/no_such_component", wait_until="load")
        page.wait_for_selector("h1")
        check("an unknown ID is a missing resource", page.locator("h1").inner_text() == "No component with this ID")

        # The workflow cores and component kernels use different detail routes.
        for proof_id, title in (("proof::dafny::mcp_authority", "MCP authority"), ("repair", "Repair")):
            page.goto(f"{base}/proofs/{proof_id}", wait_until="load")
            page.wait_for_selector("#s-writeup .writeup", state="attached")
            page.locator(".secbar__a", has_text="Write-up").click()
            check(f"{title} proof page reads its retained guide",
                  len(page.locator("#s-writeup .writeup").inner_text()) > 100)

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

        # 6. A truncated graph, and the same relations as a list.
        page.goto(f"{base}/graph?type=organ&id=pattern_assimilation_step&depth=2&max_edges=60", wait_until="load")
        page.wait_for_selector(".edge-groups h3")
        listed = page.locator(".edge-groups li").count()
        own = page.request.get(f"{base}/api/v1/components/pattern_assimilation_step").json()["data"]
        proved = len(own["rattle"]["rules"]) + len(own["proofs"])
        check("a truncated graph says so and lists its relations", page.locator("text=Truncated at 60 edges").count() == 1 and listed == 60 + proved, f"{listed} listed, {proved} of them contracts and proofs")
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

        # 8. Keyboard: the skip link comes first. The map itself is worked in map_checks.
        page.goto(f"{base}/", wait_until="load")
        page.wait_for_selector(".explorer__status", state="hidden", timeout=20000)
        page.keyboard.press("Tab")
        check("the skip link is the first tab stop", page.evaluate("document.activeElement.className") == "skip-link")
        map_checks(browser, base, check, args.out)
        walk_checks(browser, base, check, args.out)
        page.goto(f"{base}/coverage", wait_until="load")
        page.wait_for_selector(".cov-col")
        cells = page.evaluate("() => [...document.querySelectorAll('.cov-col')].map(c => c.querySelectorAll('.cov-cell').length)")
        # The bar names each family once, with how many of its functions call a contract; the columns stand under the same seven.
        parts = [[int(n.replace(",", "")) for n in re.findall(r"[\d,]*\d", t)[-2:]] for t in page.locator(".fbar__name .figures").all_inner_texts()]
        heads = page.locator(".cov-heads__one").count()
        check("the coverage chart has a column for each component and a cell for each contract, and the families of the bar add up to its two numbers",
              len(cells) == 88 and sum(cells) == 824 and heads == 7 and len(parts) == 7 and [sum(p[0] for p in parts), sum(p[1] for p in parts)] == [615, 2978],
              f"{len(cells)} columns, {sum(cells)} cells, {heads} families, {parts}")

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
              navigation == {"aborted": True, "title": "88 Python programs and the proved functions they call", "maps": 0, "explorerMode": False}, str(navigation))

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
              after_import == {"title": "88 Python programs and the proved functions they call", "maps": 0, "path": "/catalogue"}, str(after_import))
        import_context.close()

        # 8b. The Rattle contracts: a component's section, a contract page
        # opened from its row and from a direct link, the way back to the
        # exact row, the contracts list with search and filters kept in the
        # URL, an unknown name, keyboard use and phone width.
        page.goto(f"{base}/components/agent_benchmark_integrity_anti_gaming_replay", wait_until="load")
        page.wait_for_selector(".prog__contract .prog__ens")
        page.locator(".secbar a", has_text="Proved in Rattle").click()
        lead = page.locator("#s-rattle .ct-lead").inner_text()
        check("a component page leads its Rattle section with the real counts",
              lead.startswith("8 proved contracts are called in this component: 2 decisions, 3 compiled predicates"), lead)
        first_row = page.locator(".prog__row").first
        check("each contract's row leads with the question it answers and the line that calls it, and the chosen one's exact rule stands over the code",
              first_row.locator(".prog__q").inner_text().strip().endswith("?") and "ensures" in page.locator(".prog__contract .prog__ens").inner_text()
              and first_row.locator(".prog__at").inner_text().startswith("line "), first_row.inner_text()[:120])
        check("the component page introduces Rattle and states what is not proved in one framed block of at most three lines",
              "Rattle is a program prover" in page.locator("#s-rattle").inner_text()
              and page.locator("main .limit").count() == 1 and 1 <= page.locator("main .limit li").count() <= 3)
        check("the component page names both provers",
              page.locator("#h-rattle").inner_text() == "Proved in Rattle" and page.locator("dl.pc-facts").count() == 1)
        row = "#c-benchmark_held_out_guard_total"
        page.locator(row).focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(400)
        check("a contract's row opens its text and the calling line from the keyboard", page.locator(row).get_attribute("aria-pressed") == "true"
              and page.locator(".prog__ens").is_visible() and page.locator(".prog__box .is-now").count() == 1)
        page.locator(".prog__contract a.prog__open").click()
        page.wait_for_selector(".back-pill")
        pill = page.locator(".back-pill").inner_text()
        for part in ("#s-claim", "#s-cases"):
            page.locator(f"{part} > summary").click()
        check("a contract page opened from a row shows a way back to that component",
              "Back to Benchmark integrity replay" in pill and page.locator(".ctp-claim").inner_text().strip() != "", pill)
        check("a contract page shows its Rattle text with line numbers and its examples",
              page.locator(".ctp-excerpt .dafny__no").count() > 3 and page.locator(".ct-cases tbody tr").count() == 7)
        caption = page.locator("#s-cases .ct-caption").inner_text()
        check("the examples caption says where the examples come from, as the records do",
              "written by hand" in caption.lower() and "fixture" not in caption, caption[:120])
        check("how far the proof reaches sits under the figures, before the details",
              page.evaluate("document.querySelector('#s-reach').getBoundingClientRect().top < document.querySelector('#s-guards').getBoundingClientRect().top"))
        page.locator(".back-pill").click()
        page.wait_for_function(f"document.querySelector('{row}')?.getAttribute('aria-pressed') === 'true'")
        page.wait_for_timeout(200)
        top = page.evaluate(f"document.querySelector('{row}').getBoundingClientRect().top")
        check("the way back returns to the exact row, chosen and in view below the header",
              page.url.endswith(row) and 40 < top < 790, f"{page.url} top={top}")
        page.goto(f"{base}/contracts/benchmark_held_out_guard_total", wait_until="load")
        page.wait_for_selector(".back-pill")
        direct = page.locator(".back-pill").get_attribute("href")
        check("a directly opened contract page returns to its owner's row",
              direct.endswith("/components/agent_benchmark_integrity_anti_gaming_replay#c-benchmark_held_out_guard_total"), direct)
        page.goto(f"{base}/contracts/body_agent_benchmark_integrity_anti_gaming_replay_benchmark_score_overclaimed", wait_until="load")
        page.locator("#s-key > summary").click()
        page.wait_for_selector(".ins-key .ct-keytable")
        supplied = page.locator("main").inner_text()
        check("a compiled predicate's inputs name the Python fields they stand for",
              "row.get('benchmark_score_claimed')" in supplied
              and page.evaluate("[...document.querySelectorAll('.ins-key .ct-keytable tbody tr')].some((r) => r.cells[0].textContent === '7' && r.cells[1].textContent === 'True')"), supplied[:160])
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
        total = page.locator(".ctl-head h1").inner_text()
        check("the contracts page states the total", total.startswith("877 contracts"), total)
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
        page.wait_for_selector(".cat-strip")
        tallies = [int(t) for t in page.locator(".cat-row .cat-n").all_inner_texts()]
        check("each component's row counts its contracts, 824 in all", len(tallies) == 88 and sum(tallies) == 824, f"{len(tallies)} rows, {sum(tallies)} contracts")
        page.locator(".rows .row a").first.click()
        page.wait_for_selector(".back-pill")
        check("a component opened from the catalogue shows a way back to it", "Back to all components" in page.locator(".back-pill").inner_text())
        page.locator(".back-pill").click()
        page.wait_for_selector(".rows .row")
        check("the way back returns to the catalogue", "/catalogue" in page.url and "#cat-" in page.url, page.url)
        page.goto(f"{base}/components/agent_sandbox_policy_escape_replay", wait_until="load")
        page.wait_for_selector("#s-contract")
        page.locator(".secbar a", has_text="Proved in Dafny").click()
        page.get_by_role("link", name="Open the Dafny proof page").click()
        page.wait_for_selector(".back-pill")
        check("a Dafny proof page opened from its component shows a way back",
              "Back to Replay sandbox policy decisions" in page.locator(".pf-top .back-pill").inner_text()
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
            # The picture runs each rejected copy, and a statement must then be false of its result.
            page.wait_for_selector(".pf-mark.is-true")
            rest, false_of = page.locator(".pf-rule.is-false").count(), []
            for i in range(rejected):
                page.locator(".pf-copy .pf-run").nth(i).click()
                false_of.append(page.locator(".pf-rule.is-false").count())
                page.locator(".pf-reset").click()
            check(f"{short}: every statement holds of the picture, and each rejected copy makes one false", rest == 0 and all(false_of), str(false_of))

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
            rp.wait_for_selector("main dl.facts:visible, .ins-code, .pf-rules .dafny__line, .ct-list .row")
            name = path.strip("/").replace("/", "-")
            rp.screenshot(path=str(args.out / f"phone-{name}.png"))
            check(f"{path} reflows at phone width", not rp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        rattle_phone.close()

        # 9. Narrow screens read without the drawing.
        phone = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="light", device_scale_factor=3)
        mobile = phone.new_page()
        mobile.goto(f"{base}/components/pattern_assimilation_step", wait_until="load")
        mobile.wait_for_selector("#s-records")
        check("a component page reflows at phone width", not mobile.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        mobile.screenshot(path=str(args.out / "phone-component.png"))
        phone.close()

        # 10. The three lists, worked by mouse and keyboard.
        list_checks(browser, base, check, args.out)

        # 11. How it works, worked by hand.
        guide_checks(browser, base, check, args.out)

        # 12. The lift, the keys and the panels that every page shares.
        controls_checks(browser, base, check, args.out)

        check("no script errors on any page", not errors, "; ".join(errors[:3]))
        browser.close()

    (args.out / "report.json").write_text(json.dumps(results, indent=2))
    failed = [r for r in results if not r["ok"]]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
