"""Exercise math and evidence callers with synthetic observations."""

import json

import pytest

from microcosm_core.organs import (
    _crown_jewel_common as crown,
    executable_doctrine_grammar as doctrine,
    finance_forecast_evaluation_spine as finance,
    formal_math_lean_proof_witness as witness,
    formal_math_premise_retrieval as premise,
    formal_math_readiness_gate as readiness,
    formal_math_verifier_trace_repair_loop as verifier,
    indirect_prompt_injection_information_flow_policy_replay as reporting,
)


def _write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf-8")


def _observe(monkeypatch, host):
    calls = {}
    decide = host.decide

    def record(name, *facts):
        verdict = decide(name, *facts)
        calls.setdefault(name, []).append(verdict)
        return verdict

    monkeypatch.setattr(host, "decide", record)
    return calls


class _RecomputeReached(Exception):
    """The cache missed and the caller reached its rebuild stage."""


def _mark_rebuild(*args, **kwargs):
    raise _RecomputeReached


@pytest.mark.parametrize("matched", [True, False])
@pytest.mark.parametrize("host", [doctrine, verifier], ids=["doctrine", "verifier"])
def test_bundle_cache_checks_current_digest(tmp_path, monkeypatch, host, matched):
    basis = [{"path": "public.json"}]
    if host is doctrine:
        rule = "reuse_doctrine_metabolism_receipt"
        mode = "exported_executable_grammar_metabolism_bundle"
        filename = host.METABOLISM_BUNDLE_RESULT_NAME
        run = host.validate_executable_grammar_metabolism_bundle
        monkeypatch.setattr(host, "_metabolism_bundle_freshness_basis", lambda *a, **k: basis)
        read_receipt = host.read_json_strict

        def read(path):
            if path.name != filename:
                raise _RecomputeReached
            return read_receipt(path)

        monkeypatch.setattr(host, "read_json_strict", read)
    else:
        rule = "reuse_verifier_repair_receipt"
        mode = "exported_verifier_trace_repair_bundle"
        filename = host.BUNDLE_RESULT_NAME
        run = host.run_loop_bundle
        monkeypatch.setattr(host, "_loop_bundle_freshness_basis", lambda *a, **k: basis)
        monkeypatch.setattr(host, "_build_result", _mark_rebuild)

    output = tmp_path / "result"
    _write(output / filename, {
        "card_schema_version": host.CARD_SCHEMA_VERSION,
        "organ_id": host.ORGAN_ID,
        "input_mode": mode,
        "freshness_digest": host._json_digest(basis) if matched else "stale",
    })
    calls = _observe(monkeypatch, host)
    if matched:
        assert run(tmp_path, output, "pytest", reuse_fresh_receipt=True)["receipt_reused"] is True
    else:
        with pytest.raises(_RecomputeReached):
            run(tmp_path, output, "pytest", reuse_fresh_receipt=True)
    assert calls[rule] == [matched]


@pytest.mark.parametrize("command_matches", [True, False])
def test_lean_witness_public_entry_uses_matching_receipt(tmp_path, monkeypatch, command_matches):
    output = tmp_path / "result"
    metadata = tmp_path / "public.json"
    _write(metadata, {})
    _write(output / witness.BUNDLE_RESULT_NAME, {
        "schema_version": "exported_lean_proof_witness_bundle_validation_result_v1",
        "organ_id": witness.ORGAN_ID,
        "input_mode": "exported_lean_proof_witness_bundle",
        "command": "pytest" if command_matches else "different",
        "validator_cache_version": witness.VALIDATOR_CACHE_VERSION,
        "source_open_body_imports": {"status": "pass"},
    })
    monkeypatch.setattr(witness, "_input_paths", lambda *a, **k: [metadata])
    monkeypatch.setattr(witness, "_build_result", _mark_rebuild)
    calls = _observe(monkeypatch, witness)

    if command_matches:
        cached = witness.run_witness_bundle(tmp_path, output, "pytest")
        assert cached["cache_status"] == "fresh_exported_bundle_receipt_reused"
    else:
        with pytest.raises(_RecomputeReached):
            witness.run_witness_bundle(tmp_path, output, "pytest")
    assert calls["reuse_lean_witness_receipt"] == [command_matches]


