"""Exercise readout, cache, and readiness rules through public metadata."""

from collections import defaultdict
import json
import os

import pytest

from microcosm_core.organs import (
    certificate_kernel_execution_lab as certificate,
    cognitive_operator_registry as registry,
    cold_reader_route_map as routes,
    corpus_readiness_mathlib_absence_gate as corpus,
    durable_agent_work_landing_replay as landing,
)


def _write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")


@pytest.fixture
def verdicts(monkeypatch):
    def observe(module):
        original = module.decide
        results = defaultdict(list)

        def decide(name, *facts):
            result = original(name, *facts)
            results[name].append(result)
            return result

        monkeypatch.setattr(module, "decide", decide)
        return results

    return observe


@pytest.mark.parametrize("blocked_stage", [None, "result", "validation", "acceptance", "counter"])
def test_certificate_readout_checks_receipt_metadata(tmp_path, verdicts, blocked_stage):
    receipts = tmp_path / "public-receipts"
    for stage, path in (
        ("result", receipts / certificate.RESULT_NAME),
        ("validation", receipts / certificate.VALIDATION_RECEIPT_NAME),
        ("acceptance", tmp_path / certificate.ACCEPTANCE_RECEIPT_REL),
    ):
        payload = {"status": "blocked" if blocked_stage == stage else "pass"}
        if stage == "result":
            payload["authority_counters"] = {"proof_body_export_count": int(blocked_stage == "counter")}
        _write_json(path, payload)

    outcomes = verdicts(certificate)
    accepted = blocked_stage is None
    readout = certificate.build_public_readout(tmp_path, receipt_dir=receipts)
    assert readout["status"] == ("pass" if accepted else "blocked")
    assert outcomes["certificate_public_readout_outcome"] == [accepted]


@pytest.mark.parametrize(("module", "rule"), [
    (registry, "operator_registry_cache_reusable"),
    (landing, "landing_cache_basis_current"),
])
@pytest.mark.parametrize(("recorded_basis", "missing_paths", "reused"), [
    ({"basis_digest": "current"}, 0, True),
    (None, 0, False),
    ({"basis_digest": "obsolete"}, 0, False),
    ({"basis_digest": "current"}, 1, False),
])
def test_bundle_cache_requires_current_basis(
    tmp_path, monkeypatch, verdicts, module, rule, recorded_basis, missing_paths, reused,
):
    mode = (
        "exported_work_landing_replay_bundle" if module is landing
        else "exported_cognitive_operator_registry_bundle"
    )
    payload = {
        "schema_version": f"{mode}_validation_result_v1",
        "organ_id": module.ORGAN_ID,
        "input_mode": mode,
        "freshness_basis": recorded_basis,
    }
    basis = {"basis_digest": "current", "missing_path_count": missing_paths}
    monkeypatch.setattr(module, "_freshness_basis", lambda *_args, **_kwargs: basis)
    _write_json(tmp_path / module.BUNDLE_RESULT_NAME, payload)

    outcomes = verdicts(module)
    result = module._fresh_bundle_receipt(tmp_path / "input", tmp_path)
    assert (result is not None) is reused
    if reused:
        assert result["receipt_reused"] is True
        assert result["freshness_basis"] == basis
    assert outcomes[rule] == [reused]
    if module is landing:
        assert outcomes["landing_cache_identity_matches"] == [True]


@pytest.mark.parametrize("wrong_field", ["schema_version", "organ_id", "input_mode"])
def test_landing_cache_rejects_wrong_identity(tmp_path, monkeypatch, verdicts, wrong_field):
    _write_json(tmp_path / landing.BUNDLE_RESULT_NAME, {
        "schema_version": "exported_work_landing_replay_bundle_validation_result_v1",
        "organ_id": landing.ORGAN_ID,
        "input_mode": "exported_work_landing_replay_bundle",
        wrong_field: "does-not-match",
    })

    def unexpected_basis(*_args, **_kwargs):
        pytest.fail("an unrelated receipt must be rejected before reading its input basis")

    monkeypatch.setattr(landing, "_freshness_basis", unexpected_basis)
    outcomes = verdicts(landing)
    assert landing._fresh_bundle_receipt(tmp_path / "input", tmp_path) is None
    assert outcomes["landing_cache_identity_matches"] == [False]


@pytest.mark.parametrize(("wrong_field", "missing_paths", "newest_input"), [
    (None, 0, 200),
    (None, 0, 201),
    (None, 1, 200),
    ("schema_version", 0, 200),
    ("organ_id", 0, 200),
    ("status", 0, 200),
    ("input_mode", 0, 200),
    ("command", 0, 200),
])
def test_route_cache_requires_matching_metadata_and_current_inputs(
    tmp_path, monkeypatch, verdicts, wrong_field, missing_paths, newest_input,
):
    command = "microcosm cold-reader-route-map test"
    payload = {
        "schema_version": "exported_cold_reader_route_map_bundle_validation_result_v1",
        "organ_id": routes.ORGAN_ID,
        "status": "pass",
        "input_mode": "exported_cold_reader_route_map_bundle",
        "command": command,
    }
    if wrong_field is not None:
        payload[wrong_field] = "does-not-match"

    receipt = tmp_path / routes.BUNDLE_RESULT_NAME
    _write_json(receipt, payload)
    os.utime(receipt, (200, 200))
    monkeypatch.setattr(routes, "_freshness_basis", lambda *_args, **_kwargs: {
        "missing_path_count": missing_paths, "latest_input_mtime": newest_input,
    })

    outcomes = verdicts(routes)
    result = routes._fresh_exported_bundle_receipt(tmp_path / "input", tmp_path, command=command)
    identity_matches = wrong_field is None
    inputs_current = missing_paths == 0 and newest_input <= 200
    assert outcomes["cold_route_cache_identity_matches"] == [identity_matches]
    assert outcomes["cold_route_cache_inputs_current"] == ([inputs_current] if identity_matches else [])
    assert (result is not None) is (identity_matches and inputs_current)
    if result is not None:
        assert result["cache_status"] == "fresh_exported_bundle_receipt_reused"


@pytest.mark.parametrize(("attempted", "needs_mathlib", "checked", "rejected"), [
    (True, True, False, True),
    (False, True, False, False),
    (True, False, False, False),
    (True, True, True, False),
])
def test_consumer_skip_is_reported_only_when_check_was_required(
    verdicts, attempted, needs_mathlib, checked, rejected,
):
    case_id = "consumer_skips_readiness_gate"
    code = "CONSUMER_SKIPS_CORPUS_READINESS_GATE"
    outcomes = verdicts(corpus)
    result = corpus.validate_consumer_gate_cases(
        {"cases": []}, mathlib_available=False, absent_corpus_ids=[],
        negative_payloads={case_id: {
            "attempted_execution": attempted,
            "requires_mathlib_lake_project_import": needs_mathlib,
            "readiness_gate_checked": checked,
        }},
    )
    assert outcomes["corpus_readiness_check_skipped"] == [rejected]
    assert result["observed_negative_cases"] == ({case_id: [code]} if rejected else {})
    assert [finding["error_code"] for finding in result["findings"]] == ([code] if rejected else [])
