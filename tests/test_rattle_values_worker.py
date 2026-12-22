"""Exercise proved worker log values on observed bytes and real process output."""

import io
import sys

import pytest

from microcosm_core import component_replay_worker as worker
from test_component_replay_worker import ORGAN, project


@pytest.mark.parametrize(
    "partial, expected",
    [
        ((1 << 32) - 4, (1 << 32) - 1),
        ((1 << 32) - 3, 1 << 32),
        ((1 << 32) - 2, (1 << 32) + 1),
        ((1 << 40) - 1, (1 << 40) + 2),
    ],
)
def test_log_drain_carries_raw_byte_count_without_losing_high_words(partial, expected):
    log = worker._BoundedLog(2)
    log.total = partial
    stream = io.BytesIO(b"abc")

    log.drain(stream)

    assert stream.closed and not log.failed
    assert log.fields("stdout") == {
        "stdout": "ab",
        "stdout_bytes": expected,
        "stdout_truncated": True,
    }


@pytest.mark.parametrize("raw", [b"", b"ASCII", "A¢€😀Z".encode(), b"B\xff\xfeC"])
def test_report_prefix_preserves_complete_utf8_code_points(raw):
    rendered = raw.decode("utf-8", errors="replace").encode("utf-8")
    for limit in range(-1, len(rendered) + 2):
        assert worker._render_log_prefix(rendered, limit) == rendered[:limit].decode(
            "utf-8", errors="ignore",
        )


def test_real_worker_uses_cumulative_bytes_and_utf8_report_cut(tmp_path, monkeypatch):
    calls = set()
    decide = worker.decide

    def observe(rule, *facts):
        outcome = decide(rule, *facts)
        calls.add((rule, facts, outcome))
        return outcome

    monkeypatch.setattr(worker, "decide", observe)
    result = worker._run_worker(
        [
            sys.executable, "-I", "-B", "-c",
            "import sys; "
            "sys.stdout.buffer.write(b'\\xff\\xf0\\x9f\\x98\\x80'); "
            "sys.stderr.buffer.write(b'q' * 65538)",
        ],
        tmp_path, timeout=5, log_limit=5,
    )

    assert result["return_code"] == 0
    assert result["log_drains_complete"] is True
    assert result["stdout"] == "\ufffd"
    assert result["stdout_bytes"] == 5
    assert result["stderr"] == "qqqqq"
    assert result["stderr_bytes"] == 65538
    assert result["stdout_truncated"] is True and result["stderr_truncated"] is True
    assert ("worker_log_count_word", (65536, 2), 65538) in calls
    assert ("worker_utf8_report_prefix", (5, 0x98, 0x9F, 0xF0), 3) in calls


@pytest.mark.parametrize("failed_start", [1, 2])
def test_worker_reaps_process_and_closes_streams_when_drainer_start_fails(
    project, monkeypatch, failed_start,
):
    popen = worker.subprocess.Popen
    start = worker.threading.Thread.start
    processes = []
    threads = []
    failure = RuntimeError("controlled drainer start failure")

    def remember_process(*args, **kwargs):
        process = popen(*args, **kwargs)
        processes.append(process)
        return process

    def inject(thread):
        threads.append(thread)
        if len(threads) == failed_start:
            raise failure
        return start(thread)

    monkeypatch.setattr(worker.subprocess, "Popen", remember_process)
    monkeypatch.setattr(worker.threading.Thread, "start", inject)
    monkeypatch.setattr(worker, "_worker_argv", lambda *args: [
        sys.executable, "-I", "-B", "-c", "import time; time.sleep(10)",
    ])
    monkeypatch.setattr(worker, "_read_object", lambda *args: pytest.fail("result was read"))

    output = project / ".microcosm/replay"
    result = worker.replay_component_isolated(project, output, ORGAN)
    process, = processes
    assert process.poll() is not None
    assert process.stdout.closed and process.stderr.closed
    assert not any(thread.is_alive() for thread in threads)
    assert result["status"] == "blocked"
    assert result["execution_state"] == "worker_result_rejected"
    assert result["replay"] is None
    assert result["diagnostics"] == ["RuntimeError"]
    assert result["worker"]["spawned"] is True
    assert result["worker"]["pid"] == process.pid
    assert result["worker"]["return_code"] == process.returncode
    assert result["worker"]["log_drains_complete"] is False
    assert not list(output.glob(".worker-*"))


def test_faulty_utf8_cut_rejects_a_completed_worker(project, monkeypatch):
    decide = worker.decide

    def split_code_point(rule, *facts):
        if rule == "worker_utf8_report_prefix" and facts == (2, 0xBD, 0xBF, 0xEF):
            return 2
        return decide(rule, *facts)

    monkeypatch.setattr(worker, "decide", split_code_point)
    monkeypatch.setattr(worker, "_worker_argv", lambda *args: [
        sys.executable, "-I", "-B", "-c",
        "import os; os.write(1, b'\\xff'); os.write(2, b'ok')",
    ])
    monkeypatch.setattr(worker, "_read_object", lambda *args: pytest.fail("result was read"))

    result = worker.replay_component_isolated(
        project, project / ".microcosm/replay", ORGAN, max_log_bytes=2,
    )

    assert result["status"] == "blocked"
    assert result["execution_state"] == "worker_result_rejected"
    assert result["replay"] is None
    assert "UnicodeDecodeError" in result["diagnostics"]
    capture = result["worker"]
    assert capture["spawned"] is True
    assert capture["pid"] > 0
    assert capture["return_code"] == 0
    assert capture["stdout"] == ""
    assert capture["stdout_bytes"] == 1
    assert capture["stdout_truncated"] is True
    assert capture["stderr"] == "ok"
    assert capture["stderr_bytes"] == 2
    assert capture["stderr_truncated"] is False
