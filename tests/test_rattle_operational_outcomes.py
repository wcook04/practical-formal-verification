"""Exercise checked outcome decisions through public fixture entry points."""

from __future__ import annotations

from dataclasses import dataclass
from importlib import import_module
import json
from pathlib import Path
import shutil

import pytest


ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Report:
    organ: str
    runner: str
    rule: str
    evidence: str
    bundle: str | None = None
    rejection: str = "blocked"
    host: str | None = None
    remove_evidence: bool = False

    def input_path(self) -> Path:
        if self.bundle == "fixture":
            return ROOT / "fixtures" / "first_wave" / self.organ / "input"
        return ROOT / "examples" / self.organ / f"exported_{self.bundle or self.organ}_bundle"


REPORTS = (
    Report(
        "lean_std_premise_index", "run_index_bundle",
        "premise_index_validation_layers_clean", "index_policy.json",
    ),
    Report(
        "macro_projection_import_protocol", "run_projection_bundle",
        "macro_import_bundle_verdict", "cleaning_policy.json", "projection_import",
    ),
    Report(
        "mathematical_strategy_atlas_hypothesis_scorer", "run_strategy_bundle",
        "strategy_atlas_validation_verdict", "hypothesis_cases.json", "mathematical_strategy_atlas",
    ),
    Report(
        "mechanistic_interpretability_circuit_attribution_replay", "run_attribution_bundle",
        "attribution_public_receipt_verdict", "attribution_replays.json", "circuit_attribution",
    ),
    Report(
        "metabolism_queue_reconciliation", "run",
        "metabolism_queue_suite_verdict", "finalized_run_running_job_rejected.json",
        bundle="fixture", rejection="fail", remove_evidence=True,
    ),
    Report(
        "navigation_hologram_route_plane", "run_route_plane_bundle",
        "navigation_route_plane_bundle_verdict", "route_rows.json", "route_plane",
    ),
    Report(
        "pattern_assimilation_step", "run_assimilation_bundle",
        "pattern_assimilation_bundle_verdict", "organ_landing_summaries.json",
        bundle="assimilation", host="microcosm_core.validators.acceptance",
    ),
    Report(
        "pattern_binding_contract", "validate_substrate_bundle",
        "pattern_bundle_ready", "source_module_manifest.json", "substrate",
    ),
    Report(
        "prediction_oracle_reconciliation", "run_prediction_bundle",
        "reconciliation_report_ready", "reconciliation_packet.json", "prediction_oracle",
    ),
    Report(
        "proof_diagnostic_evidence_spine", "run", "diagnostic_fixture_ready",
        "diagnostic_rows.json", bundle="fixture",
    ),
    Report(
        "provider_context_recipe_budget_policy", "run_budget_bundle",
        "recipe_budget_report_ready", "provider_context_recipes.json", "provider_context_budget",
    ),
    Report(
        "public_reveal_walkthrough", "run_reveal_bundle",
        "public_reveal_report_ready", "reveal_walkthrough.json", "public_reveal",
    ),
    Report(
        "ring2_premise_retrieval_precision_recall_harness", "run_precision_recall_bundle",
        "ring2_retrieval_report_ready", "retrieval_rankings.json", "ring2_precision_recall",
    ),
    Report(
        "routing_anti_patterns_registry", "run_routing_anti_patterns_bundle",
        "route_registry_report_ready", "routing_anti_patterns.json", "routing_anti_patterns",
    ),
    Report(
        "semantic_singleflight_dedup_runtime", "run",
        "singleflight_replay_report_ready", "missing_command_rejected.json",
        bundle="fixture", rejection="fail", remove_evidence=True,
    ),
    Report(
        "spatial_world_model_counterfactual_simulation_replay", "run_simulation_bundle",
        "admit_spatial_simulation_report", "counterfactual_replays.json",
        "spatial_world_model_simulation",
    ),
    Report(
        "standards_meta_diagnostics", "run_diagnostics_bundle",
        "admit_standards_diagnostics_report", "diagnostic_policy.json",
    ),
    Report(
        "tactic_portfolio_availability_probe", "run_availability_bundle",
        "admit_tactic_availability_report", "environment_probe.json",
        "tactic_portfolio_availability",
    ),
    Report(
        "target_shape_tactic_routing_gate", "run_routing_bundle",
        "admit_tactic_routing_report", "target_shape_routes.json", "target_shape_tactic_routing",
    ),
    Report(
        "tool_server_pressure_inventory", "run_pressure_bundle",
        "admit_pressure_inventory_report", "source_module_manifest.json",
    ),
    Report(
        "undeclared_library_prior_symbol_classifier", "run_symbol_bundle",
        "admit_symbol_classifier_report", "symbol_observations.json", "symbol_classifier",
    ),
    Report(
        "verifier_lab_kernel", "run_kernel_bundle",
        "admit_verifier_kernel_report", "verifier_lab_packet.json",
    ),
    Report(
        "voice_to_doctrine_self_improvement_loop", "run_voice_to_doctrine_bundle",
        "admit_doctrine_lesson_report", "local_lessons.json",
        bundle="voice_to_doctrine", rejection="fail",
    ),
    Report(
        "world_model_projection_drift_control_room", "run_drift_control_bundle",
        "pass_projection_drift_scan_gate", "drift_rows.json", "projection_drift_control",
    ),
)


