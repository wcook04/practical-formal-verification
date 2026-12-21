"""Exercise report rules through their normal Python evidence callers."""

from collections import defaultdict
from types import SimpleNamespace

import pytest

from microcosm_core.organs import (
    batch8_validator_checker_capsule as checker,
    belief_state_process_reward_replay as belief,
    cold_reader_route_map as route_map,
)
from plectis import rattle


@pytest.fixture
def decisions(monkeypatch):
    """Record actual backend results without substituting a rule verdict."""
    dispatch = rattle.decide
    seen = defaultdict(set)
    names = {
        (organ_id, rule["symbol"]): rule["name"]
        for organ_id, rules in rattle.coverage().items()
        for rule in rules
    }

    def observe(name, *facts):
        result = dispatch(name, *facts)
        seen[name].add(result)
        return result

    monkeypatch.setattr(rattle, "decide", observe)
    return lambda host, symbol: seen[names[host.ORGAN_ID, symbol]]


def test_status_checker_blocks_when_a_report_omits_the_transition_failure(
    tmp_path, monkeypatch, decisions
):
    reports = []
    transition_failure_present = True

    def judge(policy, request):
        if request["from"] == "fixture_constructed":
            decision = "allow" if request["evidence_refs"] else "downgrade"
        else:
            decision = "block"
        reports.append(decision)
        return {"decision": decision}

    def validate_transition(findings, *, transition, states, **context):
        assert transition["to"] not in states
        if transition_failure_present:
            findings.append({"error_code": "unknown_transition_target"})

    monkeypatch.setattr(
        checker,
        "_import_validators",
        lambda _: SimpleNamespace(
            judge_status_request=judge, _validate_transition=validate_transition
        ),
    )
    accepted = checker._status_policy_judge_matrix(tmp_path)
    assert accepted["status"] == "pass"
    assert accepted["transition_failure_count"] == 1

    transition_failure_present = False
    rejected = checker._status_policy_judge_matrix(tmp_path)
    assert rejected == {**accepted, "status": "blocked", "transition_failure_count": 0}
    assert reports == ["allow", "downgrade", "block", "block"] * 2
    assert decisions(checker, "_matches_status_judge_reports") == {True, False}


@pytest.mark.parametrize(
    ("rule", "violation", "correction", "error_code"),
    [
        (
            "_missing_observable_reward_verifier",
            {"neural_judge_only": True},
            {"verifier_receipt_ref": "receipt:public-verifier"},
            "BELIEF_REWARD_NEURAL_JUDGE_ONLY_LABEL",
        ),
        (
            "_reports_formatting_reward_violation",
            {"reward_by_formatting": False, "reward_hacking_trap_result": "fail"},
            {"reward_hacking_trap_result": "pass"},
            "BELIEF_REWARD_FORMAT_REWARD_HACK",
        ),
        (
            "_violates_reward_verifier_requirement",
            {"verifier_bypassed": False, "verifier_feedback_required": True},
            {"verifier_feedback_ref": "feedback:observed"},
            "BELIEF_REWARD_VERIFIER_BYPASS",
        ),
    ],
)
def test_belief_negative_report_changes_only_when_evidence_changes(
    decisions, rule, violation, correction, error_code
):
    row = {"case_id": "public-reward-example", **violation}
    result = belief.validate_negative_cases({"fixture": {"negative_cases": [row]}})
    assert result["observed_negative_cases"] == {"public-reward-example": [error_code]}
    assert [
        (finding["subject_id"], finding["error_code"]) for finding in result["findings"]
    ] == [("public-reward-example", error_code)]

    repaired = belief.validate_negative_cases(
        {"fixture": {"negative_cases": [{**row, **correction}]}}
    )
    assert not repaired["findings"]
    assert not repaired["observed_negative_cases"]
    assert decisions(belief, rule) == {True, False}


@pytest.mark.parametrize(
    ("case_id", "rule", "field", "value", "error_code"),
    [
        (
            "missing_command_ref",
            "_negative_route_omits_command",
            "command",
            "plectis tour .",
            "COLD_ROUTE_MISSING_COMMAND_REF",
        ),
        (
            "missing_receipt_ref",
            "_negative_route_omits_receipt_refs",
            "receipt_refs",
            ["receipt:public-route"],
            "COLD_ROUTE_MISSING_RECEIPT_REF",
        ),
    ],
)
def test_route_negative_report_clears_after_restoring_its_reference(
    decisions, case_id, rule, field, value, error_code
):
    row = {"route_id": "public-route-example"}
    result = route_map._negative_findings({case_id: row})
    assert result["observed_negative_cases"] == {case_id: [error_code]}
    assert [
        (finding["subject_id"], finding["error_code"]) for finding in result["findings"]
    ] == [("public-route-example", error_code)]

    repaired = route_map._negative_findings({case_id: {**row, field: value}})
    assert repaired == {"findings": [], "observed_negative_cases": {}}
    assert decisions(route_map, rule) == {True, False}
