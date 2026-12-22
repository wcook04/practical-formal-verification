"""Exercise the receipt write protocol through the real shared Python writer."""

from contextlib import nullcontext
from itertools import product
import json
from pathlib import Path

import pytest

from microcosm_core import receipts


@pytest.fixture
def transitions(monkeypatch):
    monkeypatch.delenv("MICROCOSM_RECEIPT_WRITES", raising=False)
    monkeypatch.delenv("MICROCOSM_RUNTIME_RECEIPT_WRITES", raising=False)
    advance = receipts._next_receipt_write_phase
    assert advance(0, True, False) == 1
    emitted = []

    def record(phase, succeeded, has_observers):
        result = advance(phase, succeeded, has_observers)
        emitted.append((phase, succeeded, has_observers, result))
        return result

    monkeypatch.setattr(receipts, "_next_receipt_write_phase", record)
    return emitted


def test_write_transition_bounds_and_stutters_at_every_terminal():
    for phase, succeeded, observed in product(range(7, 11), (False, True), (False, True)):
        assert receipts._next_receipt_write_phase(phase, succeeded, observed) == phase
    for phase, succeeded, observed in product((11, 2**32 - 1), (False, True), (False, True)):
        assert receipts._next_receipt_write_phase(phase, succeeded, observed) == 10


@pytest.mark.parametrize("with_observer", [False, True])
def test_serialization_is_closed_before_replace_and_observation(tmp_path, monkeypatch, transitions, with_observer):
    target = tmp_path / "result.json"
    raw = {"status": "pass", "location": "/Users/synthetic/project/input.json"}
    expected = receipts.normalize_public_receipt_paths(raw)
    descriptor = []
    phases = []
    create = receipts.tempfile.mkstemp
    replace = receipts.os.replace

    def create_temp(*args, **kwargs):
        result = create(*args, **kwargs)
        descriptor.append(result[0])
        return result

    def install(source, destination):
        assert Path(source).parent == target.parent
        with pytest.raises(OSError):
            receipts.os.fstat(descriptor[-1])
        assert json.loads(Path(source).read_text(encoding="utf-8")) == expected
        phases.append("replaced")
        replace(source, destination)

    def publish(observation):
        assert json.loads(target.read_text(encoding="utf-8")) == expected
        assert observation.target == target.resolve()
        assert observation.payload_sha256 == receipts.receipt_payload_digest(expected)
        phases.append("observed")

    monkeypatch.setattr(receipts.tempfile, "mkstemp", create_temp)
    monkeypatch.setattr(receipts.os, "replace", install)
    with receipts.observe_receipt_writes(publish) if with_observer else nullcontext():
        receipts.write_json_atomic(target, raw)

    assert phases == (["replaced", "observed"] if with_observer else ["replaced"])
    assert [row[-1] for row in transitions] == ([1, 2, 3, 4, 7] if with_observer else [1, 2, 3, 7])
    assert json.loads(target.read_text(encoding="utf-8")) == expected
    assert list(tmp_path.iterdir()) == [target]


@pytest.mark.parametrize(("step", "expected"), [
    ("prepare", [8]), ("temporary", [1, 8]), ("open-stream", [1, 2, 5, 8]),
    ("serialize", [1, 2, 5, 8]), ("replace", [1, 2, 3, 5, 8]),
])
def test_failures_before_replace_preserve_destination_and_suppress_observers(
    tmp_path, monkeypatch, transitions, step, expected,
):
    target = tmp_path / "result.json"
    original = b'{"old": true}\n'
    target.write_bytes(original)
    failure = OSError(f"synthetic {step} failure")
    observed = []
    descriptors = []
    create = receipts.tempfile.mkstemp

    def capture(*args, **kwargs):
        result = create(*args, **kwargs)
        descriptors.append(result[0])
        return result

    def fail(*_args, **_kwargs):
        raise failure

    def partial_serialization(_payload, fh, **_kwargs):
        fh.write('{"partial":')
        raise failure

    monkeypatch.setattr(receipts.tempfile, "mkstemp", capture)
    if step == "prepare":
        monkeypatch.setattr(receipts, "receipt_payload_digest", fail)
    elif step == "temporary":
        monkeypatch.setattr(receipts.tempfile, "mkstemp", fail)
    elif step == "open-stream":
        monkeypatch.setattr(receipts.os, "fdopen", fail)
    elif step == "serialize":
        monkeypatch.setattr(receipts.json, "dump", partial_serialization)
    else:
        monkeypatch.setattr(receipts.os, "replace", fail)

    with receipts.observe_receipt_writes(observed.append), pytest.raises(OSError) as error:
        receipts.write_json_atomic(target, {"new": True})

    assert error.value is failure
    assert observed == []
    assert target.read_bytes() == original
    assert list(tmp_path.iterdir()) == [target]
    assert [row[-1] for row in transitions] == expected
    for fd in descriptors:
        with pytest.raises(OSError):
            receipts.os.fstat(fd)


