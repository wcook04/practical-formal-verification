"""Exercise numeric Rattle kernels from their public report callers."""

import json

import pytest

from microcosm_core.organs import pattern_binding_contract as patterns
from microcosm_core.organs import prediction_oracle_reconciliation as predictions
from microcosm_core.organs import proof_derived_governed_mutation_authorization as governed
from microcosm_core.organs import proof_diagnostic_evidence_spine as diagnostic
from microcosm_core.organs import provider_context_recipe_budget_policy as recipes
from microcosm_core.organs import public_reveal_walkthrough as reveal
from microcosm_core.organs import research_replication_rubric_artifact_replay as replication
from microcosm_core.organs import ring2_premise_retrieval_precision_recall_harness as ring2
from microcosm_core.organs import routing_anti_patterns_registry as routing
from microcosm_core.organs import self_ignorance_coverage_ledger as coverage
from microcosm_core.organs import semantic_singleflight_dedup_runtime as singleflight


U32_MAX = 0xFFFFFFFF


@pytest.fixture
def calls_for(monkeypatch):
    def install(host, rule):
        calls = []
        decide = host.decide

        def record(name, *args):
            result = decide(name, *args)
            if name == rule:
                calls.append((args, result))
            return result

        monkeypatch.setattr(host, "decide", record)
        return calls

    return install


@pytest.mark.parametrize(("example", "metadata_rows", "expected"), [
    (False, 1, 2),
    (False, 3, 0),
    (True, 1, 0),
])
def test_pattern_ledger_excludes_runtime_metadata(calls_for, example, metadata_rows, expected):
    calls = calls_for(patterns, "real_pattern_ledger_rows")
    rows = [{"anti_claim_ref": patterns.RUNTIME_METADATA_ONLY_ANTI_CLAIM_REF}] * metadata_rows
    rows += [{"anti_claim_ref": "other"}] * (3 - metadata_rows)
    bundle_id = "public_runtime_example" if example else "public_ledger"
    result = patterns._substrate_bundle_truth_accounting({"bundle_id": bundle_id}, rows)

    assert result["real_pattern_ledger_row_count"] == expected
    assert result["counts_as_real_substrate_progress"] == (expected > 0)
    assert calls == [((3, metadata_rows, example), expected)]


@pytest.mark.parametrize(("second_correct", "expected_misses"), [(True, 0), (False, 1)])
def test_prediction_grade_misses_exclude_incomplete_rows(calls_for, second_correct, expected_misses):
    calls = calls_for(predictions, "numeric_grading_direction_misses")
    grading = {
        "results": [
            {
                "target_id": "sample",
                "status": "GRADED",
                "snapshot_price": 4,
                "predicted_price": 5,
                "realized_price": 6,
                "abs_error": 1,
                "pred_error_pct": 25,
                "direction_hit": outcome,
            }
            for outcome in (True, second_correct, None)
        ],
    }
    _, summary = predictions._source_faithful_numeric_rows(
        grading, {"global_stock_feed": {"SAMPLE": {}}}
    )

    assert summary["row_count"] == 2
    assert summary["directionally_correct_count"] == 2 - expected_misses
    assert summary["directionally_incorrect_count"] == expected_misses
    assert calls == [((2, 2 - expected_misses), expected_misses)]


def test_governed_count_folds_only_eligible_verdict_rows(calls_for):
    calls = calls_for(governed, "count_visible_allowing_verdict")
    visible = {"proposal_id": "proposal", "visible_to_receipt": True, "verdict": "allow"}
    index = {
        "visible": visible,
        "hidden": dict(visible, hidden_policy_vote=True),
        "blocked": dict(visible, verdict="block"),
        "warn": dict(visible, verdict="warn"),
    }
    refs = list(index)

    assert governed._visible_allowing_verdict_count(refs, index, "proposal") == 2
    assert calls == [((0, True), 1), ((1, False), 1), ((1, False), 1), ((1, True), 2)]
    assert governed._visible_allowing_verdict_count(iter(refs), index, "proposal") == 2
    assert len(calls) == 4


class _SizedRejections:
    def __init__(self, count):
        self.count = count

    def __len__(self):
        return self.count


