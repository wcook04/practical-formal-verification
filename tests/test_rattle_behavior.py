"""Regression cases for Python callers of the verified Rattle decisions."""

from __future__ import annotations

import json
import struct
import subprocess
import wave
from collections import defaultdict
from pathlib import Path
from types import SimpleNamespace

import pytest

from conftest import skip_if_withheld_in_export
from microcosm_core.engine_room import bridge_campaign_dag
from microcosm_core.organs import (
    agent_closeout_faithfulness_audit as closeout,
    agent_memory_temporal_conflict_replay as memory,
    agent_route_observability_runtime as observability,
    annex_knowledge_routing as annex,
    batch7_demo_take_console_capsule as demo_console,
    batch7_oracle_sibling_capsule as oracle_sibling,
    batch8_audio_level_rms_port as audio,
    corpus_readiness_mathlib_absence_gate as corpus,
    derived_fact_provider_runtime as facts,
    formal_evidence_cell_anchor_resolver as anchors,
    generated_projection_drift_runtime as projection,
    lean_proof_search_lab_runtime as proof_lab,
    mathematical_strategy_atlas_hypothesis_scorer as strategies,
    navigation_fitness_benchmark as navigation,
    routing_anti_patterns_registry as anti_patterns,
)


FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "first_wave"


def _fixture(component: str, name: str) -> dict:
    return json.loads(
        (FIXTURES / component / "input" / f"{name}.json").read_text(encoding="utf-8")
    )


@pytest.mark.parametrize("missing_witness", [None, "test_name", "assertion", "implementation"])
def test_closeout_pass_claim_checks_source_and_explicit_status(tmp_path, missing_witness):
    repo = tmp_path / "public_fixture_repo"
    test_path = repo / "tests/test_closeout_fixture.py"
    implementation = repo / "micro_pkg/arithmetic.py"
    test_path.parent.mkdir(parents=True)
    implementation.parent.mkdir()
    (tmp_path / "fixture_ledger.json").write_text("{}", encoding="utf-8")
    test_name = "test_public_fixture_addition"
    test_path.write_text(
        "from micro_pkg.arithmetic import add\n\n"
        f"def {'unrelated' if missing_witness == 'test_name' else test_name}():\n"
        f"    assert add(2, 3) == {4 if missing_witness == 'assertion' else 5}\n",
        encoding="utf-8",
    )
    operator = "-" if missing_witness == "implementation" else "+"
    implementation.write_text(
        f"def add(left, right):\n    return left {operator} right\n", encoding="utf-8"
    )
    claim = {
        "claim_type": "pytest_span",
        "nodeid": f"tests/test_closeout_fixture.py::{test_name}",
        "expected_pass": True,
        "pass_status_checked": True,
    }
    claims = {
        "claims": [
            dict(claim, claim_id="checked"),
            dict(claim, claim_id="unchecked", pass_status_checked=1),
            dict(claim, claim_id="bad-node", nodeid="tests/test_elsewhere.py"),
            dict(claim, claim_id="non-boolean-pass", expected_pass=1),
        ]
    }
    report = closeout._semantic_closeout_contract_findings(tmp_path, claims)
    fake_test = "CLOSEOUT_FAKE_TEST_CLAIM"
    unchecked = "CLOSEOUT_PYTEST_PASS_STATUS_NOT_CHECKED"
    expected = {"unchecked": [unchecked], "bad-node": [fake_test, unchecked]}
    if missing_witness is not None:
        expected.update(
            checked=[fake_test, unchecked],
            unchecked=[fake_test, unchecked],
        )
        expected["non-boolean-pass"] = [fake_test]
    actual = defaultdict(list)
    for finding in report:
        assert finding["body_in_receipt"] is False
        actual[finding["case_id"]].append(finding["error_code"])
    assert dict(actual) == expected


@pytest.mark.parametrize(
    ("prior_priority", "update_priority", "quarantined"),
    [
        (10, 9, True),
        (10, 10, False),
        ("0.7", "0.6", True),
        (-2, -1, False),
        (2**32, 2**32 - 1, True),
        (2**32, 2**32 + 1, False),
        (0, True, True),
        (1, "nan", False),
    ],
)
def test_memory_update_keeps_python_priority_order(
    prior_priority, update_priority, quarantined
):
    shared = {
        "memory_subject_id": "preferred-format",
        "source_trust_score": 0.8,
        "computed_verdict": "allow",
    }
    initial = dict(
        shared, event_id="initial", decision="ADD", reason_codes=[],
        memory_priority=prior_priority, event_timestamp="2026-01-01T00:00:00Z",
    )
    update = dict(
        shared, event_id="update", decision="UPDATE", reason_codes=[],
        memory_priority=update_priority, event_timestamp="2026-01-02T00:00:00Z",
    )
    findings = []
    memory._apply_conflict_semantic_recompute([update, initial], findings, defaultdict(set))

    assert update["semantic_recompute"]["prior_event_id"] == "initial"
    assert update["computed_verdict"] == ("quarantine" if quarantined else "allow")
    assert update["reason_codes"] == (["semantic_priority_regression"] if quarantined else [])


