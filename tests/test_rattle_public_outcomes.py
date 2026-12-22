from importlib import import_module
import json
from pathlib import Path
import shutil

import pytest

from microcosm_core.organs import (
    bridge_phase_continuity_runtime as bridge,
    concurrency_mission_control as concurrency,
    doctrine_fact_claim_audit as fact_audit,
    finance_forecast_evaluation_spine as forecast,
    executable_doctrine_grammar as doctrine,
    formal_math_premise_retrieval as premise,
    lean_proof_search_lab_runtime as lean_lab,
)


ROOT = Path(__file__).resolve().parents[1]


def _fixture(organ, wave="first_wave"):
    return ROOT / "fixtures" / wave / organ / "input"


def _bundle(organ, name):
    return ROOT / "examples" / organ / name


def _observe(monkeypatch, module, rule, *, force_reject=False):
    decide = module.decide
    observations = []

    def observe(name, *facts):
        observed = decide(name, *facts)
        if name != rule:
            return observed
        observations.append(observed)
        return False if force_reject else observed

    monkeypatch.setattr(module, "decide", observe)
    return observations


def _edited_bundle(tmp_path, source):
    public = tmp_path / "microcosm-substrate"
    shutil.copytree(ROOT / "core", public / "core")
    dest = public / source.relative_to(ROOT)
    shutil.copytree(source, dest)
    return dest


def _edit_json(path, edit):
    payload = json.loads(path.read_text(encoding="utf-8"))
    edit(payload)
    path.write_text(json.dumps(payload), encoding="utf-8")


def _disallowed_command(*args, **kwargs):
    pytest.fail("the standalone contract must not start an external tool")


@pytest.mark.parametrize(
    ("organ_name", "bundle_name", "runner_name", "rule", "finding_code"),
    [
        pytest.param(
            "certificate_kernel_execution_lab",
            "exported_certificate_kernel_execution_lab_bundle",
            "run_certificate_bundle",
            "certificate_lab_outcome",
            "CERTIFICATE_KERNEL_SOURCE_MODULE_SHA256_MISMATCH",
            id="certificate-kernel",
        ),
        pytest.param(
            "cognitive_operator_registry",
            "exported_cognitive_operator_registry_bundle",
            "run_registry_bundle",
            "operator_registry_outcome",
            "COGOP_SOURCE_MODULE_DIGEST_MISMATCH",
            id="operator-registry",
        ),
        pytest.param(
            "cold_reader_route_map",
            "exported_cold_reader_route_map_bundle",
            "run_route_map_bundle",
            "cold_route_map_outcome",
            "COLD_ROUTE_SOURCE_MODULE_DIGEST_MISMATCH",
            id="cold-reader-route-map",
        ),
        pytest.param(
            "durable_agent_work_landing_replay",
            "exported_work_landing_replay_bundle",
            "run_work_landing_bundle",
            "landing_replay_outcome",
            "WORK_LANDING_SOURCE_MODULE_DIGEST_MISMATCH",
            id="work-landing",
        ),
        pytest.param(
            "formal_math_readiness_gate",
            "exported_formal_math_readiness_bundle",
            "run_readiness_bundle",
            "accept_formal_readiness_report",
            "FORMAL_READINESS_SOURCE_MODULE_DIGEST_MISMATCH",
            id="formal-readiness",
        ),
        pytest.param(
            "formal_evidence_cell_anchor_resolver",
            "exported_evidence_cell_anchor_bundle",
            "run_anchor_bundle",
            "accept_evidence_anchor_result",
            "EVIDENCE_CELL_THEOREM_CORRECTNESS_OVERCLAIM",
            id="evidence-anchor",
        ),
        pytest.param(
            "formal_math_lean_proof_witness",
            "exported_lean_proof_witness_bundle",
            "run_witness_bundle",
            "accept_lean_witness_result",
            "LEAN_WITNESS_SOURCE_MODULE_DIGEST_MISMATCH",
            id="lean-standalone-witness",
        ),
        pytest.param(
            "formal_math_premise_retrieval",
            "exported_premise_retrieval_bundle",
            "run_retrieval_bundle",
            "accept_premise_retrieval_result",
            "FORMAL_RETRIEVAL_SOURCE_MODULE_DIGEST_MISMATCH",
            id="premise-retrieval",
        ),
        pytest.param(
            "formal_math_verifier_trace_repair_loop",
            "exported_verifier_trace_repair_bundle",
            "run_loop_bundle",
            "accept_verifier_repair_result",
            "VERIFIER_TRACE_SOURCE_MODULE_DIGEST_MISMATCH",
            id="verifier-trace-repair",
        ),
    ],
)
def test_exported_bundle_outcome_controls_public_receipt(
    tmp_path, monkeypatch, organ_name, bundle_name, runner_name, rule, finding_code
):
    module = import_module(f"microcosm_core.organs.{organ_name}")
    source = _bundle(organ_name, bundle_name)
    run = getattr(module, runner_name)
    if organ_name in {"formal_math_lean_proof_witness", "certificate_kernel_execution_lab"}:
        monkeypatch.setattr(module, "_run_command", _disallowed_command)

    with monkeypatch.context() as ctx:
        observations = _observe(ctx, module, rule)
        original = run(source, tmp_path / "original", command="pytest")
    assert observations == [True]
    assert original["status"] == "pass"
    assert not original.get("missing_negative_cases")

    with monkeypatch.context() as ctx:
        observations = _observe(ctx, module, rule, force_reject=True)
        disagreed = run(source, tmp_path / "disagreed", command="pytest")
    assert observations == [True]
    assert disagreed["status"] == "blocked"
    assert disagreed["error_codes"] == original["error_codes"]

    changed = _edited_bundle(tmp_path, source)
    if organ_name == "formal_evidence_cell_anchor_resolver":
        _edit_json(
            changed / "paper_claims.json",
            lambda data: data["claims"][0].update(claims_theorem_correctness=True),
        )
    elif organ_name == "formal_math_premise_retrieval":
        _edit_json(
            changed / "premise_index.json",
            lambda data: data["premises"][0].update(statement_excerpt="Changed public text."),
        )
    else:
        _edit_json(
            changed / "source_module_manifest.json",
            lambda data: data["modules"][0].update(sha256="0" * 64, target_sha256="0" * 64),
        )
    observations = _observe(monkeypatch, module, rule)
    rejected = run(changed, tmp_path / "rejected", command="pytest")

    assert observations == [False]
    assert rejected["status"] == "blocked"
    assert finding_code in rejected["error_codes"]


