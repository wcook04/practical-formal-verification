from __future__ import annotations

from itertools import product
import json
import math

import pytest

from microcosm_core import schemas


@pytest.mark.parametrize(
    ("source", "duplicate"),
    [
        ('{"a":1,"a":2}', "a"),
        ('{"a":1,"b":2,"a":3}', "a"),
        ('{"a":1,"b":2,"c":3,"a":4}', "a"),
        ('{"a":0,"b":1,"c":2,"d":3,"b":4,"a":5}', "b"),
        ('{"x":0,"x":{"y":1,"y":2}}', "y"),
        (r'{"nested":[{"😀":1,"\ud83d\ude00":2}]}', "😀"),
        (r'{"outer":{"":null,"":false}}', ""),
        (r'{"before":{"a":0,"\u0061":1},"later":{"x":1,"x":2}}', "a"),
        (r'{"\ud800":1,"\uD800":2}', "\ud800"),
    ],
)
def test_repeated_pair_preserves_object_order_and_nested_diagnostics(source, duplicate):
    with pytest.raises(schemas.DuplicateJsonKeyError) as failure:
        schemas.loads_json_strict(source, "fixture")
    assert str(failure.value) == f"fixture: duplicate JSON key {duplicate!r}"


def test_repeated_pair_matches_reference_across_small_key_sequences():
    keys = ("a", "b", "")
    for size in range(7):
        for sequence in product(keys, repeat=size):
            parts = [f"{json.dumps(key)}:{index}" for index, key in enumerate(sequence)]
            source = "{" + ",".join(parts) + "}"
            expected = {}
            for index, key in enumerate(sequence):
                if key in expected:
                    with pytest.raises(schemas.DuplicateJsonKeyError) as failure:
                        schemas.loads_json_strict(source)
                    assert str(failure.value) == f"<memory>: duplicate JSON key {key!r}"
                    break
                expected[key] = index
            else:
                assert list(schemas.loads_json_strict(source).items()) == list(expected.items())


def test_unique_objects_keep_values_and_do_not_invoke_duplicate_index(monkeypatch):
    def unexpected_decision(name, *facts):
        pytest.fail(f"unique objects do not need {name} {facts}")

    monkeypatch.setattr(schemas, "decide", unexpected_decision)
    source = r'{"z":1,"a":[{"k":null},{"k":false},{}],"é":2,"e\u0301":3,"nan":NaN}'
    decoded = schemas.loads_json_strict(source)
    assert list(decoded) == ["z", "a", "é", "e\u0301", "nan"]
    assert decoded["a"] == [{"k": None}, {"k": False}, {}]
    assert math.isnan(decoded.pop("nan"))
    expected = json.loads(source)
    expected.pop("nan")
    assert decoded == expected


def test_incomplete_object_keeps_parser_error_ahead_of_duplicate_detection():
    with pytest.raises(schemas.StrictJsonError, match="fixture: invalid JSON") as failure:
        schemas.loads_json_strict('{"a":1,"a":2,"b":}', "fixture")
    assert type(failure.value) is schemas.StrictJsonError
    assert isinstance(failure.value.__cause__, json.JSONDecodeError)


def test_unbounded_positions_use_python_integer_order(monkeypatch):
    monkeypatch.setattr(schemas, "is_u32", lambda value: False)

    def unexpected_decision(name, *facts):
        pytest.fail(f"out-of-domain positions sent to {name} {facts}")

    monkeypatch.setattr(schemas, "decide", unexpected_decision)
    with pytest.raises(schemas.DuplicateJsonKeyError, match="duplicate JSON key 'b'"):
        schemas.loads_json_strict('{"a":0,"b":1,"c":2,"d":3,"b":4,"a":5}')


def test_repeated_pair_result_selects_the_reported_key(monkeypatch):
    decide = schemas.decide

    def skip_first_batch(name, start, first, second, third):
        assert name == "json_first_repeated_pair"
        if start == 1:
            return 0
        return decide(name, start, first, second, third)

    monkeypatch.setattr(schemas, "decide", skip_first_batch)
    with pytest.raises(schemas.DuplicateJsonKeyError, match="duplicate JSON key 'b'"):
        schemas.loads_json_strict('{"a":0,"b":1,"a":2,"b":3}')


@pytest.mark.parametrize("wrong", [0, 1, -2, 20, True])
def test_duplicate_cannot_pass_on_inconsistent_diagnostic(monkeypatch, wrong):
    monkeypatch.setattr(schemas, "decide", lambda *args: wrong)
    with pytest.raises(schemas.DuplicateJsonKeyError, match="invalid pair index"):
        schemas.loads_json_strict('{"same":1,"same":2}')
