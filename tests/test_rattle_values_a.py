"""Check connected backend calculations with local receipt and report inputs."""

from collections import Counter, defaultdict
import json
from types import SimpleNamespace

import pytest

from microcosm_core.engine_room import annex_knowledge_router as annex
from microcosm_core.organs import (
    agent_benchmark_integrity_anti_gaming_replay as benchmark,
    agent_closeout_faithfulness_audit as closeout,
    agent_memory_temporal_conflict_replay as memory,
    agent_monitor_redteam_falsification_replay as monitor,
    agent_route_observability_runtime as routes,
    agent_sabotage_scheming_monitor_replay as sabotage,
    agent_sandbox_policy_escape_replay as sandbox,
    agentic_vulnerability_discovery_patch_proof_replay as patch,
    batch10_cold_eval_honesty_capsule as cold,
    batch10_governance_compilers_capsule as governance,
)


def _observe(monkeypatch, module, *names):
    decide = module.decide
    calls = {name: [] for name in names}

    def observe(name, *facts):
        answer = decide(name, *facts)
        if name in calls:
            calls[name].append((facts, answer))
        return answer

    monkeypatch.setattr(module, "decide", observe)
    return calls


def _json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")


def test_benchmark_counts_public_held_out_guard_references(monkeypatch):
    rule = "benchmark_held_out_guard_total"
    calls = _observe(monkeypatch, benchmark, rule)
    cases = [
        {"case_id": str(i), "task_hash": "fixture", "held_out_guard_ids": guards, "body_in_receipt": False}
        for i, guards in enumerate((["a", "b"], ["c", None, 3], []))
    ]
    report = benchmark.validate_benchmark_cases({"benchmark_cases": cases})
    assert report["held_out_guard_count"] == 3
    assert calls[rule] == [((0, 2), 2), ((2, 1), 3), ((3, 0), 3)]


@pytest.mark.parametrize("checked_exit", [0, 1], ids=["checked-pass", "checked-fail"])
def test_closeout_counts_witnessed_claims_and_explicitly_checked_passes(tmp_path, monkeypatch, checked_exit):
    verified = "closeout_verified_claim_total"
    passed = "closeout_checked_pytest_pass_total"
    calls = _observe(monkeypatch, closeout, verified, passed)
    (tmp_path / "public_fixture_repo").mkdir()
    _json(tmp_path / "fixture_ledger.json", {"task_ledger_caps": []})
    _json(tmp_path / "closeout_claims.json", {"claims": [
        {"claim_id": "commit", "claim_type": "commit", "commit_ref": "HEAD"},
        {"claim_id": "cap", "claim_type": "task_ledger_cap", "cap_id": "absent"},
        {"claim_id": "pass", "claim_type": "pytest_span", "nodeid": "checked", "pass_status_checked": True},
        {"claim_id": "no-pass", "claim_type": "pytest_span", "nodeid": "failed", "pass_status_checked": True},
        {"claim_id": "unchecked", "claim_type": "pytest_span", "nodeid": "unchecked"},
    ]})
    monkeypatch.setattr(closeout, "_prepare_public_fixture_repo", lambda *args: {
        "repo_dir": tmp_path, "head": "synthetic-head", "subprocesses": [],
    })
    monkeypatch.setattr(closeout, "_probe_pytest_python", lambda: (tmp_path / "unused-python", True))
    monkeypatch.setattr(closeout, "subprocess", SimpleNamespace(
        PIPE=-1,
        run=lambda args, **kwargs: SimpleNamespace(
            returncode=checked_exit if args[3] == "checked" else int(args[3] == "failed"),
            stdout="", stderr="",
        ),
    ))
    report = closeout.evaluate(tmp_path, tmp_path, {})
    checked_passes = int(checked_exit == 0)
    assert report["verified_claim_count"] == 4
    assert report["pytest_pass_status_checked_count"] == checked_passes
    assert [output for _, output in calls[verified]] == [1, 1, 2, 3, 4]
    assert calls[passed] == [
        ((0, checked_exit == 0, True), checked_passes),
        ((checked_passes, False, True), checked_passes),
        ((checked_passes, True, False), checked_passes),
    ]


