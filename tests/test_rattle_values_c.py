"""Caller regressions for Rattle arithmetic and case selection."""

import json
import struct
import wave
from pathlib import Path
from types import SimpleNamespace

import pytest

from microcosm_core.organs import (
    batch7_secondary_runtime_capsule as secondary,
    batch8_audio_level_rms_port as audio,
    batch8_compliance_pipeline_capsule as compliance,
    batch8_policy_engines_capsule as policy,
    batch8_structural_theses_capsule as structural,
    batch8_tools_tail_primitives_capsule as tail,
    batch8_validator_checker_capsule as checker,
    batch9_macro_engines_capsule as macro,
    belief_state_process_reward_replay as belief,
    bounded_autonomy_campaign_packet as campaign,
    bridge_campaign_dag_validation as bridge,
)


FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "first_wave"
U32_MAX = 2**32 - 1


@pytest.fixture
def observe(monkeypatch):
    def watch(host):
        calls = {}
        dispatch = host.decide

        def decide(name, *facts):
            result = dispatch(name, *facts)
            calls.setdefault(name, []).append((facts, result))
            return result

        monkeypatch.setattr(host, "decide", decide)
        return calls

    return watch


def test_bid_ranks_preserve_first_size_at_the_best_price(observe):
    calls = observe(secondary)
    bids = [
        {"price": ".05", "size": "30"},
        {"price": ".75", "size": "4"},
        {"price": ".50", "size": "2"},
        {"price": ".75", "size": "12"},
        {"size": "not a priced row"},
    ]
    assert secondary._best_bid_matches_rule(bids, 0.75, 4.0)
    assert not secondary._best_bid_matches_rule(bids, 0.75, 12.0)
    assert calls["stable_clob_bid_weight"][:4] == [
        ((1, 0), 131071), ((3, 1), 262142), ((2, 2), 196605), ((3, 3), 262140)
    ]


def test_wav_payload_count_drives_real_decode(tmp_path, observe):
    calls = observe(audio)
    path = tmp_path / "pair.wav"
    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        stream.writeframes(struct.pack("<2h", -5, 7))

    samples, evidence = audio._decode_int16_wav(path)
    assert samples == [-5, 7]
    assert evidence["frame_count"] == 2
    assert calls["wav_mono_pcm16_payload_bytes"] == [((2,), 4)]

    path.write_bytes(path.read_bytes()[:-2])
    with pytest.raises(ValueError, match="payload length"):
        audio._decode_int16_wav(path)
    assert calls["accept_wav_payload"][-1] == ((1, 2, True, 2, 4), False)

    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        stream.writeframes(struct.pack("<h", 9))
    assert audio._decode_int16_wav(path)[0] == [9]
    assert calls["wav_mono_pcm16_payload_bytes"][-1] == ((1,), 2)


def test_shard_group_charge_excludes_the_third_shard_in_one_group(observe):
    calls = observe(compliance)
    rows = [
        {"id": id_, "concept_group": group}
        for id_, group in (("a", "x"), ("b", "x"), ("c", "x"), ("a", "y"), ("d", "y"))
    ]
    chosen, occupancy, identifiers = compliance._expected_shard_selection(rows, 5)
    assert [row["id"] for row in chosen] == ["a", "b", "d"]
    assert occupancy == {"x": 2, "y": 1}
    assert identifiers == {"a", "b", "d"}
    assert calls["charge_compliance_shard_group"] == [((0,), 1), ((1,), 2), ((0,), 1)]


def test_annotation_collapse_uses_the_matched_character_weight(tmp_path, monkeypatch, observe):
    calls = observe(policy)
    reports = iter([["ANNOTATION_COLLAPSE"], [], [], [], []])
    lab = SimpleNamespace(
        PHASE1_MINERS=["phase1"],
        PHASE2_MINERS=["phase2"],
        compute_lab_contract_audit=lambda _: {"hard_fails": next(reports)},
    )
    monkeypatch.setattr(policy, "_write_green_lab_artifacts", lambda path: None)
    monkeypatch.setattr(policy, "_write_lab_artifact", lambda *args: None)

    assert policy._annotation_collapse_agrees(lab, tmp_path)
    assert calls["weight_annotation_match_count"][:2] == [((9,), 18), ((8,), 16)]


