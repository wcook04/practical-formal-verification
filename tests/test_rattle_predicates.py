"""Exercise the installed raw-input adapters without invoking the component runners."""
from __future__ import annotations

import ast
from importlib import import_module
import inspect
import json
from pathlib import Path
import sys

import pytest

import plectis.rattle as rattle
from plectis.rattle._generated import BODY_PLANS
from plectis.rattle._projection import project

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/check"))
from rattle_bodies import lower
from check_rattle import predicate_cases


def test_registered_wrappers_reach_their_compiled_function_on_both_outcomes(monkeypatch):
    original = rattle.decide
    results = {}

    def record(name, *args):
        value = original(name, *args)
        results.setdefault(name, set()).add(value)
        return value

    monkeypatch.setattr(rattle, "decide", record)
    packets = json.loads((ROOT / "formal/rattle/bodies.json").read_bytes())
    seen = set()
    for component, rules in rattle.coverage().items():
        for rule in rules:
            if rule["group"] != "bodies":
                continue
            owner = rule["owner"]
            module, symbol = owner.rsplit(".", 1)
            function = getattr(import_module(module), symbol)
            assert inspect.signature(function) == inspect.signature(function.__wrapped__)
            assert BODY_PLANS[owner][0] == rule["name"]
            for row in predicate_cases(ROOT, component, packets[component][symbol]["cases"]):
                args, expected = row[:-1], row[-1]
                assert function.__wrapped__(*args) is expected, owner
                assert function(*args) is expected, owner
                assert function(**dict(zip(rule["parameters"], args, strict=True))) is expected, owner
            assert results[rule["name"]] == {True, False}, owner
            seen.add(owner)
    assert seen == BODY_PLANS.keys()


def test_projection_separates_identity_type_truth_spelling_and_magnitude():
    plan = (((0, None, "tag"),), {"ø": 13})
    examples = [
        (None, 0), (False, 1), (0, 2), (-0.0, 3), ("", 4), ([], 5), ({}, 6),
        (True, 7), (-1, 8), (float("nan"), 9), ([None], 10), ({"a": False}, 11),
        ("o", 12), ("ø", 13),
    ]
    for value, tag in examples:
        assert project(plan, (value,), rattle.decide) == (tag,)
    assert rattle.decide("project_json_value", False, 4, 100, 19) == 0
    assert rattle.decide("project_json_value", True, 4, 100, 19) == 19
    numeric = (((0, None, "number"),), {})
    for value, rank in [(-2**100, 0), (False, 1), (True, 2), (2**32 - 3, 2**32 - 2),
                        (2**32 - 2, 2**32 - 1), (2**100, 2**32 - 1)]:
        assert project(numeric, (value,), rattle.decide) == (rank,)
    assert project(numeric, (1.0,), rattle.decide) is None
    fields = (((0, "s", "length"), (0, "missing", "tag")), {})
    assert project(fields, ({"s": "é🌧"},), rattle.decide) == (2, 0)


def test_fallback_preserves_short_circuit_errors_and_argument_binding(monkeypatch):
    class Untrusted(dict):
        def get(self, key):
            raise RuntimeError("observed get")

    @rattle.verified
    def probe(x, y):
        return bool(x) and bool(y.get("key"))

    plan = (((0, None, "tag"), (1, "key", "tag")), {})
    owner = probe.__module__ + "." + probe.__qualname__
    with pytest.raises(KeyError):
        probe(False, {})
    monkeypatch.setitem(BODY_PLANS, owner, ("unregistered", plan))
    assert probe(False, Untrusted()) is False
    with pytest.raises(RuntimeError, match="observed get"):
        probe(True, Untrusted())
    with pytest.raises(TypeError):
        probe(False)
    with pytest.raises(TypeError):
        probe(True, {}, x=False)
    with pytest.raises(KeyError, match="unregistered"):
        probe(True, {"key": True})

    class Key:
        def __hash__(self):
            return hash("key")

        def __eq__(self, other):
            raise AssertionError("unexpected speculative lookup")

    assert probe(False, {Key(): True}) is False


@pytest.mark.parametrize("definition", [
    "def f(x): return x",
    "def f(x): return x.attr",
    "def f(x): return x.get('a', True) is True",
    "def f(x): return bool(x.get('a').get('b'))",
    "def f(x): return bool(x.pop('a'))",
    "def f(x): return x < 4294967294",
    "def f(x): return len(x) > -1",
    "def f(x): return x is 0",
    "def f(x): return x == True",
    "def f(x): return custom(x)",
    "def f(x): x.clear(); return bool(x)",
    "def f(x, bool): return bool(x)",
    "def f(x, y): return bool(x)",
    "def f(x=True): return bool(x)",
    "async def f(x): return bool(x)",
])
def test_lowering_refuses_unsupported_or_ambiguous_bodies(definition):
    with pytest.raises(ValueError):
        lower(ast.parse("@verified\n" + definition).body[0], "sample")


def test_negative_examples_require_an_identified_local_fixture(tmp_path):
    path = tmp_path / "fixtures/first_wave/test/input"
    path.mkdir(parents=True)
    ref = {"negative_fixture": "sample", "select": ["items", 0], "field": "flag", "expected": False}
    with pytest.raises(ValueError, match="negative case reference"):
        predicate_cases(tmp_path, "test", [{**ref, "negative_fixture": "../sample"}])
    file = path / "sample.json"
    file.write_text(json.dumps({"expected_negative_case_id": "wrong"}))
    with pytest.raises(ValueError, match="identity"):
        predicate_cases(tmp_path, "test", [ref])
    file.write_text(json.dumps({"expected_negative_case_id": "sample", "items": [{"flag": False}]}))
    assert predicate_cases(tmp_path, "test", [ref]) == [[{"flag": False}, False]]
    with pytest.raises(ValueError, match="selector"):
        predicate_cases(tmp_path, "test", [{**ref, "select": ["items", -1]}])
