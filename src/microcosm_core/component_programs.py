"""Read-only views of the Python source files that call the proved rules.

The index records each file's path, SHA-256 and number of lines, never its
text. ``load_sources`` reads the files once, when a server starts, from the
installed code beside this package. A file whose bytes differ from the recorded
SHA-256, or that holds a credential or a home directory path, is not served.
Nothing here imports or runs a source file.
"""
from __future__ import annotations

import ast
import base64
import hashlib
import io
from pathlib import Path
import re
import threading
import tokenize

MAX_FILES = 160
MAX_FILE_BYTES = 1024 * 1024
MAX_PROOF_BYTES = 128 * 1024
MAX_LINES = 20_000
MAX_COLUMN = 119
COMMENT_FLAG = 128
CODE_ROOT = Path(__file__).resolve().parents[1]
GENERATED = "src/plectis/rattle/_generated.py"
REASONS = ("not_loaded", "missing", "sha256_differs", "text_not_public")
MODULE = re.compile(r"[a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*){0,7}\Z")
_PATH = re.compile(r"src/[a-z_][a-z0-9_]*(?:/[a-z_][a-z0-9_]*){0,7}\.py\Z")
_DAFNY = re.compile(r"formal/(?:components/)?[a-z][a-z0-9_]*/[A-Za-z][A-Za-z0-9_]*\.dfy\Z")
_SHA = re.compile(r"[0-9a-f]{64}\Z")
_HOME = re.compile(r"(?<![\w/])/(?:Users|home)/(?!example(?![A-Za-z0-9._-]))[A-Za-z0-9._-]+")
_CREDENTIAL = re.compile(r"sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{40,}"
                         r"|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/]{16}")
# SHA-256 of the invented key that one component's redaction example uses.
_INVENTED = frozenset({"82be8a4d9cdebab78235e6d0618fdea34065fcb6f498073283ff4ec7376e551a"})


def _require(ok, message):
    if not ok:
        raise ValueError("invalid program files: " + message)


def module_name(path):
    return path.removeprefix("src/").removesuffix(".py").replace("/", ".")


def layout(index):
    """Name each component's and the shared code's files, contract calls and proved computations.

    A component's files are its runner, each file its contracts name, and the
    file of its proved computation. Everything here is already in the index.
    """
    section = index["rattle"]
    organs = {row["organ_id"]: row["runner_source_ref"] for row in index["nodes"]["organ"]}
    computations = {identity: [] for identity in organs}
    for contract in index["nodes"]["subclaim"]:
        proof_id = "proof::dafny::" + contract["contract_id"].split("::")[-1]
        for binding in contract["component_bindings"]:
            path, _, name = binding["runtime_refs"][0].partition("#")
            computations[binding["organ_id"]].append((path, name, proof_id))
    programs = {}
    for identity in sorted(organs):
        rules = section["components"][identity]["rules"]
        uses = sorted((row["source"], row["line"], row["name"]) for row in rules)
        found = sorted(computations[identity])
        others = {path for path, *_ in [*uses, *found]} - {organs[identity]}
        programs[identity] = {"files": [organs[identity], *sorted(others)], "uses": uses, "computations": found}
    uses = sorted((row["source"], row["line"], row["name"]) for host in section["shared"] for row in host["rules"])
    found = []
    for core in index.get("explorer", {}).get("cores", []):
        path, _, name = core["public_caller_refs"][0].partition("#")
        found.append((path, name, core["proof_id"]))
    shared = {"files": sorted({path for path, *_ in [*uses, *found]}), "uses": uses, "computations": sorted(found)}
    return programs, shared


def paths(index):
    programs, shared = layout(index)
    return sorted({path for item in [*programs.values(), shared] for path in item["files"]})


