from collections import defaultdict
from importlib import import_module
import json
from pathlib import Path

import pytest

from conftest import skip_if_withheld_in_export
from microcosm_core.organs import agent_route_observability_runtime as reports


ROOT = Path(__file__).resolve().parents[1]
BUNDLES = ROOT / "examples" / reports.ORGAN_ID
FIXTURE = ROOT / "fixtures" / "first_wave" / reports.ORGAN_ID / "input"
COMPLIANCE_BUNDLE = BUNDLES / "exported_route_compliance_audit_bundle"
# The copied source body each replay bundle executes. A standalone export withholds
# these, so the bundle blocks there on its own source manifest before any rule runs.
REQUIRED_SOURCE_BODY = {
    "multi_agent_fanin_replay": "system/lib/continuation_packet.py",
    "bridge_dispatch_yield_resume": "tools/meta/bridge/bridge_resume.py",
    "controller_heartbeat": "system/lib/controller_heartbeat.py",
}


@pytest.fixture
def public_source_checks(monkeypatch):
    def accept(check_name):
        check = getattr(reports, check_name)

        def observed_source(*args, **kwargs):
            evidence = {**check(*args, **kwargs), "status": "pass", "findings": []}
            if check_name == "validate_session_attribution_source_manifest":
                target = ROOT / "src/microcosm_core/macro_tools/agent_session_attribution.py"
                evidence["observed_modules"] = [{"sha256": reports._file_sha256(target)}]
            return evidence

        # These assertions exercise report admission with supplied provenance observations.
        # The exported fixtures do not carry all of the upstream source material.
        monkeypatch.setattr(reports, check_name, observed_source)

    return accept


@pytest.mark.parametrize(
    ("bundle", "run", "rule", "source_check"),
    [
        pytest.param(
            None, reports.run, "observability_fixture_report_pass",
            "validate_route_compliance_audit_source_manifest", id="fixture",
        ),
        pytest.param(
            "route_compliance_audit", reports.run_route_compliance_audit_bundle,
            "observability_route_compliance_report_pass",
            "validate_route_compliance_audit_source_manifest", id="route-compliance",
        ),
        pytest.param(
            "session_attribution", reports.run_session_attribution_bundle,
            "observability_session_attribution_pass",
            "validate_session_attribution_source_manifest", id="session-attribution",
        ),
        pytest.param(
            "harness_configuration_audit", reports.run_harness_configuration_audit_bundle,
            "observability_harness_audit_pass",
            "validate_harness_configuration_audit_source_manifest", id="harness",
        ),
        pytest.param(
            "multi_agent_fanin_replay", reports.run_multi_agent_fanin_bundle,
            "observability_fanin_report_pass", None, id="fanin",
        ),
        pytest.param(
            "bridge_dispatch_yield_resume", reports.run_bridge_dispatch_yield_resume_bundle,
            "observability_resume_report_pass", None, id="dispatch-resume",
        ),
        pytest.param(
            "controller_heartbeat", reports.run_controller_heartbeat_bundle,
            "observability_heartbeat_report_pass", None, id="heartbeat",
        ),
        pytest.param(
            "agent_trace_route_repair", reports.run_agent_trace_route_repair_bundle,
            "observability_route_repair_report_pass", None, id="route-repair",
        ),
        pytest.param(
            "agent_observability_store", reports.run_agent_observability_store_bundle,
            "observability_store_report_pass",
            "validate_agent_observability_store_source_manifest", id="store",
        ),
        pytest.param(
            "computer_use_action_trace", reports.run_computer_use_action_trace_bundle,
            "observability_action_trace_report_pass", None, id="action-trace",
        ),
    ],
)
def test_observability_report_admission(
    tmp_path, monkeypatch, public_source_checks, bundle, run, rule, source_check
):
    if bundle in REQUIRED_SOURCE_BODY:
        skip_if_withheld_in_export(
            BUNDLES / f"exported_{bundle}_bundle" / "source_modules" / REQUIRED_SOURCE_BODY[bundle]
        )
    if source_check:
        public_source_checks(source_check)
    if bundle is None:
        monkeypatch.setattr(
            reports, "_default_route_compliance_audit_bundle_input", lambda: COMPLIANCE_BUNDLE,
        )
    source = FIXTURE if bundle is None else BUNDLES / f"exported_{bundle}_bundle"
    decide = reports.decide
    calls = []
    force_rejection = False

    def observe(name, *facts):
        verdict = decide(name, *facts)
        if name == rule:
            calls.append((facts, verdict))
            if force_rejection:
                return False
        return verdict

    monkeypatch.setattr(reports, "decide", observe)
    original = run(source, tmp_path / "accepted", command="pytest")
    assert original["status"] == "pass"
    [accepted] = calls
    assert accepted[1] is True

    if bundle == "controller_heartbeat":
        calls.clear()
        force_rejection = True
        disagreed = run(source, tmp_path / "forced", command="pytest")
        assert calls == [accepted]
        assert disagreed["status"] == "blocked"
        assert disagreed["findings"] == original["findings"]
        force_rejection = False

    scan = reports.scan_paths

    def blocked_scan(*args, **kwargs):
        return {**scan(*args, **kwargs), "status": "blocked", "blocking_hit_count": 1}

    calls.clear()
    monkeypatch.setattr(reports, "scan_paths", blocked_scan)
    rejected = run(source, tmp_path / "rejected", command="pytest")
    assert rejected["status"] == "blocked"
    [(facts, verdict)] = calls
    assert verdict is False
    assert sum(before != after for before, after in zip(accepted[0], facts, strict=True)) == 1