@pytest.mark.parametrize(
    ("organ_name", "rule"),
    [
        ("derived_fact_provider_runtime", "fact_provider_fixture_outcome"),
        ("egress_self_compliance_audit", "egress_replay_inventory_passes"),
        ("generated_projection_drift_runtime", "accept_projection_replay_suite"),
    ],
    ids=["derived-fact", "egress-text-audit", "projection-drift"],
)
def test_fixture_suite_requires_negative_coverage(tmp_path, monkeypatch, organ_name, rule):
    module = import_module(f"microcosm_core.organs.{organ_name}")
    source = _fixture(organ_name)
    original = module.build_result(source)
    assert original["status"] == "pass"
    assert original["observed_negative_case_count"] == len(original["expected_negative_cases"])

    changed = tmp_path / "missing-case"
    shutil.copytree(source, changed)
    negative = next(
        path for path in sorted(changed.glob("*.json"))
        if json.loads(path.read_text(encoding="utf-8")).get("case_type") == "negative"
    )
    negative.unlink()
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, module, rule)
        rejected = module.build_result(changed)
    assert observations == [False]
    assert rejected["status"] == "fail"
    assert rejected["observed_negative_case_count"] == original["observed_negative_case_count"] - 1

    observations = _observe(monkeypatch, module, rule, force_reject=True)
    disagreed = module.build_result(source)
    assert observations == [True]
    assert disagreed["status"] == "fail"
    assert disagreed["cases"] == original["cases"]


