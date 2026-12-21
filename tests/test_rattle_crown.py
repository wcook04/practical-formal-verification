"""Exercise the shared crown verdict and receipt lifecycle with public fixtures."""

from dataclasses import replace
import json
from pathlib import Path
import shutil

import pytest

from microcosm_core.organs import _crown_jewel_common as crown


@pytest.fixture
def fixture(tmp_path):
    root = tmp_path / "public"
    (root / "src/microcosm_core").mkdir(parents=True)
    (root / "core").mkdir()
    (root / "pyproject.toml").touch()
    policy = "core/private_state_forbidden_classes.json"
    shutil.copyfile(Path(__file__).resolve().parents[1] / policy, root / policy)
    inputs = root / "inputs"
    inputs.mkdir()
    (inputs / "fixture.json").write_text("{}", encoding="utf-8")
    (inputs / "negative.json").write_text("{}", encoding="utf-8")
    manifest = inputs / crown.SOURCE_MANIFEST_NAME
    manifest.write_text(json.dumps({"source_import_class": crown.SOURCE_IMPORT_CLASS}), encoding="utf-8")
    spec = crown.CrownJewelSpec(
        organ_id="example_crown", title="Example", fixture_id="example", validator_id="test",
        result_name="result.json", board_name="board.json", validation_receipt_name="validation.json",
        bundle_result_name="bundle.json", card_schema_version="test", required_inputs=("fixture.json",),
        expected_negative_cases={"negative": ("EXPECTED_REJECTION",)}, anti_claim="Synthetic fixture only.",
        authority_ceiling={}, source_manifest_ref="inputs/source_module_manifest.json",
        source_required_anchors={}, bundle_input_mode="bundle",
    )
    return root, inputs, manifest, spec


@pytest.mark.parametrize(("scenario", "expected_code", "calls"), [
    ("clear", None, ["exercise", "negative"]),
    ("missing-source", "CROWN_JEWEL_SOURCE_MANIFEST_MISSING", []),
    ("omission", "CROWN_JEWEL_EXECUTION_DEPENDENCY_UNAVAILABLE", []),
    ("refactor", None, ["exercise", "negative"]),
    ("missing-module", "CROWN_JEWEL_EXECUTION_DEPENDENCY_UNAVAILABLE", ["exercise"]),
    ("unwitnessed-exercise", "CROWN_JEWEL_SECTION_STATUS_WITHOUT_FINDINGS", ["exercise", "negative"]),
    ("negative-passed", "CROWN_JEWEL_NEGATIVE_CASE_NOT_REJECTED", ["exercise", "negative"]),
    ("negative-missing-code", "CROWN_JEWEL_NEGATIVE_CASE_CODE_MISSING", ["exercise", "negative"]),
    ("fixture-scan", "CROWN_JEWEL_FIXTURE_SECRET_SCAN_BLOCKED", ["exercise", "negative"]),
    ("body-scan", "CROWN_JEWEL_RECEIPT_BODY_SCAN_BLOCKED", ["exercise", "negative"]),
])
def test_crown_lifecycle(fixture, monkeypatch, scenario, expected_code, calls):
    root, inputs, manifest, spec = fixture
    visited = []
    emitted = []
    real_scan = crown.scan_receipt_payload_for_bodies

    def audit_body(payload):
        emitted.append(payload["status"])
        return real_scan(payload)

    monkeypatch.setattr(crown, "scan_receipt_payload_for_bodies", audit_body)
    if scenario == "missing-source":
        manifest.unlink()
    if scenario in {"omission", "refactor"}:
        manifest.write_text(json.dumps({
            "source_import_class": crown.SOURCE_IMPORT_CLASS,
            "release_substitution_omissions": [{"source_ref": "omitted.py"}],
        }), encoding="utf-8")
    if scenario == "refactor":
        spec = replace(spec, public_refactor_when_source_omitted=True)
    if scenario == "fixture-scan":
        real_scan_paths = crown.scan_paths

        def fixture_scan(paths, **kwargs):
            report = real_scan_paths(paths, **kwargs)
            if inputs / "fixture.json" in paths:
                return {**report, "blocking_hit_count": 1}
            return report

        monkeypatch.setattr(crown, "scan_paths", fixture_scan)

    def exercise(*_args):
        visited.append("exercise")
        if scenario == "missing-module":
            raise ModuleNotFoundError(name="synthetic_module")
        if scenario == "unwitnessed-exercise":
            return {"status": "blocked", "findings": []}
        result = {"status": "pass", "findings": []}
        if scenario == "body-scan":
            result["source_body"] = "synthetic marker"
        return result

    def negative(*_args):
        visited.append("negative")
        return {
            "status": "pass" if scenario == "negative-passed" else "blocked",
            "error_codes": [] if scenario == "negative-missing-code" else ["EXPECTED_REJECTION"],
        }

    out = root / "out"
    result = crown.run_crown_jewel_organ(
        spec, inputs, out, acceptance_out=out / "acceptance.json", evaluator=exercise,
        negative_case_evaluator=negative,
    )
    status = "blocked" if expected_code else "pass"
    assert visited == calls
    assert emitted == ["pass" if scenario == "body-scan" else status]
    assert result["status"] == status
    for name in ("result", "board", "validation", "acceptance"):
        payload = json.loads((out / f"{name}.json").read_text(encoding="utf-8"))
        assert payload["status"] == status
        if name == "acceptance":
            assert payload["accepted"] is (status == "pass")
    if expected_code:
        assert expected_code in result["error_codes"]
    if scenario == "negative-passed":
        assert result["observed_negative_cases"] == ["negative"]
    if scenario == "negative-missing-code":
        assert result["missing_negative_cases"] == ["negative"]


