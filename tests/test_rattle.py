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


@pytest.fixture(scope="module")
def evidence(decisions):
    return rattle.evidence(decisions)


def test_all_registered_components_have_live_decisions_and_outcomes(decisions):
    registry = rattle.read(ROOT / "core/organ_registry.json")["implemented_organs"]
    organs = sorted(row["organ_id"] for row in registry)
    assert all(d.runtime for d in decisions)
    assert len({d.name for d in decisions}) == len(decisions)
    for group in ("decisions", "behavior", "outcomes", "bodies", "values"):
        assert {d.organ for d in decisions if d.organ and d.details["group"] == group} == set(organs)
    bindings = rattle.read(rattle.STUDY / "bindings.json")
    wired = {d.organ: d for d in decisions if d.organ and "derivation" in d.details}
    assert wired.keys() == bindings.keys()
    assert all(d.details["connection"] and d.source.startswith("src/") for d in wired.values())
    assert decisions[-1].name == "replay_state"
    trials = trial_program(decisions, {})
    for decision in decisions:
        assert trials.count("if " + decision.name + "(") == len(decision.cases)
    assert "ensures { result ≡ 0 }" in trials


def test_anchors_and_saved_verification_match(evidence):
    rattle.check_record(rattle.read(rattle.RECORD), evidence)


@pytest.mark.parametrize("corrupt", ["claim", "extra", "drop", "mutant", "source", "scope", "binding", "predicates", "fallbacks", "invent", "values", "value_mutant", "arithmetic"])
def test_stale_or_misleading_results_fail(decisions, evidence, corrupt):
    record = rattle.read(rattle.RECORD)
    results = record["results"]
    if corrupt == "claim":
        record["decision_bindings_sha256"][decisions[0].name] = "f" * 64
    elif corrupt == "extra":
        results["whole_component_verified"] = True
    elif corrupt == "drop":
        results["python_comparisons"].pop("public_reveal_walkthrough")
    elif corrupt == "mutant":
        results["rejected_constant_returns"]["true"] -= 1
    elif corrupt == "predicates":
        results["body_parity"]["predicates"] -= 1
    elif corrupt == "fallbacks":
        results["body_parity"]["fallbacks"] = results["body_parity"]["comparisons"]
    elif corrupt == "values":
        record["value_count"] -= 1
    elif corrupt == "value_mutant":
        results["rejected_value_returns"] -= 1
    elif corrupt == "arithmetic":
        record["arithmetic_helpers"].pop()
    elif corrupt == "scope":
        record["scope_sha256"] = "0" * 64
    elif corrupt == "binding":
        record["reference_only"]["metabolism_queue_reconciliation"] = "queue_lease_expired"
    elif corrupt == "source":
        record["sources_sha256"].pop("formal/rattle/packing.rt")
    else:
        record["decision_bindings_sha256"]["unknown_component"] = "a" * 64
    with pytest.raises(ValueError):
        rattle.check_record(record, evidence)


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


def test_checked_in_backend_matches_source_and_all_cases(decisions):
    from plectis.rattle._generated import NATIVE_SHA256, RULES

    record = rattle.read(rattle.RECORD)
    assert NATIVE_SHA256 == record["results"]["library"]
    assert set(RULES) == {d.name for d in decisions}
    assert rattle.generated_code(decisions, NATIVE_SHA256) == rattle.GENERATED.read_text()
    rattle.check_runtime(decisions)


def test_dispatch_rejects_implicit_conversions():
    from plectis.rattle import decide, is_u32

    assert decide("fits_recipe_section", 2**32 - 1, 1, 2**32 - 1) is False
    for value in (None, 0.0, False, True, -1, 2**32, "0"):
        assert not is_u32(value)
        with pytest.raises(TypeError):
            decide("fits_recipe_section", 0, value, 10)
    with pytest.raises(TypeError):
        decide("replay_state", 1, *([False] * 8))
    with pytest.raises(TypeError):
        decide("fits_recipe_section", 0, 10)
    with pytest.raises(KeyError):
        decide("unregistered")


def test_untrusted_native_image_never_loads(tmp_path):
    from plectis.rattle import _load_library

    path = tmp_path / "wrong.dylib"
    path.write_bytes(b"arbitrary bytes")
    with pytest.raises(RuntimeError, match="digest mismatch"):
        _load_library(path, "0" * 64, {})