def validate_program_files(index):
    """Check the recorded paths, hashes and line counts against the rest of the index; no I/O."""
    files = index["rattle"].get("program_files")
    if files is None:  # An index saved before contract 1.10.0.
        return
    _require(type(files) is dict and 0 < len(files) <= MAX_FILES, "file count")
    # A curated index can omit the workflow cores and still record their files.
    complete = bool(index.get("explorer", {}).get("cores"))
    _require(set(paths(index)) == set(files) if complete else set(paths(index)) <= set(files), "file coverage")
    recorded = {row["artifact_id"]: row.get("sha256") for row in index["nodes"]["artifact"]}
    for path, row in files.items():
        _require(type(path) is str and bool(_PATH.fullmatch(path)), "path")
        _require(type(row) is dict and set(row) == {"sha256", "lines"}, "fields: " + path)
        _require(type(row["sha256"]) is str and bool(_SHA.fullmatch(row["sha256"])), "hash: " + path)
        _require(type(row["lines"]) is int and 0 < row["lines"] <= MAX_LINES, "line count: " + path)
        _require(recorded.get(path) in (None, row["sha256"]), "hash differs from the artifact record: " + path)
    programs, shared = layout(index)
    for item in [*programs.values(), shared]:
        _require(all(1 <= line <= files[path]["lines"] for path, line, _ in item["uses"]), "call line")


def public_source(text):
    """Whether a source text holds no credential and no path to a person's home directory."""
    return not _HOME.search(text) and all(
        hashlib.sha256(match.group().encode()).hexdigest() in _INVENTED for match in _CREDENTIAL.finditer(text))


def proof_files(index):
    """Name the Dafny source files of each component proof and workflow computation, with their recorded SHA-256."""
    proofs = {}
    for row in index["nodes"]["proof"]:
        ref = row["entry_theorem_refs"][0].partition("#")[0]
        proofs[row["proof_id"]] = [(ref, row["current_binding"]["source_sha256"])]
    cores = {}
    for row in index.get("explorer", {}).get("cores", []):
        base = row["metadata_ref"].rpartition("/")[0] + "/"
        cores[row["core_id"]] = [(base + name, digest) for name, digest in row["current_binding"]["source_sha256"].items()]
    return proofs, cores


def _read_text(path, digest, limit):
    """Return (text, None), or (None, the reason the text is not served)."""
    try:
        data = b"" if path.is_symlink() or not path.is_file() else path.read_bytes()
    except OSError:
        data = b""
    if not data:
        return None, "missing"
    if len(data) > limit or hashlib.sha256(data).hexdigest() != digest:
        return None, "sha256_differs"
    text = data.decode("utf-8")
    return (text, None) if public_source(text) else (None, "text_not_public")


def load_proof_sources(files, root):
    """Read the named Dafny files once; ``root`` None states that they were not read."""
    rows = []
    for ref, digest in files:
        if not _DAFNY.fullmatch(ref):
            raise ValueError("invalid Dafny source reference")
        text, reason = (None, "not_loaded") if root is None else _read_text(Path(root) / ref, digest, MAX_PROOF_BYTES)
        rows.append({"ref": ref, "sha256": digest, "lines": None if text is None else len(text.splitlines()),
                     "availability": "unavailable" if text is None else "available", "reason": reason, "text": text})
    return rows


def load_sources(index, root=CODE_ROOT):
    """Read each recorded file once; return {path: (text or None, reason or None)}."""
    section = index.get("rattle", {})
    wanted = {path: row["sha256"] for path, row in section.get("program_files", {}).items()}
    if wanted:
        wanted[GENERATED] = section["source_sha256"][GENERATED]
    result = {}
    for path, digest in wanted.items():
        target = Path(root) / path.removeprefix("src/")
        result[path] = _read_text(target, digest, MAX_FILE_BYTES * (4 if path == GENERATED else 1))
    return result


def shape(text):
    """Two bytes per line: first column and end column, with a flag for a comment or docstring line."""
    comments, code = set(), set()
    statement_start = True
    for token in tokenize.generate_tokens(io.StringIO(text).readline):
        if token.type in (tokenize.NEWLINE, tokenize.INDENT, tokenize.DEDENT):
            statement_start = True
            continue
        if token.type in (tokenize.NL, tokenize.ENDMARKER):
            continue
        lines = range(token.start[0], token.end[0] + 1)
        if token.type == tokenize.COMMENT:
            comments.update(lines)
            continue
        documentation = statement_start and token.type == tokenize.STRING and token.string.lstrip("rRuU")[:3] in ('"""', "'''")
        (comments if documentation else code).update(lines)
        statement_start = False
    packed = bytearray()
    for number, line in enumerate(text.splitlines(), 1):
        body = line.strip()
        if not body:
            packed += b"\0\0"
            continue
        start = len(line) - len(line.lstrip())
        flag = COMMENT_FLAG if number in comments and number not in code else 0
        packed += bytes((min(start, MAX_COLUMN), min(start + len(body), MAX_COLUMN) + flag))
    return base64.b64encode(bytes(packed)).decode("ascii")


