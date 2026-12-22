from itertools import product

import pytest

from microcosm_core.component_replay import _component_execution_state
from plectis.rattle import decide


def test_replay_state_exhausts_boolean_observations():
    for flags in product((False, True), repeat=9):
        expected = (*flags, True).index(True)
        assert decide("replay_state", *flags) == expected, flags


@pytest.mark.parametrize(
    ("status", "accepted", "row", "expected"),
    [
        ("pass", True, {"status": "pass", "receipt_written": True}, "pass"),
        ("pass", False, {"status": "pass"}, "admission_rejected"),
        ("blocked", True, {"status": "pass"}, "admission_rejected"),
        ("blocked", False, {"status": "source_changed", "input_error": "FileNotFoundError"}, "source_changed"),
        ("blocked", False, {"status": "input_changed", "tool_state": "tool_missing"}, "input_changed"),
        ("blocked", False, {"status": "receipt_changed", "receipt_written": True}, "receipt_changed"),
        ("blocked", False, {"input_error": "FileNotFoundError", "tool_state": "tool_missing"}, "missing_input"),
        ("blocked", False, {"status": "missing_native_lean_witness", "tool_state": "tool_missing"}, "tool_unavailable"),
        ("blocked", False, {"required_tool_availability": {"lean_available": True, "lake_available": False}}, "tool_unavailable"),
        ("blocked", False, {"status": "missing_native_lean_witness", "error_code": "unverified"}, "missing_native_witness"),
        ("blocked", False, {"status": "missing_native_lean_lake_witness", "receipt_written": True}, "missing_native_witness"),
        ("blocked", False, {"error_code": "bad_receipt", "error": "failed"}, "admission_rejected"),
        ("blocked", False, {"receipt_written": True, "error": "failed"}, "admission_rejected"),
        ("blocked", False, {"input_error": "PermissionError", "error": "failed"}, "unknown"),
        ("blocked", False, {"required_tool_availability": {"lean_available": True}}, "blocked"),
        ("blocked", False, {}, "blocked"),
    ],
)
def test_component_execution_state_normalizes_host_evidence(status, accepted, row, expected):
    summary = {"status": status, "admission": {"accepted": accepted}, "results": [row]}
    assert _component_execution_state(summary) == expected


@pytest.mark.parametrize("name,size", [("replay_report", 5), ("replay_producer", 7), ("replay_drift", 3)])
def test_lifecycle_priority_including_concurrent_failures(name, size):
    for flags in product((False, True), repeat=size):
        expected = next((n for n, failed in enumerate(flags) if failed), size)
        assert decide(name, *flags) == expected


def test_replay_guards_agree_with_generated_admission_on_each_required_field():
    from microcosm_core.component_replay import _replay_batch
    from plectis.replay import accept

    source = "1" * 64
    spec = dict(component_id="a", input_ref="input", evidence_class="fixture",
                native_kind=1, claim_digest="2" * 64)
    row = {k: v for k, v in spec.items() if k != "native_kind"}
    row.update(source_before=source, source_after=source, input_before="3"*64, input_after="3"*64,
               runner_component_id="a", receipt_component_id="a",
               runner_payload_digest="4"*64, receipt_payload_digest="4"*64, receipt_digest="5"*64,
               runner_status="pass", receipt_status="pass", runner_verdict="pass", receipt_verdict="pass",
               runner_native_kind=1, receipt_native_kind=1, receipt_present=True)
    assert accept([spec], source, [row])
    assert _replay_batch([spec], source, [row], True)
    assert not _replay_batch([spec], source, [row], False)
    assert not _replay_batch([], source, [], True)
    assert not _replay_batch([spec, spec], source, [row, row], True)
    assert not _replay_batch([spec], source, [], True)
    for key, value in row.items():
        bad = {**row, key: {bool: False, int: 0, str: ""}[type(value)]}
        assert not accept([spec], source, [bad]), key
        assert not _replay_batch([spec], source, [bad], True), key


def test_native_witness_policy_and_report_precedence():
    from types import SimpleNamespace
    from microcosm_core.component_replay import replay_verdict
    from microcosm_core.organs import formal_math_lean_proof_witness as witness
    from microcosm_core.organs import lean_proof_search_lab_runtime as lab

    step = SimpleNamespace(organ_id="formal_math_lean_proof_witness")
    observed = dict.fromkeys(witness.EXPECTED_NEGATIVE_CASES)
    row = dict(status="pass", execution_witness_mode="live_lean_lake_execution",
               tool_versions=dict(lean_available=True, lake_available=True),
               lake_build=dict(return_code=0, timed_out=False), compiled_declaration_count=1,
               observed_negative_cases=observed, missing_negative_cases=[])
    assert replay_verdict(step, row) == "pass"
    for change in (dict(synthetic_contract=True), dict(not_a_live_run=True),
                   dict(real_runtime_receipt=False), dict(observed_negative_cases={}),
                   dict(compiled_declaration_count=True), dict(tool_versions={}),
                   dict(lake_build=dict(return_code=False, timed_out=False)),
                   dict(lake_build=dict(return_code=0, timed_out=False, skipped=True))):
        assert replay_verdict(step, row | change) == "missing_native_lean_lake_witness"
    step.organ_id = "lean_proof_search_lab_runtime"
    assert replay_verdict(step, {}) == "missing_verdict"
    assert replay_verdict(step, {"status": "fail", "exercise": {"status": "locked"}}) == "fail"
    assert replay_verdict(step, {"status": "pass", "exercise": {"status": "locked"}}) == "inconsistent_execution_verdict"
    assert replay_verdict(step, {"status": "pass"}) == "missing_native_lean_witness"
    assert replay_verdict(step, dict(status="pass", verification_performed=True,
                          execution_witness_mode=lab.EXECUTION_LIVE, tool_state=lab.TOOL_PRESENT_AND_VERIFIED)) == "pass"