def test_report_only_callers_reject_missing_evidence(tmp_path):
    from microcosm_core.organs import (
        agent_sandbox_policy_escape_replay as sandbox,
        agentic_vulnerability_discovery_patch_proof_replay as reports,
        materials_chemistry_closed_loop_lab_safety_replay as cache,
    )

    for module, prefix in [(sandbox, "SANDBOX_POLICY"), (reports, "AGENTIC_VULN")]:
        result = module.validate_projection_protocol({})
        assert result["status"] == "blocked"
        assert result["findings"][0]["error_code"] == prefix + "_PROJECTION_PROTOCOL_DENSITY_MISSING"
    (tmp_path / cache.BUNDLE_RESULT_NAME).write_text('{"status":"pass"}')
    assert cache._fresh_lab_bundle_receipt(tmp_path, tmp_path, command="sample") is None
    incomplete = sandbox.validate_projection_protocol({
        "source_refs": ["a", "b", "c", "d"],
        "public_runtime_refs": ["runtime"],
        "source_open_body_import_refs": ["i", "j", "k"],
    })
    assert incomplete["status"] == "blocked"
    passing = {"status": "pass"}
    exported = "exported_materials_lab_safety_bundle"
    assert cache._report_status(True, passing, passing, "local", {}) == "pass"
    assert cache._report_status(True, passing, passing, exported, {}) == "blocked"
    assert cache._report_status(True, passing, passing, exported, passing) == "pass"
    assert cache._report_status(False, passing, passing, exported, passing) == "blocked"


@pytest.mark.parametrize("wrong, expected", [("fits_recipe_section", "inclusion"), ("packed_total", "bytes")])
def test_recipe_projection_requires_agreement_with_dafny(monkeypatch, wrong, expected):
    from microcosm_core.organs import provider_context_recipe_budget_policy as recipes

    original = recipes.decide

    def altered(name, *args):
        value = original(name, *args)
        if name != wrong:
            return value
        return not value if type(value) is bool else value + 1

    monkeypatch.setattr(recipes, "decide", altered)
    with pytest.raises(RuntimeError, match=expected):
        recipes._recipe_projection(
            {"byte_budget": 10, "sections": ["a"]}, sections_by_id={"a": {"text": "é"}},
            real_section_bodies={},
        )


def test_coverage_lists_partial_contracts_and_keeps_callers_isolated(decisions):
    from plectis.rattle import coverage

    by_id = coverage()
    saved = rattle.read(rattle.RECORD)
    assert by_id.keys() == saved["runtime_rules"].keys()
    for component, rules in by_id.items():
        assert rules == [d.details for d in decisions if d.organ == component]
        assert [r["name"] for r in rules if r["role"] == "runtime"] == saved["runtime_rules"][component]
        assert all(r["outside"] and r["claim"] for r in rules)
    by_id[decisions[0].organ][0]["inputs"].clear()
    assert coverage()[decisions[0].organ][0]["inputs"] == decisions[0].args

def test_behavior_inventory_binds_runners_open_work_and_shared_rules(decisions):
    from plectis.rattle import behavior, coverage

    report = behavior()
    assert report["components"].keys() == coverage().keys()
    assert rattle.SCOPE.read_bytes() == rattle.scope_bytes(decisions)
    assert report["effects"].keys() == {"json", "queue", "trace", "worker", "writes"}
    assert (rattle.STUDY / "predicates.rt").read_bytes() == rattle.predicate_file(decisions)
    assert report["shared"].keys() == {"crown", "replay"}
    assert report["values"].keys() == rattle.VALUE_HOSTS.keys()
    assert report["priority"].keys() == {"replay_state", "replay_report", "replay_producer", "replay_drift"}
    for host, rules in report["values"].items():
        assert rules and all(r["scope"] == host and r["source"] == rattle.VALUE_HOSTS[host] for r in rules)
        assert all(r["group"] == "values" and "exact" in r["postconditions"] for r in rules)
        assert all(len(r["arguments"]) == len(r["inputs"]) for r in rules)
    for group in ("shared", "effects"):
        assert all(r["group"] != "values" for h in report[group].values() for r in h["rules"])
    for item in report["components"].values():
        assert item["entry"] in item["functions"]
        assert item["flow"] and item["open"] and item["whole_component_proved"] is False
    report["components"].clear()
    assert behavior()["components"]


def test_generated_trial_exit_codes_fit_u8_for_large_suites():
    import re
    source = trial_program([], {"example": [[True, False]] * 4100})
    codes = [int(x) for x in re.findall(r"if !trial_\d+\(\) \{ return (\d+);", source)]
    assert len(codes) > 255 and min(codes) == 1 and max(codes) == 255


def test_computation_examples_need_independent_witnesses():
    args = {"left": "u32", "right": "u32"}
    examples = [[0, 0, 0], [1, 1, 2], [3, 1, 4]]
    with pytest.raises(ValueError, match="no witness for right"):
        rattle.check_cases("total", args, examples, result="u32")
    rattle.check_cases("total", args, examples + [[0, 1, 1]], result="u32")


@pytest.mark.parametrize("wrong", [
    "ensures exact { count ≤ result }",
    "ensures exact { result ≡ count + result }",
    "ensures exact { result ≡ 0 }",
    "ensures exact { result ≡ count → false }",
])
def test_bound_or_recursive_spec_cannot_replace_exact_value(wrong):
    with pytest.raises(ValueError, match="exact equation"):
        rattle.exact_computation("counted", {"count": "u32"}, wrong)


