# The component explorer

This folder is the website for looking round the project: which small functions are
proved, which Python calls them, and what else has been checked. It shows the 88
components, 877 contracts proved in Rattle and 16 computations proved in Dafny.

[Open the public copy](https://wcook04.github.io/practical-formal-verification/explorer/),
or run it from a clone with Python 3.11 or newer and nothing installed:

```sh
python3 frontend/serve.py --start-backend
```

Then open <http://127.0.0.1:8767/>. `make explorer` starts the same two servers.

The explorer shows saved records. Opening a page runs no component and no proof.

## The pages

| Address | What it is for |
|---|---|
| `/` | The map: every component, the contracts it calls and the Dafny computations, in one drawing you can search and zoom. A guided walk explains it. |
| `/guide` | How it works: one contract followed from the Python that needs it, through its proof, to the Python that runs. |
| `/catalogue` | The 88 components, to search, filter and sort. |
| `/components/<id>` | One component: what it does, its Python functions and the contracts they call, what is not proved, and every other check on record. |
| `/contracts` | The 877 contracts, to search and filter by kind, family or component. |
| `/contracts/<name>` | One contract: its rules in words and in Rattle, its worked examples and the Python that calls it. You can set the inputs, step through the function and change one symbol to see which inputs then break a rule. |
| `/proofs/<id>` | One of the 16 Dafny computations: its specification, the broken copies it rejected and who calls it. |
| `/coverage` | One kind of check at a time: which components have it. |
| `/graph?type=&id=` | The records linked to one component, proof or saved result, drawn and listed. |

Searches, filters and the chosen item are kept in the address, so a link opens the
same view. On a contract's page the inputs and the changed symbol are kept there too.

## Mouse and keys

On any page, `/` or `⌘K` (`Ctrl K`) opens the search, and `?` opens a list of every
control. The list has a switch that turns off `/` and `?`.

On the map:

- Scrolling zooms. Beside the code it scrolls the code instead.
- The lift at the left edge goes from the whole map, at the top, to the last line of a
  program, at the foot. Drag it, or press it: it lights up, and scrolling then moves the
  lift until you press it again or press `Esc`. A phone has no lift.
- `←` and `→` go to the program before or after, `↑` and `↓` to its contracts. `Enter`
  goes closer and `Esc` goes back out. On an open contract the arrows set its inputs.
- `⌘` (`Ctrl`) and a press opens the page of a program or contract in a new tab.

In the two lists, `↓` goes from the search box to the first row, and from row to row.

## How it fits together

```mermaid
flowchart LR
    index["Component index<br/>(one JSON file)"]
    api["plectis serve-components<br/>/api/v1"]
    serve["serve.py"]
    page["Pages in the browser"]
    static["export_static.py"]
    copy["Plain files for<br/>a web host"]
    index --> api --> serve --> page
    api --> static --> copy
```

`serve.py` sends the browser the files in this folder and passes every `/api/v1`
request to the [component API](../docs/reference/component-http-api.md) unchanged, so
page and API share one address. It listens on this computer only, answers only `GET`
and `HEAD`, and returns `502` with a plain message if the API is down. Without
`--start-backend` it expects the API at `http://127.0.0.1:8766`; `--backend` and
`--port` change the two addresses.

There is no build step and there are no dependencies. The browser loads the modules in
`src/` as they are, so a saved edit appears on the next reload.

## Where things are

| Path | What it holds |
|---|---|
| `src/main.js` | The addresses above. Each page loads its own code. |
| `src/api.js`, `src/data.js` | Requests to the API and the model of the map. A page never mixes answers from two versions of the index. |
| `src/evidence.js`, `src/rattle.js` | The words for every recorded fact, in one place. |
| `src/glossary.js` | Every term a newcomer may not know, with the definition that opens beside it. |
| `src/rattle-eval.js` | Runs a contract's function in the browser and works out its rules. It proves nothing. |
| `src/rattle-mutants.js`, `src/facts.js` | One-symbol changes to a function, and the totals over all 877. |
| `src/instrument*.js`, `src/pictures.js` | The working model on a contract's page: inputs, stepped code, rules and a picture of every input. |
| `src/thumb*.js` | The small picture of each contract's rule, used by the map and the lists. |
| `src/shortcuts.js` | The keys that work on every page. `src/views/finder.js` and `src/views/controls-list.js` are the panels they open. |
| `src/controls.js`, `src/motion.js` | The site's own controls, and one clock for all movement. With reduced motion set, everything goes straight to its end state. |
| `src/guide-*.js`, `src/tour*.js` | The figures on the How it works page, and the guided walk of the map. |
| `src/map/` | The map's drawing: where things stand, the camera and what the pointer is on. |
| `src/views/` | One module for each page, and the parts that pages share. |
| `src/static-api.js`, `src/base.js` | The static copy: the same API answered from files, under any folder of a web host. |
| `assets/` | Styles and fonts. `tokens.css` holds the colours and type for day and night. |

Three rules hold across the pages. Recorded text is always set as text and never as
HTML. A command is shown to copy and never run. Checks of different kinds are never
added into one score.

`src/rattle-eval.js` needs care when Rattle files change. It understands the part of
Rattle that the 877 contracts use, and its test runs all of them and their worked
examples.

## Check a change

```sh
node --test frontend/tests/*.test.mjs
```

This runs the tests that need no browser, with Node 20 or newer. Trying all 14,472
one-symbol changes takes most of the time.

```sh
PYTHONPATH=src python3 -m pytest tests/test_frontend_server.py
```

This checks `serve.py`. It needs pytest, which
[`make install`](../CONTRIBUTING.md#set-up) provides.

```sh
python3 frontend/tests/acceptance.py --base http://127.0.0.1:8767 --out /tmp/explorer-acceptance
```

This opens every page in a real browser, with the explorer already running, and writes
screenshots and `report.json` to the `--out` folder. It needs Playwright for Python and
its Chromium browser. It checks search, paging, direct links, missing records, slow and
failed requests, keyboard use and phone width.

Three more scripts in the same folder look closely at one kind of page: `break_page.py`,
`component_pages.py` and `contract_pages.py`. The first line of each says what it checks,
and all take `--base`; `break_page.py` also needs `--out`.

## Make and publish the static copy

```sh
python3 frontend/export_static.py --out /tmp/explorer
```

This writes the whole explorer as plain files for a host that runs no server, such as
GitHub Pages. It starts its own servers on free ports, saves every answer that the pages
can ask for, and compares the copy's answers with the server's. If one differs, it
stops with an error and writes nothing. `export.json` records the commit, the time and
the SHA-256 of every file. The `--out` folder is replaced.

To see the copy, serve it as files:

```sh
python3 -m http.server 8790 --directory /tmp/explorer
```

The public copy is the `explorer/` folder of the `gh-pages` branch. A maintainer
replaces that folder with a new export and pushes; no CI job does it. The steps are in
[Add a contract](../docs/guides/add-a-contract.md#publish-the-explorer).

## Where the parts come from

The type is [STIX Two Text](https://github.com/stipub/stixfonts) and
[Source Sans 3](https://github.com/adobe-fonts/source-sans), under the SIL Open Font
Licence. `assets/plectis.svg` is the mark shared by
[Will Cook's sites](https://wcook04.github.io/); it links to their home page. Several
figures and controls are adapted from those sites, and each module says which at its top.
