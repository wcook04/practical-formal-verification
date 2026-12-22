"""Exercise compiled receipt predicates through their reporting callers."""

import json

import pytest

from microcosm_core.organs import (
    agent_sandbox_policy_escape_replay as sandbox_report,
    agentic_vulnerability_discovery_patch_proof_replay as patch_report,
    batch7_demo_take_console_capsule as demo_report,
)
import plectis.rattle as rattle
from plectis.rattle._generated import BODY_PLANS


def _trace_body_calls(monkeypatch, module, *helpers):
    dispatch = rattle.decide
    symbols = {
        BODY_PLANS[f"{module.__name__}.{helper}"][0]: helper for helper in helpers
    }
    calls = []

    def observe(name, *facts):
        result = dispatch(name, *facts)
        if name in symbols:
            calls.append((symbols[name], result))
        return result

    monkeypatch.setattr(rattle, "decide", observe)
    return calls


@pytest.mark.parametrize(
    ("module", "finding"),
    [
        (sandbox_report, "SANDBOX_POLICY_SOURCE_MODULE_BODY_BOUNDARY_REQUIRED"),
        (patch_report, "AGENTIC_VULN_SOURCE_MODULE_BODY_BOUNDARY_REQUIRED"),
    ],
    ids=["sandbox-manifest", "patch-manifest"],
)
@pytest.mark.parametrize("body_text_in_receipt", [False, True], ids=["body-free", "body-declared"])
def test_source_manifest_enforces_body_free_receipt_metadata(
    tmp_path, monkeypatch, module, finding, body_text_in_receipt
):
    source_ref = "source_modules/notes.txt"
    source = tmp_path / source_ref
    source.parent.mkdir()
    source.write_text("Inert public fixture text.\n", encoding="utf-8")
    digest = module._sha256(source)
    manifest = {
        "source_import_class": module.SOURCE_IMPORT_CLASS,
        "body_in_receipt": False,
        "body_text_in_receipt": False,
        "module_count": 1,
        "modules": [{
            "module_id": "test-note",
            "source_import_class": module.SOURCE_IMPORT_CLASS,
            "material_class": sorted(module.PUBLIC_SAFE_SOURCE_BODY_CLASSES)[0],
            "target_ref": source_ref,
            "sha256": digest,
            "source_sha256": digest,
            "target_sha256": digest,
            "body_copied": True,
            "body_in_receipt": False,
            "body_text_in_receipt": body_text_in_receipt,
        }],
    }
    if module is sandbox_report:
        omitted = []
        for index in range(6):
            path = tmp_path / f"omission-{index}.txt"
            path.write_text("Public omission marker.\n", encoding="utf-8")
            omitted.append({"path": path.name, "stub_sha256": module._sha256(path)})
        manifest["release_substitution_omissions"] = [{"path": row["path"]} for row in omitted]
        inventory = (
            tmp_path / "core/fixture_manifests/agent_sandbox_policy_escape_replay.fixture_manifest.json"
        )
        inventory.parent.mkdir(parents=True)
        inventory.write_text(json.dumps({"public_source_inventory": {
            "retained_bodies": [{"module_id": "test-note"}],
            "release_substitution_omissions": omitted,
        }}), encoding="utf-8")
    path = tmp_path / module.SOURCE_MODULE_MANIFEST_NAME
    path.write_text(json.dumps(manifest), encoding="utf-8")
    helper = "_source_body_receipt_boundary_invalid"
    calls = _trace_body_calls(monkeypatch, module, helper)

    report = module._source_module_manifest_result(
        tmp_path, public_root=tmp_path, require_manifest=True,
    )

    assert calls == [(helper, body_text_in_receipt)]
    assert report["status"] == ("blocked" if body_text_in_receipt else "pass")
    assert [row["error_code"] for row in report["findings"]] == (
        [finding] if body_text_in_receipt else []
    )
    assert report["verified_module_count"] == (0 if body_text_in_receipt else 1)


@pytest.mark.parametrize("required", [True, False])
def test_demo_report_uses_precomputed_missing_build_witness(monkeypatch, required):
    unavailable = "_demo_negative_mutation_witness_unavailable"
    required_absence = "_demo_required_build_witness_absence"
    calls = _trace_body_calls(monkeypatch, demo_report, unavailable, required_absence)
    case = "missing_swift_build_witness"
    runtime = {"negative_exercises": {case: {
        "status": "blocked",
        "mutation_applied": False,
        "swift_build_witness_required": required,
    }}}

    assert demo_report._observed_negative_case(case, runtime) is required
    assert calls == [(unavailable, True), (required_absence, required)]


def test_demo_report_uses_direct_evidence_when_mutation_was_observed(monkeypatch):
    unavailable = "_demo_negative_mutation_witness_unavailable"
    required_absence = "_demo_required_build_witness_absence"
    calls = _trace_body_calls(monkeypatch, demo_report, unavailable, required_absence)
    case = "missing_swift_build_witness"
    runtime = {"negative_exercises": {case: {
        "status": "blocked",
        "mutation_applied": True,
        "swift_build_witness_required": True,
    }}}

    assert demo_report._observed_negative_case(case, runtime) is True
    assert calls == [(unavailable, False)]