@pytest.mark.parametrize("body", [
    'return decide("sample", *observations)',
    'return decide("sample", 1)',
    'decide("sample", observations)',
    'unused = decide("sample", observations)\n    return observations',
    'if False:\n        return decide("sample", observations)',
    'decide = other\n    return decide("sample", observations)',
])
def test_computation_needs_an_observed_and_used_value(tmp_path, body):
    source = "src/microcosm_core/schemas.py"
    path = tmp_path / source
    path.parent.mkdir(parents=True)
    path.write_text(f"from plectis.rattle import decide\ndef read(observations):\n    {body}\n")
    claim = dict(organ="", scope="schema", source=source, symbol="read",
                 claim="Identity", outside="Input", cases=[[0, 0], [1, 1]])
    block = "// schema\nfn sample(count: u32) -> u32\n    ensures exact { result ≡ count }\n{\n    count\n}"
    with pytest.raises(ValueError, match="explicit observed|discarded|unused|shadowed"):
        rattle.value_rule(tmp_path, block, {"sample": claim}, {}, {})


def test_shared_arithmetic_must_be_the_declared_calculation():
    claim = dict(organ="", scope="schema", source="src/microcosm_core/schemas.py", symbol="read",
                 claim="Identity", outside="Input", cases=[[0, 0], [1, 1]], calculation="declared")
    block = "// schema\nfn sample(count: u32) -> u32\n    ensures exact { result ≡ count }\n{\n    other(count)\n}"
    with pytest.raises(ValueError, match="different arithmetic implementation"):
        rattle.value_rule(ROOT, block, {"sample": claim}, {}, {})


WITHHELD_SOURCE = ("examples/batch8_compliance_pipeline_capsule/exported_batch8_compliance_pipeline_capsule_bundle/"
                   "source_modules/system/lib/pipeline/stage_extract.py")
EXPORT_STUB = '''"""Public Plectis compatibility stub for a withheld private source module."""

PUBLIC_MICROCOSM_STUB = True
WITHHELD_PRIVATE_SOURCE_REF = 'system/lib/pipeline/stage_extract.py'


def unavailable(*_args, **_kwargs):
    raise RuntimeError("withheld")
'''


def _derivation_claim():
    import json
    claim = json.loads((rattle.STUDY / "claims.json").read_text())["batch8_compliance_pipeline_capsule"]
    assert claim["source"] == WITHHELD_SOURCE
    return claim


def _bound_derivation_digest(claim):
    """The derivation digest the generated backend binds beside this claim's source."""
    from plectis.rattle._generated import COMPONENT_RULES
    wanted = {k: claim[k] for k in ("source", "symbol", "anchor")}
    found = {row["derivation_sha256"] for rows in COMPONENT_RULES.values() for row in rows
             if row.get("derivation") == wanted}
    assert len(found) == 1
    return found.pop()


def test_withheld_export_stub_uses_the_retained_derivation_digest(monkeypatch):
    import ast
    from pathlib import Path
    claim = _derivation_claim()
    path = Path(claim["source"])
    bound = _bound_derivation_digest(claim)
    stub = {path: (EXPORT_STUB.splitlines(), ast.parse(EXPORT_STUB))}
    monkeypatch.setattr(rattle, "WITHHELD", {})
    assert rattle.hook(rattle.ROOT, claim, parsed=stub, derivation=True) == bound
    assert rattle.WITHHELD == {WITHHELD_SOURCE: claim["symbol"]}

    monkeypatch.setattr(rattle, "WITHHELD", {})
    actual = rattle.hook(rattle.ROOT, claim, derivation=True)
    checked_out = (rattle.ROOT / path).read_bytes()
    if rattle.withheld_stub(ast.parse(checked_out)):
        # A standalone export carries the stub in place of the source: the check
        # must take the retained digest and name the withheld file.
        assert actual == bound
        assert rattle.WITHHELD == {WITHHELD_SOURCE: claim["symbol"]}
        assert rattle.retained_source(WITHHELD_SOURCE) != rattle.digest(checked_out)
    else:
        # The ordinary checkout carries the source: the digest is recomputed from
        # it and equals the one the stub path would have used.
        assert actual == bound
        assert rattle.WITHHELD == {}
        assert rattle.retained_source(WITHHELD_SOURCE) == rattle.digest(checked_out)


def test_withheld_stub_is_refused_outside_a_derivation_and_without_a_retained_digest(monkeypatch):
    import ast
    from pathlib import Path
    import pytest
    claim = _derivation_claim()
    path = Path(claim["source"])
    stub = {path: (EXPORT_STUB.splitlines(), ast.parse(EXPORT_STUB))}
    monkeypatch.setattr(rattle, "WITHHELD", {})
    with pytest.raises(ValueError, match="cannot resolve"):
        rattle.hook(rattle.ROOT, claim, parsed=dict(stub))
    with pytest.raises(ValueError, match="no single retained digest"):
        rattle.hook(rattle.ROOT, {**claim, "anchor": '"no_such_rule"'}, parsed=dict(stub), derivation=True)
    ordinary = "def _pick_diverse_shards():\n    return 1\n"
    assert not rattle.withheld_stub(ast.parse(ordinary))
    assert rattle.WITHHELD == {}