def _invalidate_evidence(report: Report, path: Path) -> None:
    assert path.is_file()
    if report.remove_evidence:
        path.unlink()
        return
    if report.organ == "proof_diagnostic_evidence_spine":
        payload = json.loads(path.read_text(encoding="utf-8"))
        del payload["diagnostic_rows"][0]["receipt_ref"]
    elif report.organ == "tactic_portfolio_availability_probe":
        payload = json.loads(path.read_text(encoding="utf-8"))
        payload["mathlib_probe_status"] = "environment_fail"
        payload["mathlib_lake_project_import_available"] = True
    elif report.organ == "target_shape_tactic_routing_gate":
        payload = json.loads(path.read_text(encoding="utf-8"))
        payload["route_cases"][0]["selected_tactic_id"] = "unavailable-tactic"
    else:
        payload = {}
    path.write_text(json.dumps(payload) + "\n", encoding="utf-8")


@pytest.mark.parametrize("report", REPORTS, ids=lambda report: report.organ)
def test_public_operational_outcome(
    report: Report, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(ROOT)
    module = import_module(report.host or f"microcosm_core.organs.{report.organ}")
    run = getattr(module, report.runner)
    decide = module.decide
    calls: list[tuple[tuple[bool | int, ...], bool | int]] = []
    force_rejection = False

    def observe(rule: str, *facts: bool | int) -> bool | int:
        verdict = decide(rule, *facts)
        if rule == report.rule:
            calls.append((facts, verdict))
            if force_rejection:
                return False
        return verdict

    monkeypatch.setattr(module, "decide", observe)
    good_input = report.input_path()
    accepted = run(good_input, tmp_path / "accepted", command="pytest")
    assert accepted["status"] == "pass", accepted.get("error_codes")
    assert len(calls) == 1
    good_facts, good_verdict = calls.pop()
    assert good_verdict is True

    bad_input = tmp_path / good_input.relative_to(ROOT)
    shutil.copytree(good_input, bad_input)
    _invalidate_evidence(report, bad_input / report.evidence)
    rejected = run(bad_input, tmp_path / "rejected", command="pytest")
    assert rejected["status"] == report.rejection
    assert len(calls) == 1
    bad_facts, bad_verdict = calls.pop()
    assert bad_facts != good_facts
    assert bad_verdict is False

    force_rejection = True
    disagreement = run(good_input, tmp_path / "disagreement", command="pytest")
    assert disagreement["status"] == report.rejection
    assert calls == [(good_facts, True)]
    assert disagreement.get("error_codes") == accepted.get("error_codes")


def test_navigation_fitness_reports_real_latency_failure(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from microcosm_core.organs import navigation_fitness_benchmark as navigation

    source = (
        ROOT / "fixtures/first_wave/navigation_fitness_benchmark/input/latency_debt_pass.json"
    )
    decide = navigation.decide
    decisions = []
    suppress_latency = False

    def observe(rule: str, *facts: bool | int) -> bool | int:
        verdict = decide(rule, *facts)
        if rule == "navigation_collect_latency_failure":
            decisions.append(verdict)
            if suppress_latency:
                return False
        return verdict

    monkeypatch.setattr(navigation, "decide", observe)
    slow = navigation.run(source, tmp_path / "slow")["cases"][0]
    assert slow["observed_ok"] is True
    assert slow["observed_failure_kinds"] == ["latency_fail"]
    assert decisions == [True]

    fast_payload = json.loads(source.read_text(encoding="utf-8"))
    fast_payload["benchmark"]["cases"][0]["packet"]["wall_ms"] = 50
    fast_payload["expected_task_statuses"]["slow_but_sufficient_route"]["latency_status"] = "pass"
    fast_payload["expected_summary"].update(
        latency_pass_count=1, latency_fail_count=0, debt_candidate_count=0
    )
    fast_input = tmp_path / "fast.json"
    fast_input.write_text(json.dumps(fast_payload) + "\n", encoding="utf-8")
    fast = navigation.run(fast_input, tmp_path / "fast")["cases"][0]
    assert fast["observed_ok"] is True
    assert fast["observed_failure_kinds"] == []
    assert decisions == [True, False]

    suppress_latency = True
    altered = navigation.run(source, tmp_path / "forced")["cases"][0]
    assert altered == {**slow, "observed_failure_kinds": []}
    assert decisions == [True, False, True]


def test_pattern_bundle_reuses_only_a_current_receipt(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from microcosm_core.organs import pattern_binding_contract as pattern

    monkeypatch.chdir(ROOT)
    bundle = ROOT / "examples/pattern_binding_contract/exported_substrate_bundle"
    decide = pattern.decide
    decisions = []
    force_refresh = False

    def observe(rule: str, *facts: bool | int) -> bool | int:
        verdict = decide(rule, *facts)
        if rule == "pattern_bundle_receipt_current":
            decisions.append(verdict)
            if force_refresh:
                return False
        return verdict

    monkeypatch.setattr(pattern, "decide", observe)
    result = pattern.validate_substrate_bundle(bundle, tmp_path, command="pytest")
    assert result["status"] == "pass"
    receipt_path = tmp_path / pattern.SUBSTRATE_BUNDLE_RESULT_NAME
    cached = pattern.validate_substrate_bundle(
        bundle, tmp_path, command="pytest", reuse_fresh_receipt=True
    )
    assert cached["receipt_reused"] is True
    assert decisions == [True]

    stale = json.loads(receipt_path.read_text(encoding="utf-8"))
    stale["freshness_digest"] = "stale"
    receipt_path.write_text(json.dumps(stale) + "\n", encoding="utf-8")
    rebuilt = pattern.validate_substrate_bundle(
        bundle, tmp_path, command="pytest", reuse_fresh_receipt=True
    )
    assert rebuilt["status"] == "pass"
    assert rebuilt["receipt_reused"] is False
    assert rebuilt["freshness_digest"] == result["freshness_digest"]
    assert decisions == [True, False]

    force_refresh = True
    forced = pattern.validate_substrate_bundle(
        bundle, tmp_path, command="pytest", reuse_fresh_receipt=True
    )
    assert forced["status"] == "pass"
    assert forced["receipt_reused"] is False
    assert decisions == [True, False, True]
