"""Verified helpers require stable module-level name bindings."""

import ast
from collections import defaultdict
import json
from pathlib import Path
import sys

import pytest


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/check"))
from rattle_bindings import validate_bindings


IMPORT = "from plectis.rattle import decide, verified\n"
HELPER = "@verified\ndef allowed(row):\n    return bool(row.get('name'))\n"


def test_ordinary_locals_and_read_only_globals_do_not_replace_bindings():
    extra = """
def unrelated(bool):
    def allowed():
        return bool
    verified = allowed
    return [verified() for len in ()]

def observer():
    global allowed
    return allowed

class LocalNames:
    bool = object()
    def verified(self):
        return self.bool

comprehension = [bool for bool in ()]
"""
    validate_bindings(ast.parse(IMPORT + HELPER + extra), {"allowed"})


@pytest.mark.parametrize(
    ("extra", "name"),
    [
        ("bool = lambda value: False", "bool"),
        ("import another as len", "len"),
        ("from elsewhere import verified as verified", "verified"),
        ("verified = other_decorator", "verified"),
        ("def allowed(row):\n    return False", "allowed"),
        ("del allowed", "allowed"),
        ("__builtins__ = {}", "__builtins__"),
        ("if flag:\n    dict = tuple", "dict"),
        ("for str, unrelated in rows:\n    pass", "str"),
        ("with scope() as type:\n    pass", "type"),
        ("try:\n    f()\nexcept Exception as verified:\n    pass", "verified"),
        ("match value:\n    case {'name': allowed}:\n        pass", "allowed"),
        ("result = [(allowed := row) for row in rows]", "allowed"),
        ("result = lambda value=(verified := other): value", "verified"),
        ("def f():\n    global allowed\n    allowed = other", "allowed"),
        ("def f():\n    global verified\n    del verified", "verified"),
        ("def f():\n    global bool\n    return [(bool := value) for value in rows]", "bool"),
        ("class Outer:\n    global verified\n    import substitute as verified", "verified"),
        ("from elsewhere import *", "star import"),
    ],
)
def test_competing_module_bindings_are_rejected(extra, name):
    with pytest.raises(ValueError, match=name):
        validate_bindings(ast.parse(IMPORT + HELPER + extra), {"allowed"})


@pytest.mark.parametrize(
    "source",
    [
        HELPER + IMPORT,
        "if ready:\n    from plectis.rattle import verified\n" + HELPER,
        "from elsewhere import verified\n" + HELPER,
        IMPORT + "if ready:\n    @verified\n    def allowed(row):\n        return True\n",
        IMPORT + "def outer():\n    @verified\n    def allowed(row):\n        return True\n",
        IMPORT + "@verified()\ndef allowed(row):\n    return True\n",
        IMPORT + "@verified\nasync def allowed(row):\n    return True\n",
        IMPORT + HELPER + IMPORT,
        IMPORT + HELPER + HELPER,
        IMPORT + HELPER.replace("def allowed", "def untracked"),
    ],
)
def test_helpers_require_their_exact_module_definition_and_import(source):
    with pytest.raises(ValueError, match="verified"):
        validate_bindings(ast.parse(source), {"allowed"})


def test_production_verified_bindings():
    claims = json.loads((ROOT / "formal/rattle/bodies.json").read_text(encoding="utf-8"))
    by_source = defaultdict(set)
    for helpers in claims.values():
        for name, claim in helpers.items():
            by_source[claim["source"]].add(name)
    for relpath, helpers in by_source.items():
        path = ROOT / relpath
        validate_bindings(ast.parse(path.read_text(encoding="utf-8"), filename=str(path)), helpers)
