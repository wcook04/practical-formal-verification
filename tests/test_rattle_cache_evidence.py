"""Check cache receipt eligibility and pattern fixture outcomes at their Python callers."""

import json
from collections import defaultdict
from pathlib import Path
from shutil import copytree

import pytest

from microcosm_core.organs import pattern_binding_contract as pattern
from microcosm_core.organs import proof_derived_governed_mutation_authorization as governed
from microcosm_core.organs import proof_diagnostic_evidence_spine as diagnostic
from microcosm_core.organs import research_replication_rubric_artifact_replay as replication
from microcosm_core.organs import ring2_premise_retrieval_precision_recall_harness as ring2
from microcosm_core.organs import routing_anti_patterns_registry as routing


@pytest.fixture
def record_decisions(monkeypatch):
    def instrument(host):
        calls = defaultdict(list)
        decide = host.decide

        def record(name, *facts):
            result = decide(name, *facts)
            calls[name].append((facts, result))
            return result

        monkeypatch.setattr(host, "decide", record)
        return calls

    return instrument


@pytest.mark.parametrize(("host", "load", "filename", "mode", "rule"), [
    pytest.param(
        pattern, pattern._fresh_substrate_bundle_receipt, pattern.SUBSTRATE_BUNDLE_RESULT_NAME,
        "exported_substrate_bundle", "pattern_bundle_receipt_current", id="pattern",
    ),
    pytest.param(
        diagnostic, diagnostic._fresh_evidence_bundle_receipt, diagnostic.EVIDENCE_BUNDLE_RESULT_NAME,
        "exported_evidence_bundle", "diagnostic_bundle_receipt_current", id="diagnostic",
    ),
])
def test_digest_receipt_requires_matching_metadata_and_freshness(
    tmp_path, record_decisions, host, load, filename, mode, rule,
):
    calls = record_decisions(host)
    receipt = tmp_path / filename
    payload = {
        "card_schema_version": host.CARD_SCHEMA_VERSION,
        "organ_id": host.ORGAN_ID,
        "input_mode": mode,
        "freshness_digest": "sha256:current",
    }
    receipt.write_text(json.dumps(payload), encoding="utf-8")
    cached = load(tmp_path, freshness_digest="sha256:current")
    assert cached["receipt_reused"] is True
    assert cached["freshness_status"] == "current"
    assert load(tmp_path, freshness_digest="sha256:changed") is None
    assert calls[rule] == [
        ((True, True, True, True), True),
        ((True, True, True, False), False),
    ]


@pytest.mark.parametrize(("host", "load", "paths_helper", "mode", "prefix"), [
    pytest.param(
        governed, governed._fresh_authorization_bundle_receipt, "_freshness_paths",
        "exported_governed_mutation_authorization_bundle", "governed", id="governed",
    ),
    pytest.param(
        replication, replication._fresh_replication_bundle_receipt, "_freshness_paths",
        "exported_research_replication_bundle", "replication", id="replication",
    ),
    pytest.param(
        ring2, ring2._fresh_precision_recall_bundle_receipt, "_freshness_paths",
        "exported_ring2_precision_recall_bundle", "ring2", id="ring2",
    ),
    pytest.param(
        routing, routing._fresh_bundle_receipt, "_freshness_input_paths",
        None, "route_registry", id="routing",
    ),
])
def test_bundle_cache_rechecks_tracked_files_and_metadata(
    tmp_path, monkeypatch, record_decisions, host, load, paths_helper, mode, prefix,
):
    calls = record_decisions(host)
    input_dir = tmp_path / "microcosm-substrate"
    input_dir.mkdir()
    tracked = input_dir / "bundle.json"
    tracked.write_text('{"revision": 1}', encoding="utf-8")
    monkeypatch.setattr(host, paths_helper, lambda directory, **_: [directory / tracked.name])
    receipt = tmp_path / host.BUNDLE_RESULT_NAME
    command = "validate public fixture"
    payload = {
        "organ_id": host.ORGAN_ID,
        "status": "pass",
        "command": command,
    }
    kwargs = {}
    if mode is not None:
        payload.update(schema_version=f"{mode}_validation_result_v1", input_mode=mode)
        kwargs["command"] = command

    def save_receipt():
        basis = host._freshness_basis(input_dir, include_negative=False)
        receipt.write_text(json.dumps(dict(payload, freshness_basis=basis)), encoding="utf-8")
        return basis

    basis = save_receipt()
    cached = load(input_dir, tmp_path, **kwargs)
    assert cached["receipt_reused"] is True
    assert cached["freshness_basis"] == basis

    tracked.write_text('{"revision": 2}', encoding="utf-8")
    assert load(input_dir, tmp_path, **kwargs) is None
    tracked.unlink()
    save_receipt()
    assert load(input_dir, tmp_path, **kwargs) is None

    if mode is not None:
        payload["status"] = "blocked"
        save_receipt()
        assert load(input_dir, tmp_path, **kwargs) is None
        assert calls[f"{prefix}_cached_metadata_eligible"] == [
            ((True, True, True, True), True),
            ((True, True, True, True), True),
            ((True, True, True, True), True),
            ((True, True, False, True), False),
        ]
    assert calls[f"{prefix}_cached_basis_current"] == [
        ((True, True), True),
        ((False, True), False),
        ((True, False), False),
    ]


@pytest.mark.parametrize("negative_case_present", [True, False])
def test_pattern_fixture_requires_negative_case_coverage(
    tmp_path, record_decisions, negative_case_present,
):
    calls = record_decisions(pattern)
    public_fixture = (
        Path(__file__).resolve().parents[1] / "fixtures/first_wave/pattern_binding_contract/input"
    )
    input_dir = tmp_path / "fixtures/first_wave/pattern_binding_contract/input"
    copytree(public_fixture, input_dir)
    if not negative_case_present:
        (input_dir / "duplicate_pattern_id_conflict.jsonl").unlink()

    report = pattern.validate(input_dir, tmp_path / "receipts")

    assert report["status"] == ("pass" if negative_case_present else "blocked")
    expected_missing = [] if negative_case_present else ["duplicate_pattern_binding_conflict"]
    assert report["missing_negative_cases"] == expected_missing
    assert calls["pattern_fixture_ready"] == [
        ((negative_case_present, True), negative_case_present),
    ]