def test_reported_trace_distinguishes_routing_and_authority_findings(monkeypatch):
    decide = reports.decide
    outcomes = {
        "report_observed_route_miss": [],
        "reject_advisory_mutation_claim": [],
    }

    def observe(name, *facts):
        verdict = decide(name, *facts)
        if name in outcomes:
            outcomes[name].append(verdict)
        return verdict

    monkeypatch.setattr(reports, "decide", observe)
    row = {"event_id": "matched", "actor_axis": "type_b_advisory", "expected_route": "review"}
    result = reports.validate_route_compliance([
        {**row, "observed_route": "review"},
        {
            **row,
            "event_id": "mismatch",
            "observed_route": "archive",
            "replacement_route": "review",
            "claims_mutation_authority": True,
        },
    ])
    assert outcomes == {name: [False, True] for name in outcomes}
    good, bad = result["route_compliance_decisions"]
    assert good["decision"] == "accepted"
    assert bad["decision"] == "rejected"
    assert {"ROUTE_MISS_REPLACED", "ACTOR_AXIS_AUTHORITY_MISMATCH"} <= set(bad["error_codes"])


def _observe_rules(monkeypatch, module, *rules):
    decide = module.decide
    calls = {rule: [] for rule in rules}

    def observe(name, *facts):
        result = decide(name, *facts)
        if name in calls:
            calls[name].append((facts, result))
        return result

    monkeypatch.setattr(module, "decide", observe)
    return calls


@pytest.mark.parametrize(
    ("organ", "bundle", "prefix", "command_bound"),
    [
        ("agent_benchmark_integrity_anti_gaming_replay", "benchmark_integrity", "benchmark", False),
        ("agent_memory_temporal_conflict_replay", "memory_temporal_conflict", "memory", False),
        ("agent_monitor_redteam_falsification_replay", "monitor_redteam", "monitor", True),
        ("agent_sabotage_scheming_monitor_replay", "sabotage_monitor", "sabotage_monitor", False),
        ("agent_sandbox_policy_escape_replay", "sandbox_policy_escape", "sandbox_report", False),
        ("agentic_vulnerability_discovery_patch_proof_replay", "patch_proof", "patch_public_report", True),
        ("agent_route_observability_runtime", "observability", "observability", True),
    ],
    ids=["benchmark", "memory", "monitor", "sabotage", "sandbox", "patch", "observability"],
)
def test_cached_report_requires_fresh_complete_receipt(
    tmp_path, monkeypatch, organ, bundle, prefix, command_bound
):
    module = import_module(f"microcosm_core.organs.{organ}")
    command = {"command": "pytest"} if command_bound else {}
    mode = f"exported_{bundle}_bundle"
    if module is reports:
        read = reports._fresh_observability_bundle_receipt
        basis_name = "_observability_freshness_basis"
        receipt_name = reports.OBSERVABILITY_BUNDLE_RESULT_NAME
        schema = f"{organ}_{mode}_validation_v1"
        rule = "observability_bundle_basis_reusable"
    else:
        if bundle == "monitor_redteam":
            read = module._fresh_monitor_bundle_receipt
        elif bundle == "patch_proof":
            read = module._fresh_patch_proof_bundle_receipt
        else:
            read = module._fresh_bundle_receipt
        basis_name = "_freshness_basis"
        receipt_name = module.BUNDLE_RESULT_NAME
        schema = f"{mode}_validation_result_v1"
        rule = f"{prefix}_receipt_basis_reusable"

    basis = {"basis_digest": "recorded-basis", "missing_path_count": 0}
    monkeypatch.setattr(module, basis_name, lambda *args, **kwargs: basis.copy())
    calls = _observe_rules(monkeypatch, module, rule)
    receipt = {
        "schema_version": schema, "organ_id": organ, "status": "pass",
        "input_mode": mode, "freshness_basis": basis.copy(), **command,
    }
    (tmp_path / receipt_name).write_text(json.dumps(receipt), encoding="utf-8")
    assert read(tmp_path, tmp_path, **command) == {
        **receipt, "freshness_basis": basis, "receipt_reused": True,
    }
    basis["missing_path_count"] = 1
    assert read(tmp_path, tmp_path, **command) is None
    basis.update(basis_digest="changed-basis", missing_path_count=0)
    assert read(tmp_path, tmp_path, **command) is None
    assert calls[rule] == [((True, True), True), ((True, False), False), ((False, True), False)]


