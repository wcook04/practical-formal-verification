"""Work the component pages and the linked-records pages by mouse, keyboard and touch.

Checks what the acceptance file does not: the drawing of a component's code,
the line of sections, the drawing of linked records, and the way back.

    python frontend/tests/component_pages.py --base http://127.0.0.1:8767 [--all]

--all also opens all 88 components at phone width and looks for errors, sideways
scrolling and a contract missing from the drawing.
"""
import argparse
import json
import sys
import urllib.request

from playwright.sync_api import sync_playwright

MCP = "mcp_tool_authority_replay"
SMALL = """() => [...document.querySelectorAll('main *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
  && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 11).map((e) => `${e.className} ${e.textContent.slice(0, 30)}`)"""
WIDE = "() => document.documentElement.scrollWidth - innerWidth"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base", default="http://127.0.0.1:8767")
    parser.add_argument("--all", action="store_true")
    args = parser.parse_args(argv)
    base, failed, errors = args.base, [], []

    def check(name, ok, detail=""):
        print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail and not ok else ""), flush=True)
        if not ok:
            failed.append(name)

    with sync_playwright() as p:
        browser = p.chromium.launch()

        def new(width=1440, height=790, **more):
            page = browser.new_context(viewport={"width": width, "height": height}, color_scheme="dark", **more).new_page()
            page.set_default_timeout(90000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            return page

        # ---- The drawing of the code ----------------------------------------------
        page = new()
        page.goto(f"{base}/components/{MCP}", wait_until="load")
        page.wait_for_selector(".prog__tie")
        text = page.locator(".prog__contract").inner_text()
        check("the first screen names a proved contract and its exact rule",
              page.locator(".prog__ens").bounding_box()["y"] < 790 and "ensures" in text, text[:200])
        cut = """() => [...document.querySelectorAll('.prog__ens, .prog__box')].flatMap((box) => { const b = box.getBoundingClientRect();
          return [...box.querySelectorAll('.dafny__text')].flatMap((t) => { const r = document.createRange(); r.selectNodeContents(t); return [...r.getClientRects()]; })
            .filter((r) => [b.top, b.bottom].some((y) => r.top < y - 4 && r.bottom > y + 4)).map((r) => [box.className, r.top - b.top, b.height]); })"""
        check("no line of code is cut through at the edge of its box", not page.evaluate(cut), page.evaluate(cut)[:3])
        last = page.locator(".prog__item").last.bounding_box()
        check("the first screen has every row, and the code open at a calling line",
              last["y"] + last["height"] <= 790 and page.locator(".prog__box .is-now").is_visible() and page.locator(".prog__ens").is_visible(), str(last))
        fn = page.locator(".prog__fn.has-items").first
        before = fn.bounding_box()
        fn.click()
        page.wait_for_selector(".prog__code .dafny__line.is-call")
        page.wait_for_timeout(900)
        after = fn.bounding_box()
        check("choosing a function opens its code beside it, and the pressed name stays where it was",
              fn.get_attribute("aria-pressed") == "true" and abs(after["y"] - before["y"]) < 2 and abs(after["x"] - before["x"]) < 2, f"{before} {after}")
        places = "[...document.querySelectorAll('.prog__item, .prog__code, .prog__fn.is-shown')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }).join(';')"
        were = page.evaluate(places)
        page.locator(".prog__row").nth(6).click()
        page.wait_for_timeout(700)
        check("choosing another row changes the code and moves nothing",
              page.evaluate(places) == were and page.locator(".prog__row").nth(6).get_attribute("aria-pressed") == "true")
        fn.focus()
        was = page.evaluate("document.activeElement.id")
        page.keyboard.press("ArrowDown")
        check("the arrow keys go from function to function", page.evaluate("document.activeElement.id") != was)
        fn.focus()
        page.keyboard.press("ArrowRight")
        check("the right arrow goes from a function to the contract it calls", page.evaluate("document.activeElement.id").startswith("c-"))
        page.locator(".prog__ask button").first.click()
        choice = page.get_by_role("option").nth(1)
        said = choice.inner_text()
        choice.click()
        page.wait_for_timeout(500)
        lit = page.locator(".prog__fn.is-asked").count()
        check("the list of questions lights the functions it counts", lit > 0 and str(lit) in said, f"{lit} for {said!r}")

        page.locator(".prog__ask button").first.click()
        page.get_by_role("option").first.click()

        # ---- One number for one call, here and on the map ------------------------------
        uses = json.load(urllib.request.urlopen(f"{base}/api/v1/programs"))["data"]
        own = next(q for q in uses["programs"] if q["component_id"] == MCP)
        there = sorted(u[1] for u in own["uses"])
        here = sorted(int(t.removeprefix("line ").replace(",", "")) for t in page.locator(".prog__items li:not(.kind--dafny) .prog__at").all_inner_texts())
        check("the component page and the map give every call the same line, those spread over two lines too",
              here == there and {1018, 2274, 2277, 2285} <= set(here), f"{here} {there}")

        # ---- Plain words first ------------------------------------------------------------
        got = json.load(urllib.request.urlopen(f"{base}/api/v1/components/{MCP}"))["data"]
        asked = [r.get("question") for r in got["rattle"]["rules"]]
        if got.get("does"):
            lede = page.locator(".cp-lede").inner_text().strip()
            check("why the program is needed and what it does stand under its title, and the rest of the description lower down",
                  lede.endswith(f"This component {got['does'][0].lower()}{got['does'][1:]}") and len(page.locator("#s-plain .cp-rest").inner_text()) > 100, lede)
        if all(asked):
            shown = [t.strip() for t in page.locator(".prog__item:not(.kind--dafny) .prog__q").all_inner_texts()]
            check("every contract leads with its question", sorted(shown) == sorted(asked) and f"{len(asked)} questions" in page.locator(".prog__heads").inner_text(), f"{shown[:2]}")

        # ---- The line of sections ----------------------------------------------------
        for name in ("Proved in Rattle", "Past runs", "Its code"):
            page.locator(".secbar a", has_text=name).click()
            page.wait_for_timeout(1300)
            now = page.locator(".secbar a[aria-current]")
            check(f"“{name}” is marked once the page is there", now.count() == 1 and now.inner_text().startswith(name), now.all_inner_texts())
        check("a link to a closed line opens it", page.locator("#s-rattle[open]").count() == 1 and page.locator("#s-records[open]").count() == 1)

        # ---- Long names, long files ---------------------------------------------------------
        for one in ("agent_route_observability_runtime", "formal_math_readiness_gate", "batch10_governance_compilers_capsule"):
            other = new()
            other.goto(f"{base}/components/{one}", wait_until="load")
            other.wait_for_selector(".prog__tie")
            other.wait_for_timeout(900)
            over = other.evaluate("""() => {
              const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
              const all = [...document.querySelectorAll('.prog__fn.is-shown')].map((e) => [e.id, words(e)]).sort((a, b) => a[1].top - b[1].top);
              const rows = [...document.querySelectorAll('.prog__item')].map((e) => [e.querySelector('button').id, e.getBoundingClientRect()]).sort((a, b) => a[1].top - b[1].top);
              return [all, rows].flatMap((l) => l.slice(1).filter(([, r], i) => r.top < l[i][1].bottom - 2).map(([id]) => id));
            }""")
            check(f"{one}: no name and no row lies over another", not over, over[:4])
            other.close()

        # ---- The way out and back ------------------------------------------------------
        fn.click()
        page.wait_for_timeout(700)
        page.get_by_role("link", name="Linked records").first.click()
        page.wait_for_selector(".ln-row")
        page.go_back()
        page.wait_for_selector(".prog__code:not([hidden])")
        check("Back opens the same function again", page.locator(".prog__fn[aria-pressed=true]").count() == 1)

        # ---- Linked records -------------------------------------------------------------
        page.goto(f"{base}/graph?type=organ&id={MCP}", wait_until="load")
        page.wait_for_selector(".ln-tie")
        links = json.load(urllib.request.urlopen(f"{base}/api/v1/graph?type=organ&id={MCP}&depth=1"))["data"]["edges"]
        check("every link has a row and a line to it", page.locator(".ln-row").count() == page.locator(".ln-tie").count() == len(links) + len(got["rattle"]["rules"]) + len(got["proofs"]),
              f"{len(links)} links in the graph, {page.locator('.ln-row').count()} rows, {page.locator('.ln-tie').count()} lines")
        row = page.locator(".ln-row", has_text="Replay sandbox policy decisions")
        row.locator(".ln-row__a").focus()
        check("the keyboard lights a record and its line", page.locator(".ln-tie.is-lit").count() == 1 and "is-lit" in row.get_attribute("class"))
        page.keyboard.press("Enter")
        page.wait_for_function("document.querySelector('main h1')?.textContent.includes('Replay sandbox policy decisions')")
        back = page.locator(".pg-top a", has_text="Back to")
        check("a chosen record takes the middle, with a way back to the last one", "MCP Tool Authority Replay" in back.inner_text(), back.inner_text())
        back.click()
        page.wait_for_function("document.querySelector('main h1')?.textContent.includes('MCP Tool Authority Replay')")
        page.wait_for_selector(".ln-row")
        page.get_by_role("radio", name="2", exact=True).click()
        page.wait_for_selector(".ln-further")
        check("two steps away lists the links between the other records, and the address keeps the choice", "depth=2" in page.url)
        page.get_by_role("radio", name="1", exact=True).click()
        page.wait_for_selector(".ln-further", state="detached")
        page.locator(".ln-controls button[aria-haspopup=listbox]").click()
        page.get_by_role("option", name="Saved results").first.click()
        page.wait_for_function("document.querySelectorAll('.ln-group').length === 1")
        check("one kind of link can be chosen", page.locator(".ln-group h3").inner_text().startswith("Results it saved"))
        page.goto(f"{base}/graph?type=organ&id=nothing_here", wait_until="load")
        page.wait_for_selector("text=No record with this ID")
        check("an unknown record says so and offers the list", page.locator("main a[href$='/graph']").count() >= 1)

        page.goto(f"{base}/graph", wait_until="load")
        page.wait_for_selector(".ln-bar")
        drawn = page.locator(".ln-bar__n").all_inner_texts()
        rows = page.locator(".ln-bar").evaluate_all("(all) => all.map((a) => new URL(a.href).searchParams.get('id'))")
        wrong = []
        for at in (0, 20, 45, 87):
            real = len(json.load(urllib.request.urlopen(f"{base}/api/v1/graph?type=organ&id={rows[at]}&depth=1&max_edges=500"))["data"]["edges"])
            one = json.load(urllib.request.urlopen(f"{base}/api/v1/components/{rows[at]}"))["data"]
            real += len(one["rattle"]["rules"]) + len(one["proofs"])
            if real != int(drawn[at]):
                wrong.append((rows[at], drawn[at], real))
        check("with no record chosen, all 88 components are there with their true number of links", len(rows) == 88 and not wrong, wrong)
        lengths = page.locator(".ln-bar__line").evaluate_all("(all) => all.map((e) => e.getBoundingClientRect().width)")
        per = [width / int(n) for width, n in zip(lengths, drawn)]
        check("every bar is as long as its number says", max(per) / min(per) < 1.02, f"{min(per):.2f} to {max(per):.2f} px a link")
        page.locator("#ln-find").fill("ownership")
        page.wait_for_function("document.querySelectorAll('.ln-start li:not([hidden])').length < 30")
        check("the search narrows components, proofs and design rules", any("Ownership classification" in t for t in page.locator(".ln-start li:not([hidden])").all_inner_texts()))
        page.locator("#ln-find").fill("zzzz")
        page.wait_for_selector("text=No component, proof or design rule has these words")

        # ---- On a phone, and the size of the text ------------------------------------------
        phone = new(390, 844, has_touch=True)
        for path in (f"/components/{MCP}", "/components/batch7_secondary_runtime_capsule", f"/graph?type=organ&id={MCP}", "/graph"):
            for name, at in (("phone", phone), ("laptop", page)):
                at.goto(f"{base}{path}", wait_until="load")
                at.wait_for_selector(".prog__item, .ln-row, .ln-bar")
                at.wait_for_timeout(500)
                small, over = at.evaluate(SMALL), at.evaluate(WIDE)
                check(f"{path} on a {name}: no text under 11 px, nothing wider than the window", not small and over <= 0, f"{small[:4]} {over}")
        phone.goto(f"{base}/components/{MCP}", wait_until="load")
        phone.wait_for_selector(".prog__at")
        phone.wait_for_timeout(600)
        check("on a phone the code first stands under the rows and covers none", phone.evaluate("document.querySelector('.prog__code').getBoundingClientRect().top >= [...document.querySelectorAll('.prog__item')].at(-1).getBoundingClientRect().bottom - 1"))
        phone.locator(".prog__at").nth(1).tap()
        phone.wait_for_timeout(1200)
        check("on a phone the code comes to the foot of the window when a row is pressed", phone.locator(".prog.is-docked .prog__close").is_visible())
        seen = phone.evaluate("""() => { const b = document.querySelector('.prog__box')?.getBoundingClientRect(), c = document.querySelector('.prog__box .is-call')?.getBoundingClientRect();
          return b && c && c.top >= b.top - 2 && c.bottom <= b.bottom + 2; }""")
        check("on a phone a line number opens the code at that line", seen)

        # ---- What the page waits for ----------------------------------------------------------
        slow = new()
        slow.add_init_script("const real = fetch; let go; window.letGo = new Promise((r) => { go = r; }); window.give = () => go(); window.fetch = async (u, o) => { if (/rattle.texts|programs.source/.test(String(u.url || u))) await window.letGo; return real(u, o); };")
        slow.goto(f"{base}/components/{MCP}", wait_until="load")
        slow.wait_for_selector("#s-contract")
        slow.wait_for_selector(".prog__item")
        check("the page is drawn before the text of the rules and files is here",
              slow.locator(".prog__item").count() == 9 and slow.locator(".prog__contract .prog__ens").count() == 0)
        slow.evaluate("window.give()")
        slow.wait_for_selector(".prog__contract .prog__ens")
        check("and the drawing takes the text in when it comes", slow.locator("figure.prog").count() == 1 and "ensures" in slow.locator(".prog__ens").inner_text())

        # ---- Reduced motion ------------------------------------------------------------------
        still = new(reduced_motion="reduce")
        still.goto(f"{base}/graph?type=organ&id={MCP}", wait_until="load")
        still.wait_for_selector(".ln-tie")
        check("with reduced motion the lines are drawn at once", still.locator(".ln-tie[stroke-dasharray]").count() == 0)

        if args.all:
            ids = [c["organ_id"] for c in json.load(urllib.request.urlopen(f"{base}/api/v1/components?limit=100"))["data"]["items"]]
            bad = []
            for one in ids:
                count = len(errors)
                phone.goto(f"{base}/components/{one}", wait_until="load")
                phone.wait_for_selector(".secbar")
                want = phone.evaluate("Number(document.querySelector('.secbar__n')?.textContent ?? 0)")
                have = phone.locator(".prog__item:not(.kind--dafny)").count()
                if phone.evaluate(WIDE) > 0 or have != want or len(errors) > count:
                    bad.append((one, have, want, phone.evaluate(WIDE)))
            check(f"all {len(ids)} of 88 components open on a phone with every contract drawn", len(ids) == 88 and not bad, bad[:6])
        check("no page raised an error", not errors, errors[:3])
        browser.close()
    print(f"{len(failed)} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