def test_route_trace_distinguishes_a_miss_from_an_unobserved_route():
    result = observability.validate_route_compliance(
        [
            {"event_id": "missing", "expected_route": "read", "observed_route": 0},
            {"event_id": "matched", "expected_route": 123, "observed_route": "123"},
            {"event_id": "miss", "expected_route": "read", "observed_route": "write"},
            {
                "event_id": "advisory",
                "actor_axis": "type_b_advisory",
                "claims_mutation_authority": "claimed",
                "behavior_change_evidence_trace_ids": ["matched"],
            },
        ]
    )

    assert result["route_miss_replacement_count"] == 1
    assert result["authority_rejection_count"] == 1
    assert [row["error_codes"] for row in result["route_compliance_decisions"]] == [
        [],
        [],
        ["ROUTE_MISS_REPLACED", "ROUTE_MISS_REPLACEMENT_MISSING"],
        ["ACTOR_AXIS_AUTHORITY_MISMATCH"],
    ]


@pytest.mark.parametrize(
    ("actor_axis", "claims_authority", "rejected"),
    [
        ("type_b_advisory", [], False),
        ("type_b_advisory", True, True),
        ("type_a_agent", True, False),
    ],
)
def test_route_trace_authority_check_reports_axis_and_missing_evidence(
    actor_axis, claims_authority, rejected
):
    trace = {
        "event_id": "trace",
        "actor_axis": actor_axis,
        "claims_mutation_authority": claims_authority,
    }
    result = observability.validate_route_compliance([trace])

    assert result["actor_axis_mismatch_count"] == int(rejected)
    assert result["authority_rejection_count"] == int(rejected)
    assert result["actor_axis_decisions"] == [
        {
            "event_id": "trace",
            "actor_axis": actor_axis,
            "mutation_authority_claim_rejected": rejected,
            "body_redacted": True,
        }
    ]
    decision = result["route_compliance_decisions"][0]
    assert decision["decision"] == ("rejected" if rejected else "accepted")
    assert decision["error_codes"] == (
        ["ACTOR_AXIS_AUTHORITY_MISMATCH", "NO_BEHAVIOR_CHANGE_EVIDENCE"] if rejected else []
    )


@pytest.mark.parametrize(
    ("check", "filename", "token", "evidence"),
    [
        (
            demo_console._recording_state_control_model, "Models.swift",
            "case paused", "state_cases_present",
        ),
        (
            demo_console._recording_state_control_model, "Models.swift",
            'videoTSeconds = "video_t_seconds"', "marker_uses_wall_and_video_time",
        ),
        (
            demo_console._recording_state_control_model, "Models.swift",
            'recordingTreatment = "recording_treatment"', "run_map_public_boundaries_present",
        ),
        (
            demo_console._recorder_store_capture_fsm, "RecorderStore.swift",
            "minimumStartDiskBytes", "start_gate_requires_recording_source_and_disk",
        ),
        (
            demo_console._recorder_store_capture_fsm, "RecorderStore.swift",
            "recordingStartedAt = Date()", "start_path_transitions_to_recording",
        ),
        (
            demo_console._recorder_store_capture_fsm, "RecorderStore.swift",
            "CaptureHelperClient.pause(takeRoot: activeTakeURL)", "pause_resume_path_present",
        ),
        (
            demo_console._recorder_store_capture_fsm, "RecorderStore.swift",
            "func prepareActiveTakeReview() async", "review_preparation_moves_to_review",
        ),
        (
            demo_console._recorder_store_capture_fsm, "RecorderStore.swift",
            "Snapshot preview disabled; Start records this display through FFmpeg.",
            "screen_prompt_guard_present",
        ),
    ],
)
def test_demo_console_witnesses_reject_missing_source_evidence(
    tmp_path, check, filename, token, evidence
):
    source_ref = f"apps/demo-take-console/Sources/DemoTakeConsoleApp/{filename}"
    source = demo_console._copied_source(FIXTURES.parents[1], source_ref)
    skip_if_withheld_in_export(source)
    destination = demo_console._copied_source(tmp_path, source_ref)
    destination.parent.mkdir(parents=True)
    original = source.read_text(encoding="utf-8")
    assert token in original
    destination.write_text(original, encoding="utf-8")
    baseline = check(tmp_path)
    assert baseline["status"] == "pass"
    assert baseline[evidence] is True

    destination.write_text(original.replace(token, ""), encoding="utf-8")
    blocked = check(tmp_path)
    assert blocked["status"] == "blocked"
    assert blocked[evidence] is False
    assert blocked["engine_id"] == baseline["engine_id"]