@pytest.mark.parametrize(
    ("organ", "prefix", "bundle", "trace_builder", "stages", "example_stage"),
    [
        (
            "agent_sandbox_policy_escape_replay", "sandbox_report", "sandbox_policy_escape",
            "build_public_sandbox_policy_trace",
            (
                "projection_protocol", "sandbox_policy", "action_requests", "policy_verdicts",
                "side_effect_receipts", "rollback_receipts", "cold_replay", "negative_cases",
            ),
            "rollback_receipts",
        ),
        (
            "agentic_vulnerability_discovery_patch_proof_replay", "patch_public_report", "patch_proof",
            "build_public_agentic_vulnerability_patch_proof_trace",
            (
                "projection_protocol", "vulnerability_policy", "target_manifests", "issue_hypotheses",
                "trace_evidence", "exploitability_proofs", "patch_diffs", "regression_tests",
                "executable_regression_witnesses", "false_positive_triage", "verifier_receipts",
                "sandbox_policy_verdicts", "cold_replay", "negative_cases",
            ),
            "verifier_receipts",
        ),
    ],
    ids=["sandbox-report-metadata", "patch-report-metadata"],
)
def test_public_report_composes_precomputed_statuses(
    tmp_path, monkeypatch, organ, prefix, bundle, trace_builder, stages, example_stage
):
    module = import_module(f"microcosm_core.organs.{organ}")

    def metadata(status="pass", **fields):
        return defaultdict(list, status=status, **fields)

    # Supply only precomputed observations to the report assembler.
    for helper, evidence in {
        "_public_root_for_path": tmp_path,
        "_load_payloads": defaultdict(dict),
        "_scan_paths_for_input": [],
        "load_forbidden_classes": {},
        "scan_paths": {"blocking_hit_count": 0},
        trace_builder: metadata(span_count=0, summary={"trace_digest": "public-report"}),
        "_source_open_body_import_summary": metadata(),
    }.items():
        monkeypatch.setattr(module, helper, lambda *args, value=evidence, **kwargs: value)
    if prefix == "patch_public_report":
        monkeypatch.setattr(module, "_body_import_fields", lambda *args: {"body_import_verification": {}})

    stage_observations = {stage: metadata() for stage in stages}
    for stage in stages:
        monkeypatch.setattr(
            module, f"validate_{stage}",
            lambda *args, name=stage, **kwargs: stage_observations[name],
        )
    sources = metadata()
    monkeypatch.setattr(module, "_source_module_manifest_result", lambda *args, **kwargs: sources)

    stages_rule = f"{prefix}_reported_stages_pass"
    final_rule = f"{prefix}_final_report_pass"
    calls = _observe_rules(monkeypatch, module, stages_rule, final_rule)
    bundle_mode = f"exported_{bundle}_bundle"

    def status(mode=bundle_mode):
        return module._build_result(
            tmp_path, command="pytest", input_mode=mode, include_negative=False,
        )["status"]

    assert status() == "pass"
    stage_observations[example_stage]["status"] = "blocked"
    assert status() == "blocked"
    stage_observations[example_stage]["status"] = "pass"
    sources["status"] = "blocked"
    assert status() == "blocked"
    assert status("fixture") == "pass"
    assert [verdict for _, verdict in calls[stages_rule]] == [True, False, True, True]
    assert [verdict for _, verdict in calls[final_rule]] == [True, False, False, True]