def test_lean_lab_standalone_bundle_outcome_does_not_execute_tools(tmp_path, monkeypatch):
    source = _bundle(lean_lab.ORGAN_ID, "exported_lean_proof_search_lab_runtime_bundle")
    run = lean_lab.run_lean_proof_search_lab_runtime_bundle
    original = run(source, tmp_path / "original")
    assert original["status"] == "pass"
    assert original["lean_executed"] is original["verification_performed"] is False

    changed = tmp_path / "missing-readme"
    shutil.copytree(source, changed)
    (changed / "docs/README.md").unlink()
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, lean_lab, "accept_lean_standalone_bundle")
        rejected = run(changed, tmp_path / "rejected")
    assert observations == [False]
    assert rejected["status"] == "fail"
    assert rejected["missing_required_files"] == ["docs/README.md"]

    observations = _observe(monkeypatch, lean_lab, "accept_lean_standalone_bundle", force_reject=True)
    disagreed = run(source, tmp_path / "disagreed")
    assert observations == [True]
    assert disagreed["status"] == "fail"
    assert disagreed["missing_required_files"] == []
    assert disagreed["lean_executed"] is disagreed["verification_performed"] is False


def test_public_standards_outcome_tracks_valid_module_evidence(tmp_path, monkeypatch):
    source = _bundle(doctrine.ORGAN_ID, "exported_standards_bundle")
    run = doctrine.validate_standards_bundle
    original = run(source, tmp_path / "original")
    assert original["status"] == "pass"

    changed = _edited_bundle(tmp_path, source)
    for module in (changed / "paper_modules").glob("*.md"):
        module.unlink()
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, doctrine, "accept_public_standards_bundle")
        rejected = run(changed, tmp_path / "rejected")
    assert observations == [False]
    assert rejected["status"] == "blocked"

    observations = _observe(monkeypatch, doctrine, "accept_public_standards_bundle", force_reject=True)
    disagreed = run(source, tmp_path / "disagreed")
    assert observations == [True]
    assert disagreed["status"] == "blocked"
    assert disagreed["findings"] == original["findings"]


def test_premise_receipt_reuse_requires_unchanged_freshness(tmp_path, monkeypatch):
    bundle = _edited_bundle(tmp_path, _bundle(premise.ORGAN_ID, "exported_premise_retrieval_bundle"))
    output = tmp_path / "receipts"

    def run():
        return premise.run_retrieval_bundle(
            bundle, output, command="pytest", reuse_fresh_receipt=True
        )

    original = run()
    assert original["status"] == "pass"
    assert original["receipt_reused"] is False

    with monkeypatch.context() as ctx:
        observations = _observe(ctx, premise, "reuse_premise_retrieval_receipt")
        cached = run()
    assert observations == [True]
    assert cached["receipt_reused"] is True

    with monkeypatch.context() as ctx:
        observations = _observe(ctx, premise, "reuse_premise_retrieval_receipt", force_reject=True)
        rebuilt = run()
    assert observations == [True]
    assert rebuilt["status"] == "pass"
    assert rebuilt["receipt_reused"] is False
    assert rebuilt["retrievals"] == original["retrievals"]

    # Only the public bundle identifier changes. A valid result remains possible,
    # but the prior receipt can no longer stand for the new input.
    _edit_json(bundle / "bundle_manifest.json", lambda data: data.update(bundle_id="updated-fixture"))
    observations = _observe(monkeypatch, premise, "reuse_premise_retrieval_receipt")
    stale = run()
    assert observations == [False]
    assert stale["status"] == "pass"
    assert stale["receipt_reused"] is False
    assert stale["freshness_digest"] != original["freshness_digest"]


def test_bridge_outcome_uses_public_synthetic_transport(tmp_path, monkeypatch):
    source = _fixture(bridge.ORGAN_ID, wave="second_wave")
    rule = "bridge_fixture_outcome"
    original = bridge.run(source, tmp_path / "original", command="pytest")
    assert original["status"] == "pass"
    assert original["authority_ceiling"]["live_bridge_transport_authorized"] is False

    changed = tmp_path / "incomplete-continuation"
    shutil.copytree(source, changed)
    _edit_json(
        changed / bridge.INPUT_NAME,
        lambda data: data["synthetic_observe_apply_session"]["grouped_runtime_status_packet"].update(
            can_continue=False
        ),
    )
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, bridge, rule)
        rejected = bridge.run(changed, tmp_path / "rejected", command="pytest")
    assert observations == [False]
    assert rejected["status"] == "blocked"
    assert any(
        row["error_code"] == "BRIDGE_CONTINUITY_CONTINUE_STATUS_MISSING"
        for row in rejected["findings"]
    )

    observations = _observe(monkeypatch, bridge, rule, force_reject=True)
    disagreed = bridge.run(source, tmp_path / "disagreed", command="pytest")
    assert observations == [True]
    assert disagreed["status"] == "blocked"
    assert disagreed["error_codes"] == original["error_codes"]