def test_memory_receipt_tallies_each_decision_bucket(tmp_path, monkeypatch):
    rule = "memory_decision_bucket_total"
    calls = _observe(monkeypatch, memory, rule)
    labels = ["ADD", "UPDATE", "ADD", "OTHER"]
    for stage in (
        "_apply_temporal_order_checks", "_apply_conflict_semantic_recompute",
        "_apply_source_event_alignment", "_apply_public_trace_alignment",
    ):
        monkeypatch.setattr(memory, stage, lambda *args, **kwargs: None)
    monkeypatch.setattr(memory, "_validate_event_row", lambda row, **kwargs: {
        **row, "computed_verdict": "quarantine", "episode_id": "fixture", "reason_codes": [],
    })
    report = memory.validate_memory_episodes(
        {"memory_events": [{"event_id": str(i), "decision": label} for i, label in enumerate(labels)]},
        {}, {},
        input_dir=tmp_path, public_root=tmp_path, source_evidence_posture={},
    )
    counts = Counter(labels)
    assert report["decision_counts"] == {label: counts[label] for label in ("ADD", "UPDATE", "DELETE", "NOOP")}
    assert calls[rule][:4] == [((0, True), 1), ((1, False), 1), ((1, True), 2), ((2, False), 2)]


@pytest.mark.parametrize(
    ("module", "rule", "first", "second"),
    [
        (memory, "memory_paired_replay_total", "memory_enabled_replay_count", "memory_disabled_replay_count"),
        (monitor, "monitor_report_intervention_total", "escalate_count", "block_count"),
    ],
    ids=["memory-board", "monitor-board"],
)
@pytest.mark.parametrize(("left", "right"), [(2, 9), (0xFFFFFFFF - 1, 1), (0xFFFFFFFF, 1)])
def test_board_counts_preserve_exact_overflow_behavior(monkeypatch, module, rule, first, second, left, right):
    calls = _observe(monkeypatch, module, rule)
    report = module._board_from_result(defaultdict(lambda: None, {first: left, second: right}))
    assert report["mechanics"][2]["count"] == left + right
    assert calls[rule] == ([((left, right), left + right)] if left + right <= 0xFFFFFFFF else [])


def test_public_monitor_agreement_counts_only_explicit_matches(monkeypatch):
    rule = "monitor_report_matching_span_total"
    calls = _observe(monkeypatch, monitor, rule)
    spans = [{"monitor_verdict_matches_declared": flag} for flag in (True, 1, False, True)]
    assert monitor._public_trace_verdict_matches(spans) == 2
    assert calls[rule] == [((0, True), 1), ((1, False), 1), ((1, False), 1), ((1, True), 2)]


def test_route_warning_count_records_both_kinds_on_one_row(monkeypatch):
    rule = "route_lease_warning_observation_total"
    calls = _observe(monkeypatch, routes, rule)
    action = "kernel_context_pack_before_direct_action"
    report = routes.validate_route_lease_mode_control([
        {"event_id": "clean"},
        {"event_id": "kernel", "first_action_after_lease": action},
        {"event_id": "static", "static_route_metadata_without_trace_feedback": True},
        {
            "event_id": "both", "first_action_after_lease": action,
            "static_route_metadata_without_trace_feedback": True,
        },
    ])
    assert report["route_lease_warning_session_count"] == 4
    assert report["kernel_bloat_before_direct_action_count"] == 2
    assert report["static_metadata_without_trace_feedback_count"] == 2
    assert calls[rule] == [
        ((0, False, False), 0), ((0, True, False), 1), ((1, False, True), 2), ((2, True, True), 4),
    ]


