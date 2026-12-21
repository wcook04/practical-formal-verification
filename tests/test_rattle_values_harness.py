import hashlib
import json
from pathlib import Path
import shutil

import pytest

from microcosm_core.organs import _crown_jewel_common as crown


ROOT = Path(__file__).resolve().parents[1]


def _write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value), encoding="utf-8")


def _check_reading(case_id, directory, _expected):
    payload = json.loads((directory / f"{case_id}.json").read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        return {"status": "unavailable"}
    codes = []
    if payload["low"] < 0:
        codes.append("BELOW_FLOOR")
    if payload["high"] > 4:
        codes.append("ABOVE_CEILING")
    return {"status": "blocked" if codes else "pass", "error_codes": codes}


def test_negative_code_coverage_stays_independent_of_semantic_disposition(tmp_path, monkeypatch):
    _write_json(tmp_path / "covered.json", {"low": -1, "high": 5})
    _write_json(
        tmp_path / "partial.json",
        {"low": -1, "high": 3, "error_codes": ["BELOW_FLOOR", "ABOVE_CEILING"]},
    )
    _write_json(tmp_path / "mistaken_pass.json", {"low": 1, "high": 3})
    _write_json(tmp_path / "malformed.json", [])
    expected = {
        "partial": ("BELOW_FLOOR", "ABOVE_CEILING", "ABOVE_CEILING"),
        "covered": ("BELOW_FLOOR", "BELOW_FLOOR", "ABOVE_CEILING"),
        "mistaken_pass": (),
        "malformed": (),
        "absent": ("BELOW_FLOOR",),
    }

    decide = crown.decide
    deficits = []

    def observe(name, *facts):
        result = decide(name, *facts)
        if name == "crown_required_code_deficit":
            deficits.append((*facts, result))
        return result

    monkeypatch.setattr(crown, "decide", observe)
    result = crown.validate_negative_cases(
        tmp_path, expected, negative_case_evaluator=_check_reading
    )

    assert result["status"] == "blocked"
    assert result["observed_negative_cases"] == ["covered", "malformed", "mistaken_pass"]
    assert result["missing_negative_cases"] == ["absent", "partial"]
    assert result["error_codes"] == ["ABOVE_CEILING", "BELOW_FLOOR"]
    assert deficits == [(3, 3, 0), (0, 0, 0), (0, 0, 0), (3, 1, 2)]
    assert [row["error_code"] for row in result["findings"]] == [
        "CROWN_JEWEL_NEGATIVE_CASE_MISSING",
        "CROWN_JEWEL_INPUT_NOT_OBJECT",
        "CROWN_JEWEL_NEGATIVE_CASE_STATUS_UNSUPPORTED",
        "CROWN_JEWEL_NEGATIVE_CASE_NOT_REJECTED",
        "CROWN_JEWEL_NEGATIVE_CASE_CODE_MISSING",
    ]


@pytest.mark.parametrize(
    ("promise", "forced", "diagnostic", "observed"),
    [
        pytest.param(
            "crown_required_code_deficit", 1,
            "CROWN_JEWEL_NEGATIVE_CASE_CODE_MISSING", [], id="code-deficit",
        ),
        pytest.param(
            "crown_negative_disposition", 3,
            "CROWN_JEWEL_NEGATIVE_CASE_STATUS_UNSUPPORTED", ["check"], id="semantic-category",
        ),
    ],
)
def test_negative_values_control_public_findings(
    tmp_path, monkeypatch, promise, forced, diagnostic, observed
):
    _write_json(tmp_path / "check.json", {"low": -1, "high": 1})
    expected = {"check": ("BELOW_FLOOR",)}

    def validate():
        return crown.validate_negative_cases(
            tmp_path, expected, negative_case_evaluator=_check_reading
        )

    assert validate()["status"] == "pass"
    decide = crown.decide
    monkeypatch.setattr(
        crown, "decide", lambda name, *facts: forced if name == promise else decide(name, *facts)
    )

    result = validate()
    assert result["status"] == "blocked"
    assert result["observed_negative_cases"] == observed
    assert [row["error_code"] for row in result["findings"]] == [diagnostic]
    assert result["negative_case_semantics"][0]["error_codes"] == ["BELOW_FLOOR"]


def test_negative_case_without_evaluator_retains_declared_evidence_as_diagnostic(tmp_path):
    _write_json(tmp_path / "check.json", {"status": "blocked", "error_codes": ["DECLARED"]})

    result = crown.validate_negative_cases(tmp_path, {"check": ("DECLARED",)})

    assert result["status"] == "blocked"
    assert not result["semantic_evaluator_used"]
    assert result["missing_negative_cases"] == ["check"]
    assert result["error_codes"] == []
    assert result["findings"][0]["error_code"] == "CROWN_JEWEL_NEGATIVE_CASE_SEMANTIC_EVALUATOR_MISSING"
    assert result["findings"][0]["observed"] == {
        "declared_status": "blocked", "declared_error_codes": ["DECLARED"],
    }


def _source_bundle(tmp_path):
    public = tmp_path / "microcosm-substrate"
    policy = public / "core/private_state_forbidden_classes.json"
    policy.parent.mkdir(parents=True)
    shutil.copyfile(ROOT / "core" / policy.name, policy)
    bundle = public / "examples/harness_fixture"
    bundle.mkdir(parents=True)

    rows = []
    for filename in ("claimed_a.txt", "dirty.txt", "unchanged.txt", "claimed_b.txt"):
        source_ref = f"published/{filename}"
        live = tmp_path / source_ref
        live.parent.mkdir(parents=True, exist_ok=True)
        target = bundle / filename
        stable = b"public snapshot\n"
        target.write_bytes(stable)
        live.write_bytes(stable if filename == "unchanged.txt" else b"new public version\n")
        digest = hashlib.sha256(stable).hexdigest()
        rows.append(
            {
                "module_id": filename,
                "source_ref": source_ref,
                "path": filename,
                "body_copied": True,
                "sha256": digest,
                "source_sha256": digest,
                "target_sha256": digest,
                "line_count": 1,
            }
        )

    _write_json(
        bundle / crown.SOURCE_MANIFEST_NAME,
        {"source_import_class": crown.SOURCE_IMPORT_CLASS, "modules": rows},
    )
    _write_json(
        tmp_path / "state/work_ledger/active_claims_snapshot.json",
        {"active_claims": [
            {"scope_kind": "path", "path": f"published/claimed_{suffix}.txt"}
            for suffix in ("a", "b")
        ]},
    )
    return bundle


def _spec():
    return crown.CrownJewelSpec(
        organ_id="harness_fixture",
        title="Shared harness fixture",
        fixture_id="test.harness",
        validator_id="validator.harness",
        result_name="result.json",
        board_name="board.json",
        validation_receipt_name="validation.json",
        bundle_result_name="bundle_result.json",
        card_schema_version="harness_card_v1",
        required_inputs=(),
        expected_negative_cases={},
        anti_claim="Fixture only.",
        authority_ceiling={},
        source_manifest_ref="examples/harness_fixture/source_module_manifest.json",
        source_required_anchors={},
        bundle_input_mode="harness_bundle",
    )


def test_source_drift_fold_is_persisted_by_public_harness(tmp_path, monkeypatch):
    bundle = _source_bundle(tmp_path)
    monkeypatch.setattr(
        crown, "_dirty_worktree_source_ref",
        lambda source_ref, *, repo_root: source_ref == "published/dirty.txt",
    )
    decide = crown.decide
    counted = []

    def observe(name, *facts):
        result = decide(name, *facts)
        if name == "crown_drift_count_step":
            counted.append((*facts, result))
        return result

    monkeypatch.setattr(crown, "decide", observe)
    output = bundle / "receipts"
    result = crown.run_crown_jewel_organ(
        _spec(), bundle, output, evaluator=lambda *_args: {"status": "pass"},
    )

    assert result["status"] == "pass"
    source = result["source_module_manifest"]
    assert source["all_live_source_refs_current"] is False
    assert [row["live_source_digest_status"] for row in source["modules"]] == [
        "active_claim_drift", "dirty_worktree_drift", "match", "active_claim_drift",
    ]
    assert counted == [
        (0, True, 1), (1, False, 1), (1, False, 1), (1, True, 2),
        (0, False, 0), (0, True, 1), (1, False, 1), (1, False, 1),
    ]
    assert source["active_claimed_live_source_drift_count"] == 2
    assert source["dirty_worktree_live_source_drift_count"] == 1
    written = json.loads((output / "result.json").read_text(encoding="utf-8"))
    assert written["source_module_manifest"] == source


def test_large_count_fallback_preserves_exact_python_arithmetic(monkeypatch):
    decide = crown.decide
    seen = []

    def record(name, *facts):
        seen.append(name)
        return decide(name, *facts)

    monkeypatch.setattr(crown, "decide", record)
    # Scale the Rattle-domain boundary down to exercise the same transition
    # without constructing billions of source rows or code requirements.
    monkeypatch.setattr(crown, "_U32_MAX", 2)
    monkeypatch.setattr(crown, "is_u32", lambda number: 0 <= number <= 2)
    rows = [
        {"live_source_digest_status": status}
        for status in ("active_claim_drift", "active_claim_drift", "current", "active_claim_drift")
    ]
    assert crown._count_live_source_drift(rows, "active_claim_drift") == 3
    assert crown._missing_negative_code_count(("A", "B", "B"), ["A"]) == 2
    assert seen == ["crown_drift_count_step", "crown_drift_count_step"]