def test_observer_failure_stops_later_publication_without_rollback(tmp_path, transitions):
    target = tmp_path / "result.json"
    target.write_text('{"old": true}', encoding="utf-8")
    observed = []
    failure = ValueError("synthetic observer failure")

    def fail(_observation):
        assert json.loads(target.read_text(encoding="utf-8")) == {"new": True}
        raise failure

    with (
        receipts.observe_receipt_writes(observed.append),
        receipts.observe_receipt_writes(fail),
        receipts.observe_receipt_writes(lambda _item: pytest.fail("later observer ran")),
        pytest.raises(ValueError) as error,
    ):
        receipts.write_json_atomic(target, {"new": True})

    assert error.value is failure
    assert len(observed) == 1
    assert [row[-1] for row in transitions] == [1, 2, 3, 4, 6, 9]
    assert json.loads(target.read_text(encoding="utf-8")) == {"new": True}
    assert list(tmp_path.iterdir()) == [target]


def test_cleanup_oserror_preserves_original_failure(tmp_path, monkeypatch, transitions):
    target = tmp_path / "result.json"
    target.write_bytes(b"{}")
    failure = OSError("synthetic replacement failure")
    removed = []

    def replace(_source, _destination):
        raise failure

    def unlink(source):
        removed.append(Path(source))
        raise PermissionError("synthetic cleanup refusal")

    with monkeypatch.context() as scoped:
        scoped.setattr(receipts.os, "replace", replace)
        scoped.setattr(receipts.os, "unlink", unlink)
        with pytest.raises(OSError) as error:
            receipts.write_json_atomic(target, {"new": True})

    assert error.value is failure
    assert len(removed) == 1 and removed[0].parent == target.parent
    assert removed[0].is_file()
    assert target.read_bytes() == b"{}"
    assert [row[-1] for row in transitions] == [1, 2, 3, 5, 8]


@pytest.mark.parametrize(("skip_from", "skip_to", "error"), [
    (1, 3, "no closed temporary file"),
    (2, 4, "requires a replaced target"),
])
def test_inconsistent_phase_cannot_commit_or_notify(tmp_path, monkeypatch, transitions, skip_from, skip_to, error):
    target = tmp_path / "result.json"
    target.write_bytes(b"{}")
    observed = []
    advance = receipts._next_receipt_write_phase

    def skip(phase, succeeded, has_observers):
        result = advance(phase, succeeded, has_observers)
        return skip_to if phase == skip_from and succeeded else result

    monkeypatch.setattr(receipts, "_next_receipt_write_phase", skip)
    with receipts.observe_receipt_writes(observed.append), pytest.raises(RuntimeError, match=error):
        receipts.write_json_atomic(target, {"new": True})

    assert observed == []
    assert target.read_bytes() == b"{}"
    assert list(tmp_path.iterdir()) == [target]


def test_interrupted_dispatch_closes_and_releases_temporary_file(tmp_path, monkeypatch, transitions):
    created = []
    create = receipts.tempfile.mkstemp
    advance = receipts._next_receipt_write_phase

    def remember(*args, **kwargs):
        created.append(create(*args, **kwargs))
        return created[-1]

    def interrupt(phase, succeeded, has_observers):
        if phase == receipts._CREATE_TEMPORARY and succeeded:
            raise KeyboardInterrupt
        return advance(phase, succeeded, has_observers)

    monkeypatch.setattr(receipts.tempfile, "mkstemp", remember)
    monkeypatch.setattr(receipts, "_next_receipt_write_phase", interrupt)
    with pytest.raises(KeyboardInterrupt):
        receipts.write_json_atomic(tmp_path / "result.json", {"new": True})
    with pytest.raises(OSError):
        receipts.os.fstat(created[0][0])
    assert not list(tmp_path.iterdir())


def test_observer_failure_cannot_remove_reused_temporary_name(tmp_path, monkeypatch, transitions):
    names = []
    install = receipts.os.replace

    def replace(source, target):
        names.append(Path(source))
        install(source, target)

    def reuse(_item):
        names[0].write_bytes(b"independent file")
        raise ValueError("notification failed")

    monkeypatch.setattr(receipts.os, "replace", replace)
    with receipts.observe_receipt_writes(reuse), pytest.raises(ValueError, match="notification failed"):
        receipts.write_json_atomic(tmp_path / "result.json", {"new": True})
    assert names[0].read_bytes() == b"independent file"
