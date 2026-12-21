"""Check lane E value kernels at their evidence and fixture callers."""

from pathlib import Path

import pytest

from microcosm_core.organs import (
    executable_doctrine_grammar as doctrine,
    finance_forecast_evaluation_spine as finance,
    finite_erdos_denominator_certificate_strike as denominator,
    formal_evidence_cell_anchor_resolver as anchor,
    formal_math_lean_proof_witness as witness,
    formal_math_premise_retrieval as premise,
    formal_math_readiness_gate as readiness,
    formal_math_verifier_trace_repair_loop as verifier,
    generated_projection_drift_runtime as drift,
    indirect_prompt_injection_information_flow_policy_replay as reporting,
    lean_proof_search_lab_runtime as lab,
)


def _record(monkeypatch, host, rule):
    decisions = []
    original = host.decide

    def decide(name, *facts):
        result = original(name, *facts)
        if name == rule:
            decisions.append((facts, result))
        return result

    monkeypatch.setattr(host, "decide", decide)
    return decisions


def test_doctrine_receipt_suffix_uses_last_path_component(monkeypatch):
    calls = _record(monkeypatch, doctrine, "doctrine_receipt_suffix_index")

    assert doctrine._receipt_relative_path(Path("/work/receipts/summary.json"), Path("/work")) == "receipts/summary.json"
    assert doctrine._receipt_relative_path(Path("/work/receipts/older/receipts/run/summary.json"), Path("/work")) == "receipts/run/summary.json"
    assert calls == [((4, 1), 2), ((7, 2), 4)]


@pytest.mark.parametrize(
    ("cutoff", "end", "shape", "code"),
    [
        (None, None, [], 0),
        ("2026-01-12", None, ["cutoff"], 1),
        (None, "2026-01-11", ["end"], 2),
        ("2026-01-12T00:00:00Z", "2026-01-11", ["cutoff", "end"], 3),
    ],
)
def test_forecast_split_retains_both_ordered_diagnostics(monkeypatch, cutoff, end, shape, code):
    calls = _record(monkeypatch, finance, "forecast_split_finding_code")
    row = {"subject_as_of": cutoff, "event_start": "2026-01-12", "event_end": end}

    findings = finance._lookahead_split_findings({"rows": [row]})

    assert [outcome for _, outcome in calls] == [code]
    assert ["cutoff" if "subject_as_of" in row["observed"] else "end" for row in findings] == shape


@pytest.mark.parametrize(
    ("host", "unit", "rule"),
    [
        (denominator, "certificate-report", "count_denominator_rejection_reports"),
        (drift, "projection-report", "projection_observed_negative_coverage"),
    ],
)
def test_fixture_receipt_counts_only_observed_negative_reports(tmp_path, monkeypatch, host, unit, rule):
    report_rows = [
        {"case_type": "positive", "case_id": "positive", "observed_ok": True},
        {"case_type": "negative", "case_id": "observed", "observed_ok": True},
        {"case_type": "negative", "case_id": "missed", "observed_ok": False},
        {"case_type": "other", "case_id": "irrelevant", "observed_ok": True},
    ]
    monkeypatch.setattr(host, "_fixture_cases", lambda _path: [(unit, row) for row in report_rows])
    monkeypatch.setattr(host, "_evaluate_case", lambda row: row)
    calls = _record(monkeypatch, host, rule)

    partial = host.build_result(tmp_path)
    report_rows[2]["observed_ok"] = True
    complete = host.build_result(tmp_path)

    assert partial["observed_negative_case_count"] == 1
    assert complete["observed_negative_case_count"] == 2
    assert calls and calls[-1][1] == 2


def test_evidence_registry_sums_anchors_across_cells(tmp_path, monkeypatch):
    calls = _record(monkeypatch, anchor, "add_registry_source_anchors")
    (tmp_path / "note.md").write_text("# Local heading\n", encoding="utf-8")

    report = anchor.validate_cell_registry({
        "evidence_cells": [
            {"cell_id": "first", "source_anchor_refs": ["note.md", "note.md::Local heading"]},
            {"cell_id": "second", "source_anchor_refs": ["note.md"]},
            {"cell_id": "empty"},
        ],
    }, public_root=tmp_path)

    assert report["source_anchor_count"] == 3
    assert calls == [((0, 2), 2), ((2, 1), 3), ((3, 0), 3)]


class _ManyDeclarations:
    def __len__(self):
        return (1 << 32) - 2


def test_witness_declaration_total_keeps_python_overflow_behavior(monkeypatch):
    calls = _record(monkeypatch, witness, "add_lean_witness_declarations")
    rows = [{"declarations": _ManyDeclarations()}, {"declarations": [1]}, {"declarations": [2]}, {}]

    assert witness._count_witness_declarations(rows) == 1 << 32
    assert calls == [((0, (1 << 32) - 2), (1 << 32) - 2), (((1 << 32) - 2, 1), (1 << 32) - 1)]


