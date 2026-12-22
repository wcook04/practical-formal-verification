"""What a link to one page of the explorer shows when somebody shares it.

A messenger or a search engine reads the page's file and runs no script, so
every exported page carries its own title, description and picture. The words
come from the exported records under ``api/v1/``: the question a contract
answers and its claim, what a program does, a proof's statement.
"""

from __future__ import annotations

import html
import json
import re
import struct
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

SITE_NAME = "Practical Formal Verification"
SITE_URL = "https://wcook04.github.io/practical-formal-verification/explorer/"
DESCRIPTION_LIMIT = 220

# Pages with an address of their own: title, description, picture.
PAGES = {
    "": ("88 Python programs, drawn line by line",
         "828 of their 180,643 lines use a small function proved in Rattle to follow its written rule for every "
         "input. Those lines are lit, and every rule is drawn beneath.", "map"),
    "guide": ("How 88 Python programs use 877 proved functions",
              "Follow one AI agent’s report through a Python program and a function that is proved to follow a written rule, then see a one-word mistake that nine worked examples don’t show.", "guide"),
    "break": ("Change one symbol and see where the answer is wrong",
              "Some changes pass every worked example. The picture then shows the inputs where the changed function is wrong, out of every input there is.",
              "break"),
    "catalogue": ("88 Python programs and the proved functions they call",
                  "Each program drawn from its first line to its last, with the lines that call proved functions and "
                  "the pictures of their rules.", "catalogue"),
    "contracts": ("877 contracts, each proved for every possible input",
                  "A contract is a small function and one or more rules about what it must return. All 877, one "
                  "picture each.", "contracts"),
    "coverage": ("No Python function body is itself proved. 615 of 2,978 call a function that is.",
                 "What was proved, tested, rerun or trusted without proof in each of the 88 programs.", "coverage"),
    "graph": ("Linked records", "Follow one program, proof or saved result to everything recorded about it.", "map"),
}
# The four computations of the system's own work, named as in src/evidence.js.
CORE_NAMES = {"replay_admission": "Replay checker", "repair": "Repair planner",
              "compatibility": "Compatibility check", "views": "Public views"}


def humanise(identity: str) -> str:
    """``mcp_authority`` as ``MCP authority``."""
    words = identity.replace("-", "_").split("_")
    text = " ".join(words)
    return re.sub(r"^mcp\b", "MCP", text[:1].upper() + text[1:], flags=re.I)


def shorten(text: str, limit: int = DESCRIPTION_LIMIT) -> str:
    """Whole sentences while they fit; a first sentence that is too long ends at a word."""
    text = " ".join(str(text or "").split())
    if len(text) <= limit:
        return text
    kept = ""
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        joined = f"{kept} {sentence}".strip()
        if len(joined) > limit:
            break
        kept = joined
    return kept or text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


class Heads:
    def __init__(self, out: Path, file_id, site_url: str = SITE_URL):
        self.out, self.file_id, self.site_url = out, file_id, site_url.rstrip("/") + "/"
        self._record = lru_cache(maxsize=8)(self._read_record)
        self.components = {row["organ_id"]: row for row in self._data("api/v1/components.json")["items"]}
        texts = self.out / "api/v1/rattle/texts.json"
        rows = self._data("api/v1/rattle/texts.json")["contracts"] if texts.is_file() else {}
        self.questions = {name: row["question"] for name, row in rows.items() if row.get("question")}

    def _data(self, path: str) -> dict:
        return json.loads((self.out / path).read_text(encoding="utf-8"))["data"]

    def _read_record(self, kind: str, identity: str) -> dict:
        return self._data(f"api/v1/{kind}/{self.file_id(identity)}.json")

    def _picture(self, family: str, own: str | None = None) -> str | None:
        for path in ([f"share/{own}.png"] if own else []) + [f"assets/share/{family}.png", "assets/share/map.png"]:
            if (self.out / path).is_file():
                return path
        return None

    def _size(self, picture: str) -> tuple[int, int]:
        """The picture's own width and height, from the first bytes of the PNG file."""
        with (self.out / picture).open("rb") as file:
            start = file.read(24)
        if start[:8] != b"\x89PNG\r\n\x1a\n" or len(start) < 24:
            raise SystemExit(f"export: {picture} is not a PNG picture")
        return struct.unpack(">II", start[16:24])

    def of(self, route: str) -> dict:
        """{title, description, picture} for one route."""
        kind, _, identity = route.partition("/")
        if not identity:
            title, description, family = PAGES[route]
            return {"title": title, "description": description, "picture": self._picture(family)}
        if kind == "contracts":
            rule = self._record("rattle/rules", identity)
            asked, lead = rule.get("question"), ""
            if asked:
                lead = f"{identity} answers this, and is proved to follow its rule for every input. "
            return {"title": asked or f"{humanise(identity)}, proved for every input",
                    "description": lead + shorten(rule["claim"], DESCRIPTION_LIMIT - len(lead)),
                    "picture": self._picture("contracts", f"contracts/{identity}")}
        if kind == "components":
            row = self.components[identity]
            count = (self._record("components", identity).get("rattle") or {}).get("contracts")
            tail = f" It calls {count} function{'s' * (count != 1)} proved in Rattle." if count else ""
            return {"title": row["title"], "description": shorten(row.get("does") or row["summary"], DESCRIPTION_LIMIT - len(tail)) + tail,
                    "picture": self._picture("catalogue", f"components/{identity}")}
        if kind == "proofs":
            short = identity.split("::")[-1]
            core = (self.out / f"api/v1/cores/{self.file_id(short)}.json").is_file()
            record = self._record("cores", short) if core else self._record("proofs", identity)
            statement = record.get("statement") or " ".join(row["statement"] for row in record.get("modeled_contracts", [])[:1])
            return {"title": f"{CORE_NAMES.get(short, humanise(short))}, proved in Dafny", "description": shorten(statement),
                    "picture": self._picture("proof")}
        raise KeyError(route)

    def write(self, text: str, route: str) -> str:
        """The page's HTML with its own title, description, address and picture."""
        head = self.of(route)
        attr = lambda value: html.escape(value, quote=True)  # noqa: E731
        address = self.site_url + quote(route, safe="/")
        tags = [f'<link rel="canonical" href="{attr(address)}">', '<meta property="og:type" content="website">',
                f'<meta property="og:site_name" content="{SITE_NAME}">', f'<meta property="og:url" content="{attr(address)}">',
                f'<meta property="og:title" content="{attr(head["title"])}">',
                f'<meta property="og:description" content="{attr(head["description"])}">']
        if head["picture"]:
            width, height = self._size(head["picture"])
            tags += [f'<meta property="og:image" content="{attr(self.site_url + quote(head["picture"], safe="/"))}">',
                     f'<meta property="og:image:width" content="{width}">', f'<meta property="og:image:height" content="{height}">',
                     '<meta name="twitter:card" content="summary_large_image">']
        title = f"{head['title']} · {SITE_NAME}"
        text, titles = re.subn(r"<title>.*?</title>", lambda m: f"<title>{html.escape(title)}</title>", text, count=1)
        text, words = re.subn(r'<meta name="description" content="[^"]*">',
                              lambda m: f'<meta name="description" content="{attr(head["description"])}">\n  ' + "\n  ".join(tags),
                              text, count=1)
        if titles != 1 or words != 1:
            raise SystemExit("export: index.html has no title or description to replace")
        return text
