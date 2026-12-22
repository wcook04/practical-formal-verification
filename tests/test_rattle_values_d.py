"""Exercise Rattle value kernels through metadata readers and report builders."""

import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from microcosm_core.engine_room import demo, derived_fact_provider_engine as provider
from microcosm_core.organs import (
    bridge_phase_continuity_runtime as bridge,
    certificate_kernel_execution_lab as certificate,
    cognitive_operator_registry as registry,
    cold_reader_route_map as routes,
    concurrency_mission_control as concurrency,
    corpus_readiness_mathlib_absence_gate as corpus,
    doctrine_fact_claim_audit as doctrine,
    durable_agent_work_landing_replay as landing,
    egress_self_compliance_audit as egress,
)


ROOT = Path(__file__).resolve().parents[1]
U32_MAX = 2**32 - 1


@pytest.fixture
def observe(monkeypatch):
    def watch(module, rule):
        original = module.decide
        calls = []

        def decide(name, *args):
            result = original(name, *args)
            if name == rule:
                calls.append((args, result))
            return result

        monkeypatch.setattr(module, "decide", decide)
        return calls

    return watch


@pytest.mark.parametrize(("enabled", "written", "skipped"), [(True, 2, 1), (False, 0, 3)])
def test_bridge_write_allowance_counts_observed_blocks(
    tmp_path, monkeypatch, observe, enabled, written, skipped,
):
    paths = [tmp_path / name for name in ("a.json", "blocked.json", "c.json")]
    checked_paths = []
    monkeypatch.setattr(bridge, "receipt_writes_enabled", lambda: enabled)

    def check(path):
        checked_paths.append(path)
        return path.name == "blocked.json"

    monkeypatch.setattr(bridge, "tracked_receipt_write_blocked", check)
    calls = observe(bridge, "bridge_receipt_write_allowance")
    status = bridge._receipt_write_status(paths)
    assert (status["written_count"], status["skipped_count"]) == (written, skipped)
    assert checked_paths == (paths if enabled else [])
    assert calls == [((3, int(enabled), enabled), written)]
    assert not any(path.exists() for path in paths)


def test_certificate_analyzer_accumulates_metadata_across_files(tmp_path, observe):
    (tmp_path / "One.lean").write_text("theorem first : True := by trivial\ndef a := 1\n", encoding="utf-8")
    (tmp_path / "Two.lean").write_text("theorem second : True := by trivial\n", encoding="utf-8")
    (tmp_path / "Zero.lean").write_text("-- no declarations\n", encoding="utf-8")
    calls = observe(certificate, "certificate_analyzer_declaration_total")
    result = certificate._analyze_lean_project(tmp_path, public_root=tmp_path, source_project_dir=tmp_path)
    assert result["declaration_count"] == 3
    assert calls == [((0, 2), 2), ((2, 1), 3), ((3, 0), 3)]


def test_registry_report_counts_only_active_operator_rows(monkeypatch, observe):
    source = ROOT / "fixtures/first_wave/cognitive_operator_registry/input"
    original_load = registry._load_payloads

    def load_with_retired_row(*args, **kwargs):
        payloads = original_load(*args, **kwargs)
        payloads["operator_registry"]["operators"][0]["status"] = "retired"
        return payloads

    monkeypatch.setattr(registry, "_load_payloads", load_with_retired_row)
    calls = observe(registry, "registry_active_operator_step")
    result = registry._build_result(
        source, command="metadata test", input_mode="first_wave_fixture", include_negative=True,
    )
    assert result["active_operator_count"] == 2
    assert any(active for (_, active), _ in calls)
    assert any(not active for (_, active), _ in calls)
    assert result["active_operator_count"] == calls[-1][1]
    assert result["active_operator_count"] == sum(active for (_, active), _ in calls)


@pytest.mark.parametrize(("shows", "expected"), [([], 0), (["alpha beta", "gamma"], 1)])
def test_route_signal_report_subtracts_blocked_signals(observe, shows, expected):
    calls = observe(routes, "route_supported_mechanism_count")
    result = routes._mechanism_signal_support({"shows": shows}, corpus_normalized="alpha beta")
    assert result["supported_signal_count"] == expected
    assert calls == [((len(shows), len(shows) - expected), expected)]


