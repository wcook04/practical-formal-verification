"""Exercise verified decisions through public metadata validators and caches."""

import json
import os
from collections import defaultdict

import pytest

from microcosm_core.organs import macro_projection_import_protocol as projection
from microcosm_core.organs import mcp_tool_authority_replay as tool_replay
from microcosm_core.organs import navigation_hologram_route_plane as routes
from microcosm_core.validators import acceptance
from plectis.rattle import decide


@pytest.fixture
def record_decisions(monkeypatch):
    def instrument(host):
        calls = defaultdict(list)

        def record(name, *facts):
            result = decide(name, *facts)
            calls[name].append((facts, result))
            return result

        monkeypatch.setattr(host, "decide", record)
        return calls

    return instrument


def test_assimilation_links_only_qualifying_nothing_receipts(tmp_path, record_decisions):
    calls = record_decisions(acceptance)
    receipt = {
        "receipt_id": "closeout",
        "organ_id": "example",
        "refinement_result": "nothing_to_refine",
        "stewardship_checked": True,
        "next_best_lane_checked": True,
        "reentry_condition": "Check after the input changes",
    }
    landing = {
        "organ_id": "example",
        "closeout_refinement_result": "nothing_to_refine",
        "assimilation_receipt_ref": "closeout",
    }
    payload = {
        "landings": [landing],
        "refinement": {},
        "nothing": {"nothing_to_refine_receipts": [receipt]},
        "missing": {},
    }

    linked = acceptance._validate_rows(payload, tmp_path)
    landing["assimilation_receipt_ref"] = "unknown"
    unresolved = acceptance._validate_rows(payload, tmp_path)
    receipt["next_best_lane_checked"] = False
    ineligible = acceptance._validate_rows(payload, tmp_path)

    assert linked["typed_nothing_to_refine_count"] == 1
    assert linked["blocking_error_codes"] == []
    assert unresolved["blocking_error_codes"] == [
        "PATTERN_ASSIMILATION_CLOSEOUT_RECEIPT_REF_UNRESOLVED"
    ]
    assert ineligible["typed_nothing_to_refine_count"] == 0
    assert ineligible["blocking_error_codes"] == []
    assert calls["assimilation_nothing_row_valid"] == [
        ((True, True, True, True, True), True),
        ((True, True, True, True, True), True),
        ((True, True, True, False, True), False),
    ]


def test_projection_cache_marks_newer_inputs_stale(tmp_path, record_decisions):
    calls = record_decisions(projection)
    policy = tmp_path / projection.PUBLIC_ROOT_POLICY_REL
    policy.parent.mkdir()
    policy.write_text("{}", encoding="utf-8")
    input_dir = tmp_path / "input"
    input_dir.mkdir()
    tracked_input = input_dir / "projection.json"
    tracked_input.write_text("{}", encoding="utf-8")
    out_dir = tmp_path / "out"
    out_dir.mkdir()
    receipt = out_dir / projection.BUNDLE_RESULT_NAME
    receipt.write_text('{"status": "pass"}', encoding="utf-8")
    os.utime(tracked_input, (10, 10))
    os.utime(receipt, (20, 20))

    current = projection.projection_bundle_cached_card(input_dir, out_dir)
    os.utime(tracked_input, (30, 30))
    stale = projection.projection_bundle_cached_card(input_dir, out_dir)

    assert current["status"] == "pass"
    assert current["cache_status"] == "cached_receipt_read"
    assert stale["status"] == "stale_cached_receipt"
    assert stale["cache_freshness"]["stale_top_level_json_count"] == 1
    assert calls["projection_cache_current"] == [
        ((True, 0, False, False), True),
        ((True, 1, False, False), False),
    ]


@pytest.mark.parametrize(("claims_current", "status", "expected_facts", "overclaim"), [
    (True, "stale", (True, False, False), True),
    (False, "stale", (False, False, False), False),
    (True, "pass", (True, True, False), False),
    (True, "current", (True, False, True), False),
])
def test_route_freshness_requires_current_coupling(
    record_decisions, claims_current, status, expected_facts, overclaim,
):
    calls = record_decisions(routes)
    result = routes.validate_summary_freshness({
        "summary_id": "example",
        "claims_current_source_authority": claims_current,
        "source_coupling_status": status,
    })

    expected_codes = ["ROUTE_SUMMARY_OVERCLAIMS_FRESHNESS"] if overclaim else []
    assert [finding["error_code"] for finding in result["findings"]] == expected_codes
    assert calls["route_summary_claim_is_stale"] == [(expected_facts, overclaim)]


def test_tool_cache_requires_matching_basis_and_present_files(
    tmp_path, monkeypatch, record_decisions,
):
    calls = record_decisions(tool_replay)
    input_dir = tmp_path / "microcosm-substrate" / "input"
    input_dir.mkdir(parents=True)
    tracked_input = input_dir / "policy.json"
    out_dir = tmp_path / "out"
    out_dir.mkdir()
    receipt = out_dir / tool_replay.BUNDLE_RESULT_NAME
    monkeypatch.setattr(tool_replay, "_freshness_paths", lambda *_a, **_kw: [tracked_input])
    monkeypatch.setattr(tool_replay, "kernel_identity", lambda _name: "fixture-kernel")

    def save_receipt():
        basis = tool_replay._freshness_basis(input_dir, include_negative=False)
        receipt.write_text(json.dumps({"freshness_basis": basis, "status": "pass"}), encoding="utf-8")

    tracked_input.write_text('{"revision": 1}', encoding="utf-8")
    save_receipt()
    current = tool_replay._fresh_bundle_receipt(input_dir, out_dir)
    tracked_input.write_text('{"revision": 2}', encoding="utf-8")
    stale = tool_replay._fresh_bundle_receipt(input_dir, out_dir)
    tracked_input.unlink()
    save_receipt()
    missing = tool_replay._fresh_bundle_receipt(input_dir, out_dir)

    assert current["status"] == "pass"
    assert current["receipt_reused"] is True
    assert stale is None
    assert missing is None
    assert calls["tool_cached_report_fresh"] == [
        ((True, False), True),
        ((False, False), False),
        ((True, True), False),
    ]
