"""Open every contract page once, at phone width by default, and check what the page works out.

For each contract: no error in the console, nothing wider than the window, the
page runs the function (or says why it cannot), and for the first recorded
example the page's result is the recorded one and every rule holds.

    python frontend/tests/contract_pages.py --base http://127.0.0.1:8767
"""
import argparse
import asyncio
import json
import sys
import time
import urllib.request

from playwright.async_api import async_playwright

READ = """() => {
  const words = (s) => document.querySelector(s)?.textContent.trim() ?? null;
  const edge = document.documentElement.scrollWidth - innerWidth;
  return { live: Boolean(document.querySelector('.ins-coding .ins-code')), result: words('.ins-result__value'),
    rules: [...document.querySelectorAll('.ins-rule__state')].map((e) => e.textContent), clauses: document.querySelectorAll('.ins-rule').length,
    picture: document.querySelector('.pic__fill')?.getBoundingClientRect().height ?? 0, edge };
}"""


async def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base", default="http://127.0.0.1:8767")
    parser.add_argument("--pages", type=int, default=6, help="pages open at once")
    parser.add_argument("--width", type=int, default=390)
    parser.add_argument("--only", default="", help="names that contain this text")
    args = parser.parse_args(argv)
    texts = json.load(urllib.request.urlopen(f"{args.base}/api/v1/rattle/texts", timeout=120))["data"]["contracts"]
    names = [n for n in texts if args.only in n]
    faults, still, started = [], [], time.time()
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        queue = asyncio.Queue()
        for name in names:
            queue.put_nowait(name)

        async def work():
            context = await browser.new_context(viewport={"width": args.width, "height": 844}, color_scheme="dark")
            page = await context.new_page()
            errors, first = [], True
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            while not queue.empty():
                name = queue.get_nowait()
                errors.clear()
                if queue.qsize() % 50 == 0:
                    print(f"  {queue.qsize()} to go after {time.time() - started:.0f} s, {len(faults)} faults", file=sys.stderr, flush=True)
                try:
                    if first:
                        await page.goto(f"{args.base}/contracts/{name}", wait_until="load", timeout=90000)
                        first = False
                    else:  # As a reader does it: by a link, in the page that is open.
                        await page.evaluate("""(to) => {
                          const a = Object.assign(document.createElement('a'), { href: to });
                          a.setAttribute('data-route', '');
                          document.body.append(a);
                          a.click();
                          a.remove();
                        }""", f"/contracts/{name}")
                    await page.wait_for_function("(n) => document.querySelector('.ctp-name__code')?.textContent === n && document.querySelector('.ins')", arg=name, timeout=60000)
                    if texts[name]["cases"]:
                        chip = page.locator(".ins-chip").first
                        if await chip.count():
                            await chip.evaluate("(e) => e.click()")
                    await page.wait_for_function("!document.querySelector('.pic__fill') || document.querySelector('.pic__fill').getBoundingClientRect().height > 40", timeout=30000)
                    got = await page.evaluate(READ)
                    if not got["live"]:
                        still.append(name)
                    else:
                        want = json.dumps(texts[name]["cases"][0]["result"]) if texts[name]["cases"] else None
                        if want is not None and got["result"].replace(",", "") != want:
                            faults.append(f"{name}: the page gives {got['result']}, the record {want}")
                        if set(got["rules"]) != {"holds"} or not got["clauses"]:
                            faults.append(f"{name}: rules {got['rules']}")
                    if got["edge"] > 0:
                        faults.append(f"{name}: {got['edge']} px wider than the window")
                except Exception as error:  # noqa: BLE001 - a page that fails is the finding
                    faults.append(f"{name}: {str(error).splitlines()[0]}")
                faults.extend(f"{name}: console: {e[:200]}" for e in errors)
            await context.close()

        await asyncio.gather(*(work() for _ in range(args.pages)))
        await browser.close()
    print(f"{len(names)} contract pages in {time.time() - started:.0f} s; {len(still)} without a running function; {len(faults)} faults")
    for line in faults[:60] + [f"no running function: {n}" for n in still[:20]]:
        print("  " + line)
    return 1 if faults or still else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