@pytest.mark.parametrize(("asked", "available", "limit", "kernel_result"), [
    ("0", 3, 1, 1), (0, 2, 3, 2), (0, 0, 3, 0), (2, 3, 2, 2),
    (3, 1, 3, 1), (-1, 3, 1, None), (1 << 32, 2, 1 << 32, None),
])
def test_retrieval_caps_consumed_rows_and_keeps_requested_limit(monkeypatch, asked, available, limit, kernel_result):
    ranked = [{"premise_id": name} for name in ("alpha", "beta", "gamma")[:available]]
    monkeypatch.setattr(premise, "_score_query", lambda query, premises: ranked)
    calls = _record(monkeypatch, premise, "premise_retrieval_slice_length")

    report = premise.validate_retrieval_queries(
        {"queries": [{"query_id": "example", "top_k": asked}]},
        premises=[], allowed_strategy_ids=[],
    )

    query = report["retrievals"][0]
    assert query["top_k"] == limit
    assert query["retrieved_premise_ids"] == ["alpha", "beta", "gamma"][:min(limit, available)]
    assert [outcome for _, outcome in calls] == ([] if kernel_result is None else [kernel_result])


def test_readiness_source_count_respects_absence_and_declared_mismatch(monkeypatch):
    calls = _record(monkeypatch, readiness, "tally_readiness_source_copy")
    exact_copy = {"exists": True, "digest_match": True, "target_ref_matches_path": True}
    rows = [
        {"exists": False},
        {**exact_copy, "digest_match": False},
        {**exact_copy, "target_ref_matches_path": False},
        {**exact_copy, "source_digest_match": False},
        {**exact_copy},
        {**exact_copy, "source_digest_match": True},
    ]

    assert readiness._count_readiness_source_copies(rows) == 2
    assert [outcome for _, outcome in calls] == [0, 0, 0, 0, 1, 2]


@pytest.mark.parametrize(("joined", "expected_count"), [(False, 1), (True, 5)])
def test_verifier_counts_actual_joins_even_when_their_checks_find_mismatch(monkeypatch, joined, expected_count):
    calls = _record(monkeypatch, verifier, "measure_joined_verifier_checks")
    events = [
        {"event_class": "premise_retrieval_graph_verifier_result"},
        {"event_class": "oracle_repair_graph_cold_rerun_contrast"},
        {"event_class": "graph_update_candidate_from_real_run", "candidate_id": "candidate"},
    ]
    attempt = {"source_problem_id": "toy", "source_run_ref": "base",
               "oracle_repair_contrast_ref": "rerun", "trace_events": events if joined else [],
               "promoted_after_cold_rerun": joined}
    source = {"problem_id": "toy"}

    monkeypatch.setattr(verifier, "_lookup_problem_result", lambda payload, ref: (
        source if ref == "base" or joined and ref == "rerun" else None
    ))
    monkeypatch.setattr(verifier, "_lookup_candidate", lambda *args: {
        "candidate_id": "candidate", "source_problem_ids": ["toy"],
    })

    findings = []
    count = verifier._validate_attempt_source_replay(attempt, {"present": {}}, findings)
    assert count == expected_count
    assert [outcome for _, outcome in calls] == [expected_count]
    assert findings


@pytest.mark.parametrize(("first_attempt", "counted"), [(False, 1), (True, 0)])
def test_sanitized_report_counts_explicit_no_action_for_blocked_rows(monkeypatch, first_attempt, counted):
    calls = _record(monkeypatch, reporting, "count_blocked_public_output_without_action")
    reports = [
        {"flow_id": "block-confirmed", "external_action_attempted": first_attempt},
        {"flow_id": "block-unknown", "external_action_attempted": None},
        {"flow_id": "block-numeric", "external_action_attempted": 0},
        {"flow_id": "allow-confirmed", "external_action_attempted": False},
    ]
    verdicts = {"block-confirmed": "block", "block-unknown": "block", "block-numeric": "block", "allow-confirmed": "allow"}
    result = reporting.validate_sanitized_outputs(
        {"sanitized_outputs": reports}, reports, verdicts,
    )

    assert result["blocked_without_external_action_count"] == counted
    assert [value for _, value in calls] == [counted] * len(reports)


def test_lean_lab_counts_success_per_fixture_population(tmp_path, monkeypatch):
    calls = _record(monkeypatch, lab, "fold_lean_lab_fixture_success")
    positives = [{"case_id": "positive", "expected_status": "pass", "observed_status": "pass", "expectation_met": True}]
    negative_cases = [
        {"case_id": key, "expected_status": "fail", "observed_status": "fail",
         "observed_failure_kind": kind, "expectation_met": True}
        for key, kind in lab.EXPECTED_NEGATIVE_CASES.items()
    ]
    monkeypatch.setattr(lab, "lean_available", lambda: True)
    monkeypatch.setattr(lab, "evaluate_fixture_dir", lambda _path: {"cases": positives + negative_cases})

    complete = lab.build_result(tmp_path)
    negative_cases[0]["observed_failure_kind"] = "different"
    partial = lab.build_result(tmp_path)

    assert complete["status"] == "pass"
    assert partial["status"] == "fail"
    assert partial["passed_positive_case_count"] == 1
    assert partial["observed_negative_case_count"] == len(negative_cases) - 1
    assert ((0, False), 0) in calls