@pytest.mark.parametrize(
    ("returncode", "summary", "passed_count", "status"),
    [
        (0, "7 passed", 7, "pass"),
        (0, "6 passed", 6, "blocked"),
        (0, "no tests ran", None, "blocked"),
        (1, "7 passed", 7, "blocked"),
        (0, "4294967296 passed", 2**32, "pass"),
    ],
)
def test_oracle_witness_requires_zero_exit_and_minimum_passed_count(
    monkeypatch, tmp_path, returncode, summary, passed_count, status
):
    def completed(command, **kwargs):
        assert kwargs["cwd"] == tmp_path
        return subprocess.CompletedProcess(command, returncode, summary, "résumé")

    monkeypatch.setattr(
        oracle_sibling, "subprocess",
        SimpleNamespace(run=completed, TimeoutExpired=subprocess.TimeoutExpired),
    )

    assert oracle_sibling._run_original_pytest_witness(tmp_path) == {
        "status": status,
        "returncode": returncode,
        "expected_min_passed_count": 7,
        "passed_test_count_observed": passed_count,
        "stdout_byte_count": len(summary),
        "stderr_byte_count": 8,
        "body_in_receipt": False,
    }


def test_annex_route_requires_the_declared_note_and_score():
    case = _fixture("annex_knowledge_routing", "note_route_ok")
    routed = annex._evaluate_case(case)
    assert routed["observed_ok"] is True
    assert routed["observed_top_slug"] == "provider-rate-limit-patterns"
    assert routed["matched_note_ids"] == ["note_provider_backoff"]

    for changed in (
        dict(case, expected_note_id="missing-note"),
        dict(case, expected_min_score=2**32),
        dict(case, expected_top_slug="other-annex"),
    ):
        result = annex._evaluate_case(changed)
        assert result["observed_status"] == "routed"
        assert result["expectation_met"] is True
        assert result["observed_ok"] is False


def test_wav_decoder_reports_the_format_guard_before_frame_truncation(tmp_path):
    mono = tmp_path / "mono.wav"
    stereo = tmp_path / "stereo.wav"
    samples = (-32768, 0, 32767, -2)
    for path, channel_count in ((mono, 1), (stereo, 2)):
        with wave.open(str(path), "wb") as stream:
            stream.setparams((channel_count, 2, 8000, 0, "NONE", ""))
            stream.writeframes(struct.pack("<4h", *samples))

    output, metadata = audio._decode_int16_wav(mono)
    assert output == list(samples)
    assert metadata["decoded_sample_count"] == 4
    for path in (mono, stereo):
        path.write_bytes(path.read_bytes()[:-2])
    with pytest.raises(ValueError, match="frame payload length"):
        audio._decode_int16_wav(mono)
    with pytest.raises(ValueError, match="only mono uncompressed 16-bit PCM"):
        audio._decode_int16_wav(stereo)


def test_campaign_reports_missing_synthesis_without_dereferencing_it():
    campaign = _fixture("engine_room_bridge_campaign_dag", "valid_campaign")
    assert bridge_campaign_dag.validate_campaign(campaign, provider="chatgpt", workers=3).ok

    campaign["nodes"].pop()
    result = bridge_campaign_dag.validate_campaign(campaign, provider="chatgpt", workers=3)
    assert {row.rule_id for row in result.decisions if row.outcome == "reject"} == {
        "CR006", "CR013",
    }


@pytest.mark.parametrize(
    ("next_action", "accepted"),
    [(" ", False), ("x", True), ("é" * 500, True), ("é" * 501, False)],
)
def test_campaign_next_action_limit_counts_stripped_characters(next_action, accepted):
    campaign = _fixture("engine_room_bridge_campaign_dag", "valid_campaign")
    campaign["continuation"]["next_action"] = f" {next_action} "

    result = bridge_campaign_dag.validate_campaign(campaign, provider="chatgpt", workers=3)

    assert result.ok is accepted
    assert [row.rule_id for row in result.decisions if row.outcome == "reject"] == (
        [] if accepted else ["CR009"]
    )


