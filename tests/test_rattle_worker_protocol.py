"""Exercise worker effect decisions at their subprocess and filesystem call sites."""

import json
import os
import sys

import pytest

from microcosm_core import component_replay_worker as worker
from test_component_replay_worker import ORGAN, project, trusted_worker


def test_forced_limit_rejection_prevents_launch(project, monkeypatch):
    decide = worker.decide

    def deny_limits(rule, *facts):
        answer = decide(rule, *facts)
        if rule == "worker_limits_allow_launch":
            assert facts == (True, 16384) and answer is True
            return False
        return answer

    monkeypatch.setattr(worker, "decide", deny_limits)
    monkeypatch.setattr(worker, "_run_worker", lambda *args: pytest.fail("worker was spawned"))
    output = project / ".microcosm/replay"

    result = worker.replay_component_isolated(project, output, ORGAN)

    assert result["execution_state"] == "invalid_limits"
    assert result["worker"]["spawned"] is False
    assert not output.exists()


def test_real_worker_capture_obeys_byte_limits(tmp_path, monkeypatch):
    calls = set()
    decide = worker.decide

    def dispatch(rule, *facts):
        answer = decide(rule, *facts)
        calls.add((rule, facts, answer))
        return answer

    monkeypatch.setattr(worker, "decide", dispatch)
    result = worker._run_worker(
        [sys.executable, "-I", "-B", "-c",
         "import os; os.write(1, b'abcdefgh'); os.write(2, b'\\xffabc')"],
        tmp_path, timeout=5, log_limit=4,
    )

    assert result["return_code"] == 0
    assert result["log_drains_complete"] is True
    assert result["stdout"] == "abcd"
    assert result["stderr"] == "\ufffda"
    assert result["stdout_bytes"] == 8 and result["stderr_bytes"] == 4
    assert result["stdout_truncated"] is True and result["stderr_truncated"] is True
    assert ("worker_capture_chunk_size", (0, 8, 4), 4) in calls
    assert ("worker_capture_chunk_size", (0, 4, 4), 4) in calls
    assert ("worker_log_truncated", (True, 4, 4), True) in calls
    assert ("worker_log_truncated", (False, 6, 4), True) in calls


def test_capture_thread_failure_rejects_successful_exit(project, monkeypatch):
    decide = worker.decide
    kill_worker = worker._kill_worker
    cleaned = []

    def fail_capture(rule, *facts):
        if rule == "worker_capture_chunk_size":
            raise RuntimeError("controlled capture failure")
        return decide(rule, *facts)

    def observe_cleanup(process):
        cleaned.append(process.pid)
        kill_worker(process)

    monkeypatch.setattr(worker, "decide", fail_capture)
    monkeypatch.setattr(worker, "_kill_worker", observe_cleanup)
    monkeypatch.setattr(worker, "_worker_argv", lambda *args: [
        sys.executable, "-I", "-B", "-c", "print('trigger capture')",
    ])
    monkeypatch.setattr(worker, "_read_object", lambda *args: pytest.fail("result was read"))

    report = worker.replay_component_isolated(project, project / ".microcosm/replay", ORGAN)

    assert report["status"] == "blocked"
    assert report["execution_state"] == "worker_incomplete"
    assert report["replay"] is None
    assert report["worker"]["return_code"] == 0
    assert report["worker"]["log_drains_complete"] is False
    assert "worker_log_capture_incomplete" in report["diagnostics"]
    assert cleaned == [report["worker"]["pid"]]


