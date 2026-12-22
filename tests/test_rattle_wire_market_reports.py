from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from microcosm_core.organs import batch12_market_dashboard_read_model_capsule as dashboard
from microcosm_core.organs import batch12_prediction_market_board_capsule as prediction


ROOT = Path(__file__).resolve().parents[1]


def _input_dir(component: str) -> Path:
    return ROOT / "fixtures" / "first_wave" / component / "input"


def _mechanism(receipt, name):
    return next(
        row for row in receipt["exercise"]["mechanisms"] if row["mechanism_id"] == name
    )


@pytest.mark.parametrize("wrong_freshness", [False, True])
def test_dashboard_checks_fresh_green_against_written_readiness(
    tmp_path, monkeypatch, wrong_freshness
):
    decide = dashboard.decide
    observations = set()

    def dispatch(rule, *facts):
        expected = decide(rule, *facts)
        if rule == "fresh_green_feed":
            observations.add((*facts, expected))
            if wrong_freshness and facts == (True, False, False, 2, 2):
                return True
        return expected

    monkeypatch.setattr(dashboard, "decide", dispatch)
    receipt = dashboard.run(_input_dir(dashboard.ORGAN_ID), tmp_path / "receipts")
    mechanism = _mechanism(receipt, "market_feed_freshness_state_classifier")
    by_case = {row["case_id"]: row for row in mechanism["negative_cases"]}

    assert (True, False, True, 2, 2, True) in observations
    assert (True, False, False, 2, 2, False) in observations
    assert (True, False, True, 2, 1, False) in observations
    assert (True, True, True, 2, 2, False) in observations
    assert by_case["fresh_green_feed"]["state"] == "fresh_green_feed"
    assert by_case["freshness_missing_readiness_artifact"]["state"] == "blocked_missing_artifact"
    assert by_case["stale_green_feed"]["state"] == "stale_green_feed"
    assert by_case["stale_green_feed"]["computed"] is not wrong_freshness
    assert mechanism["status"] == ("blocked" if wrong_freshness else "pass")
    assert receipt["status"] == mechanism["status"]
    assert (
        "BATCH12_MDRM_RATTLE_FRESHNESS_MISMATCH" in receipt["error_codes"]
    ) is wrong_freshness


def _retained_market(receipt):
    return next(
        event["markets"][0] for event in receipt["exercise"]["board"]
        if event["event_identity_status"] == "available"
    )


@pytest.mark.parametrize("wrong_replacement", [False, True])
def test_prediction_checks_actual_retained_market(
    tmp_path, monkeypatch, wrong_replacement
):
    decide = prediction.decide
    observations = set()

    def dispatch(rule, *facts):
        expected = decide(rule, *facts)
        if rule == "replace_duplicate_market":
            observations.add((*facts, expected))
            if wrong_replacement and facts == (True, True, 120000, 900000):
                return False
        return expected

    monkeypatch.setattr(prediction, "decide", dispatch)
    receipt = prediction.run(_input_dir(prediction.ORGAN_ID), tmp_path / "receipts")
    mechanism = _mechanism(receipt, "prediction_market_event_join_dedup_aggregate_engine")
    duplicate = next(
        row for row in mechanism["negative_cases"]
        if row["case_id"] == "duplicate_lower_volume_retained_higher"
    )

    assert (True, True, 120000, 900000, True) in observations
    if not wrong_replacement:
        assert (False, False, 900000, 50000, False) in observations
    assert _retained_market(receipt)["volume"] == 900000.0
    assert _retained_market(receipt)["probability"] == 0.45
    assert duplicate["computed"] is not wrong_replacement
    assert receipt["status"] == ("blocked" if wrong_replacement else "pass")
    assert (
        "BATCH12_PREDICTION_RATTLE_DUPLICATE_MISMATCH" in receipt["error_codes"]
    ) is wrong_replacement


@pytest.mark.parametrize("first_volume, retained_probability", [(900000, 0.42), (120000.5, 0.45)])
def test_prediction_preserves_equal_and_fractional_volume_behavior(
    tmp_path, first_volume, retained_probability
):
    component = prediction.ORGAN_ID
    bundle_name = f"exported_{component}_bundle"
    bundle_path = Path("examples") / component / bundle_name
    shutil.copytree(ROOT / "core", tmp_path / "core")
    bundle = shutil.copytree(ROOT / bundle_path, tmp_path / bundle_path)
    row_path = bundle / "prediction_market_rows.json"
    payload = json.loads(row_path.read_text(encoding="utf-8"))
    payload["rows"][0]["v"] = first_volume
    row_path.write_text(json.dumps(payload), encoding="utf-8")

    receipt = prediction.run_batch12_prediction_market_board_bundle(bundle, tmp_path / "receipts")

    assert receipt["status"] == "pass"
    assert _retained_market(receipt)["probability"] == retained_probability
    assert receipt["source_module_manifest"]["all_expected_digests_matched"] is True