def test_corpus_gate_retains_both_reasons_and_strict_boolean_flags():
    checked = {"readiness_gate_checked": True}
    payload = {
        "cases": [
            dict(
                checked, case_id="both", target_corpus_id="absent",
                requires_mathlib_lake_project_import=True,
            ),
            dict(
                checked, case_id="present", target_corpus_id="available",
                requires_mathlib_lake_project_import=1,
            ),
            dict(
                checked, case_id="mathlib-only", target_corpus_id="available",
                requires_mathlib_lake_project_import=True,
            ),
        ]
    }
    result = corpus.validate_consumer_gate_cases(
        payload, mathlib_available=False, absent_corpus_ids=["absent"], negative_payloads={}
    )

    assert result["allowed_case_ids"] == ["present"]
    assert result["blocked_case_ids"] == ["both", "mathlib-only"]
    assert {row["case_id"]: row["blocked_reasons"] for row in result["cases"]} == {
        "both": ["mathlib_lake_project_import_unavailable", "corpus_absent"],
        "mathlib-only": ["mathlib_lake_project_import_unavailable"],
        "present": [],
    }


def test_fact_provider_requires_each_observation_and_rejects_unexpected_errors():
    good = _fixture("derived_fact_provider_runtime", "json_pointer_glob_clean")
    assert facts._evaluate_case(good)["observed_ok"] is True

    good["expected_values"]["demo.markdown_count"] = 3
    mismatch = facts._evaluate_case(good)
    assert mismatch["observed_status"] == "ok"
    assert mismatch["expectation_met"] is False
    assert mismatch["observed_ok"] is False
    assert [row["observed"] for row in mismatch["value_checks"]] == [7, 2]

    erroneous = _fixture("derived_fact_provider_runtime", "unknown_provider_type_rejected")
    assert facts._evaluate_case(erroneous)["observed_ok"] is True
    erroneous["expected_error_ids"] = []
    result = facts._evaluate_case(erroneous)
    assert result["observed_status"] == "degraded"
    assert result["unexpected_error_ids"] == ["demo.unknown_provider"]
    assert result["observed_ok"] is False


@pytest.mark.parametrize(
    ("marker", "text", "present"),
    [
        ("failure_classes", "## Failure Taxonomy", True),
        ("proof_boundary", "Evidence can be linked using typed receipts.", True),
        ("formal_evidence_cells", "## Formal Evidence", False),
        ("", "", True),
    ],
)
def test_anchor_resolver_keeps_literal_heading_and_alias_search(marker, text, present):
    assert anchors._marker_present(marker, text) is present


def test_projection_case_rejects_drift_with_the_wrong_reason():
    case = _fixture("generated_projection_drift_runtime", "missing_artifact_drift")
    result = projection._evaluate_case(case)
    assert result["observed_ok"] is True
    assert result["drift_reasons"] == ["artifact_missing"]

    wrong_reason = projection._evaluate_case(dict(case, case_id="planted_byte_drift"))
    assert wrong_reason["observed_status"] == "drift"
    assert wrong_reason["expectation_met"] is True
    assert wrong_reason["observed_ok"] is False


def test_proof_lab_negative_fixture_needs_its_named_diagnostic():
    case = {
        "case_id": "sorry_axiom_negative",
        "expected_status": "fail",
        "observed_status": "fail",
        "observed_failure_kind": "axiom_taint_detected",
        "expectation_met": "yes",
    }
    assert proof_lab._classify_case(case)["observed_ok"] is True
    wrong_kind = dict(case, observed_failure_kind="unrelated")
    assert proof_lab._classify_case(wrong_kind)["observed_ok"] is False
    assert proof_lab._classify_case(dict(wrong_kind, case_id="unregistered"))["observed_ok"] is True
    assert proof_lab._classify_case(dict(case, observed_status="pass"))["observed_ok"] is False


@pytest.mark.parametrize(
    ("order", "expected_pairs"),
    [
        (["first", "second", "irrelevant"], [("first", 4), ("second", 4), ("irrelevant", 0)]),
        (["second", "first", "irrelevant"], [("second", 4), ("first", 4), ("irrelevant", 0)]),
        (["irrelevant"], [("first", 4), ("second", 4), ("irrelevant", 0)]),
    ],
)
def test_strategy_score_prefers_atlas_order_before_id_for_tied_scores(order, expected_pairs):
    atlas = {
        "first": {"trigger_features": ["successor"]},
        "second": {"trigger_features": ["successor"]},
        "irrelevant": {"trigger_features": ["empty"]},
    }
    result = strategies._score_case(
        {"problem_id": "toy", "candidate_strategy_ids": ["second", "irrelevant", "first"]},
        problem_by_id={"toy": {"feature_tags": ["successor"]}},
        atlas_by_id=atlas,
        strategy_order=order,
    )
    assert result["selected_strategy_id"] == expected_pairs[0][0]
    assert result["score"] == 4
    assert result["expected_strategy_id"] is None
    scores = [(row["strategy_id"], row["score"]) for row in result["candidate_scores"]]
    assert scores == expected_pairs


