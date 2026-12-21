from __future__ import annotations

import math
import operator

import pytest

import plectis.rattle as rattle
from plectis.rattle._generated import BODY_PLANS
from plectis.rattle._projection import project, verified


MAX_RANK = 2**32 - 1
MAX_LITERAL = MAX_RANK - 2
NUMERIC_OPERATIONS = [
    (operator.lt, "number_floor"),
    (operator.ge, "number_floor"),
    (operator.le, "number_ceil"),
    (operator.gt, "number_ceil"),
    (operator.eq, "number_exact"),
    (operator.ne, "number_exact"),
]


@pytest.mark.parametrize(("compare", "operation"), NUMERIC_OPERATIONS)
@pytest.mark.parametrize("threshold", [0, 1, 2, 17, 401, 2**31, MAX_LITERAL])
def test_numeric_ranks_match_python_at_boundaries(compare, operation, threshold) -> None:
    values = [
        -math.inf, -10**100, -1.5, -1, -0.0, False, 0, 0.0, True, 1, 1.0,
        1.1, 2.5, MAX_LITERAL + 0.5, MAX_RANK, 10**100, math.inf,
        threshold, float(threshold), threshold + 0.5,
        math.nextafter(float(threshold), -math.inf),
        math.nextafter(float(threshold), math.inf),
    ]
    plan = (((0, None, operation),), {})
    for value in values:
        result = project(plan, (value,), rattle.decide)
        assert result is not None, value
        (rank,) = result
        assert compare(rank, threshold + 1) is compare(value, threshold), (value, threshold)


@pytest.mark.parametrize(
    ("value", "rank"),
    [
        (-1, 0),
        (False, 1),
        (True, 2),
        (MAX_RANK, MAX_RANK),
        (-math.inf, None),
        (-0.0, None),
        (1.0, None),
        (math.inf, None),
        (math.nan, None),
    ],
)
def test_legacy_numeric_projection_accepts_only_int_and_bool(value, rank) -> None:
    result = project((((0, None, "number"),), {}), (value,), rattle.decide)
    assert result == ((rank,) if rank is not None else None)


@pytest.mark.parametrize(("value", "tag"), [(True, 7), (1, 8), (1.0, 9)])
def test_numeric_projection_preserves_exact_type_tags(value, tag) -> None:
    plan = (((0, "value", "tag"), (0, "value", "number_exact")), {})
    assert project(plan, ({"value": value},), rattle.decide) == (tag, 2)


def test_fractional_float_reaches_the_checked_predicate_and_nan_uses_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class ReversedComparison(float):
        def __gt__(self, other):
            return False

    @verified
    def above_zero(value):
        return value > 0

    original = above_zero.__wrapped__
    owner = original.__module__ + "." + original.__qualname__
    rule_name = "verify_projection_test_above_zero"
    monkeypatch.setitem(BODY_PLANS, owner, (rule_name, (((0, None, "number_ceil"),), {})))
    decision = rattle.decide
    calls = []
    force_zero_rank = False

    def observe(rule, *facts):
        calls.append((rule, facts))
        if rule == rule_name:
            return facts[0] > 1
        if rule == "project_float_rank" and force_zero_rank:
            return 0
        return decision(rule, *facts)

    monkeypatch.setattr(rattle, "decide", observe)
    assert above_zero(math.nextafter(0.0, math.inf)) is True
    assert calls == [
        ("project_float_rank", (False, 0, True, True, False)),
        (rule_name, (2,)),
    ]

    calls.clear()
    assert above_zero(math.nan) is False
    assert above_zero(ReversedComparison(4.0)) is False
    with pytest.raises(TypeError):
        above_zero("4")
    assert not calls

    force_zero_rank = True
    assert above_zero(0.5) is False
    assert calls[-1] == (rule_name, (0,))
