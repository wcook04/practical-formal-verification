"""The words of each exported page for a reader whose browser runs no scripts.

Search engines, text browsers and AI agents often read a page's file and no
more. Each exported page therefore carries its record in plain HTML: a
contract's rule and source, a program's summary and contracts, a proof's
statement and files. ``llms.txt`` says where the data files are and how to
follow them; ``sitemap.xml`` lists every page.
"""

from __future__ import annotations

import html
import re
from urllib.parse import quote

import page_heads

KIND_WORDS = {"decisions": "a yes-or-no decision", "predicates": "a test compiled from the Python",
              "outcomes": "whether a step passes", "values": "a computed value"}
MAIN_PAGES = (("", "The map: every program drawn line by line"), ("guide", "How it works"), ("break", "Break it"),
              ("catalogue", "Components"), ("contracts", "Contracts"), ("coverage", "Coverage"))


def esc(value) -> str:
    return html.escape(str(value if value is not None else ""), quote=True)


class Texts:
    def __init__(self, heads: page_heads.Heads, facts: dict, file_id):
        self.heads, self.facts, self.file_id = heads, facts, file_id
        # Match the interactive explorer. The exporter's checkout may be unpublished.
        source = facts["meta"]["data"].get("source_revision") or {}
        self.source_base = None
        if (source.get("status") == "recorded" and source.get("exact_source_links") is True
                and re.fullmatch(r"https://github\.com/[\w.-]+/[\w.-]+", source.get("repository") or "")
                and re.fullmatch(r"[0-9a-f]{40}", source.get("commit") or "")):
            self.source_base = f"{source['repository']}/blob/{source['commit']}"
        self.owners = {}

    def _link(self, up: str, route: str, words: str) -> str:
        return f'<a href="{up}{quote(route, safe="/")}">{esc(words)}</a>' if route else f'<a href="{up or "./"}">{esc(words)}</a>'

    def _source(self, path: str, first=None, last=None) -> str:
        lines = f"#L{first}-L{last}" if first else ""
        words = f"{path}, lines {first} to {last}" if first else path
        if not self.source_base:
            return esc(words)
        return f'<a href="{self.source_base}/{quote(path, safe="/")}{lines}">{esc(words)}</a>'

    def _contract(self, up: str, name: str) -> list[str]:
        rule = self.heads._record("rattle/rules", name)
        text = rule["contract_text"]
        owner = rule["owner"]
        used = (f'Used in the component {self._link(up, "components/" + owner["id"], self.heads.components[owner["id"]]["title"])}.'
                if owner["type"] == "component" else "Used in code that several components share.")
        return [f"<p>{esc(rule['claim'])}</p>",
                f"<p>Function: <code>{esc(name)}</code>. Kind: {KIND_WORDS.get(rule['kind'], rule['kind'])}. The function and its rule, proved in Rattle for every "
                f"input, from {self._source(text['source'], text['line_start'], text['line_end'])}:</p>",
                f"<pre>{esc(text['text'])}</pre>",
                f"<p>{rule['examples']} worked examples. {used} "
                f'<a href="{up}api/v1/rattle/rules/{quote(self.file_id(name))}.json">The whole record (JSON)</a></p>']

    def _asked(self, name: str) -> str:
        """A contract in a list: its question and its name, or the name alone."""
        asked = self.heads.questions.get(name)
        return f"{asked} ({name})" if asked else page_heads.humanise(name)

    def _component(self, up: str, identity: str) -> list[str]:
        record = self.heads._record("components", identity)
        names = (record.get("rattle") or {}).get("rules") or []
        names = [row["name"] if isinstance(row, dict) else row for row in names]
        row = self.heads.components[identity]
        out = [f"<p>{esc(text)}</p>" for text in dict.fromkeys((row.get("does"), row["summary"])) if text]
        if names:
            out += [f"<h2>{len(names)} proved contracts are called in this component</h2>", "<ul>",
                    *(f"<li>{self._link(up, 'contracts/' + name, self._asked(name))}</li>" for name in names), "</ul>"]
        return out + [f'<p><a href="{up}api/v1/components/{quote(self.file_id(identity))}.json">The whole record (JSON)</a></p>']

    def _proof(self, up: str, identity: str) -> list[str]:
        short = identity.split("::")[-1]
        core = short in self.facts["cores"]
        kind, name = ("cores", short) if core else ("proofs", identity)
        record = self.heads._record(kind, name)
        rows = [record] if core else record.get("modeled_contracts", [])
        out = []
        for row in rows:
            out += [f"<p>{esc(row.get('statement'))}</p>"]
            out += [f"<p>{label}: {esc(row[key])}</p>" for key, label in
                    (("input_model", "Inputs"), ("assumptions", "Trusted"), ("limits", "Limits")) if isinstance(row.get(key), str)]
            refs = row.get("entry_theorem_refs") or []
            if refs:
                out += ["<ul>", *(f"<li>{self._source(ref.split('#')[0])}, {esc(ref.partition('#')[2])}</li>" for ref in refs), "</ul>"]
        return out + [f'<p><a href="{up}api/v1/{kind}/{quote(self.file_id(name))}.json">The whole record (JSON)</a></p>']

    def _list(self, up: str, kind: str, names, words) -> list[str]:
        return ["<ul>", *(f"<li>{self._link(up, f'{kind}/{name}', words(name))}</li>" for name in names), "</ul>"]

    def of(self, route: str) -> str:
        """The page's words as HTML, to stand inside <noscript>."""
        up = "../" * route.count("/")
        head = self.heads.of(route)
        kind, _, identity = route.partition("/")
        if identity:
            body = {"contracts": self._contract, "components": self._component, "proofs": self._proof}[kind](up, identity)
        else:
            body = [f"<p>{esc(head['description'])}</p>"]
            if kind == "contracts":
                body += self._list(up, kind, self.facts["rattle_rules"], self._asked)
            elif kind in ("catalogue", ""):
                body += self._list(up, "components", self.facts["components"], lambda i: self.heads.components[i]["title"])
            if kind in ("coverage", ""):
                body += ["<h2>Larger computations proved in Dafny</h2>",
                         *self._list(up, "proofs", [*self.facts["proofs"], *self.facts["cores"]],
                                     lambda i: self.heads.of(f"proofs/{i}")["title"].partition(",")[0])]
        pages = " ".join(f"{self._link(up, page, words)}." for page, words in MAIN_PAGES if page != route)
        return "\n".join(['<div class="page">', f"<h1>{esc(head['title'])}</h1>", *body,
                          "<p>The drawings on this page need JavaScript. Its text is above, and "
                          f'<a href="{up}llms.txt">llms.txt</a> says where the data files are.</p>', f"<p>{pages}</p>", "</div>"])

    def write(self, text: str, route: str) -> str:
        words = self.of(route)
        before, start, rest = text.partition("<noscript>")
        _, end, after = rest.partition("</noscript>")
        if not start or not end:
            raise SystemExit("export: index.html has no <noscript> to hold the page's words")
        guide = f'  <link rel="describedby" type="text/plain" href="{"../" * route.count("/")}llms.txt">\n</head>'
        return f"{before}{start}{words}{end}{after}".replace("</head>", guide, 1)