@pytest.mark.parametrize(("case_id", "expected_kind", "expected_codes"), [
    ("structural_theses_survivor_only_rejected", 1, ["BATCH8_STRUCTURAL_THESES_SURVIVOR_ONLY_REJECTED"]),
    ("structural_theses_forward_gate_breach_rejected", 2, ["BATCH8_STRUCTURAL_THESES_FORWARD_GATE_BREACH_REJECTED"]),
    ("structural_theses_control_leak_rejected", 3, ["BATCH8_STRUCTURAL_THESES_CONTROL_LEAK_REJECTED"]),
    ("unrecognized_case", 0, []),
])
def test_structural_case_selection_dispatches_to_the_matching_fixture(
    case_id, expected_kind, expected_codes, tmp_path, monkeypatch, observe
):
    calls = observe(structural)

    def build(theses, realized, **kwargs):
        return {
            "thesis_results": [{"is_control": True, "correctness": "control"}],
            "survivor_only": kwargs["sampling_frame"].get("includes_failed_thesis") is False,
        }

    def validate(family):
        if family["survivor_only"]:
            return [
                {"error_code": code}
                for code in ("NO_LOSER_FLOWED_THROUGH", "NO_NEGATIVE_CONTROL", "SURVIVORSHIP_SAMPLE")
            ]
        if family["thesis_results"][0]["correctness"] == "claim_confirmed_forward":
            return [{"error_code": "CONTROL_LEAK"}]
        return []

    module = SimpleNamespace(
        build_structural_thesis_family=build, validate_structural_thesis_family=validate
    )
    monkeypatch.setattr(
        structural, "_semantic_module_and_probe", lambda _: (module, {"theses": []})
    )
    monkeypatch.setattr(
        structural, "_evaluate_forward_breach", lambda *args: ({"FORWARD_GATE_BREACH"}, True)
    )

    result = structural.evaluate_negative_case(case_id, tmp_path, ())
    assert result["error_codes"] == expected_codes
    assert result["status"] == ("blocked" if expected_codes else "pass")
    assert calls["classify_structural_negative_fixture"][0][1] == expected_kind


@pytest.mark.parametrize(("parsed", "deficit"), [(1, 1), (2, 0), (3, 0)])
def test_shadow_parser_deficit_controls_the_coverage_status(
    parsed, deficit, tmp_path, monkeypatch, observe
):
    calls = observe(tail)
    mod = SimpleNamespace(
        MINER_NODE_TO_LANE={"m1": "a", "m2": "b"},
        SPINE_NODE_ID="spine",
        PREDICT_NODE_TO_LANE={},
        run=lambda *args: {
            "metadata": {"hard_failure": False},
            "data": {"parse_stats": {
                "miners": {"parsed_ok": parsed, "failures_by_type": {"comma_arity": 1}},
                "spine": {"parsed_ok": 1},
                "predictions": {"parsed_ok": 1},
            }},
        },
    )
    monkeypatch.setattr(tail, "_load_copied_module", lambda *args: mod)
    monkeypatch.setattr(tail, "_write_artifact", lambda *args: None)
    result = tail._exercise_shadow({}, tmp_path)
    assert result["miner_parsed_ok"] == parsed
    assert result["status"] == ("blocked" if deficit else "pass")
    assert calls["shadow_missing_miner_tuple_count"] == [((parsed, 2), deficit)]


@pytest.mark.parametrize(("failure_counts", "status"), [
    ((0, 0, 0), "pass"), ((0, 2, 1), "blocked"), ((), "pass")
])
def test_checker_matrix_counts_completed_and_failing_checks(
    failure_counts, status, tmp_path, monkeypatch, observe
):
    calls = observe(checker)
    names = tuple(f"public_checker_{index}" for index in range(len(failure_counts)))
    reports = {
        name: (lambda path, count=count: [{} for _ in range(count)])
        for name, count in zip(names, failure_counts)
    }
    monkeypatch.setattr(checker, "_import_validators", lambda _: SimpleNamespace(**reports))

    result = checker._zero_failure_matrix(tmp_path, names, "public-fixture")
    assert result["checker_count"] == len(names)
    assert result["status"] == status
    assert [row["failure_count"] for row in result["checkers"]] == list(failure_counts)
    weights = [packed for _, packed in calls.get("tally_validator_checker_matrix", [])]
    assert [divmod(value, 65536) for value in weights] == [
        (index, sum(count != 0 for count in failure_counts[:index]))
        for index in range(1, len(failure_counts) + 1)
    ]


def test_mission_wave_waits_for_all_parallel_edges(monkeypatch, observe):
    calls = observe(macro)
    monkeypatch.setattr(
        macro,
        "_source_backed_mission_graph_contract",
        lambda _: {
            "status": "pass", "group_closure_enabled": False,
            "upstream_dependency_walk_enabled": True, "sorted_waves": True,
        },
    )
    nodes = [
        {"id": "a"}, {"id": "b", "dependencies": ["a"]},
        {"id": "target", "dependencies": ["a", "b", "b"]},
    ]
    result = macro.compile_mission_graph(nodes, "target")
    assert result["waves"] == [["a"], ["b"], ["target"]]
    assert result["status"] == "pass"
    assert ((2, True), 3) in calls["advance_mission_edge_degree"]
    assert ((1, False), 0) in calls["advance_mission_edge_degree"]

    nodes[0]["dependencies"] = ["target"]
    result = macro.compile_mission_graph(nodes, "target")
    assert result["status"] == "blocked"
    assert result["cycle_nodes"] == ["a", "b", "target"]


