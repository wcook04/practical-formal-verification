"""Regression checks for evidence binding. No compiler is needed here."""
from __future__ import annotations

from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/check"))
import check_rattle as rattle
from rattle_toolchain import check_rejections, check_tools, trial_program


@pytest.fixture(scope="module")
def decisions():
    return rattle.inventory()


def test_all_registered_components_have_one_decision(decisions):
    registry = rattle.read(ROOT / "core/organ_registry.json")["implemented_organs"]
    assert sorted(row["organ_id"] for row in registry) == [d.organ for d in decisions]
    assert len(set(d.name for d in decisions)) == len(registry)
    trials = trial_program(decisions, {})
    for decision in decisions:
        assert trials.count("if " + decision.name + "(") == len(decision.cases)
    assert "ensures { result ≡ 0 }" in trials


def test_anchors_and_saved_verification_match(decisions):
    rattle.check_record(rattle.read(rattle.RECORD), rattle.evidence(decisions))


@pytest.mark.parametrize("corrupt", ["claim", "extra", "drop", "mutant", "source", "invent"])
def test_stale_or_misleading_results_fail(decisions, corrupt):
    record = rattle.read(rattle.RECORD)
    results = record["results"]
    if corrupt == "claim":
        record["decision_bindings_sha256"][decisions[0].organ] = "f" * 64
    elif corrupt == "extra":
        results["whole_component_verified"] = True
    elif corrupt == "drop":
        results["python_comparisons"].pop("public_reveal_walkthrough")
    elif corrupt == "mutant":
        results["rejected_constant_returns"]["true"] -= 1
    elif corrupt == "source":
        record["sources_sha256"].pop("formal/rattle/packing.rt")
    else:
        record["decision_bindings_sha256"]["unknown_component"] = "a" * 64
    with pytest.raises(ValueError):
        rattle.check_record(record, rattle.evidence(decisions))


def test_hook_pins_implementation_and_rejects_other_functions(tmp_path):
    path = tmp_path / "src/example.py"
    path.parent.mkdir()
    path.write_text("def yes(x):\n    return x > 3\n\ndef no():\n    return False\n")
    claim = {"source": "src/example.py", "symbol": "yes", "anchor": "return x"}
    original = rattle.hook(tmp_path, claim)
    path.write_text(path.read_text().replace("3", "4"))
    assert rattle.hook(tmp_path, claim) != original
    with pytest.raises(ValueError, match="anchor"):
        rattle.hook(tmp_path, {**claim, "anchor": "return False"})
    with pytest.raises(ValueError, match="path"):
        rattle.hook(tmp_path, {**claim, "source": "src/../src/example.py"})


def test_duplicate_ids_and_keys_are_rejected(tmp_path):
    with pytest.raises(ValueError):
        rattle.index([{"organ_id": "x"}] * 2)
    path = tmp_path / "duplicate.json"
    path.write_text('{"x": true, "x": false}')
    with pytest.raises(ValueError, match="duplicate"):
        rattle.read(path)


@pytest.mark.parametrize("bad", [
    [[True, 0, True], [False, 1, False]],  # two inputs changed
    [[True, 0, True], [True, 0, False]],
    [[1, 0, True]], [[True, False, True]], [[True, 2**32, True]],
    [[True, -1, False]], [[True, 1]], [],
])
def test_cases_need_strict_types_and_a_witness_per_argument(bad):
    with pytest.raises(ValueError):
        rattle.check_cases("example", {"active": "bool", "count": "u32"}, bad)


def test_rejection_requires_one_concrete_failed_return_per_rule():
    diagnostic = ("error: " + chr(96) + "rule" + chr(96) + " has goals that its tactic doesn't prove\n"
                  "    goal returns, line 4\nThe hypotheses hold, and the goal fails\n")
    check_rejections(1, diagnostic, {"rule"})
    for code, log in [(0, diagnostic), (-9, diagnostic), (1, "syntax error"),
                      (1, diagnostic * 2), (1, diagnostic.replace("returns", "overflow")),
                      (1, diagnostic.replace("rule", "other")), (1, diagnostic + "error: parse")]:
        with pytest.raises(ValueError):
            check_rejections(code, log, {"rule"})


def test_toolchain_check_refuses_unpinned_binary(tmp_path):
    (tmp_path / "build").mkdir()
    (tmp_path / "build/rattle").write_bytes(b"unrecognized compiler")
    with pytest.raises(ValueError, match="hash mismatch"):
        check_tools(tmp_path)
