from contextvars import copy_context
import errno
import os
from types import SimpleNamespace

import pytest

from microcosm_core import component_replay as replay
from microcosm_core.receipts import write_json_atomic


def _step(organ_id, run):
    return SimpleNamespace(
        organ_id=organ_id, runner=run, example_rel="input", receipt_name="result.json"
    )


def _runner(organ_id, *, before=None, after=None, write=True):
    def run(_source, out, _command):
        if before is not None:
            before()
        payload = {"status": "pass", "organ_id": organ_id, "note": "original"}
        target = out / "result.json"
        if write:
            out.mkdir(parents=True)
            write_json_atomic(target, payload)
        if after is not None:
            after(target, payload)
        return payload

    return _step(organ_id, run)


@pytest.mark.parametrize(
    "effect", ["stable", "same_size_rewrite", "late_duplicate", "missing", "readback_error"]
)
def test_replay_folds_observed_receipt_readback_and_accepted_rows(tmp_path, monkeypatch, effect):
    (tmp_path / "input").mkdir()
    monkeypatch.setattr(replay, "_source_snapshot", lambda *_: {"fixture": "stable"})
    calls = []
    decide = replay.decide

    def record(name, *args):
        value = decide(name, *args)
        if name in {"replay_matching_digest_word_pair", "replay_advance_accepted_prefix"}:
            calls.append((name, args, value))
        return value

    monkeypatch.setattr(replay, "decide", record)
    saved = {}
    if effect == "readback_error":
        read_receipt = replay._receipt_bytes
        reads = []

        def read(path, parent, **kwargs):
            reads.append(path)
            if path.parent.name == "second" and reads.count(path) == 2:
                raise OSError("fixture readback failure")
            return read_receipt(path, parent, **kwargs)

        monkeypatch.setattr(replay, "_receipt_bytes", read)

    def remember(path, payload):
        if effect != "missing":
            saved.update(path=path, data=path.read_bytes(), payload=payload, context=copy_context())

    def observe_later_effect():
        if effect == "same_size_rewrite":
            updated = saved["data"].replace(b"original", b"modified")
            assert len(updated) == len(saved["data"]) and updated != saved["data"]
            saved["path"].write_bytes(updated)
        elif effect == "late_duplicate":
            saved["context"].run(write_json_atomic, saved["path"], saved["payload"])

    result = replay.replay_components(
        tmp_path,
        tmp_path / ".microcosm" / "run",
        [
            _runner("first"),
            _runner("second", after=remember, write=effect != "missing"),
            _runner("third", before=observe_later_effect),
        ],
    )
    reported = result["results"]
    assert reported[0]["status"] == reported[2]["status"] == "pass"
    expected_counts = [((0, 3, True), 1)]
    if effect == "stable":
        expected_counts += [((1, 3, True), 2), ((2, 3, True), 3)]
        assert reported[1]["status"] == "pass"
        assert result["status"] == "pass"
        assert result["admission"]["accepted"] is True
        assert result["failed_components"] == []
    else:
        expected_counts.append(((1, 3, False), 1))
        assert result["status"] == "blocked"
        assert result["admission"]["accepted"] is False
        assert result["failed_components"] == ["second"]
        if effect == "same_size_rewrite":
            assert reported[1]["status"] == "receipt_changed"
            assert reported[1]["error"] == "ReceiptMutation"
            assert reported[1]["primary_receipt_write_count"] == 1
        elif effect == "late_duplicate":
            assert reported[1]["error_code"] == "duplicate_primary_receipt_write"
            assert reported[1]["primary_receipt_write_count"] == 2
        elif effect == "readback_error":
            assert reported[1]["error"] == "OSError"
            assert reported[1]["receipt_written"] is True
            assert reported[1]["receipt_sha256"] == replay._digest(saved["data"])
        else:
            assert reported[1]["error"] == "FileNotFoundError"
            assert reported[1]["receipt_written"] is False
    assert [
        (args, value) for name, args, value in calls if name == "replay_advance_accepted_prefix"
    ] == expected_counts
    digest_results = [value for name, _, value in calls if name == "replay_matching_digest_word_pair"]
    if effect == "same_size_rewrite":
        assert len(digest_results) in range(9, 13)
        assert sum(value < 2 for value in digest_results) == 1
    else:
        assert digest_results == [2] * (8 if effect in {"missing", "readback_error"} else 12)


@pytest.mark.parametrize("rule", ["replay_matching_digest_word_pair", "replay_advance_accepted_prefix"])
def test_replay_applies_rattle_value_to_its_verdict(tmp_path, monkeypatch, rule):
    (tmp_path / "input").mkdir()
    monkeypatch.setattr(replay, "_source_snapshot", lambda *_: {"fixture": "stable"})
    decide = replay.decide

    def discard(name, *args):
        return 0 if name == rule else decide(name, *args)

    monkeypatch.setattr(replay, "decide", discard)
    result = replay.replay_components(
        tmp_path, tmp_path / ".microcosm" / "run", [_runner("probe")],
    )
    assert result["status"] == "blocked"
    assert result["admission"]["accepted"] is False
    assert result["results"][0]["status"] == (
        "receipt_changed" if rule == "replay_matching_digest_word_pair" else "pass"
    )


def test_replay_digest_fold_consumes_every_word():
    captured = "a1b2c3d4" * 8
    assert replay._matching_receipt_digest_words(captured, captured) == 8
    for word in range(8):
        start = word * 8
        readback = captured[:start] + "ffffffff" + captured[start + 8:]
        assert replay._matching_receipt_digest_words(captured, readback) == word


def test_receipt_open_closes_descriptor_if_stream_construction_fails(tmp_path, monkeypatch):
    target = tmp_path / "result.json"
    target.write_bytes(b"fixture")
    descriptors = []

    def fail_to_construct(descriptor, *args, **kwargs):
        assert kwargs["closefd"] is False
        descriptors.append(descriptor)
        raise OSError("fixture fdopen failure")

    monkeypatch.setattr(replay.os, "fdopen", fail_to_construct)
    with pytest.raises(OSError, match="fixture fdopen failure"):
        replay._receipt_bytes(target, tmp_path)
    descriptor, = descriptors
    with pytest.raises(OSError) as failure:
        os.fstat(descriptor)
    assert failure.value.errno == errno.EBADF


def test_bounded_receipt_read_consumes_only_limit_plus_one_with_short_reads(tmp_path, monkeypatch):
    target = tmp_path / "result.json"
    target.write_bytes(b"0123456789extra")
    fdopen = os.fdopen
    requested = []

    class ShortReads:
        def __init__(self, stream):
            self.stream = stream

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            self.stream.close()

        def fileno(self):
            return self.stream.fileno()

        def read(self, length):
            requested.append(length)
            return self.stream.read(min(2, length))

    def open_raw(*args, **kwargs):
        assert kwargs["buffering"] == 0
        return ShortReads(fdopen(*args, **kwargs))

    monkeypatch.setattr(replay.os, "fdopen", open_raw)
    assert replay._receipt_bytes(target, tmp_path, max_bytes=7) == b"01234567"
    assert requested == [8, 6, 4, 2]