def test_milestone_totals_preserve_signed_and_wider_python_counts(observe):
    calls = observe(macro)
    rows = [
        {"apply_green_commit": {"status": "green", "committed_at": "fixture", "applied_count": number}}
        for number in (3, 4, U32_MAX - 7, 4, -2)
    ]
    result = macro.milestone_quality_accounting(rows)
    assert result["live_quality_eligible_count"] == U32_MAX + 4
    assert result["green_count"] == U32_MAX + 2
    assert ((3, 4), 7) in calls["sum_milestone_applied_rows"]
    assert ((7, U32_MAX - 7), U32_MAX) in calls["sum_milestone_applied_rows"]
    assert all(a + b <= U32_MAX for (a, b), _ in calls["sum_milestone_applied_rows"])


def test_belief_reward_and_semantic_counts_exclude_rejected_rows(observe):
    calls = observe(belief)
    input_dir = FIXTURES / belief.ORGAN_ID / "input"
    payloads = {
        path.stem: json.loads(path.read_text(encoding="utf-8"))
        for path in input_dir.glob("*.json")
    }
    rewards = payloads["reward_events"]
    first = belief.validate_reward_events(rewards)
    assert (first["process_reward_count"], first["outcome_reward_count"]) == (6, 3)
    initial_semantics = belief.validate_semantic_recompute(payloads)
    assert initial_semantics["semantic_recompute_verified_count"] == 6

    next(row for row in rewards["reward_events"] if row["reward_kind"] == "process")[
        "verifier_feedback_ref"
    ] = ""
    rejected = belief.validate_reward_events(rewards)
    assert (rejected["process_reward_count"], rejected["outcome_reward_count"]) == (5, 3)
    assert rejected["status"] == "blocked"
    assert any(not accepted for ((_, accepted), _) in calls["tally_accepted_belief_reward"])

    semantics = belief.validate_semantic_recompute(payloads)
    assert semantics["semantic_recompute_verified_count"] < semantics["semantic_recompute_row_count"]
    assert semantics["semantic_recompute_verified_count"] == (
        semantics["semantic_recompute_row_count"] - semantics["semantic_recompute_blocked_count"]
    )
    assert calls["recomputed_belief_verified_rows"] == [((6, 0), 6), ((6, 1), 5)]


def test_campaign_cap_bounds_drafts_and_duplicate_debt_blocks_report(tmp_path, monkeypatch, observe):
    calls = observe(campaign)
    monkeypatch.setattr(
        campaign, "_campaign_builder_witness",
        lambda *args, **kwargs: {"status": "pass", "returncode": 0, "candidate_target_count": 4},
    )
    gaps = {"gaps": [{"gap_id": "first-gap"}]}
    for name, payload in (
        ("coverage_gaps.json", gaps),
        ("campaign_policy.json", {"max_candidate_count": 2}),
        ("failed_campaign_digests.json", {"failed_digests": [{"digest": "a"}, {"digest": "a"}, {"digest": "b"}]}),
    ):
        (tmp_path / name).write_text(json.dumps(payload), encoding="utf-8")
    result = campaign.evaluate(tmp_path, tmp_path, {})
    assert result["status"] == "blocked"
    assert result["candidate_count"] == 2
    assert result["repeated_failed_digest_count"] == 1
    assert calls["bound_campaign_draft_count"] == [((2, 4), 2)]
    assert calls["count_repeat_campaign_failures"] == [((3, 2), 1)]

    (tmp_path / "campaign_policy.json").write_text(
        json.dumps({"max_candidate_count": 3}), encoding="utf-8"
    )
    (tmp_path / "failed_campaign_digests.json").write_text(
        json.dumps({"failed_digests": [{"digest": "a"}, {"digest": "b"}]}), encoding="utf-8"
    )
    accepted = campaign.evaluate(tmp_path, tmp_path, {})
    assert accepted["status"] == "pass"
    assert accepted["candidate_count"] == 3
    assert accepted["repeated_failed_digest_count"] == 0
    assert calls["count_repeat_campaign_failures"][-1] == ((2, 2), 0)

    unbounded = campaign._candidate_packet_subprocess(
        gaps, {"max_candidate_count": U32_MAX + 1}, tmp_path
    )
    assert unbounded["packet"]["candidate_count"] == 4
    assert calls["bound_campaign_draft_count"] == [((2, 4), 2), ((3, 4), 3)]


def test_bridge_fixture_counts_drive_both_lanes_and_matrix_outcome(tmp_path, observe):
    calls = observe(bridge)
    input_dir = FIXTURES / bridge.ORGAN_ID / "input"
    for path in input_dir.glob("*.json"):
        (tmp_path / path.name).write_bytes(path.read_bytes())

    result = bridge.build_result(tmp_path)
    assert result["status"] == "pass"
    assert result["passed_positive_case_count"] == 2
    assert result["observed_negative_case_count"] == 2

    path = tmp_path / "linear_chain_ok.json"
    unexpected = json.loads(path.read_text(encoding="utf-8"))
    unexpected["expected_ok"] = False
    path.write_text(json.dumps(unexpected), encoding="utf-8")
    result = bridge.build_result(tmp_path)
    assert result["status"] == "fail"
    assert result["passed_positive_case_count"] == 1
    assert result["observed_negative_case_count"] == 2
    assert ((1, False), 1) in calls["accumulate_bridge_observed_fixtures"]
