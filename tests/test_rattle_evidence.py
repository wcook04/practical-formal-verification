"""Exercise evidence decisions through their Python callers using local metadata."""

import json

import pytest

from microcosm_core.organs import corpus_readiness_mathlib_absence_gate as corpus
from microcosm_core.organs import finance_forecast_evaluation_spine as finance
from microcosm_core.organs import formal_math_premise_retrieval as premise
from microcosm_core.organs import formal_math_readiness_gate as readiness


@pytest.fixture
def record_decision(monkeypatch):
    def instrument(host, target):
        original = host.decide
        calls = []

        def record(name, *facts):
            verdict = original(name, *facts)
            if name == target:
                calls.append((facts, verdict))
            return verdict

        monkeypatch.setattr(host, "decide", record)
        return calls

    return instrument


@pytest.mark.parametrize(("status", "reason", "facts", "accepted"), [
    ("refused", "scipy_unavailable_for_t_distribution", (True, True), True),
    ("computed", "scipy_unavailable_for_t_distribution", (False, True), False),
    ("refused", "insufficient_observations", (True, False), False),
])
def test_finance_checks_hln_refusal(
    tmp_path, monkeypatch, record_decision, status, reason, facts, accepted,
):
    calls = record_decision(finance, "accept_hln_dependency_refusal")
    payload = {
        "status": "computed",
        "reality_check": {"status": "computed_bootstrap"},
        "spa": {"status": "computed_bootstrap"},
        "mcs": {"implemented": True},
        "paired_loss": {"diebold_mariano": {"status": "computed_hac_normal_approximation"}},
        "hln_dependency_refusal": {"status": status, "reason": reason},
    }
    monkeypatch.setattr(finance, "_run_stats_subprocess", lambda **_: {
        "returncode": 0, "payload": payload, "stdout_sha256": "", "stderr_sha256": "",
    })

    result = finance._evaluate_payloads(
        tmp_path, {"status": "pass"}, matrix={}, paired={},
        policy=dict.fromkeys(finance.FALSE_BOUNDARY_FLAGS, False),
    )

    assert calls == [(facts, accepted)]
    assert result["status"] == ("pass" if accepted else "blocked")
    assert [row["error_code"] for row in result["findings"]] == (
        [] if accepted else ["FINANCE_HLN_TYPED_REFUSAL_REQUIRED"]
    )


@pytest.mark.parametrize(("public_row", "facts", "accepted"), [
    ({"premise_id": "example", "namespace": "Fixture"}, (True, True), True),
    ({"premise_id": "example", "namespace": "Different"}, (True, False), False),
    ({"premise_id": "missing", "namespace": "Fixture"}, (False, False), False),
])
def test_premise_binds_public_row_to_source(tmp_path, record_decision, public_row, facts, accepted):
    calls = record_decision(premise, "accept_premise_source_binding")
    source = tmp_path / "source.json"
    source_row = {"premise_id": "example", "namespace": "Fixture", "source_ref": "Fixture.lean"}
    source.write_text(json.dumps({"premises": [source_row]}), encoding="utf-8")

    result = premise._validate_source_artifact(
        {"source_ref": source.name, "premises": [dict(public_row, source_ref="Fixture.lean")]},
        input_dir=tmp_path, public_root=tmp_path,
    )

    assert calls == [(facts, accepted)]
    assert result["status"] == ("pass" if accepted else "blocked")
    assert [(row["error_code"], row["subject_id"]) for row in result["findings"]] == (
        [] if accepted else [("FORMAL_RETRIEVAL_SOURCE_ARTIFACT_ROW_MISMATCH", public_row["premise_id"])]
    )


@pytest.mark.parametrize(("attempted", "requires_mathlib", "checked", "flagged"), [
    (True, True, False, True),
    (True, True, True, False),
    (True, False, False, False),
    (False, True, False, False),
])
def test_corpus_flags_a_skipped_readiness_check(
    record_decision, attempted, requires_mathlib, checked, flagged,
):
    calls = record_decision(corpus, "corpus_readiness_check_skipped")
    result = corpus.validate_consumer_gate_cases(
        {}, mathlib_available=False, absent_corpus_ids=[],
        negative_payloads={"consumer_skips_readiness_gate": {
            "case_id": "consumer",
            "attempted_execution": attempted,
            "requires_mathlib_lake_project_import": requires_mathlib,
            "readiness_gate_checked": checked,
        }},
    )

    assert calls == [((attempted, requires_mathlib, checked), flagged)]
    assert result["observed_negative_cases"] == (
        {"consumer_skips_readiness_gate": ["CONSUMER_SKIPS_CORPUS_READINESS_GATE"]}
        if flagged else {}
    )


@pytest.mark.parametrize(("claim", "available", "probe", "facts", "flagged"), [
    (True, True, "PASS", (True, False, False), True),
    (False, True, "PASS", (False, True, True), False),
    (False, True, "MISSING", (False, True, False), True),
    (False, False, "MISSING", (False, False, False), False),
])
def test_readiness_flags_mathlib_overclaim(record_decision, claim, available, probe, facts, flagged):
    calls = record_decision(readiness, "flag_mathlib_overclaim")
    result = readiness.validate_corpus_readiness({}, {
        "claims_mathlib_available": claim,
        "mathlib_available": available,
        "mathlib_probe_status": probe,
    })

    assert calls == [(facts, flagged)]
    assert result["observed_negative_cases"] == (
        {"corpus_readiness_overclaims_mathlib": ["MATHLIB_AVAILABILITY_OVERCLAIM"]}
        if flagged else {}
    )