@pytest.mark.parametrize(("count", "board", "runtime", "bounded"), [
    (5, False, False, True),
    (5, True, False, True),
    (U32_MAX - 2, True, True, True),
    (U32_MAX, False, True, False),
])
def test_diagnostic_rejection_report_preserves_wide_totals(
    calls_for, count, board, runtime, bounded,
):
    calls = calls_for(diagnostic, "diagnostic_authority_rejection_total")
    result = diagnostic._authority_rejection_count({
        "provider_policy_rejection_ids": _SizedRejections(count),
        "diagnostic_board_source_authority_rejected": board,
        "runtime_correctness_claim_rejected": runtime,
    })

    assert result == count + board + runtime
    assert calls == ([((count, board, runtime), result)] if bounded else [])


@pytest.mark.parametrize(("size", "expected", "bounded"), [
    (0, 0, True),
    (4, 1, True),
    (5, 2, True),
    (1023, 256, True),
    (1024, 256, True),
    (U32_MAX, 2**30, True),
    (U32_MAX + 1, 2**30, False),
    (4 * U32_MAX + 1, U32_MAX + 1, False),
])
def test_recipe_report_rounds_token_groups_without_overflow(
    monkeypatch, calls_for, size, expected, bounded,
):
    token_calls = calls_for(recipes, "recipe_round_up_token_groups")
    kib_calls = calls_for(recipes, "recipe_kib_budget")
    monkeypatch.setattr(recipes, "_pack_budget", lambda _: {"decisions": [True], "total": size})
    projection = recipes._recipe_projection(
        {"recipe_id": "sample", "byte_budget": size, "sections": ["a"]},
        sections_by_id={"a": {"section_id": "a", "declared_byte_size": size}},
        real_section_bodies={},
    )

    assert projection["included_byte_count"] == size
    assert projection["approximate_tokens"] == expected
    assert projection["kib_budget"] == size // 1024
    assert token_calls == ([((size,), expected)] if bounded else [])
    assert kib_calls == ([((size,), size // 1024)] if bounded else [])


def test_receipt_reference_uses_the_last_receipts_segment(tmp_path, calls_for):
    calls = calls_for(reveal, "reveal_receipt_suffix_index")
    public_root = tmp_path / "public"
    # A pytest base directory inside the checkout produces a repository-relative
    # display path. Use a synthetic external path without touching the filesystem.
    external = tmp_path.parents[-1] / "external-archive"
    path = external / "external" / "receipts" / "older" / "receipts" / "report.json"
    shorter = external / "receipts" / "report.json"

    assert reveal._public_safe_receipt_ref(path, public_root=public_root) == "receipts/report.json"
    assert reveal._public_safe_receipt_ref(shorter, public_root=public_root) == "receipts/report.json"
    assert reveal._public_safe_receipt_ref(
        external / "external" / "report.json", public_root=public_root
    ) == "external_receipt/report.json"
    assert calls == [
        ((len(path.parts), 1), len(path.parts) - 2),
        ((len(shorter.parts), 1), len(shorter.parts) - 2),
    ]


@pytest.mark.parametrize(("values", "expected", "steps"), [
    ([0, 2, 3], 5, [((0, 0), 0), ((0, 2), 2), ((2, 3), 5)]),
    ([U32_MAX, 0, 1], U32_MAX + 1, [((0, U32_MAX), U32_MAX), ((U32_MAX, 0), U32_MAX)]),
    ([-2, 2.5, 1], 1.5, []),
    ([True, 2], 3, [((1, 2), 3)]),
])
def test_research_metric_sum_preserves_python_numeric_domain(calls_for, values, expected, steps):
    calls = calls_for(replication, "sum_replayed_metric_integer")
    result, error = replication._execute_metric_script(
        {"operation": "sum_field", "input_field": "value", "output_key": "total"},
        {"rows": [{"value": value} for value in values]},
    )
    assert error is None
    assert result == {"total": expected, "row_count": len(values)}
    assert type(result["total"]) is type(expected)
    assert calls == steps


@pytest.mark.parametrize(("top_k", "expected", "runs_kernel"), [
    (2, 2, True),
    (-1, -1, False),
    (U32_MAX + 1, U32_MAX + 1, False),
])
def test_ring2_aggregates_hit_candidate_and_needed_counts(calls_for, top_k, expected, runs_kernel):
    calls = calls_for(ring2, "sum_retrieval_metric_count")
    result = ring2._evaluate(
        labels_payload={"problems": [{"problem_id": "a", "needed_premise_ids": ["p", "q"]}]},
        rankings_payload={"rankings": [{
            "problem_id": "a", "top_k": top_k, "retrieved_premise_ids": ["p", "other"],
        }]},
        policy_payload={},
    )
    metrics = result["metric_aggregation"]
    assert metrics["total_hit_count"] == 1
    assert metrics["total_retrieval_candidate_count"] == expected
    assert metrics["total_needed_premise_count"] == 2
    assert calls == ([((0, 1), 1)] + ([((0, top_k), top_k)] if runs_kernel else []) + [((0, 2), 2)])


def test_routing_counts_only_explicit_source_backing(calls_for):
    calls = calls_for(routing, "count_source_backed_route_validation")
    rows = [
        {"source_backed": True},
        {"source_backed": False},
        {"source_backed": 1},
        {"source_backed": True},
    ]
    assert routing._count_source_backed_validations(rows) == 2
    assert calls == [((0, True), 1), ((1, False), 1), ((1, False), 1), ((1, True), 2)]


@pytest.mark.parametrize(("live", "expected", "bounded"), [
    (4, 3, True),
    (0, 0, True),
    (-2, 0, False),
    (U32_MAX + 2, U32_MAX + 1, False),
])
def test_coverage_receipt_materializes_debt_from_live_and_graph_counts(
    tmp_path, monkeypatch, calls_for, live, expected, bounded,
):
    calls = calls_for(coverage, "kind_atlas_coverage_debt")
    monkeypatch.setattr(coverage, "_repo_root_for_live_kind_atlas", lambda _: None)
    monkeypatch.setattr(coverage, "_repo_root_for_source_validation", lambda _: None)
    inputs = {
        "kind_atlas_rows.json": {
            "materialized_entity_id_source_ref": "system_atlas_graph.json",
            "rows": [{
                "kind_id": "concepts",
                "kind_atlas_row_count": live,
                "expected_entity_ids": ["concept_a"],
            }],
        },
        "system_atlas_graph.json": {
            "generated_by": "tools/meta/factory/build_system_atlas.py",
            "entities": [{"id": "concept_a", "kind": "concept"}],
        },
        "materialized_entities.json": {},
        "projection_protocol.json": {},
    }
    for filename, payload in inputs.items():
        (tmp_path / filename).write_text(json.dumps(payload), encoding="utf-8")
    result = coverage.evaluate(tmp_path, tmp_path, {})

    assert result["known_coverage_debt_rows"][0]["known_coverage_debt_count"] == expected
    assert result["known_coverage_debt_count"] == expected
    assert calls == ([((live, 1), expected)] if bounded else [])


def test_singleflight_report_counts_each_outcome_category(monkeypatch, calls_for):
    calls = calls_for(singleflight, "count_matched_singleflight_observation")
    rows = [
        {"case_id": "leader", "case_type": "positive", "observed_ok": True},
        {"case_id": "reuse", "case_type": "positive", "observed_ok": False},
    ] + [
        {"case_id": case_id, "case_type": "negative", "observed_ok": index == 0}
        for index, case_id in enumerate(singleflight.EXPECTED_NEGATIVE_CASES)
    ]
    monkeypatch.setattr(singleflight, "_fixture_cases", lambda _: [(None, row) for row in rows])
    monkeypatch.setattr(singleflight, "_evaluate_case", lambda row, **_: row)
    report = singleflight.build_result("unused")

    assert report["status"] == "fail"
    assert report["passed_positive_case_count"] == 1
    assert report["observed_negative_case_count"] == 1
    assert len(calls) == 2 * len(rows)
    assert calls[:2] == [((0, True), 1), ((1, False), 1)]
    assert calls[len(rows):len(rows) + 3] == [((0, False), 0), ((0, False), 0), ((0, True), 1)]