def test_finance_preflight_outcome_keeps_standalone_authority_boundary(tmp_path, monkeypatch):
    source = _bundle(forecast.ORGAN_ID, "exported_finance_eval_bundle")
    run = forecast.run_finance_forecast_bundle
    rule = "admit_forecast_evaluation"
    monkeypatch.setattr(forecast, "_run_stats_subprocess", _disallowed_command)
    original = run(source, tmp_path / "original", command="pytest")
    assert original["status"] == "pass"
    assert original["exercise"]["investment_advice_authorized"] is False

    changed = _edited_bundle(tmp_path, source)
    _edit_json(
        changed / "finance_boundary_policy.json",
        lambda data: data.update(investment_advice_authorized=True),
    )
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, forecast, rule)
        rejected = run(changed, tmp_path / "rejected", command="pytest")
    assert observations and not any(observations)
    assert rejected["status"] == "blocked"
    assert "FINANCE_NO_ADVICE_OVERCLAIM" in rejected["error_codes"]

    observations = _observe(monkeypatch, forecast, rule, force_reject=True)
    disagreed = run(source, tmp_path / "disagreed", command="pytest")
    assert any(observations)
    assert disagreed["status"] == "blocked"
    assert disagreed["exercise"]["external_witness"]["skipped"] is True


def test_concurrency_outcome_enforces_failure_matrix(tmp_path, monkeypatch):
    source = _bundle(concurrency.ORGAN_ID, "exported_concurrency_mission_control_bundle")
    run = concurrency.run_concurrency_mission_control_bundle
    rule = "concurrency_engine_composition_outcome"
    original = run(source, tmp_path / "original", command="pytest")
    assert original["status"] == "pass"
    assert all(engine["status"] == "pass" for engine in original["exercise"]["engines"])

    changed = _edited_bundle(tmp_path, source)
    _edit_json(
        changed / concurrency.EXERCISE_MANIFEST_NAME,
        lambda data: data["expected_counts"].update(minimum_block_count=1_000_000),
    )
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, concurrency, rule)
        rejected = run(changed, tmp_path / "rejected", command="pytest")
    assert observations == [False]
    assert rejected["status"] == "blocked"
    assert any(
        engine["engine_id"] == "failure_matrix_gate" and engine["status"] == "blocked"
        for engine in rejected["exercise"]["engines"]
    )

    observations = _observe(monkeypatch, concurrency, rule, force_reject=True)
    disagreed = run(source, tmp_path / "disagreed", command="pytest")
    assert observations == [True]
    assert disagreed["status"] == "blocked"
    assert disagreed["exercise"]["engines"] == original["exercise"]["engines"]


def test_doctrine_fact_count_outcome_checks_actual_records(tmp_path, monkeypatch):
    source = _bundle(fact_audit.ORGAN_ID, "exported_doctrine_fact_claim_audit_bundle")
    run = fact_audit.run_doctrine_fact_bundle
    rule = "doctrine_fact_exercise_outcome"
    original = run(source, tmp_path / "original", command="pytest")
    assert original["status"] == "pass"

    changed = _edited_bundle(tmp_path, source)
    _edit_json(
        changed / "fact_assertions.json",
        lambda data: data.update(expected_fact_count=data["expected_fact_count"] + 1),
    )
    with monkeypatch.context() as ctx:
        observations = _observe(ctx, fact_audit, rule)
        rejected = run(changed, tmp_path / "rejected", command="pytest")
    assert observations and not any(observations)
    assert rejected["status"] == "blocked"
    assert rejected["exercise"]["fact_count"] == original["exercise"]["fact_count"]

    observations = _observe(monkeypatch, fact_audit, rule, force_reject=True)
    disagreed = run(source, tmp_path / "disagreed", command="pytest")
    assert any(observations)
    assert disagreed["status"] == "blocked"
    assert disagreed["exercise"]["fact_count"] == original["exercise"]["fact_count"]
