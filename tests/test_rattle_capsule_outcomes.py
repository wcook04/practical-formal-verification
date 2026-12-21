"""Check that capsule outcome rules consume and preserve real public evidence."""

import json
import shutil
from pathlib import Path

import pytest

from conftest import skip_if_withheld_in_export
from microcosm_core.organs import (
    batch10_live_source_drift_capsule as drift,
    batch11_saturation_engines_capsule as saturation,
    batch12_market_dashboard_read_model_capsule as dashboard,
    batch12_prediction_market_board_capsule as prediction,
    batch12_release_claim_language_gate as release_claims,
    batch4_proof_authority_runtime as proof_authority,
    batch8_audio_level_rms_port as audio,
    batch8_structural_theses_capsule as structural,
    batch8_validator_checker_capsule as validator_checker,
)


ROOT = Path(__file__).resolve().parents[1]

# Copied source bodies whose exact digests and anchors an exercise requires. A
# standalone export withholds these, so the exercise blocks there before any rule runs.
REQUIRED_SOURCE_BODIES = {
    saturation: tuple(
        ROOT / "examples" / saturation.ORGAN_ID
        / "exported_batch11_saturation_engines_capsule_bundle/source_modules/ai_workflow/tools/meta/dissemination"
        / name
        for name in (
            "build_holographic_research_bundle.py",
            "portability_gate.py",
            "projection_secret_scan.py",
        )
    ),
}


def _changed_input(tmp_path, host, file_name, fields, value):
    public_root = tmp_path / "microcosm-substrate"
    relative = Path("fixtures") / "first_wave" / host.ORGAN_ID / "input"
    examples = Path("examples") / host.ORGAN_ID
    shutil.copytree(ROOT / "core", public_root / "core")
    shutil.copytree(ROOT / examples, public_root / examples)
    input_dir = shutil.copytree(ROOT / relative, public_root / relative)

    file = input_dir / file_name
    payload = json.loads(file.read_text(encoding="utf-8"))
    field = payload
    for key in fields[:-1]:
        field = field[key]
    assert field[fields[-1]] != value
    field[fields[-1]] = value
    file.write_text(json.dumps(payload), encoding="utf-8")
    return input_dir


