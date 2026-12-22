"""Exercise extracted predicates through public metadata and report callers."""

import json

import pytest

from microcosm_core.organs import (
    corpus_readiness_mathlib_absence_gate as corpus,
    macro_projection_import_protocol as projection,
    mathematical_strategy_atlas_hypothesis_scorer as atlas,
    prediction_oracle_reconciliation as oracle,
)


@pytest.mark.parametrize(
    ("claim", "probe_status", "flagged"),
    [
        ({"claims_mathlib_available": True}, "missing", True),
        ({"mathlib_lake_project_import_available": True}, "missing", True),
        ({"claims_mathlib_available": 1}, "missing", False),
        ({"claims_mathlib_available": True}, corpus.PASS, False),
    ],
)
def test_corpus_checks_exact_availability_claims(claim, probe_status, flagged):
    report = corpus.validate_corpus_readiness(
        {},
        negative_payloads={
            "mathlib_available_without_probe": {
                "corpus_id": "synthetic-mathlib", "mathlib_probe_status": probe_status, **claim,
            },
        },
        runtime_source_artifacts={},
    )
    assert report["observed_negative_cases"] == (
        {"mathlib_available_without_probe": ["MATHLIB_AVAILABILITY_OVERCLAIM"]} if flagged else {}
    )


def test_projection_body_request_collects_nested_and_top_level_claims():
    report = {
        "material_id": "top",
        "forbidden_body_requested": True,
        "material_requests": [
            {"material_id": "copy", "body_copied": True},
            {"material_id": "included", "body_included": True},
            {"material_id": "inert", "body_copied": 1, "body_included": "yes"},
            {"material_id": "top", "body_included": True},
        ],
    }
    assert projection._forbidden_body_request(report) == ["copy", "included", "top"]

    report["forbidden_body_requested"] = 1
    report["material_requests"].pop()
    assert projection._forbidden_body_request(report) == ["copy", "included"]


@pytest.mark.parametrize(
    ("cached_manifest", "digest_status", "card_status"),
    [
        ({}, "unavailable", "pass"),
        (["current"], "unavailable", "pass"),
        ({"aggregate_sha256": "current"}, "current", "pass"),
        ({"aggregate_sha256": "stale"}, "stale", "stale_cached_receipt"),
    ],
)
def test_projection_cache_only_compares_a_declared_digest(
    tmp_path, monkeypatch, cached_manifest, digest_status, card_status,
):
    input_dir = tmp_path / "input"
    output_dir = tmp_path / "out"
    input_dir.mkdir()
    output_dir.mkdir()
    (output_dir / projection.BUNDLE_RESULT_NAME).write_text(json.dumps({
        "status": "pass",
        "source_ref_digest_manifest": cached_manifest,
    }), encoding="utf-8")
    observed = []

    def current_digest(refs, *, public_root):
        observed.append(refs)
        return {"aggregate_sha256": "current", "tracked_source_ref_count": 0}

    monkeypatch.setattr(projection, "_source_ref_digest_manifest", current_digest)
    card = projection.projection_bundle_cached_card(input_dir, output_dir)

    checked = digest_status != "unavailable"
    assert observed == ([None] if checked else [])
    assert card["status"] == card_status
    assert card["cache_freshness"]["source_ref_digest_status"] == digest_status
    assert card["cache_freshness"]["source_ref_digest_checked"] is checked


@pytest.mark.parametrize(("declared", "verified"), [(1, True), (True, False), (1.0, False), ("1", False)])
def test_atlas_declaration_preserves_integer_type(declared, verified):
    report = atlas._verify_declared_case_outcomes({"score": declared}, {"score": 1})

    assert report["declared_outcome_verification_pass"] is verified
    assert report["declared_outcome_mismatches"] == (
        [] if verified else [{
            "field": "score",
            "declared_value": {"non_integer_declared_value": repr(declared)},
            "derived_value": 1,
        }]
    )


@pytest.mark.parametrize(
    ("change", "accepted"),
    [
        ({}, True),
        ({"direction_hit": True}, True),
        ({"direction_hit": 0}, False),
        ({"snapshot_price": None}, False),
        ({"predicted_price": "unavailable"}, False),
        ({"realized_price": None}, False),
        ({"abs_error": None}, False),
        ({"pred_error_pct": None}, False),
    ],
)
def test_oracle_numeric_report_rejects_incomplete_rows(change, accepted):
    report = {
        "status": "GRADED",
        "target_id": "synthetic",
        "snapshot_price": 10,
        "predicted_price": "11",
        "realized_price": 9,
        "abs_error": 2,
        "pred_error_pct": 0,
        "direction_hit": False,
        **change,
    }

    rows, summary = oracle._source_faithful_numeric_rows(
        {"results": [report]}, {"global_stock_feed": {"SYNTHETIC": {}}},
    )

    assert summary["row_count"] == int(accepted)
    if accepted:
        assert rows[0]["target_id"] == "SYNTHETIC"
        assert rows[0]["rank"] == 1
        assert rows[0]["percent_delta"] == 0
        assert rows[0]["directional_correct"] is report["direction_hit"]
    else:
        assert rows == []
