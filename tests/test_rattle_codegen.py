"""The portable emitter accepts only the typed Rattle decision subset."""

from pathlib import Path
import runpy
from types import SimpleNamespace

import pytest


ROOT = Path(__file__).resolve().parents[1]
render = runpy.run_path(str(ROOT / "scripts/check/rattle_codegen.py"))["render"]


def decision(name, body, args=None, result="bool"):
    args = args if args is not None else {"flag": "bool"}
    signature = ", ".join(f"{arg}: {kind}" for arg, kind in args.items())
    value = "true" if result == "bool" else "0"
    code = f"fn {name}({signature}) -> {result}\n    ensures {{ result ≡ {value} }}\n{body}"
    return SimpleNamespace(name=name, args=args, code=code)


def emitted_rules(tmp_path, *decisions):
    generated = tmp_path / "generated.py"
    generated.write_text(render(list(decisions)), encoding="utf-8")
    return runpy.run_path(str(generated))["RULES"]


def test_nested_branches_precedence_and_typed_signatures(tmp_path):
    check = decision("check_range", """{
    if enabled {
        if left < right { return true; }
    } else {
        if left != right { return false; }
    }
    !enabled == override || enabled && left <= right
}""", {"enabled": "bool", "left": "u32", "right": "u32", "override": "bool"})
    signature, function = emitted_rules(tmp_path, check)["check_range"]
    assert signature == "buub"
    assert function(True, 0, 1, False) is True
    assert function(False, 0, 1, True) is False
    assert function(False, 1, 1, True) is True
    assert function(True, 2, 1, True) is False
    assert function(True, 1, 1, True) is True


def test_u32_result_and_checked_arithmetic(tmp_path):
    state = decision("replay_state", """{
    if !accepted || !valid { return 9; }
    if size > 0 { return size - 1; }
    0
}""", {"accepted": "bool", "valid": "bool", "size": "u32"}, "u32")
    state.code = "// Normalized evidence precedence.\n" + state.code.replace(
        "    ensures { result ≡ 0 }",
        "    ensures exact {\n        result ≡ cond accepted size 9\n    }\n"
        "    ensures bounded { result ≤ 4294967295 }",
    )
    addition = decision("add_one", "{ size + 1 }", {"size": "u32"}, "u32")
    rules = emitted_rules(tmp_path, state, addition)
    signature, function = rules["replay_state"]
    assert signature == "bbu"
    assert type(function(True, True, 0)) is int
    assert function(True, True, 0) == 0
    assert function(True, True, 2**32 - 1) == 2**32 - 2
    assert function(False, True, 2**32 - 1) == 9
    with pytest.raises(OverflowError, match="u32 arithmetic"):
        rules["add_one"][1](2**32 - 1)


@pytest.mark.parametrize(("body", "error"), [
    ("{ helper(flag) }", "unknown parameter"),
    ("{ if flag { true } false }", "explicit return"),
    ("{ flag } extra", "unexpected tokens"),
    ("{ flag; }", "expected }"),
    ("{ flag && 3 }", "requires two bool"),
    ("{ 0 < 1 < 2 }", "chained comparison"),
    ("{ 4294967296 == 0 }", "unsupported literal"),
    ("{ flag // remark\n }", "unsupported token"),
])
def test_rejects_unsupported_bodies(body, error):
    with pytest.raises(ValueError, match=error):
        render([decision("subject", body)])


def test_declarations_are_bound_to_decision_metadata():
    rule = decision("subject", "{ flag }")
    rule.args = {"flag": "u32"}
    with pytest.raises(ValueError, match="does not match decision"):
        render([rule])
    with pytest.raises(ValueError, match="reserved name"):
        render([decision("class", "{ flag }")])


def test_output_order_is_stable_and_duplicate_names_are_rejected():
    first = decision("first", "{ flag }")
    second = decision("second", "{ !flag }")
    assert render([first, second]) == render([second, first])
    with pytest.raises(ValueError, match="duplicate function name"):
        render([first, first])


def test_calls_are_checked_against_the_callee_signature(tmp_path):
    positive = decision("positive", "{ n > 0 }", {"n": "u32"})
    step = decision("step", "{ if positive(size) { return size; } 0 }", {"size": "u32"}, "u32")
    rules = emitted_rules(tmp_path, positive, step)
    assert rules["step"][1](8) == 8
    assert rules["step"][1](0) == 0
    with pytest.raises(ValueError, match="expected u32 expression"):
        render([positive, decision("wrong", "{ positive(flag) }")])


def test_checked_multiplication_unsigned_quotient_and_remainder(tmp_path):
    def numeric(name, expression):
        return decision(name, "{ " + expression + " }", {"n": "u32"}, "u32")

    rules = emitted_rules(
        tmp_path,
        numeric("precedence", "1 + n * 3 / 2 % 7"),
        numeric("divide", "4294967295 / n"),
        numeric("remainder", "4294967295 % n"),
    )
    for n in (0, 1, 3, 4, 15, 1431655765):
        assert rules["precedence"][1](n) == 1 + n * 3 // 2 % 7
    with pytest.raises(OverflowError, match="u32 arithmetic"):
        rules["precedence"][1](1431655766)
    assert rules["divide"][1](4) == 1073741823
    assert rules["remainder"][1](4) == 3
    for name in ("divide", "remainder"):
        with pytest.raises(ZeroDivisionError):
            rules[name][1](0)


def test_shared_arithmetic_is_private_but_usable(tmp_path):
    helper = decision("halve", "{ n / 2 }", {"n": "u32"}, "u32")
    user = decision("half_size", "{ halve(n) }", {"n": "u32"}, "u32")
    path = tmp_path / "generated.py"
    path.write_text(render([user], arithmetic=[helper]), encoding="utf-8")
    rules = runpy.run_path(str(path))["RULES"]
    assert list(rules) == ["half_size"]
    assert rules["half_size"][1](5) == 2
