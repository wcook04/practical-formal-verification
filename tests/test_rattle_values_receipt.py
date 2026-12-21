"""Check actual staging bytes, the verified extent, and the installed receipt."""

from pathlib import Path
import json
import os

import pytest

from microcosm_core import receipts


@pytest.fixture(autouse=True)
def write_enabled(monkeypatch):
    monkeypatch.delenv("MICROCOSM_RECEIPT_WRITES", raising=False)
    monkeypatch.delenv("MICROCOSM_RUNTIME_RECEIPT_WRITES", raising=False)


def _file_bytes(payload):
    text = json.dumps(payload, ensure_ascii=True, indent=2, sort_keys=True) + "\n"
    return text.replace("\n", os.linesep).encode("utf-8")


def test_one_serialization_installs_the_exact_complete_bytes(tmp_path, monkeypatch):
    target = tmp_path / "receipt.json"
    payload = {"status": "pass", "text": "é🙂" * 13000, "nested": {"line": "a\nb"}}
    expected = _file_bytes(payload)
    serialization_count = 0
    extents = []
    real_dump = receipts.json.dump
    real_decide = receipts.decide

    def dump(*args, **kwargs):
        nonlocal serialization_count
        serialization_count += 1
        return real_dump(*args, **kwargs)

    def decide(name, *args):
        result = real_decide(name, *args)
        if name == "receipt_verified_chunk_size":
            extents.append((args, result))
        return result

    monkeypatch.setattr(receipts.json, "dump", dump)
    monkeypatch.setattr(receipts, "decide", decide)
    observed = []
    with receipts.observe_receipt_writes(observed.append):
        receipts.write_json_atomic(target, payload)

    assert serialization_count == 1
    assert target.read_bytes() == expected
    assert len(extents) > 1
    assert sum(length for _, length in extents) == len(expected)
    assert all(args == (length, length, True) for args, length in extents)
    assert max(length for _, length in extents) == 64 * 1024
    assert observed[0].payload_sha256 == receipts.receipt_payload_digest(payload)
    assert list(tmp_path.iterdir()) == [target]


@pytest.mark.parametrize(("fault", "message"), [
    ("short", "incomplete or corrupt write"),
    ("corrupt", "incomplete or corrupt write"),
    ("trailing", "unexpected size"),
    ("readback", "synthetic readback failure"),
    ("close", "synthetic stream close failure"),
])
def test_late_staging_failure_never_replaces_target(tmp_path, monkeypatch, fault, message):
    target = tmp_path / "receipt.json"
    target.write_bytes(b'{"old": true}\n')
    real_fdopen = receipts.os.fdopen
    descriptors = []
    writes = []
    readbacks = []

    class FaultyFile:
        def __init__(self, stream):
            self.stream = stream

        def __enter__(self):
            self.stream.__enter__()
            return self

        def __exit__(self, *args):
            result = self.stream.__exit__(*args)
            if fault == "close":
                raise OSError(message)
            return result

        def seek(self, offset):
            return self.stream.seek(offset)

        def read(self, size):
            assert 0 < size <= 64 * 1024
            if fault == "readback" and sum(map(len, readbacks)) >= 64 * 1024:
                raise OSError(message)
            observed = self.stream.read(size)
            readbacks.append(observed)
            return observed

        def write(self, expected):
            writes.append(expected)
            if sum(map(len, readbacks)) < 64 * 1024 or fault in {"readback", "close"}:
                return self.stream.write(expected)
            if fault == "short":
                return self.stream.write(expected[:-1])
            if fault == "corrupt":
                return self.stream.write(b"!" + expected[1:])
            self.stream.write(expected + b"!")
            return len(expected)

    def wrap(fd, *args, **kwargs):
        descriptors.append(fd)
        return FaultyFile(real_fdopen(fd, *args, **kwargs))

    monkeypatch.setattr(receipts.os, "fdopen", wrap)
    observed = []
    with receipts.observe_receipt_writes(observed.append), pytest.raises(OSError, match=message):
        receipts.write_json_atomic(target, {"new": "x" * 70_000})

    verified_prefix = 0
    for written, read in zip(writes, readbacks):
        if written != read:
            break
        verified_prefix += len(read)
    assert verified_prefix >= 64 * 1024
    fd, = descriptors
    with pytest.raises(OSError):
        receipts.os.fstat(fd)
    assert target.read_bytes() == b'{"old": true}\n'
    assert observed == []
    assert list(tmp_path.iterdir()) == [target]