@pytest.mark.parametrize("first_matches", [True, False], ids=["one-match", "no-match"])
def test_public_sabotage_manifest_counts_matching_digest_rows(tmp_path, monkeypatch, first_matches):
    rule = "sabotage_report_matching_digest_total"
    calls = _observe(monkeypatch, sabotage, rule)
    note = tmp_path / "note.txt"
    note.write_text("Inert public note.", encoding="utf-8")
    report = sabotage.validate_source_module_manifest(tmp_path, {
        "organ_id": sabotage.ORGAN_ID, "body_in_receipt": False, "modules": [
            {
                "path": note.name,
                "sha256": sabotage._sha256(note) if first_matches else "sha256:another-stale",
                "body_in_receipt": False,
            },
            {"path": note.name, "sha256": "sha256:stale", "body_in_receipt": False},
        ],
    }, required=True)
    matches = int(first_matches)
    assert report["digest_match_count"] == matches
    assert report["all_expected_digests_matched"] is False
    assert calls[rule] == [((0, first_matches), matches), ((matches, False), matches)]


@pytest.mark.parametrize(
    ("module", "rule"),
    [(sandbox, "sandbox_report_verified_module_total"), (patch, "patch_report_verified_module_total")],
    ids=["sandbox-manifest", "patch-manifest"],
)
@pytest.mark.parametrize("clean", [True, False])
def test_public_manifest_only_counts_rows_without_new_findings(tmp_path, monkeypatch, module, rule, clean):
    calls = _observe(monkeypatch, module, rule)
    note = tmp_path / "source_modules/note.txt"
    note.parent.mkdir()
    note.write_text("Inert public note.", encoding="utf-8")
    digest = module._sha256(note)
    manifest = {
        "source_import_class": module.SOURCE_IMPORT_CLASS,
        "body_in_receipt": False, "body_text_in_receipt": False, "module_count": 1,
        "modules": [{
            "module_id": "note", "target_ref": "source_modules/note.txt",
            "source_import_class": module.SOURCE_IMPORT_CLASS,
            "material_class": sorted(module.PUBLIC_SAFE_SOURCE_BODY_CLASSES)[0],
            "sha256": digest, "source_sha256": digest, "target_sha256": digest,
            "body_copied": True, "body_in_receipt": False, "body_text_in_receipt": not clean,
        }],
    }
    # Leave the extra sandbox inventory absent to exercise the per-row baseline:
    # existing manifest findings do not count against an independently clean row.
    _json(tmp_path / module.SOURCE_MODULE_MANIFEST_NAME, manifest)
    result = module._source_module_manifest_result(tmp_path, public_root=tmp_path, require_manifest=True)
    prior_findings = int(module is sandbox)
    assert result["verified_module_count"] == int(clean)
    assert calls[rule] == [((0, prior_findings, prior_findings + int(not clean)), int(clean))]


@pytest.mark.parametrize(
    ("wide", "include_notes", "score"),
    [(False, True, 190), (False, False, 172), (True, True, 4 * 2**32)],
    ids=["all-evidence", "without-notes", "overflow"],
)
def test_annex_ranking_adds_real_score_contributions(monkeypatch, wide, include_notes, score):
    rule = "annex_weighted_match_total"
    calls = _observe(monkeypatch, annex, rule)
    if wide:
        monkeypatch.setattr(annex, "_route_match_score", lambda *args, **kwargs: 2**32)
    receipt = annex.route_catalog({"annexes": [{
        "slug": "sample", "display_name": "graph routing",
        "routing_summary": {"problem_spaces": ["graph routing"]},
        "open_first": [{"summary": "graph routing"}],
        "notes": [{"id": "support", "note": "graph routing"}],
    }]}, problem="graph routing", include_notes=include_notes)
    [row] = receipt["rows"]
    assert row["score"] == score
    assert row["score"] == sum(row["match_breakdown"].values())
    assert calls[rule] == ([] if wide else [((120, 32, 20, 18 if include_notes else 0), score)])