def llms_txt(facts: dict, site: str) -> str:
    rule = facts["rattle_rules"][0]
    return f"""# Practical Formal Verification: the component explorer

> {len(facts['components'])} Python programs. They and the code they share call {len(facts['rattle_rules'])} small functions, each proved in Rattle to follow a written rule for every possible input. {len(facts['proofs']) + len(facts['cores'])} larger computations are proved in Dafny. Every page here also has its record as a JSON file.

Paths are relative to {site}

## Pages

{chr(10).join(f"- [{words}]({site}{page})" for page, words in MAIN_PAGES)}

## Data files

Each file is `{{"schema_version", "snapshot_revision", "data"}}`. All files of one publication carry the same `snapshot_revision`.

- [api/v1/index.json]({site}api/v1/index.json): what the records are, and the filters of the component list.
- [api/v1/overview.json]({site}api/v1/overview.json): every component with the names of its contracts (`components[].rattle.rule_names`), the Dafny proofs and the shared code.
- [api/v1/rattle.json]({site}api/v1/rattle.json): totals, the prover's version, the results of its checks, and the contracts in shared code.
- [api/v1/rattle/texts.json]({site}api/v1/rattle/texts.json): the source text of every contract in one file.
- `api/v1/rattle/rules/<contract>.json`: one contract: the question it answers, written for readers (`question`), the rule as recorded (`claim`), its Rattle source with file and lines (`contract_text`), the Python made from it (`generated_python`), the worked examples (`cases`) and what the proof does not cover (`outside`).
- `api/v1/components/<component>.json`: one program: what it does in one sentence (`does`), its summary, source files, contracts, checks and saved results.
- `api/v1/proofs/<proof>.json` and `api/v1/cores/<name>.json`: one Dafny computation: the statement, its inputs, what is trusted, and the exact clauses.
- [api/v1/programs.json]({site}api/v1/programs.json) and `api/v1/programs/source/<module>.json`: the source text of the programs, by module.
- [api/v1/coverage.json]({site}api/v1/coverage.json): what was proved, tested and rerun, and what was not.
- [api/v1/graph.json]({site}api/v1/graph.json): every record and every typed link between two records.

In a file name, any character of an identifier outside `A-Z a-z 0-9 _ . -` is written as `~` and its hexadecimal code: `:` is `~3a`.

Example: `curl -s {site}api/v1/rattle/rules/{rule}.json`

## How to read a claim

- "Proved in Rattle" is about one small function and its `ensures` clauses, for every combination of its inputs. The Python around the call is tested, and has no proof.
- By default Python runs a version generated from the proved source. The generator is tested, and has no proof.
- "Proved in Dafny" is about the computation named in the record, under the assumptions written beside it.
- These files are saved records. Reading one runs no prover. The repository says how to run them again: https://github.com/wcook04/practical-formal-verification
"""


def sitemap(routes: list[str], site: str, date: str) -> str:
    rows = "\n".join(f"  <url><loc>{esc(site + quote(route, safe='/'))}</loc><lastmod>{date}</lastmod></url>" for route in routes)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"{rows}\n</urlset>\n")