@pytest.mark.parametrize(
    "host, rule, file_name, fields, value, finding_code, evidence",
    [
        pytest.param(
            drift, "pass_live_drift_exercise", drift.PROBE_MANIFEST_NAME,
            ("authority_ceiling_policy", "release_authorized"), True,
            "BATCH10_LIVE_SOURCE_DRIFT_AUTHORITY_CEILING_BROKEN", "engines", id="source-drift",
        ),
        pytest.param(
            saturation, "pass_saturation_exercise", "run_affinity_stale_terminal_rejected.json",
            ("probe_input", "stale_run_id"), "RUN_CLOSE",
            "BATCH11_FIXTURE_VERDICT_ECHO_RISK", "integrity_matrix", id="saturation",
        ),
        pytest.param(
            dashboard, "pass_dashboard_read_model_exercise", "feed_freshness_cases.json",
            ("cases", 0, "success_count"), 1,
            "BATCH12_MDRM_FRESHNESS_CASE_NOT_OBSERVED", "mechanisms", id="dashboard",
        ),
        pytest.param(
            prediction, "pass_prediction_market_exercise", "prediction_market_rows.json",
            ("rows", 1, "v"), 10000,
            "BATCH12_PREDICTION_CASE_NOT_OBSERVED", "board", id="prediction-board",
        ),
        pytest.param(
            release_claims, "pass_release_claim_exercise", "release_gate_fixture.json",
            ("safe_text",), "This project is production-ready and open source.",
            "BATCH12_RELEASE_BOUNDARY_POSITIVE_NOT_CLEAR", "first_screen_claim_rows", id="release-claims",
        ),
        pytest.param(
            proof_authority, "pass_batch4_proof_authority_exercise", proof_authority.PROBE_MANIFEST_NAME,
            ("mechanisms", 0, "source_module_ids", 0), "missing_public_module",
            "BATCH4_MECHANISM_SOURCE_ANCHOR_MISSING", "mechanisms", id="proof-authority",
        ),
        pytest.param(
            audio, "pass_audio_probe_stages", audio.PROBE_MANIFEST_NAME,
            ("cases", 0, "expected_level"), 0.25,
            "BATCH8_AUDIO_LEVEL_PARITY_MISMATCH", "reference_cases", id="audio-rms",
        ),
        pytest.param(
            structural, "pass_structural_fixture_evaluator", "structural_theses_forward_gate_breach_rejected.json",
            ("expected_decision",), "accept",
            "BATCH8_STRUCTURAL_THESES_FORWARD_GATE_BREACH_REJECTED", "negative_exercises", id="structural-theses",
        ),
    ],
)
def test_capsule_outcome_controls_exercise_and_preserves_evidence(
    tmp_path, monkeypatch, host, rule, file_name, fields, value, finding_code, evidence
):
    skip_if_withheld_in_export(*REQUIRED_SOURCE_BODIES.get(host, ()))
    decide = host.decide
    recorded = []
    force_opposite = False

    def dispatch(name, *facts):
        actual = decide(name, *facts)
        if name == rule:
            recorded.append((facts, actual))
            return not actual if force_opposite else actual
        return actual

    monkeypatch.setattr(host, "decide", dispatch)
    if host is proof_authority:
        # Exercise the proof reporting path without starting an external toolchain.
        monkeypatch.setattr(
            host, "_run_command",
            lambda *args, **kwargs: {
                "status": "unavailable",
                "error_class": "test_local_toolchain_unavailable",
                "return_code": None,
            },
        )
    original = ROOT / "fixtures" / "first_wave" / host.ORGAN_ID / "input"
    changed = _changed_input(tmp_path, host, file_name, fields, value)

    accepted = host.run(original, tmp_path / "accepted")
    assert accepted["status"] == accepted["exercise"]["status"] == "pass"
    accepted_facts, accepted_decision = recorded[0]
    assert accepted_decision is True
    recorded.clear()

    rejected = host.run(changed, tmp_path / "rejected")
    assert rejected["status"] == rejected["exercise"]["status"] == "blocked"
    rejected_facts, rejected_decision = recorded[0]
    assert rejected_decision is False
    assert rejected_facts != accepted_facts
    assert finding_code in {finding["error_code"] for finding in rejected["findings"]}

    force_opposite = True
    blocked = host.run(original, tmp_path / "forced-rejection")
    assert blocked["status"] == blocked["exercise"]["status"] == "blocked"
    assert blocked["exercise"][evidence] == accepted["exercise"][evidence]

    contradicted = host.run(changed, tmp_path / "forced-acceptance")
    assert contradicted["exercise"]["status"] == "pass"
    assert contradicted["status"] == "blocked"
    assert contradicted["exercise"][evidence] == rejected["exercise"][evidence]
    assert finding_code in {finding["error_code"] for finding in contradicted["findings"]}



def test_validator_checker_outcome_requires_the_source_module(monkeypatch):
    host = validator_checker
    component = host.ORGAN_ID
    bundle = ROOT / "examples" / component / f"exported_{component}_bundle"
    manifest = host.validate_source_manifest(bundle, host.SPEC, public_root=ROOT)
    assert manifest["status"] == "pass"

    accepted = host._evaluate(bundle, ROOT, manifest)
    rejected = host._evaluate(bundle, ROOT, dict(manifest, module_count=0))
    assert accepted["status"] == "pass"
    assert rejected["status"] == "blocked"
    assert accepted["engines"] == rejected["engines"]
    assert any(row.get("public_runtime_source_only") for row in accepted["engines"])
    assert [row["error_code"] for row in rejected["findings"]] == [
        "BATCH8_VALIDATOR_CHECKER_SOURCE_MODULE_COUNT_INVALID",
    ]

    decide = host.decide

    def dispatch(name, *facts):
        result = decide(name, *facts)
        return not result if name == "pass_validator_checker_capsule" else result

    monkeypatch.setattr(host, "decide", dispatch)
    contradicted = host._evaluate(bundle, ROOT, dict(manifest, module_count=0))
    assert contradicted["status"] == "pass"
    assert contradicted["engines"] == rejected["engines"]
    assert contradicted["findings"] == rejected["findings"]