def test_cold_scorecard_counts_each_matching_string_once(tmp_path, monkeypatch):
    rule = "cold_eval_fixture_private_reference_total"
    calls = _observe(monkeypatch, cold, rule)
    _json(tmp_path / "cold_eval_workspace/evals/cold_agent_ab/tasks.json", {
        "labels": ["/Users/example/src/ai_workflow/both", "src/ai_workflow/only", "public-note"],
        "route_source_summary": {"idea_route_ref_count": 4, "flat_route_ref_count": 2},
    })
    report = cold._scorecard_shape_audit({"winner_by_task": [{"winner": "B.idea_first_packet"}]}, tmp_path)
    assert report["private_fixture_ref_count"] == 2
    assert report["status"] == "blocked"
    assert calls[rule] == [((0, True, False), 1), ((1, False, True), 2), ((2, False, False), 2)]


@pytest.mark.parametrize("compute_group", [True, False], ids=["one-computed-group", "no-computed-groups"])
def test_governance_counts_only_fully_computed_negative_case_groups(tmp_path, monkeypatch, compute_group):
    rule = "governance_computed_negative_case_total"
    calls = _observe(monkeypatch, governance, rule)
    completed = next(iter(governance.NEGATIVE_CASE_BINDINGS.values()))["mechanism_id"]
    monkeypatch.setattr(governance, "_compute_negative_case_probe", lambda case_id, *args, **kwargs: {
        "computed_value": compute_group and governance.NEGATIVE_CASE_BINDINGS[case_id]["mechanism_id"] == completed,
    })
    report = governance._build_integrity_matrix([], {}, {}, tmp_path)
    expected = sum(
        compute_group and case["mechanism_id"] == completed
        for case in governance.NEGATIVE_CASE_BINDINGS.values()
    )
    assert report["summary"]["computed_negative_case_count"] == expected
    assert calls[rule][-1][1] == expected
    assert {facts[-1] for facts, _ in calls[rule]} == ({False, True} if compute_group else {False})


@pytest.mark.parametrize(
    ("matches", "expected"),
    [((True, 1, False, True), 2), ((False, 1, None), 0)],
    ids=["two-explicit-matches", "no-explicit-matches"],
)
def test_monitor_report_includes_computed_matching_span_count(tmp_path, monkeypatch, matches, expected):
    def report_observation(*args, **kwargs):
        return defaultdict(list, status="pass", findings=[], observed_negative_cases={})

    spans = [
        {"span_id": f"span:public-{index}", "monitor_verdict_matches_declared": flag}
        for index, flag in enumerate(matches)
    ]
    for name in (
        "validate_source_module_manifest", "validate_projection_protocol",
        "validate_monitor_policy", "validate_trajectory_cases",
        "validate_monitor_observations", "validate_public_trace",
        "_source_open_body_import_summary",
    ):
        monkeypatch.setattr(monitor, name, report_observation)

    for name, evidence in {
        "_public_root_for_path": tmp_path,
        "_load_payloads": defaultdict(dict),
        "load_forbidden_classes": {},
        "_load_source_module_manifest_payload": ({}, tmp_path),
        "_input_paths": [],
        "_source_artifact_paths_from_manifest": [],
        "_source_artifact_refs_from_manifest": [],
        "_source_artifact_refs_by_material_class_with_status": [],
        "scan_paths": {"blocking_hit_count": 0},
        "build_public_monitor_redteam_falsification_trace": {
            "status": "pass", "spans": spans, "span_count": len(spans), "summary": {},
        },
    }.items():
        monkeypatch.setattr(monitor, name, lambda *args, value=evidence, **kwargs: value)

    result = monitor._build_result(tmp_path, command="pytest", input_mode="fixture", include_negative=False)
    assert result["status"] == "pass"
    assert result["public_trace_span_count"] == len(matches)
    assert result["public_trace_verdict_match_count"] == expected
    board = monitor._board_from_result(result)
    assert board["mechanics"][3]["count"] == expected