@pytest.mark.parametrize(
    "script, timeout, state, diagnostic",
    [
        pytest.param("raise SystemExit(7)", 5, "worker_error", "worker_exit_rejected", id="exit"),
        pytest.param("import time; time.sleep(10)", 0.15, "timeout", "timeout", id="timeout"),
        pytest.param(
            "import subprocess, sys; "
            "subprocess.Popen([sys.executable, '-I', '-B', '-c', 'import time; time.sleep(10)'])",
            5, "worker_incomplete", "worker_incomplete",
            marks=pytest.mark.skipif(os.name != "posix", reason="POSIX worker-group cleanup"),
            id="lingering-pipe",
        ),
    ],
)
def test_ineligible_real_worker_exit_prevents_result_read(
    project, monkeypatch, script, timeout, state, diagnostic,
):
    monkeypatch.setattr(worker, "_worker_argv", lambda *args: [
        sys.executable, "-I", "-B", "-c", script,
    ])
    monkeypatch.setattr(worker, "_read_object", lambda *args: pytest.fail("result was read"))

    report = worker.replay_component_isolated(
        project, project / ".microcosm/replay", ORGAN, timeout_seconds=timeout,
    )

    assert report["status"] == "blocked"
    assert report["execution_state"] == state
    assert diagnostic in report["diagnostics"]
    assert report["worker"]["spawned"] is True
    assert report["replay"] is None


def test_forced_capture_rejection_changes_real_worker_protocol(
    project, trusted_worker, monkeypatch,
):
    trusted_worker("normal")
    output = project / ".microcosm/replay"
    accepted = worker.replay_component_isolated(project, output, ORGAN)
    assert accepted["status"] == "pass"
    assert accepted["worker"]["return_code"] == 0
    assert accepted["replay"]["admission"]["accepted"] is True

    decide = worker.decide

    def reject_exit(rule, *facts):
        answer = decide(rule, *facts)
        if rule == "worker_capture_disposition":
            assert facts == (False, False, True)
            assert answer == 0
            return 3
        return answer

    monkeypatch.setattr(worker, "decide", reject_exit)
    rejected = worker.replay_component_isolated(project, output, ORGAN)
    assert rejected["status"] == "blocked"
    assert rejected["worker"]["return_code"] == 0
    assert rejected["execution_state"] == "worker_error"
    assert "worker_exit_rejected" in rejected["diagnostics"]
    assert rejected["replay"] is None


@pytest.mark.parametrize("exceeds_before_read", [False, True])
def test_result_byte_limit_checks_before_read_and_before_decode(
    tmp_path, monkeypatch, exceeds_before_read,
):
    result = tmp_path / "result.json"
    result.write_bytes(b"{} " if exceeds_before_read else b"{}")
    monkeypatch.setattr(worker, "MAX_RESULT_BYTES", 2)
    if not exceeds_before_read:
        assert worker._read_object(result, tmp_path) == {}

    def captured_bytes(*_, max_bytes):
        assert max_bytes == 2
        if exceeds_before_read:
            pytest.fail("oversize result was read")
        return b"{} "

    monkeypatch.setattr(worker, "_receipt_bytes", captured_bytes)
    with pytest.raises(ValueError, match="worker result exceeds size limit"):
        worker._read_object(result, tmp_path)


@pytest.mark.parametrize("status, expected_code", [("pass", 0), ("blocked", 1)])
def test_worker_entry_uses_verdict_exit_code(project, monkeypatch, status, expected_code):
    summary = {"status": status}
    monkeypatch.setattr(worker, "replay_component", lambda *a, **kw: summary)
    output = project / ".microcosm/replay"
    output.mkdir()
    result = output / "result.json"

    exit_code = worker.main([
        "--root", str(project), "--out", str(output), "--result", str(result), ORGAN,
    ])

    assert exit_code == expected_code
    assert json.loads(result.read_text(encoding="utf-8"))["replay"] == summary


def test_unavailable_backend_blocks_worker_before_output_creation(project, monkeypatch):
    def unavailable(*_args):
        raise RuntimeError("required backend unavailable")

    monkeypatch.setattr(worker, "decide", unavailable)
    output = project / ".microcosm/replay"
    result = worker.replay_component_isolated(project, output, ORGAN)
    assert result["execution_state"] == "worker_unavailable"
    assert not result["worker"]["spawned"] and not output.exists()
