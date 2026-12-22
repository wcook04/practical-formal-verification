"""Check Rattle host decisions against public fixture evidence."""

import json
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path
from types import SimpleNamespace

from microcosm_core.organs import (
    batch8_audio_level_rms_port as audio,
    batch8_validator_checker_capsule as checker,
    belief_state_process_reward_replay as belief,
    bounded_autonomy_campaign_packet as campaign,
)


ROOT = Path(__file__).resolve().parents[1]


def _record_decisions(monkeypatch, host):
    decide = host.decide
    records = []
    reject = set()

    def dispatch(name, *facts):
        verdict = decide(name, *facts)
        records.append((name, facts, verdict))
        return False if name in reject else verdict

    monkeypatch.setattr(host, "decide", dispatch)
    return records, reject


def test_wav_host_checks_metadata_and_decoded_frame_bytes(tmp_path, monkeypatch):
    records, reject = _record_decisions(monkeypatch, audio)
    wav_path = tmp_path / "silence.wav"
    with wave.open(str(wav_path), "wb") as stream:
        stream.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        stream.writeframes(struct.pack("<hh", 0, 0))

    row = {
        "case_id": "silence",
        "audio_ref": wav_path.name,
        "sample_format": "int16",
        "container": "wav",
        "expected_level": 0.0,
    }

    def evaluate(case):
        return audio._evaluate_byte_reference_cases(
            {audio.BYTE_REFERENCE_CASES_KEY: [case]}, tmp_path
        )

    rows, findings = evaluate(row)
    assert not findings
    assert rows[0]["status"] == "pass"
    assert rows[0]["decoded_sample_count"] == 2
    assert records == [
        ("accept_wav_reference_metadata", (True, True, True, True), True),
        ("wav_mono_pcm16_payload_bytes", (2,), 4),
        ("accept_wav_payload", (1, 2, True, 4, 4), True),
    ]

    records.clear()
    rows, findings = evaluate(dict(row, sample_format="float32"))
    assert rows == []
    assert [finding["error_code"] for finding in findings] == [
        "BATCH8_AUDIO_LEVEL_BYTE_CASE_INVALID",
    ]
    assert records == [
        ("accept_wav_reference_metadata", (True, True, True, False), False)
    ]

    for name, error in (
        ("accept_wav_reference_metadata", "BATCH8_AUDIO_LEVEL_BYTE_CASE_INVALID"),
        ("accept_wav_payload", "BATCH8_AUDIO_LEVEL_UNSUPPORTED_WAV_FORMAT"),
    ):
        reject.add(name)
        rows, findings = evaluate(row)
        assert rows == []
        assert [finding["error_code"] for finding in findings] == [error]
        reject.clear()

    wav_path.write_bytes(wav_path.read_bytes()[:-2])
    rows, findings = evaluate(row)
    assert rows == []
    assert [finding["error_code"] for finding in findings] == [
        "BATCH8_AUDIO_LEVEL_UNSUPPORTED_WAV_FORMAT",
    ]
    assert records[-1] == ("accept_wav_payload", (1, 2, True, 2, 4), False)


def test_validator_entrypoint_gate_reads_report_without_writing(tmp_path, monkeypatch):
    records, reject = _record_decisions(monkeypatch, checker)
    public_root = tmp_path / "microcosm-substrate"
    macro_root = checker._macro_root(public_root)
    marker = macro_root / "state/idea_graph.json"
    marker.parent.mkdir(parents=True)
    marker.write_text("{}", encoding="utf-8")

    report = {"status": "ok", "checks": [{} for _ in range(20)]}

    def validate(root, *, write_receipt):
        assert root == macro_root
        assert write_receipt is False
        return report

    monkeypatch.setattr(
        checker, "_import_validators", lambda _: SimpleNamespace(validate=validate)
    )
    assert checker._validate_entrypoint_witness(public_root)["status"] == "pass"
    assert records[-1] == ("pass_full_validator_entrypoint_witness", (True, True), True)

    reject.add("pass_full_validator_entrypoint_witness")
    assert checker._validate_entrypoint_witness(public_root)["status"] == "blocked"
    reject.clear()

    report["checks"].pop()
    rejected = checker._validate_entrypoint_witness(public_root)
    assert (rejected["status"], rejected["check_count"]) == ("blocked", 19)
    assert records[-1] == ("pass_full_validator_entrypoint_witness", (True, False), False)


def test_validator_boundary_gate_requires_both_public_report_labels(
    tmp_path, monkeypatch
):
    records, reject = _record_decisions(monkeypatch, checker)
    monkeypatch.setattr(
        checker,
        "tempfile",
        SimpleNamespace(TemporaryDirectory=lambda: tempfile.TemporaryDirectory(dir=tmp_path)),
    )
    patterns = [{"pattern": "private_home_path"}, {"pattern": "private_email"}]

    def boundary_hits(root):
        assert root.parent == tmp_path
        assert (root / "fixture.txt").is_file()
        return patterns

    monkeypatch.setattr(
        checker,
        "_import_validators",
        lambda _: SimpleNamespace(private_boundary_hits=boundary_hits),
    )

    accepted = checker._private_boundary_scanner_matrix(tmp_path)
    assert (accepted["status"], accepted["hit_count"]) == ("pass", 2)
    assert records[-1] == ("pass_validator_boundary_report_witness", (True, True), True)

    reject.add("pass_validator_boundary_report_witness")
    assert checker._private_boundary_scanner_matrix(tmp_path)["status"] == "blocked"
    reject.clear()

    patterns.pop()
    blocked = checker._private_boundary_scanner_matrix(tmp_path)
    assert blocked["status"] == "blocked"
    assert blocked["observed_patterns"] == ["private_home_path"]
    assert records[-1] == ("pass_validator_boundary_report_witness", (True, False), False)


