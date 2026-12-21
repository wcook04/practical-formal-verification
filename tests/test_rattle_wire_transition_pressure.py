from __future__ import annotations

import json
from pathlib import Path

import pytest

from microcosm_core.organs import batch8_validator_checker_capsule as validator
from microcosm_core.organs import batch9_macro_engines_capsule as engines


ROOT = Path(__file__).resolve().parents[1]
VALIDATOR_BUNDLE = (
    ROOT / "examples/batch8_validator_checker_capsule/exported_batch8_validator_checker_capsule_bundle"
)
ENGINES_BUNDLE = (
    ROOT / "examples/batch9_macro_engines_capsule/exported_batch9_macro_engines_capsule_bundle"
)
ADMISSION_BODY = ENGINES_BUNDLE / "source_modules/system/lib/admission_consumer.py"


@pytest.mark.parametrize("allow_missing_requirement", [False, True])
def test_public_status_policy_engine_checks_transition_requirements(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, allow_missing_requirement: bool
) -> None:
    original = validator.decide
    observations = {}

    def decide(rule: str, *args: bool) -> bool:
        actual = original(rule, *args)
        if rule == "satisfy_transition_requirements":
            observations[args] = actual
            if allow_missing_requirement and args == (True, False, True, True):
                return True
        return actual

    monkeypatch.setattr(validator, "decide", decide)
    result = validator.run_batch8_validator_checker_bundle(
        VALIDATOR_BUNDLE, tmp_path / "receipts", command="pytest"
    )
    assert observations[(False, False, True, True)] is True
    assert observations[(True, True, True, True)] is True
    assert observations[(True, False, True, True)] is False
    assert observations[(True, True, True, False)] is False
    status_engine = next(
        row for row in result["exercise"]["engines"]
        if row["engine_id"] == "status_policy_judge_matrix"
    )
    assert status_engine["public_runtime_source_only"] is True
    expected_status = "blocked" if allow_missing_requirement else "pass"
    assert status_engine["status"] == expected_status
    assert result["status"] == expected_status
    if allow_missing_requirement:
        assert "BATCH8_VALIDATOR_CHECKER_ENGINE_BLOCKED" in result["error_codes"]


def _pressure_quote() -> dict:
    manifest = json.loads((ENGINES_BUNDLE / engines.PROBE_MANIFEST_NAME).read_text())
    return manifest["positive_fixture"]["host_pressure"]["quote"]


@pytest.mark.parametrize(
    ("recommendation", "should_block", "attach_allowed", "available", "policy", "decision_status"),
    [
        ("run_now", False, False, True, "auto", "allowed_by_admission"),
        ("run_now", True, False, True, "auto", "allowed_by_admission"),
        ("render_summary_before_launch", True, False, True, " AUTO ", "blocked"),
        ("queue_until_pressure_clears", True, False, True, "auto", "blocked"),
        ("use_cached_output", True, False, True, "auto", "blocked"),
        ("queue_until_pressure_clears", True, True, True, "auto", "attach_allowed"),
        ("queue_until_pressure_clears", True, False, False, "auto", "no_available_host_pressure_admission"),
        ("queue_until_pressure_clears", True, False, True, "warn", "warn_only"),
        ("queue_until_pressure_clears", True, False, True, "off", "skipped_by_policy"),
    ],
)
def test_source_backed_admission_matches_public_pressure_decisions(
    recommendation: str,
    should_block: bool,
    attach_allowed: bool,
    available: bool,
    policy: str,
    decision_status: str,
) -> None:
    quote = _pressure_quote()
    quote["recommendation"] = recommendation
    quote["host_pressure_attach_allowed"] = attach_allowed
    quote["host_pressure_admission"]["status"] = "available" if available else "missing"
    quote["host_pressure_admission"]["should_block_run"] = should_block
    result = engines.source_backed_admission_decision(quote, policy, ADMISSION_BODY)
    assert result["status"] == "pass"
    assert result["decision_status"] == decision_status
    assert result["allow"] is (decision_status != "blocked")
    assert result["source_body_loaded"] is True
    assert result["source_contract_findings"] == []


def test_wrong_pressure_decision_blocks_evidence_even_when_source_loads(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    original = engines.decide
    quote = _pressure_quote()
    quote["host_pressure_admission"]["should_block_run"] = True
    quote["host_pressure_admission"].pop("decision")
    quote["host_pressure_admission"]["admission"]["decision"] = "require_operator_override"

    def decide(rule: str, *args: bool) -> bool:
        actual = original(rule, *args)
        if rule == "block_host_pressure_action":
            assert args == (True, False, True, True, True)
            assert actual is True
            return False
        return actual

    monkeypatch.setattr(engines, "decide", decide)
    result = engines.source_backed_admission_decision(quote, "auto", ADMISSION_BODY)
    assert result["status"] == result["source_contract_status"] == "blocked"
    assert result["decision_status"] == "blocked"
    assert result["allow"] is False
    assert result["result"] == "explicit_override_required"
    assert result["source_contract_findings"] == [{
        "code": "host_pressure_block_decision_mismatch",
        "module_id": engines.HOST_PRESSURE_MODULE_ID,
    }]
