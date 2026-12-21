from __future__ import annotations

import ast
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/check"))
from rattle_exercise import exercise, original


def _function(source: str) -> ast.FunctionDef:
    return next(item for item in ast.parse(source).body if isinstance(item, ast.FunctionDef))


def test_original_ignores_module_decorator_and_annotation_code() -> None:
    source = """
import nonexistent_dependency
raise AssertionError("module body executed")

@nonexistent_decorator()
def pick(row: nonexistent_annotation()) -> nonexistent_annotation():
    "An inert docstring."
    return (
        type(row) is dict
        and row.get("enabled") is True
        and row.get("mode") in ("base", "live")
        and row.get("review") not in ["hold", "reject"]
        and isinstance(row.get("count"), int)
        and row.get("count") >= 2
        and len(row.get("items")) != 0
    )
"""
    pick = original(_function(source))
    accepted = {"enabled": True, "mode": "live", "count": 3, "items": [1]}
    assert pick(accepted) is True
    assert pick({**accepted, "enabled": 1}) is False
    assert pick({**accepted, "review": "reject"}) is False
    assert pick([]) is False


@pytest.mark.parametrize(
    "body",
    [
        'return bool(row.__class__)',
        'return bool(__import__("os"))',
        'return bool(row.pop("flag"))',
        'return bool(row.get("flag", False))',
        'return bool(row.get("flag").get("nested"))',
        'return row.get("level") in {"high"}',
        'return 0 <= row.get("value") < 3',
        'import os\n    return bool(row)',
    ],
)
def test_original_rejects_unsupported_expressions(body: str) -> None:
    with pytest.raises(ValueError, match="unsupported return expression"):
        original(_function(f"def rejected(row):\n    {body}"))


def test_exercise_compares_results_and_exception_fallback() -> None:
    node = _function(
        'def gate(row):\n    return bool(row.get("enabled")) and row.get("rank") >= 3'
    )
    seen = []

    def checked(row):
        seen.append(row)
        if not bool(row.get("enabled")):
            return False
        return row.get("rank") >= 3

    result = exercise(
        node,
        [[{"enabled": True, "rank": 3}, True], [{"enabled": False}, False]],
        checked,
    )
    assert result["comparisons"] == len(seen)
    assert result["comparisons"] > 50
    assert result["exceptions"] > 0
    assert result["mismatches"] == 0
    assert {"enabled": True, "rank": 2} in seen
    assert {"enabled": True, "rank": 4} in seen
    assert {"enabled": False, "rank": None} in seen


def test_exercise_detects_eager_field_use() -> None:
    node = _function(
        'def gate(row):\n    return bool(row.get("enabled")) and row.get("rank") >= 3'
    )

    def eager(row):
        rank_ok = row.get("rank") >= 3
        return bool(row.get("enabled")) and rank_ok

    with pytest.raises(AssertionError, match="generated returned"):
        exercise(node, [[{"enabled": True, "rank": 3}, True]], eager)


def test_exercise_detects_bool_identity_disagreement() -> None:
    node = _function('def gate(row):\n    return isinstance(row, dict) and row.get("flag") is True')

    def weakened(row):
        return isinstance(row, dict) and row.get("flag") == 1

    with pytest.raises(AssertionError, match="generated returned"):
        exercise(node, [[{"flag": True}, True], [{"flag": False}, False]], weakened)


def test_exercise_checks_declared_values_and_argument_mutation() -> None:
    node = _function("def gate(row):\n    return bool(row)")

    def mutate(row):
        row["nested"][0] = True
        return bool(row)

    inputs = {"nested": [1]}
    with pytest.raises(AssertionError, match="generated mutated arguments"):
        exercise(node, [[inputs, True]], mutate)
    assert type(inputs["nested"][0]) is int
    with pytest.raises(AssertionError, match="incorrect declared result"):
        exercise(node, [[inputs, False]], bool)
    with pytest.raises(ValueError, match="JSON argument"):
        exercise(node, [[inputs, 1]], bool)