@pytest.mark.parametrize(("counts", "expected", "dispatch"), [
    ((0, 0, 0, 0), 0, 0),
    ((1, 2, 4, 8), 15, 15),
    ((U32_MAX, 0, 0, 0), U32_MAX, U32_MAX),
    ((U32_MAX, 5, 0, 0), U32_MAX + 5, U32_MAX),
    ((-2, 2, 0, 0), 0, None),
])
def test_authority_collapse_tally_preserves_signed_and_wide_metadata(observe, counts, expected, dispatch):
    fields = (
        "authority_collapse_count", "provider_repair_bridge_authority_collapse_count",
        "task_ledger_residual_replay_authority_collapse_count", "lane_self_status_authority_count",
    )
    calls = observe(concurrency, "concurrency_authority_collapse_total")
    result = concurrency._bridge_authority_membrane(dict(zip(fields, counts)), {})
    assert result["authority_collapse_count"] == expected
    assert calls == ([] if dispatch is None else [(counts, dispatch)])


@pytest.mark.parametrize(("target_ref", "receipt_suffix", "receipts_index_offset"), [
    ("receipts/parent/receipts/run", "receipts/run", 2),
    ("receipts/runs/today", "receipts/runs/today", 0),
])
def test_corpus_receipt_ref_uses_last_receipts_path_component(
    tmp_path, monkeypatch, observe, target_ref, receipt_suffix, receipts_index_offset,
):
    target = tmp_path / target_ref
    artifact = target / corpus.BUNDLE_RESULT_NAME
    monkeypatch.setattr(corpus, "_build_result", lambda *args, **kwargs: {
        "corpora": [], "consumer_gate_cases": [], "readiness_board": {},
    })
    monkeypatch.setattr(corpus, "_common_receipt", lambda result, **fields: fields)
    writes = []
    monkeypatch.setattr(corpus, "write_json_atomic", lambda *args: writes.append(args))
    calls = observe(corpus, "corpus_receipt_suffix_start")

    result = corpus.run_projection_bundle(tmp_path, target)
    assert result["receipt_paths"] == [f"{receipt_suffix}/{corpus.BUNDLE_RESULT_NAME}"]
    assert writes[0][0] == artifact
    assert writes[0][1]["receipt_paths"] == result["receipt_paths"]
    receipts_index = len(tmp_path.parts) + receipts_index_offset
    reverse_offset = len(artifact.parts) - 1 - receipts_index
    assert calls == [((len(artifact.parts), reverse_offset), receipts_index)]


@pytest.mark.parametrize(("token", "expected"), [("0", "a"), ("2", "c"), ("-3", "a"), ("-1", "c")])
def test_json_pointer_uses_physical_array_offsets(observe, token, expected):
    calls = observe(provider, "fact_pointer_array_offset")
    assert provider.resolve_json_pointer({"items": ["a", "b", "c"]}, f"/items/{token}") == expected
    index = int(token)
    assert calls == [((3, abs(index), index < 0), index if index >= 0 else 3 + index)]


@pytest.mark.parametrize(("token", "projects"), [
    ("3", True), ("-4", True), (str(U32_MAX + 1), False), ("bad", False),
])
def test_json_pointer_preserves_missing_array_token_and_cause(observe, token, projects):
    calls = observe(provider, "fact_pointer_array_offset")
    with pytest.raises(KeyError) as raised:
        provider.resolve_json_pointer(["a", "b", "c"], f"/{token}")
    assert raised.value.args == (token,)
    assert isinstance(raised.value.__cause__, ValueError if token == "bad" else IndexError)
    assert bool(calls) is projects


def test_json_pointer_preserves_list_subclass_index_dispatch(observe):
    class CustomArray(list):
        def __getitem__(self, index):
            return index

    calls = observe(provider, "fact_pointer_array_offset")
    assert provider.resolve_json_pointer(CustomArray(["a"]), "/-1") == -1
    assert calls == []


