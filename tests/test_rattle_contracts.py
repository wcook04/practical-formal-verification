from __future__ import annotations

import ast
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/check"))
from rattle_contracts import specification


def _node(expression: str, parameters: str = "row") -> ast.FunctionDef:
    return ast.parse(f"@verified\ndef predicate({parameters}):\n    return {expression}\n").body[0]


def test_contract_translates_nested_source_and_distinguishes_projection_operations() -> None:
    node = _node(
        'isinstance(row, dict) and (row.get("ready") is True or not row.get("shadow")) '
        'and type(ranks) is list and len(ranks) > 0 and row.get("rank") <= 4 '
        'and row.get("lane") not in ["hold", ""]',
        parameters="row: dict, ranks: list",
    )
    columns = [
        [0, None, "tag"],
        [0, "ready", "tag"],
        [0, "shadow", "tag"],
        [1, None, "tag"],
        [1, None, "length"],
        [0, "rank", "number_ceil"],
        [0, "lane", "tag"],
    ]
    assert specification(node, [columns, {"hold": 13}]) == (
        "(((eqb v0 6) || (eqb v0 11))"
        " && ((eqb v1 7) || (not (leb 7 v2)))"
        " && ((eqb v3 5) || (eqb v3 10))"
        " && (ltb 0 v4) && (leb v5 5)"
        " && (not ((eqb v6 13) || (eqb v6 4))))"
    )


def test_contract_maps_reordered_columns_and_exact_literal_spellings() -> None:
    node = _node('row.get("") != "α" or row.get("side") in ("β", "")')
    columns = [(0, "side", "tag"), (0, "", "tag")]
    assert specification(node, (columns, {"α": 13, "β": 14})) == (
        "((not (eqb v1 13)) || ((eqb v0 14) || (eqb v0 4)))"
    )


def test_contract_distinguishes_python_type_membership_and_identity() -> None:
    node = _node(
        "(isinstance(rank, int) and type(rank) is not int) or rank is False or rank is not None",
        parameters="rank",
    )
    assert specification(node, ([(0, None, "tag")], {})) == (
        "((((eqb v0 1) || (eqb v0 2) || (eqb v0 7) || (eqb v0 8))"
        " && (not ((eqb v0 2) || (eqb v0 8)))) || (eqb v0 1) || (not (eqb v0 0)))"
    )
    assert specification(_node("type(row) is str"), ([(0, None, "tag")], {})) == (
        "((eqb v0 4) || (leb 12 v0))"
    )


@pytest.mark.parametrize(
    ("operation", "expected"),
    [
        ("==", "(eqb v0 3)"),
        ("!=", "(not (eqb v0 3))"),
        ("<", "(ltb v0 3)"),
        ("<=", "(leb v0 3)"),
        (">", "(ltb 3 v0)"),
        (">=", "(leb 3 v0)"),
    ],
)
def test_numeric_comparisons_use_the_integer_rank_offset(operation: str, expected: str) -> None:
    node = _node(f"row {operation} 2")
    style = {"<": "floor", ">=": "floor", "<=": "ceil", ">": "ceil"}.get(operation, "exact")
    assert specification(node, ([(0, None, "number_" + style)], {})) == expected
    for other in {"ceil", "floor", "exact"} - {style}:
        with pytest.raises(ValueError, match="missing projection column"):
            specification(node, ([(0, None, "number_" + other)], {}))
    node = _node(f"len(row) {operation} 3")
    assert specification(node, ([(0, None, "length")], {})) == expected


@pytest.mark.parametrize(
    "columns",
    [
        [(0, "other", "tag")],
        [(0, "kind", "number")],
        [(0, "kind", "tag"), (0, "extra", "tag")],
        [(0, "kind", "tag"), [0, "kind", "tag"]],
        [(0, True, "tag")],
        [(False, "kind", "tag")],
        [(-1, "kind", "tag")],
        [(1, "kind", "tag")],
        [(0, "kind", "truth")],
        [(0, "kind")],
    ],
)
def test_contract_rejects_invalid_projection_columns(columns: list) -> None:
    with pytest.raises(ValueError, match="column"):
        specification(_node('row.get("kind") == "good"'), (columns, {"good": 13}))


@pytest.mark.parametrize(
    "spellings",
    [
        {},
        {"α": 4, "β": 14},
        {"α": 12, "β": 14},
        {"α": 13, "β": 13},
        {"α": 14, "β": 13},
        {"α": 13, "β": 14, "unused": 15},
        {"α": 13, "β": 14, "": 15},
        {"α": 13, "β": True},
        {"α": 13, "β": 2**32},
    ],
)
def test_contract_rejects_invalid_literal_interning(spellings: dict) -> None:
    with pytest.raises(ValueError, match="spelling"):
        specification(_node('row in ("α", "β")'), ([(0, None, "tag")], spellings))


@pytest.mark.parametrize(
    "expression",
    [
        "row",
        "row is 0",
        "0 <= row < 3",
        "row == True",
        "row >= -1",
        "row >= 4294967294",
        "row in ()",
        'row in {"test"}',
        'bool(row.copy())',
        'bool(row.get("key", None))',
        "bool(row.get(0))",
        "bool(row.value)",
        "type(row) is tuple",
        "isinstance(row, (str, list))",
        "callback(row)",
    ],
)
def test_contract_rejects_syntax_outside_the_checked_subset(expression: str) -> None:
    with pytest.raises(ValueError):
        specification(_node(expression), ([(0, None, "tag")], {}))


def test_contract_rejects_an_unused_parameter_and_nonpredicate_body() -> None:
    with pytest.raises(ValueError, match="unused predicate parameter"):
        specification(_node("bool(row)", "row, extra"), ([(0, None, "tag")], {}))

    node = ast.parse("@verified\ndef predicate(row):\n    import os\n    return bool(row)\n").body[0]
    with pytest.raises(ValueError, match="one Boolean return expression"):
        specification(node, ([(0, None, "tag")], {}))