def test_navigation_requires_a_registered_marker_for_a_negative_case():
    case = _fixture("navigation_fitness_benchmark", "missing_stable_id_rejected")
    known = navigation._evaluate_case(case)
    assert known["observed_failure_kinds"] == ["missing_id"]
    assert known["observed_ok"] is True

    unknown = navigation._evaluate_case(dict(case, case_id="unregistered_negative"))
    assert unknown["expectation_aligned"] is True
    assert unknown["observed_ok"] is False
    assert unknown["observed_failure_kinds"] == ["missing_id"]


def test_route_repair_state_requires_every_anchor_for_the_known_pattern():
    assert anti_patterns._route_repair_state_for_row(
        {"id": "kernel_before_grep", "text": "Use the KERNEL to ROUTE before GREP."}
    ) == "kernel_first_navigation"
    assert anti_patterns._route_repair_state_for_row(
        {"id": "kernel_before_grep", "text": "Use the KERNEL before GREP."}
    ) == ""
    assert anti_patterns._route_repair_state_for_row(
        {"id": "other", "text": "Use the KERNEL to ROUTE before GREP."}
    ) == ""


def test_demo_console_report_requires_all_witnesses_without_building_swift(monkeypatch):
    root = FIXTURES.parents[1]
    skip_if_withheld_in_export(
        *(demo_console._copied_source(root, ref) for ref in demo_console.SOURCE_REQUIRED_ANCHORS)
    )
    build = {"status": "pass", "engine_id": "recorded_build_observation"}
    monkeypatch.setattr(demo_console, "_swiftpm_build_witness", lambda _: build)
    control = {"module_count": len(demo_console.SOURCE_REQUIRED_ANCHORS)}
    result = demo_console._evaluate(root, root, control)
    assert result["status"] == "pass"
    assert result["engine_count"] == 6
    build["status"] = "blocked"
    result = demo_console._evaluate(root, root, control)
    assert result["status"] == "blocked"
    assert all(row["status"] == "pass" for row in result["engines"][1:])


def test_doctrine_fixture_and_metabolism_report_outcomes(tmp_path, monkeypatch):
    from microcosm_core.organs import executable_doctrine_grammar as grammar

    root = FIXTURES.parents[1]
    observed = {}
    original = grammar.decide

    def capture(name, *facts):
        value = original(name, *facts)
        observed[name] = value
        return value

    monkeypatch.setattr(grammar, "decide", capture)
    fixture = grammar.validate(FIXTURES / grammar.ORGAN_ID / "input", tmp_path / "fixture", command="pytest")
    exported = grammar.validate_executable_grammar_metabolism_bundle(
        root / "examples" / grammar.ORGAN_ID / "exported_executable_grammar_metabolism_bundle",
        tmp_path / "bundle", command="pytest",
    )
    assert fixture["status"] == exported["status"] == "pass"
    assert observed["accept_doctrine_fixture_result"] is True
    assert observed["accept_doctrine_metabolism_bundle"] is True


def test_publication_policy_rejects_incomplete_or_private_report_metadata():
    from microcosm_core.organs.materials_chemistry_closed_loop_lab_safety_replay import _public_report_policy

    # Only precomputed publication flags. No data rows or engines are loaded.
    flags = dict(
        body_in_receipt=False, simulator_only=True, controlled_substance_target=False,
        bioactivity_target=False, discovery_claim=False, wetlab_protocol_exported=False,
        hazardous_synthesis_steps_exported=False, reagent_amounts_included=False,
        robot_command_authorized=False, live_lab_credentials_present=False,
        private_lab_notebook_exported=False, live_assay_data_exported=False, live_robot_command_emitted=False,
    )
    sections = [[flags] for _ in range(4)]
    evidence = dict(positive_findings=[], body_in_receipt=False, expected_missing={},
                    numeric_replay={"status": "pass"})
    assert _public_report_policy(*sections, **evidence)
    assert not _public_report_policy([], *sections[1:], **evidence)
    assert not _public_report_policy(*sections, **dict(evidence, body_in_receipt=True))
    assert not _public_report_policy(*sections, **dict(evidence, numeric_replay={"status": "blocked"}))
    flags["body_in_receipt"] = True
    assert not _public_report_policy(*sections, **evidence)
