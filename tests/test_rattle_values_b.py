import subprocess

import pytest

from microcosm_core.organs import (
    batch10_live_source_drift_capsule as drift,
    batch11_saturation_engines_capsule as saturation,
    batch12_market_dashboard_read_model_capsule as dashboard,
    batch12_prediction_market_board_capsule as prediction,
    batch12_release_claim_language_gate as release,
    batch4_proof_authority_runtime as proof,
    batch5_authority_systems_capsule as authority,
    batch6_unsurfaced_primitives_capsule as primitives,
    batch7_demo_take_console_capsule as console,
    batch7_macro_engines_capsule as macro,
    batch7_oracle_sibling_capsule as oracle,
)


U32_MAX = (1 << 32) - 1


def test_drift_receipt_counts_only_observed_stale_differences():
    rows = [
        {"source_ref": "different", "current_sha256": "current", "stale_recorded_sha256": "old"},
        {"source_ref": "unchanged", "current_sha256": "current", "stale_recorded_sha256": "current"},
        {"source_ref": "missing", "current_sha256": "current"},
    ]
    matrix = drift._digest_refresh_matrix({"digest_drift_rows": rows}, {})
    assert matrix["stale_digest_count"] == 1
    assert drift._digest_refresh_matrix(
        {"digest_drift_rows": rows[1:]}, {}
    )["stale_digest_count"] == 0


@pytest.mark.parametrize(
    ("first", "second", "expected"),
    [(0, 1439, 1), (1439, 0, 1), (0, 720, 720), (0, 721, 719), (11, 11, 0),
     (-6, 6, 12), (0, 1441, -1), (0.5, 1439, 1.5), (0, U32_MAX + 1, 1440 - (U32_MAX + 1))],
)
def test_affinity_shortest_clock_arc(first, second, expected):
    assert saturation._circular_distance_minutes(first, second) == expected


def test_stockgrid_detail_rank_adds_direct_usd_bonus():
    assert saturation._stockgrid_detail_score({"company": "A", "flow": 12})[0] == 2
    assert saturation._stockgrid_detail_score({"company": "B", "flow_usd": 12})[0] == 5
    assert saturation._stockgrid_detail_score({"company": "C", "flow_usd": "missing"})[0] == 2


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        ({"success_count": "3", "target_count": "7"}, 4),
        ({"success_count": 8, "target_count": 7}, 0),
        ({"success_count": -3, "target_count": U32_MAX + 1}, U32_MAX + 4),
        ({}, 0),
    ],
)
def test_dashboard_readiness_shortfall(evidence, expected):
    assert dashboard._readiness_success_shortfall(evidence) == expected


def test_prediction_witness_checks_each_adjacent_pair():
    class Board:
        def __init__(self):
            self.windows = []

        def _prediction_market_board(self, rows, *, polymarket_artifact):
            self.windows.append([row["market_slug"] for row in rows])
            return [{"markets": rows}]

    board = Board()
    rows = [
        {"market_slug": slug, "outcome": "Yes", "volume": volume}
        for slug, volume in (("a", 12), ("b", 2), ("c", 7))
    ]
    assert prediction._prediction_pairs_agree_with_rattle(board, rows, {})
    assert board.windows == [["a"], ["b"], ["c"], ["a", "b"], ["b", "c"]]
    empty = Board()
    assert prediction._prediction_pairs_agree_with_rattle(empty, [], {})
    assert empty.windows == []
    singleton = Board()
    assert prediction._prediction_pairs_agree_with_rattle(singleton, rows[:1], {})
    assert singleton.windows == [["a"]]
    assert prediction._pair_window_stop(U32_MAX - 1, U32_MAX) == U32_MAX
    assert prediction._pair_window_stop(U32_MAX, U32_MAX + 2) == U32_MAX + 2
    assert prediction._computed_market_negative_total(3, 5) == 8
    assert prediction._computed_market_negative_total(0, U32_MAX) == U32_MAX
    assert prediction._computed_market_negative_total(1, U32_MAX) == U32_MAX + 1


def test_release_claim_report_kind_prioritizes_active_blockers():
    assert release._public_claim_gate_status(0, 0) == "clear"
    assert release._public_claim_gate_status(0, 1) == "clear_boundary_only"
    assert release._public_claim_gate_status(1, 1) == "active_claim_blocked"
    assert release._public_claim_gate_status(U32_MAX + 1, 0) == "active_claim_blocked"