def test_source_copy_decisions_preserve_import_modes(fixture, monkeypatch):
    root, inputs, manifest, spec = fixture
    source = root.parent / "original.py"
    target = inputs / "copied.py"
    source.write_text("original = True\n", encoding="utf-8")
    target.write_text("copied = True\n", encoding="utf-8")
    target_sha = crown.file_sha256(target)
    source_sha = crown.file_sha256(source)

    def inspect(**metadata):
        row = {"source_ref": source.name, "path": target.name, "sha256": target_sha,
               "target_sha256": target_sha, "source_sha256": target_sha, "line_count": 1}
        manifest.write_text(json.dumps({"source_import_class": crown.SOURCE_IMPORT_CLASS,
                                        "modules": [{**row, **metadata}]}), encoding="utf-8")
        return crown.validate_source_manifest(inputs, spec, public_root=root)

    unchanged_status = inspect()
    assert unchanged_status["status"] == "blocked"
    assert "CROWN_JEWEL_SOURCE_BODY_COPY_MISMATCH" in [row["error_code"] for row in unchanged_status["findings"]]
    monkeypatch.setattr(crown, "_dirty_worktree_source_ref", lambda *_args, **_kwargs: True)
    tolerated = inspect()
    assert tolerated["status"] == "pass"
    assert tolerated["dirty_worktree_live_source_drift_count"] == 1

    normalized = {"source_to_target_relation": "source_faithful_public_safe_normalized_copy",
                  "public_safe_transform": "synthetic-rename", "source_sha256": source_sha}
    assert inspect(**normalized)["status"] == "pass"
    assert inspect(**{**normalized, "public_safe_transform": None})["status"] == "blocked"
    source.unlink()
    assert inspect(**normalized)["status"] == "pass"
    assert inspect()["status"] == "pass"
    assert inspect(line_count=5)["status"] == "blocked"


def test_crown_writes_the_final_rule_verdict(fixture, monkeypatch):
    root, inputs, _, spec = fixture
    actual_decide = crown.decide
    final_inputs = []

    def force_final_block(name, *args):
        result = actual_decide(name, *args)
        if name == "crown_final_receipt_passes":
            final_inputs.append(args)
            assert result is True
            return False
        return result

    monkeypatch.setattr(crown, "decide", force_final_block)
    out = root / "out"
    result = crown.run_crown_jewel_organ(
        spec, inputs, out, acceptance_out=out / "acceptance.json",
        evaluator=lambda *_args: {"status": "pass"},
        negative_case_evaluator=lambda *_args: {"status": "blocked", "error_codes": ["EXPECTED_REJECTION"]},
    )

    assert final_inputs == [(True, True)]
    assert result["receipt_body_scan"]["status"] == "pass"
    assert result["status"] == "blocked"
    acceptance = json.loads((out / "acceptance.json").read_text(encoding="utf-8"))
    assert acceptance["accepted"] is False
