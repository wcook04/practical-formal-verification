from pathlib import Path

import pytest

from microcosm_core.organs import (
    batch8_policy_engines_capsule as policy,
    batch8_structural_theses_capsule as structural,
)


ROOT = Path(__file__).resolve().parents[1]
LAB_EXERCISE = "lab_contract_audit_deterministic_red_gate"
COLLAPSE = "flag_annotation_collapse"
FORWARD_BREACH = "flag_forward_review_breach"
FORWARD_CASE = "structural_theses_forward_gate_breach_rejected"


def fixture_input(organ_id):
    return ROOT / "fixtures" / "first_wave" / organ_id / "input"


def test_policy_annotation_cases_use_rattle_and_preserve_question_mark_gate(tmp_path, monkeypatch):
    decide = policy.decide
    observed = {}

    def record(name, *facts):
        result = decide(name, *facts)
        if name == COLLAPSE:
            observed[facts] = result
        return result

    monkeypatch.setattr(policy, "decide", record)
    result = policy.run(fixture_input(policy.ORGAN_ID), tmp_path)
    lab = result["exercise"]["runtime_exercises"][LAB_EXERCISE]
    assert result["status"] == lab["status"] == "pass"
    assert lab["green_status"] == "green"
    assert lab["red_status"] == "red"
    assert lab["red_hard_fails"] == ["QUESTION_MARK_OUTPUT"]
    assert observed == {
        (True, True, True, True): True,
        (True, True, True, False): False,
        (False, True, True, True): False,
        (True, False, True, False): False,
        (True, True, False, False): False,
    }


@pytest.mark.parametrize("wrong", [True, False])
def test_policy_annotation_disagreement_blocks_capsule(tmp_path, monkeypatch, wrong):
    decide = policy.decide
    monkeypatch.setattr(
        policy, "decide", lambda name, *facts: wrong if name == COLLAPSE else decide(name, *facts)
    )
    result = policy.run(fixture_input(policy.ORGAN_ID), tmp_path)
    lab = result["exercise"]["runtime_exercises"][LAB_EXERCISE]
    assert result["status"] == lab["status"] == "blocked"
    assert lab["red_hard_fails"] == ["QUESTION_MARK_OUTPUT"]
    assert any(
        finding["error_code"] == "BATCH8_POLICY_ENGINE_RUNTIME_BLOCKED"
        and finding["subject_id"] == LAB_EXERCISE
        for finding in result["findings"]
    )


def test_structural_forward_gate_checks_clean_family_and_refuted_candidate(tmp_path, monkeypatch):
    decide = structural.decide
    observed = {}

    def record(name, *facts):
        result = decide(name, *facts)
        if name == FORWARD_BREACH:
            observed[facts] = result
        return result

    monkeypatch.setattr(structural, "decide", record)
    input_path = fixture_input(structural.ORGAN_ID)
    original = structural.run(input_path, tmp_path)
    rejected = structural.evaluate_negative_case(FORWARD_CASE, input_path, ())
    assert original["status"] == "pass"
    assert original["findings"] == []
    assert original["exercise"]["authority_boundary"]["investment_recommendation_authorized"] is False
    assert rejected["status"] == "blocked"
    assert rejected["observed"]["forward_gate_codes"] == ["FORWARD_GATE_BREACH"]
    assert observed[(True, False, True)] is False
    assert observed[(True, True, False)] is True
    assert observed[(False, True, False)] is False


def test_structural_forward_gate_disagreement_blocks_positive_family(tmp_path, monkeypatch):
    decide = structural.decide
    monkeypatch.setattr(
        structural, "decide", lambda name, *facts: True if name == FORWARD_BREACH else decide(name, *facts)
    )
    result = structural.run(fixture_input(structural.ORGAN_ID), tmp_path)
    assert result["status"] == "blocked"
    assert any(
        finding["error_code"] == "BATCH8_STRUCTURAL_THESES_FORWARD_GATE_DISAGREEMENT"
        for finding in result["findings"]
    )


def test_structural_forward_gate_disagreement_invalidates_rejection_witness(monkeypatch):
    decide = structural.decide
    monkeypatch.setattr(
        structural, "decide", lambda name, *facts: False if name == FORWARD_BREACH else decide(name, *facts)
    )
    result = structural.evaluate_negative_case(
        FORWARD_CASE, fixture_input(structural.ORGAN_ID), ()
    )
    assert result["status"] == "pass"
    assert result["error_codes"] == []
    assert result["observed"]["forward_gate_codes"] == ["FORWARD_GATE_BREACH"]
