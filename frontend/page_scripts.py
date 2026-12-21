"""The script files each page of the explorer needs, named in the page itself.

A browser finds the explorer's modules by following imports: main.js, then the
page's own module, then what that imports, up to four files deep. Each step
waits for the one before. An exported page lists all of them in its head as
``modulepreload`` links, so they are fetched together.
"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

IMPORT = re.compile(r"""^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]""", re.M)
VIEW = re.compile(r"""^\s*(\w+): \(\) => import\('(\./views/[^']+)'\)""", re.M)
# The first part of an address, and the name main.js gives the page it opens.
ROUTES = {"": "map", "components": "component", "proofs": "proof"}


class Scripts:
    def __init__(self, src: Path):
        self.src = src.resolve()
        self.main = self.src / "main.js"
        self.views = {name: (self.src / path).resolve() for name, path in VIEW.findall(self.main.read_text(encoding="utf-8"))}
        self.closure = lru_cache(maxsize=None)(self._closure)

    def _imports(self, path: Path) -> list[Path]:
        found = [(path.parent / (a or b)).resolve() for a, b in IMPORT.findall(path.read_text(encoding="utf-8"))]
        for target in found:
            if not target.is_file():
                raise SystemExit(f"export: {path.name} imports {target.name}, which is not there")
        return found

    def _closure(self, entry: Path) -> tuple[Path, ...]:
        """The module and everything it imports, nearest first."""
        seen, level = {entry: None}, [entry]
        while level:
            level = [target for path in level for target in self._imports(path) if not (target in seen or seen.update({target: None}))]
        return tuple(seen)

    def view(self, route: str) -> str:
        first, _, rest = route.partition("/")
        return "contract" if first == "contracts" and rest else ROUTES.get(first, first)

    def of(self, route: str) -> list[str]:
        """Paths under the export's folder, for one route."""
        paths = dict.fromkeys([*self.closure(self.main), *self.closure(self.views[self.view(route)])])
        return ["src/" + path.relative_to(self.src).as_posix() for path in paths if path != self.main]

    def write(self, text: str, route: str) -> str:
        """The page's HTML with its scripts named before main.js."""
        up = "../" * route.count("/")
        links = "\n".join(f'  <link rel="modulepreload" href="{up}{path}">' for path in self.of(route))
        text, old = re.subn(r'  <link rel="modulepreload"[^>]*>\n', "", text)
        text, placed = re.subn(r'(?=  <script type="module" )', lambda _: links + "\n", text, count=1)
        if placed != 1:
            raise SystemExit("export: index.html has no module script to put the page's scripts before")
        return text