def _definition_line(text, name):
    match = re.search(rf"(?m)^[ \t]*(?:async[ \t]+)?def[ \t]+{re.escape(name)}\b", text) if text else None
    return text.count("\n", 0, match.start()) + 1 if match else None


class Programs:
    """The views of one validated index and the source texts read for it."""

    def __init__(self, index, sources=None):
        section = index["rattle"]
        self._files = section["program_files"]
        self._sources = sources or {}
        self._programs, self._shared = layout(index)
        # The inventory qualifies the name of a nested function, so a def is matched by its line.
        self._functions = {identity: {row["line"] for row in item["functions"]}
                           for identity, item in section["components"].items()}
        self._runners = {item["files"][0]: identity for identity, item in self._programs.items()}
        self._by_module = {module_name(path): path for path in self._files}
        self._generated_sha256 = section["source_sha256"][GENERATED]
        self._generated = self._generated_functions()
        self._outline, self._lock = None, threading.Lock()

    def _text(self, path):
        return self._sources.get(path, (None, "not_loaded"))

    def _record(self, path):
        return {"module": module_name(path), "path": path, **self._files[path]}

    def component_files(self, identity):
        return [self._record(path) for path in self._programs[identity]["files"]]

    def outline(self):
        """The first view's data; the line shapes take seconds, so the first request computes them."""
        with self._lock:
            if self._outline is None:
                self._outline = self._build_outline()
            return self._outline

    def _build_outline(self):
        order = sorted(self._files)
        position = {path: number for number, path in enumerate(order)}
        rows = []
        for path in order:
            text, reason = self._text(path)
            rows.append({**self._record(path), "shape": None if text is None else shape(text), "reason": reason})

        def view(item):
            return {"files": [position[path] for path in item["files"]],
                    "uses": [[position[path], line, name] for path, line, name in item["uses"]],
                    "computations": [[position[path], _definition_line(self._text(path)[0], name), proof_id]
                                     for path, name, proof_id in item["computations"]]}

        return {"files": rows,
                "programs": [{"component_id": identity, **view(item)} for identity, item in self._programs.items()],
                "shared": view(self._shared)}

    def has(self, module):
        return module in self._by_module

    def source(self, module):
        """One file's exact text and its function definitions, or the reason it is not served."""
        path = self._by_module[module]
        text, reason = self._text(path)
        inventory = self._functions.get(self._runners.get(path), set())
        functions = [] if text is None else sorted(
            [node.lineno, node.end_lineno, node.name, node.lineno in inventory]
            for node in ast.walk(ast.parse(text)) if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)))
        return {**self._record(path), "availability": "unavailable" if text is None else "available",
                "reason": reason, "text": text, "functions": functions}

    def _generated_functions(self):
        text, _ = self._text(GENERATED)
        if text is None:
            return {}
        lines = text.splitlines(keepends=True)
        starts = [number for number, line in enumerate(lines) if line[:1] not in (" ", "\n", ")", "#")]
        result = {}
        for number, following in zip(starts, [*starts[1:], len(lines)], strict=True):
            match = re.match(r"def ([a-z_][a-z0-9_]*)\(", lines[number])
            if match:
                body = "".join(lines[number:following]).rstrip("\n") + "\n"
                result[match.group(1)] = {"line_start": number + 1, "line_end": number + body.count("\n"),
                                          "text": body, "sha256": hashlib.sha256(body.encode()).hexdigest()}
        return result

    def generated(self, name):
        """The generated Python function that the portable implementation runs for one contract."""
        _, reason = self._text(GENERATED)
        found = self._generated.get(name)
        return {"availability": "available" if found else "unavailable", "reason": reason,
                "source": GENERATED, "source_sha256": self._generated_sha256,
                **(found or {"line_start": None, "line_end": None, "text": None, "sha256": None})}