@pytest.mark.parametrize(
    ("status", "expected", "load_bearing"),
    [
        ("pass", "live_compile_pass", True),
        ("blocked", "live_compile_reject", True),
        ("unavailable", "recorded_probe_unavailable", False),
        (None, "unknown_probe_state", False),
    ],
)
def test_public_compile_receipt_boundary(status, expected, load_bearing):
    result = proof._lean_lake_compile_boundary(status, "observed")
    assert result["compile_boundary_status"] == expected
    assert result["compile_boundary_load_bearing"] is load_bearing
    assert result["compile_boundary_error_class"] == "observed"


def test_public_compile_boundary_preserves_non_string_short_circuit():
    class PassStatus:
        def __eq__(self, other):
            assert other == "pass"
            return True

    result = proof._lean_lake_compile_boundary(PassStatus(), None)
    assert result["compile_boundary_status"] == "live_compile_pass"


def test_trace_tape_omission_uses_actual_retained_prefix():
    result = authority._trace_tape_exercise({"spans": [{"text": "x" * 80}], "max_chars": 60})
    assert result["tape_preview"] == f"{'x' * 12}\n#r0001 omitted_trace_bytes"
    assert result["omission_receipt"] == {"omitted_byte_count": 68, "pointer_count": 1}

    fits = authority._trace_tape_exercise({"spans": [{"text": "x" * 60}], "max_chars": 60})
    assert fits["tape_preview"] == "x" * 60
    assert fits["omission_receipt"] == {"omitted_byte_count": 0, "pointer_count": 0}

    negative = authority._trace_tape_exercise({"max_chars": -1})
    assert negative["tape_preview"] == "\n#r0001 omitted_trace_bytes"
    assert negative["omission_receipt"] == {"omitted_byte_count": 0, "pointer_count": 0}
    oversized = authority._trace_tape_exercise({"spans": [{"text": "x"}], "max_chars": U32_MAX + 1})
    assert oversized["tape_preview"] == "x"


@pytest.mark.parametrize(
    ("started", "resumed", "expected"),
    [
        ("2026-05-31T10:00:10Z", "2026-05-31T11:00:25+01:00", 15.0),
        ("2026-05-31T10:00:10Z", "2026-05-31T10:01:25Z", 75.0),
        ("2026-05-31T10:00:10Z", "2026-05-31T10:00:10.500Z", 0.5),
        ("2026-05-31T10:00:10Z", "2026-05-31T10:00:08Z", -2.0),
        ("1969-12-31T23:59:59Z", "1970-01-01T00:00:01Z", 2.0),
    ],
)
def test_pause_duration_in_public_report_metadata(started, resumed, expected):
    actual = primitives._public_pause_seconds(started, resumed)
    assert type(actual) is float and actual == expected


@pytest.mark.parametrize(
    ("exit_or_exception", "expected_status", "expected_error"),
    [
        (0, "pass", None),
        (-9, "blocked", None),
        (FileNotFoundError(), "blocked", "BATCH7_DEMO_TAKE_WITNESS_COMMAND_MISSING"),
        (subprocess.TimeoutExpired(["public-fixture"], 1), "blocked", "BATCH7_DEMO_TAKE_WITNESS_TIMEOUT"),
    ],
)
def test_console_witness_metadata_routes_mimicked_execution(
    monkeypatch, tmp_path, exit_or_exception, expected_status, expected_error
):
    def witness(command, **kwargs):
        if isinstance(exit_or_exception, Exception):
            raise exit_or_exception
        return subprocess.CompletedProcess(command, exit_or_exception, "Build complete!", "")

    monkeypatch.setattr(console.subprocess, "run", witness)
    result = console._run_public_witness(["public-fixture"], cwd=tmp_path)
    assert result["status"] == expected_status
    assert result.get("error_code") == expected_error
    assert result["body_in_receipt"] is False


@pytest.mark.parametrize("value", [0.0, 3.0, 3.5, 4.0, 3.6, -1.0, 2**31, 2**31 - 0.5])
def test_macro_calc_target_gap_preserves_float_arithmetic(value):
    assert macro._calculator_median_target_gap(value) == abs(value - 3.5)


def test_oracle_quartet_artifacts_are_counted_by_observed_status():
    artifacts = [{"status": "BLOCKED"}, {"status": "READY"}, [], {"status": "READY"}, {}]
    assert oracle._artifact_status_counts(artifacts) == {"BLOCKED": 1, "READY": 2, "None": 1}
    assert oracle._artifact_status_counts([]) == {}
    assert oracle._advance_artifact_status_tally(U32_MAX) == U32_MAX + 1