def test_belief_reward_receipt_uses_identity_and_current_file_evidence(
    tmp_path, monkeypatch
):
    records, reject = _record_decisions(monkeypatch, belief)
    public_root = tmp_path / "microcosm-substrate"
    input_dir = public_root / "input"
    input_dir.mkdir(parents=True)
    fixtures = ROOT / "fixtures" / "first_wave" / belief.ORGAN_ID / "input"
    for name in belief.INPUT_NAMES:
        shutil.copyfile(fixtures / name, input_dir / name)
    policy = Path("core/private_state_forbidden_classes.json")
    (public_root / policy).parent.mkdir()
    shutil.copyfile(ROOT / policy, public_root / policy)

    mode = "exported_belief_state_process_reward_bundle"
    baseline = {
        "schema_version": f"{mode}_validation_result_v1",
        "organ_id": belief.ORGAN_ID,
        "input_mode": mode,
        "freshness_basis": belief._freshness_basis(input_dir, include_negative=False),
    }
    receipt = public_root / belief.BUNDLE_RESULT_NAME

    def write_receipt(**changes):
        receipt.write_text(json.dumps(dict(baseline, **changes)), encoding="utf-8")

    write_receipt()
    reused = belief._fresh_bundle_receipt(input_dir, public_root)
    assert reused["receipt_reused"] is True
    assert reused["freshness_basis"] == baseline["freshness_basis"]
    assert records == [
        ("accept_belief_reward_receipt_identity", (True, True, True), True),
        ("reuse_belief_reward_bundle", (True, True), True),
    ]

    for name in ("accept_belief_reward_receipt_identity", "reuse_belief_reward_bundle"):
        reject.add(name)
        assert belief._fresh_bundle_receipt(input_dir, public_root) is None
        reject.clear()

    records.clear()
    write_receipt(organ_id="different_fixture")
    assert belief._fresh_bundle_receipt(input_dir, public_root) is None
    assert records == [
        ("accept_belief_reward_receipt_identity", (True, False, True), False)
    ]

    write_receipt()
    path = input_dir / belief.INPUT_NAMES[0]
    path.write_text("{}", encoding="utf-8")
    assert belief._fresh_bundle_receipt(input_dir, public_root) is None
    assert records[-1] == ("reuse_belief_reward_bundle", (False, True), False)

    path.unlink()
    incomplete = belief._freshness_basis(input_dir, include_negative=False)
    write_receipt(freshness_basis=incomplete)
    assert belief._fresh_bundle_receipt(input_dir, public_root) is None
    assert records[-1] == ("reuse_belief_reward_bundle", (True, False), False)


def test_campaign_builder_requires_a_readonly_report(tmp_path, monkeypatch):
    records, reject = _record_decisions(monkeypatch, campaign)
    public_root = tmp_path / "microcosm-substrate"
    builder = tmp_path / campaign.BUILDER_REF
    builder.parent.mkdir(parents=True)
    builder.touch()
    report = {
        "kind": "standard_skill_pairing_campaign_summary",
        "candidate_target_count": 2,
        "source_digest": "public-fixture-digest",
        "no_op": False,
    }

    def observe_command(command, *, cwd, **options):
        assert command[1:] == [campaign.BUILDER_REF, "--check", "--report", "--max-targets", "3"]
        assert cwd == tmp_path
        assert options["check"] is False
        return subprocess.CompletedProcess(command, 0, json.dumps(report), "")

    monkeypatch.setattr(
        campaign,
        "subprocess",
        SimpleNamespace(
            run=observe_command, PIPE=subprocess.PIPE, TimeoutExpired=subprocess.TimeoutExpired
        ),
    )

    accepted = campaign._campaign_builder_witness(public_root, max_targets=3)
    assert (accepted["status"], accepted["candidate_target_count"]) == ("pass", 2)
    assert records[-1] == (
        "pass_live_readonly_campaign_builder", (True, True, True, True, True, True), True
    )

    reject.add("pass_live_readonly_campaign_builder")
    assert campaign._campaign_builder_witness(public_root, max_targets=3)["status"] == "blocked"
    reject.clear()

    report["wrote_packet"] = "unexpected-public-output.json"
    blocked = campaign._campaign_builder_witness(public_root, max_targets=3)
    assert blocked["status"] == "blocked"
    assert blocked["wrote_packet"] == report["wrote_packet"]
    assert records[-1] == (
        "pass_live_readonly_campaign_builder", (True, True, True, True, True, False), False
    )