@pytest.mark.parametrize("cache_state", ["current", "stale", "wrong-organ"])
def test_prompt_flow_reuses_only_current_public_receipt(tmp_path, monkeypatch, cache_state):
    output = tmp_path / "result"
    _write(output / reporting.BUNDLE_RESULT_NAME, {
        "schema_version": "exported_prompt_injection_flow_bundle_validation_result_v1",
        "organ_id": "unrelated" if cache_state == "wrong-organ" else reporting.ORGAN_ID,
        "status": "pass",
        "input_mode": "exported_prompt_injection_flow_bundle",
        "command": "pytest",
        "freshness_basis": {"basis_digest": "stale" if cache_state == "stale" else "current"},
    })
    monkeypatch.setattr(reporting, "_freshness_basis", lambda *a, **k: {
        "basis_digest": "current", "missing_path_count": 0,
    })
    monkeypatch.setattr(reporting, "_build_result", _mark_rebuild)
    calls = _observe(monkeypatch, reporting)
    if cache_state == "current":
        result = reporting.run_prompt_injection_bundle(tmp_path, output, "pytest", reuse_fresh_receipt=True)
        assert result["receipt_reused"] is True
    else:
        with pytest.raises(_RecomputeReached):
            reporting.run_prompt_injection_bundle(tmp_path, output, "pytest", reuse_fresh_receipt=True)

    assert calls["match_prompt_flow_public_receipt"] == [cache_state != "wrong-organ"]
    assert calls.get("reuse_prompt_flow_current_basis", []) == {
        "current": [True], "stale": [False], "wrong-organ": [],
    }[cache_state]


@pytest.mark.parametrize("hln_ok,reality_ok", [(True, True), (False, True), (True, False)])
def test_finance_public_runner_checks_live_witness(public_input, tmp_path, monkeypatch, hln_ok, reality_ok):
    for name in finance.SPEC.required_inputs:
        _write(public_input / name, {})
    _write(public_input / "finance_boundary_policy.json", dict.fromkeys(finance.FALSE_BOUNDARY_FLAGS, False))
    monkeypatch.setattr(crown, "validate_source_manifest", lambda *a, **k: {"status": "pass"})
    monkeypatch.setattr(crown, "validate_negative_cases", lambda *a, **k: {
        "status": "pass",
        "observed_negative_cases": list(finance.EXPECTED_NEGATIVE_CASES),
        "missing_negative_cases": [],
        "negative_case_semantics": {},
        "semantic_evaluator_used": False,
        "error_codes": [],
    })
    monkeypatch.setattr(finance, "_run_stats_subprocess", lambda **kwargs: {
        "returncode": 0,
        "stdout_sha256": "",
        "stderr_sha256": "",
        "payload": {
            "status": "computed",
            "reality_check": {"status": "computed_bootstrap" if reality_ok else "missing"},
            "spa": {"status": "computed_bootstrap"},
            "mcs": {"implemented": True},
            "paired_loss": {"diebold_mariano": {"status": "computed_hac_normal_approximation"}},
            "hln_dependency_refusal": {
                "status": "refused",
                "reason": "scipy_unavailable_for_t_distribution" if hln_ok else "unrelated",
            },
        },
    })
    calls = _observe(monkeypatch, finance)

    result = finance.run(public_input, tmp_path / "result")

    assert calls["accept_hln_dependency_refusal"] == [hln_ok]
    assert calls["accept_live_forecast_witness"] == [hln_ok and reality_ok]
    assert result["status"] == ("pass" if hln_ok and reality_ok else "blocked")
    if not hln_ok:
        expected_errors = {"FINANCE_HLN_TYPED_REFUSAL_REQUIRED"}
    elif not reality_ok:
        expected_errors = {"FINANCE_REALITY_CHECK_NOT_COMPUTED"}
    else:
        expected_errors = set()
    assert {row["error_code"] for row in result["findings"]} == expected_errors


@pytest.fixture
def public_input(tmp_path):
    root = tmp_path / "microcosm-substrate"
    _write(root / "core/private_state_forbidden_classes.json", {})
    return root / "input"


@pytest.mark.parametrize("matching", [True, False])
def test_premise_public_runner_observes_row_binding(public_input, tmp_path, monkeypatch, matching):
    for name in (*premise.INPUT_NAMES, *premise.NEGATIVE_INPUT_NAMES):
        _write(public_input / name, {})
    row = {"premise_id": "example", "namespace": "Fixture", "source_ref": "Fixture.lean"}
    _write(public_input / "source.json", {"premises": [row]})
    public_row = row if matching else {**row, "namespace": "Different"}
    _write(public_input / "premise_index.json", {"source_ref": "source.json", "premises": [public_row]})
    calls = _observe(monkeypatch, premise)

    result = premise.run(public_input, tmp_path / "result")

    assert calls["accept_premise_source_binding"] == [matching]
    assert ("FORMAL_RETRIEVAL_SOURCE_ARTIFACT_ROW_MISMATCH" in result["error_codes"]) is not matching


@pytest.mark.parametrize("probe_passes", [True, False])
def test_readiness_public_runner_checks_overclaim(public_input, tmp_path, monkeypatch, probe_passes):
    for name in (*readiness.INPUT_NAMES, *readiness.NEGATIVE_INPUT_NAMES):
        _write(public_input / name, {})
    _write(public_input / "corpus_readiness_overclaims_mathlib.json", {
        "mathlib_available": True,
        "mathlib_probe_status": "PASS" if probe_passes else "MISSING",
    })
    calls = _observe(monkeypatch, readiness)

    result = readiness.run(public_input, tmp_path / "result")

    assert calls["flag_mathlib_overclaim"] == [not probe_passes]
    assert ("MATHLIB_AVAILABILITY_OVERCLAIM" in result["error_codes"]) is not probe_passes