def test_doctrine_blocks_only_unbound_observations_outside_detector_cases(
    tmp_path, monkeypatch, observe,
):
    inputs = [
        {"case_id": "detector", "expect_unbound": True, "markdown": "2"},
        {"case_id": "clean", "markdown": "0"},
        {"case_id": "first-blocker", "markdown": "2"},
        {"case_id": "second-blocker", "markdown": "1"},
    ]
    (tmp_path / "numeric_claims.json").write_text(json.dumps({"cases": inputs}), encoding="utf-8")
    module = SimpleNamespace(
        FactAssertion=lambda **fields: fields,
        find_unbound_numeric_claims=lambda text, _assertions: [{"number": "7"}] * int(text),
    )
    monkeypatch.setattr(doctrine, "_load_derived_fact_module", lambda **kwargs: module)
    calls = observe(doctrine, "doctrine_blocking_numeric_claim_total")
    findings = []
    result = doctrine._evaluate_numeric_claims(input_dir=tmp_path, source_manifest={}, findings=findings)
    assert result["unbound_numeric_detection_count"] == 5
    assert result["unbound_numeric_detector_case_count"] == 1
    assert result["unbound_numeric_blocking_count"] == 3
    assert calls == [((0, 2), 2), ((2, 1), 3)]


def test_landing_report_counts_only_attempts_with_prior_validation(observe):
    commit_attempt = sorted(landing.COMMIT_ATTEMPT_STATUSES)[0]
    rows = [
        {"landing_status": commit_attempt, "validation_precedes_commit_attempt": True},
        {"landing_status": commit_attempt, "validation_precedes_commit_attempt": False},
        {"landing_status": "", "validation_precedes_commit_attempt": True},
        {"landing_status": commit_attempt, "validation_precedes_commit_attempt": True},
    ]
    calls = observe(landing, "landing_validation_order_pass_step")
    result = landing.validate_work_landing_runs({"work_landing_runs": rows}, {})
    assert result["validation_order_required_count"] == 3
    assert result["validation_order_pass_count"] == 2
    assert calls == [((0, True, True), 1), ((1, True, False), 1), ((1, False, False), 1), ((1, True, True), 2)]


def test_egress_report_separates_positive_and_negative_observation_tallies(
    tmp_path, monkeypatch, observe,
):
    rows = [
        {"case_id": "green", "case_type": "positive", "observed_ok": True},
        {"case_id": "missed", "case_type": "negative", "observed_ok": False},
        {"case_id": "observed", "case_type": "negative", "observed_ok": True},
    ]
    monkeypatch.setattr(egress, "_fixture_cases", lambda _path: [(tmp_path, row) for row in rows])
    monkeypatch.setattr(egress, "_evaluate_case", lambda row: dict(row))
    calls = observe(egress, "egress_fixture_observation_step")
    result = egress.build_result(tmp_path)
    assert result["passed_positive_case_count"] == 1
    assert result["observed_negative_case_count"] == 1
    assert [args[1] for args, _ in calls] == [True, False, False, False, False, True]


@pytest.mark.parametrize(("failed_capsules", "expected_passed", "status"), [
    (frozenset(), 3, "pass"), (frozenset({"second"}), 2, "fail"),
])
def test_engine_room_counts_capsule_outcomes_without_running_capsules(
    tmp_path, monkeypatch, observe, failed_capsules, expected_passed, status,
):
    capsules = [
        SimpleNamespace(capsule_id=name, jewel_targets=(name,))
        for name in ("first", "second", "third")
    ]
    monkeypatch.setattr(demo, "CAPSULES", capsules)
    monkeypatch.setattr(demo, "run_capsule", lambda exercise, *, root: {
        "status": "blocked" if exercise.capsule_id in failed_capsules else "pass",
    })
    calls = observe(demo, "engine_room_capsule_pass_step")
    result = demo.run_demo(root=tmp_path)
    assert result["status"] == status
    assert result["passed_capsule_count"] == expected_passed
    assert len(calls) == 3
    assert calls[-1][1] == expected_passed
