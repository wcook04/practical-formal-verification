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
