"""Exercise Rattle decisions through four backend callers without external tools."""

from collections import defaultdict
import wave

import pytest

from microcosm_core.engine_room import command_run_singleflight as singleflight
from microcosm_core.engine_room import derived_fact_provider_engine as facts
from microcosm_core.organs import batch8_audio_level_rms_port as audio
from microcosm_core.organs import lean_proof_search_lab_runtime as lab
from plectis.rattle import decide


@pytest.fixture
def spy_decisions(monkeypatch):
    def instrument(host):
        calls = defaultdict(list)

        def record(name, *args):
            result = decide(name, *args)
            calls[name].append((args, result))
            return result

        monkeypatch.setattr(host, "decide", record)
        return calls

    return instrument


def test_wav_reference_classifies_metadata_and_decoded_payload(tmp_path, spy_decisions):
    calls = spy_decisions(audio)
    for name, channels in (("mono.wav", 1), ("stereo.wav", 2)):
        with wave.open(str(tmp_path / name), "wb") as stream:
            stream.setparams((channels, 2, 8000, 0, "NONE", ""))
            stream.writeframes(b"\0" * 4)

    valid = {
        "case_id": "mono", "audio_ref": "mono.wav", "container": "wav",
        "sample_format": "int16", "expected_level": 0.0,
    }
    invalid_metadata = dict(valid, case_id="wrong-container", container="raw")
    invalid_payload = dict(valid, case_id="stereo", audio_ref="stereo.wav")
    results, findings = audio._evaluate_byte_reference_cases(
        {audio.BYTE_REFERENCE_CASES_KEY: [valid, invalid_metadata, invalid_payload]}, tmp_path,
    )

    assert [(row["case_id"], row["status"], row["decoded_sample_count"]) for row in results] == [
        ("mono", "pass", 2),
    ]
    assert {row["case_id"] for row in findings} == {"wrong-container", "stereo"}
    assert calls["accept_wav_reference_metadata"] == [
        ((True, True, True, True), True), ((True, True, False, True), False),
        ((True, True, True, True), True),
    ]
    assert calls["accept_wav_payload"] == [
        ((1, 2, True, 4, 4), True), ((2, 2, True, 4, 4), False),
    ]


def test_derived_fact_case_resolves_pointer_and_checks_ledger_expectations(spy_decisions):
    calls = spy_decisions(facts)
    pointer = {"provider_type": "json_pointer", "source_path": "summary.json"}
    case = {
        "files": {"summary.json": {"count": 7}},
        "registry": {"facts": [
            dict(pointer, id="count", pointer="/count", value_type="integer"),
            dict(pointer, id="incomplete"),
        ]},
        "expected_values": {"count": 7},
        "expected_error_ids": ["incomplete"],
    }
    accepted = facts.evaluate_case(case)
    rejected = facts.evaluate_case(dict(case, expected_values={"count": 8}))

    assert accepted["observed_status"] == "degraded"
    assert accepted["value_checks"][0]["observed"] == 7
    assert accepted["error_checks"][0]["error_class"] == "ValueError"
    assert accepted["expectation_met"] is True
    assert rejected["expectation_met"] is False
    assert calls["fact_pointer_coordinates_missing"] == [
        ((True, True), False), ((True, False), True),
    ] * 2
    assert calls["derived_fact_replay_matches"] == [
        ((True, True, True, False), True), ((True, False, False, False), False),
    ]


def test_lean_lab_checks_negative_kind_before_accepting_suite(tmp_path, monkeypatch, spy_decisions):
    calls = spy_decisions(lab)
    positives = [{"case_id": "positive", "observed_status": "pass", "expectation_met": True}]
    negatives = [
        {"case_id": case_id, "expected_status": "fail", "observed_status": "fail",
         "observed_failure_kind": kind, "expectation_met": True}
        for case_id, kind in lab.EXPECTED_NEGATIVE_CASES.items()
    ]
    monkeypatch.setattr(lab, "lean_available", lambda: True)
    monkeypatch.setattr(lab, "evaluate_fixture_dir", lambda _path: {"cases": positives + negatives})

    accepted = lab.build_result(tmp_path)
    negatives[0]["observed_failure_kind"] = "unrelated_failure"
    rejected = lab.build_result(tmp_path)

    assert accepted["status"] == "pass"
    assert rejected["status"] == "fail"
    assert rejected["observed_negative_case_count"] == len(negatives) - 1
    assert ((True, True, True, True), True) in calls["accept_lab_failure"]
    assert ((True, True, True, False), False) in calls["accept_lab_failure"]
    assert calls["accept_lean_lab_suite"] == [
        ((True, True, True, True, True), True), ((True, True, True, False, True), False),
    ]


@pytest.mark.parametrize(("state", "pid_alive", "reuse", "role", "expected"), [
    ("running", True, False, "follower", {"should_attach_to_run": [((True, True, False), True)]}),
    ("running", False, True, "leader", {"should_attach_to_run": [((True, False, False), False)],
                                       "reuses_completed_singleflight": [((False, True), False)]}),
    ("completed", False, True, "reused", {"reuses_completed_singleflight": [((True, True), True)]}),
    ("completed", False, False, "leader", {"reuses_completed_singleflight": [((True, False), False)]}),
])
def test_singleflight_selects_worker_path(tmp_path, monkeypatch, spy_decisions,
                                         state, pid_alive, reuse, role, expected):
    calls = spy_decisions(singleflight)
    monkeypatch.setattr(singleflight, "_discover_git_root", lambda _cwd: None)
    monkeypatch.setattr(singleflight, "_pid_alive", lambda _pid: pid_alive)
    monkeypatch.setattr(singleflight, "_active_pending", lambda _active: False)
    monkeypatch.setattr(singleflight, "_run_leader", lambda **_: "leader")
    monkeypatch.setattr(singleflight, "_wait_for_active", lambda **_: "follower")

    argv = ["fixture-command"]
    cache = tmp_path / "state"
    key = singleflight.build_command_key(argv=argv, cwd=tmp_path, resource_class="command")
    key_hash = singleflight._short_hash(key)
    run_id = "prior-run"
    paths = singleflight._paths(cache, key_hash, run_id)
    singleflight._write_json(paths["active"], {
        "run_id": run_id, "status": state, "pid": 100, "exit_code": 0,
    })
    paths["stdout"].parent.mkdir(parents=True)
    paths["stdout"].write_text("cached output", encoding="utf-8")

    result = singleflight.run_command_singleflight(argv, state_root=cache, cwd=tmp_path,
                                                   reuse_completed=reuse)
    if role == "reused":
        assert result.role == "reused"
        assert result.run_id == run_id
        assert result.stdout == "cached output"
    else:
        assert result == role
    assert calls == expected