def test_a_changed_temporary_path_does_not_install_or_remove_the_new_file(tmp_path, monkeypatch):
    target = tmp_path / "receipt.json"
    target.write_bytes(b"original")
    detached = tmp_path / "detached"
    advance = receipts._next_receipt_write_phase
    replacement = []

    def swap_before_replace(phase, succeeded, observers):
        successor = advance(phase, succeeded, observers)
        if phase == receipts._SERIALIZE_TEMPORARY and succeeded:
            staged, = tmp_path.glob("receipt.json.*")
            staged.rename(detached)
            staged.write_bytes(b"different pathname occupant")
            replacement.append(staged)
        return successor

    monkeypatch.setattr(receipts, "_next_receipt_write_phase", swap_before_replace)
    with pytest.raises(OSError, match="candidate changed before replacement"):
        receipts.write_json_atomic(target, {"new": True})

    assert detached.read_bytes() == _file_bytes({"new": True})
    assert replacement[0].read_bytes() == b"different pathname occupant"
    assert target.read_bytes() == b"original"


def test_interrupted_allocation_does_not_remove_a_reused_name(tmp_path, monkeypatch):
    target = tmp_path / "receipt.json"
    target.write_bytes(b"original")
    advance = receipts._next_receipt_write_phase
    create = receipts.tempfile.mkstemp
    allocated = []

    def remember(*args, **kwargs):
        fd, path = create(*args, **kwargs)
        allocated.append((fd, Path(path)))
        return fd, path

    def stop(phase, succeeded, observers):
        if phase == receipts._CREATE_TEMPORARY and succeeded:
            _, staged = allocated[0]
            staged.rename(tmp_path / "detached")
            staged.write_bytes(b"replacement owner")
            raise KeyboardInterrupt
        return advance(phase, succeeded, observers)

    monkeypatch.setattr(receipts.tempfile, "mkstemp", remember)
    monkeypatch.setattr(receipts, "_next_receipt_write_phase", stop)
    observed = []
    with receipts.observe_receipt_writes(observed.append), pytest.raises(KeyboardInterrupt):
        receipts.write_json_atomic(target, {"new": True})

    (fd, staged), = allocated
    with pytest.raises(OSError):
        receipts.os.fstat(fd)
    assert observed == []
    assert target.read_bytes() == b"original"
    assert staged.read_bytes() == b"replacement owner"


def test_unidentified_temporary_path_is_not_unlinked(tmp_path, monkeypatch):
    target = tmp_path / "receipt.json"
    target.write_bytes(b"original")
    create = receipts.tempfile.mkstemp
    stat = receipts.os.fstat
    allocated = []
    failure = OSError("could not identify temporary descriptor")

    def remember(*args, **kwargs):
        result = create(*args, **kwargs)
        allocated.append(result)
        return result

    def cannot_identify(fd):
        if allocated and fd == allocated[0][0]:
            raise failure
        return stat(fd)

    # Undo the patch before the test ends: pytest's own cleanup of tmp_path
    # calls fstat, and may be given the same descriptor number again.
    with monkeypatch.context() as patch:
        patch.setattr(receipts.tempfile, "mkstemp", remember)
        patch.setattr(receipts.os, "fstat", cannot_identify)
        with pytest.raises(OSError) as caught:
            receipts.write_json_atomic(target, {"new": True})

    (fd, staged), = allocated
    with pytest.raises(OSError):
        stat(fd)
    assert caught.value is failure
    assert target.read_bytes() == b"original"
    assert Path(staged).is_file()


def test_replace_failure_preserves_old_bytes_after_successful_verification(tmp_path, monkeypatch):
    target = tmp_path / "receipt.json"
    target.write_bytes(b"original")
    payload = {"status": "pass", "text": "π"}
    failure = OSError("synthetic replace failure")

    def fail(source, destination):
        assert destination == target
        assert Path(source).read_bytes() == _file_bytes(payload)
        raise failure

    monkeypatch.setattr(receipts.os, "replace", fail)
    observed = []
    with receipts.observe_receipt_writes(observed.append), pytest.raises(OSError) as caught:
        receipts.write_json_atomic(target, payload)

    assert caught.value is failure
    assert target.read_bytes() == b"original"
    assert observed == []
    assert list(tmp_path.iterdir()) == [target]
