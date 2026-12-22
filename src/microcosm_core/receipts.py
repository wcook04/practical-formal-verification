"""
Implements receipts for the public Plectis package.

Callers enter through `utc_now`, `receipt_writes_enabled`, `tracked_receipt_writes_enabled`,
`is_tracked_receipt_path`, `tracked_receipt_write_blocked_under_pytest`,
`tracked_receipt_write_blocked`, and 5 more; constants such as `AUTHORITY_CEILING`,
`PUBLIC_PATH_POLICY_ID`, `PUBLIC_RECEIPT_PATH_NORMALIZATION_SCHEMA`, `ANTI_CLAIM`, and 8
more pin local fixture names; dependencies include `hashlib`, `json`, `os`, `re`, and 5
more. Importing it does not authorize release work or hidden private-state access; those
effects live behind explicit calls.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import tempfile
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, BinaryIO, Callable, Iterator

from plectis.rattle import decide, is_u32

from microcosm_core.schemas import StrictJsonError, read_json_strict


@dataclass(frozen=True)
class ReceiptWriteObservation:
    """Successful writer intent; the payload digest precedes disk serialization."""
    target: Path
    payload_sha256: str


_RECEIPT_WRITE_OBSERVERS: ContextVar[tuple[Callable[[ReceiptWriteObservation], None], ...]] = ContextVar(
    "receipt_write_observers", default=())


@contextmanager
def observe_receipt_writes(observer: Callable[[ReceiptWriteObservation], None]) -> Iterator[None]:
    """Observe writes in this context; writes outside it are not observed.

    Observers receive only an immutable digest and resolved target after a
    successful replace. A replay still reads the actual file independently.
    """
    token = _RECEIPT_WRITE_OBSERVERS.set((*_RECEIPT_WRITE_OBSERVERS.get(), observer))
    try:
        yield
    finally:
        _RECEIPT_WRITE_OBSERVERS.reset(token)


def receipt_payload_digest(payload: dict[str, Any]) -> str:
    """Canonical JSON commitment, including path-normalization provenance."""
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"),
                                    ensure_ascii=False, allow_nan=False).encode()).hexdigest()


AUTHORITY_CEILING = "command_receipt_evidence_not_runtime_product_completeness"
PUBLIC_PATH_POLICY_ID = "microcosm_public_path_secret_policy_v1"
PUBLIC_RECEIPT_PATH_NORMALIZATION_SCHEMA = (
    "microcosm_public_receipt_path_normalization_v1"
)
ANTI_CLAIM = (
    "This receipt records the named public command output over real public inputs, "
    "source-faithful fixtures, or explicit negative cases; synthetic receipts are "
    "not product progress or substitutes for available real substrate."
)
FALSE_ENV_VALUES = {"0", "false", "no", "off"}
TRUE_ENV_VALUES = {"1", "true", "yes", "on"}
PACKAGE_ROOT = Path(__file__).resolve().parents[2]
TRACKED_RECEIPTS_ROOT = (PACKAGE_ROOT / "receipts").resolve(strict=False)
PRIVATE_REPO_HOME_RE = re.compile(
    r"/Users/[^/\s\"']+/src/ai_workflow(?P<suffix>[^\s\"']*)"
)
PRIVATE_HOME_RE = re.compile(r"/Users/[^/\s\"']+(?P<suffix>[^\s\"']*)")
PRIVATE_TMP_RE = re.compile(
    r"/private/(?:tmp|var/folders)(?P<suffix>[^\s\"']*)"
)
REPO_ROOT_FRAGMENT_RE = re.compile(
    r"(?<![A-Za-z0-9_.-])src/ai_workflow(?P<suffix>[^\s\"']*)"
)


def _normalize_env_flag(value: str) -> str:
    """
    Return normalize env flag for the receipts flow.

    Inputs are `value`; notable helpers are `lower` and `strip`.
    """
    return value.strip().lower()


def utc_now() -> str:
    """
    Produce the utc now value used by `microcosm_core.receipts`.

    Notable helpers are `isoformat`, `replace`, and `now`.
    """
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def receipt_writes_enabled() -> bool:
    """
    Return whether receipt writes enabled holds for the receipts flow.

    The result is derived from the caller-supplied state with `get` and
    `_normalize_env_flag`; failing evidence is returned or raised exactly where the body
    says so.
    """
    value = os.environ.get("MICROCOSM_RECEIPT_WRITES")
    if value is None:
        value = os.environ.get("MICROCOSM_RUNTIME_RECEIPT_WRITES", "1")
    return _normalize_env_flag(value) not in FALSE_ENV_VALUES


def _env_flag_true(name: str) -> bool:
    """
    Return whether env flag true holds for the receipts flow.

    The result is derived from `name` with `get` and `_normalize_env_flag`; failing evidence
    is returned or raised exactly where the body says so.
    """
    value = os.environ.get(name)
    return value is not None and _normalize_env_flag(value) in TRUE_ENV_VALUES


def tracked_receipt_writes_enabled() -> bool:
    """
    Return whether tracked receipt writes enabled holds for the receipts flow.

    The result is derived from the caller-supplied state with `_env_flag_true`; failing
    evidence is returned or raised exactly where the body says so.
    """
    return _env_flag_true("MICROCOSM_TRACKED_RECEIPT_WRITES")


def _lexical_absolute(path: str | Path) -> Path:
    """
    Produce the lexical absolute value used by `microcosm_core.receipts`.

    Inputs are `path`; notable helpers are `Path`, `abspath`, and `fspath`.
    """
    return Path(os.path.abspath(os.fspath(path)))


def _path_is_relative_to(path: Path, root: Path) -> bool:
    """
    Return whether path is relative to holds for the receipts flow.

    The result is derived from `path` and `root` with `relative_to`; failing evidence is
    returned or raised exactly where the body says so.
    """
    try:
        path.relative_to(root)
    except ValueError:
        return False
    return True


def is_tracked_receipt_path(path: str | Path) -> bool:
    """
    Return whether is tracked receipt path holds for the receipts flow.

    The result is derived from `path` with `_lexical_absolute`, `_path_is_relative_to`,
    `expanduser`, `resolve`, and 1 more; failing evidence is returned or raised exactly
    where the body says so.
    """
    tracked_root = _lexical_absolute(TRACKED_RECEIPTS_ROOT)
    candidate = _lexical_absolute(path)
    if _path_is_relative_to(candidate, tracked_root):
        return True

    raw_path = Path(path).expanduser()
    parent_resolved_candidate = raw_path.parent.resolve(strict=False) / raw_path.name
    return _path_is_relative_to(
        parent_resolved_candidate,
        Path(TRACKED_RECEIPTS_ROOT).resolve(strict=False),
    )


def tracked_receipt_write_blocked_under_pytest(path: str | Path) -> bool:
    """
    Return whether tracked receipt write blocked under pytest holds for the receipts flow.

    The result is derived from `path` with `is_tracked_receipt_path`; failing evidence is
    returned or raised exactly where the body says so.
    """
    return "PYTEST_CURRENT_TEST" in os.environ and is_tracked_receipt_path(path)


def tracked_receipt_write_blocked(path: str | Path) -> bool:
    """
    Return whether tracked receipt write blocked holds for the receipts flow.

    The result is derived from `path` with `is_tracked_receipt_path` and
    `tracked_receipt_writes_enabled`; failing evidence is returned or raised exactly where
    the body says so.
    """
    return is_tracked_receipt_path(path) and not tracked_receipt_writes_enabled()


def _read_json_object_if_exists(path: Path) -> dict[str, Any]:
    """
    Serialize `microcosm_core.receipts._read_json_object_if_exists` into the payload shape
    expected by receipts.

    The mapping keys match the receipts, cards, or tests that consume this value downstream.
    """
    try:
        data = read_json_strict(path)
    except (FileNotFoundError, StrictJsonError, OSError):
        return {}
    return data if isinstance(data, dict) else {}


def _sha256_text(value: str) -> str:
    """
    Return the stable digest computed by `microcosm_core.receipts._sha256_text`.

    The input is `value`; the body uses deterministic JSON encoding or chunked file reads
    before formatting the hash.
    """
    return "sha256:" + hashlib.sha256(value.encode("utf-8", errors="replace")).hexdigest()


def _replacement_row(
    *,
    original: str,
    replacement: str,
    treatment_class: str,
    field_path: str,
) -> dict[str, str]:
    """
    Serialize `microcosm_core.receipts._replacement_row` into the payload shape expected by
    receipts.

    The mapping keys match the receipts, cards, or tests that consume this value downstream.
    """
    return {
        "original_sha256": _sha256_text(original),
        "replacement": replacement,
        "treatment_class": treatment_class,
        "field_path": field_path,
    }


def _normalize_public_receipt_string(
    value: str, *, field_path: str, replacements: list[dict[str, str]]
) -> str:
    """
    Derive normalize public receipt string without touching module import state.

    Inputs are `value`, `field_path`, and `replacements`; notable helpers are `sub`,
    `append`, `group`, and `_replacement_row`.
    """

    def repo_home_repl(match: re.Match[str]) -> str:
        """
        Return repo home repl for the receipts flow.

        Inputs are `match`; notable helpers are `append`, `group`, and `_replacement_row`.
        """
        suffix = match.group("suffix") or ""
        replacement = f"<repo-root>{suffix}"
        replacements.append(
            _replacement_row(
                original=match.group(0),
                replacement=replacement,
                treatment_class="repo_root_private_home_path_transform",
                field_path=field_path,
            )
        )
        return replacement

    def private_home_repl(match: re.Match[str]) -> str:
        """
        Produce the private home repl value used by `microcosm_core.receipts`.

        Inputs are `match`; notable helpers are `append`, `_replacement_row`, and `group`.
        """
        replacement = "<private-home-path>"
        replacements.append(
            _replacement_row(
                original=match.group(0),
                replacement=replacement,
                treatment_class="private_home_path_transform",
                field_path=field_path,
            )
        )
        return replacement

    def private_tmp_repl(match: re.Match[str]) -> str:
        """
        Produce the private tmp repl value used by `microcosm_core.receipts`.

        Inputs are `match`; notable helpers are `append`, `group`, and `_replacement_row`.
        """
        suffix = match.group("suffix") or ""
        replacement = f"<host-temp>{suffix}"
        replacements.append(
            _replacement_row(
                original=match.group(0),
                replacement=replacement,
                treatment_class="host_temp_path_transform",
                field_path=field_path,
            )
        )
        return replacement

    def repo_fragment_repl(match: re.Match[str]) -> str:
        """
        Produce the repo fragment repl value used by `microcosm_core.receipts`.

        Inputs are `match`; notable helpers are `append`, `group`, and `_replacement_row`.
        """
        suffix = match.group("suffix") or ""
        replacement = f"<repo-root>{suffix}"
        replacements.append(
            _replacement_row(
                original=match.group(0),
                replacement=replacement,
                treatment_class="repo_root_fragment_transform",
                field_path=field_path,
            )
        )
        return replacement

    normalized = PRIVATE_REPO_HOME_RE.sub(repo_home_repl, value)
    normalized = PRIVATE_HOME_RE.sub(private_home_repl, normalized)
    normalized = PRIVATE_TMP_RE.sub(private_tmp_repl, normalized)
    return REPO_ROOT_FRAGMENT_RE.sub(repo_fragment_repl, normalized)


def _normalize_public_receipt_value(
    value: Any, *, field_path: str, replacements: list[dict[str, str]]
) -> Any:
    """
    Compute normalize public receipt value from `value`, `field_path`, and `replacements`.

    Inputs are `value`, `field_path`, and `replacements`; notable helpers are
    `_normalize_public_receipt_string`, `_normalize_public_receipt_value`, and `items`.
    """
    if isinstance(value, str):
        return _normalize_public_receipt_string(
            value, field_path=field_path, replacements=replacements
        )
    if isinstance(value, list):
        return [
            _normalize_public_receipt_value(
                item, field_path=f"{field_path}[{index}]", replacements=replacements
            )
            for index, item in enumerate(value)
        ]
    if isinstance(value, tuple):
        return [
            _normalize_public_receipt_value(
                item, field_path=f"{field_path}[{index}]", replacements=replacements
            )
            for index, item in enumerate(value)
        ]
    if isinstance(value, dict):
        return {
            key: _normalize_public_receipt_value(
                item,
                field_path=f"{field_path}.{key}" if field_path else str(key),
                replacements=replacements,
            )
            for key, item in value.items()
            if key != "public_path_sanitization"
        }
    return value


def normalize_public_receipt_paths(payload: dict[str, Any]) -> dict[str, Any]:
    """
    Return normalize public receipt paths for the receipts flow.

    Inputs are `payload`; notable helpers are `_normalize_public_receipt_value`.
    """

    replacements: list[dict[str, str]] = []
    normalized = _normalize_public_receipt_value(
        payload, field_path="", replacements=replacements
    )
    if not isinstance(normalized, dict) or not replacements:
        return normalized

    normalized["public_path_sanitization"] = {
        "schema_version": PUBLIC_RECEIPT_PATH_NORMALIZATION_SCHEMA,
        "policy_id": PUBLIC_PATH_POLICY_ID,
        "status": "transformed",
        "replacement_count": len(replacements),
        "transform_classes": sorted({row["treatment_class"] for row in replacements}),
        "replacements": replacements,
        "body_text_boundary": (
            "Receipt path normalization records hashed originals, replacements, "
            "field paths, and treatment classes only; private host path strings "
            "are not public receipt evidence."
        ),
    }
    return normalized


def normalized_public_receipt_string(value: str) -> str:
    """Return the exact public-safe string form persisted by receipt writes."""

    normalized = normalize_public_receipt_paths({"value": value})
    candidate = normalized.get("value") if isinstance(normalized, dict) else value
    return candidate if isinstance(candidate, str) else value


def _payload_with_stable_created_at(
    path: Path, payload: dict[str, Any]
) -> dict[str, Any]:
    """
    Return payload with stable created at for the receipts flow.

    Inputs are `path` and `payload`; notable helpers are `get`,
    `_read_json_object_if_exists`, and `pop`.
    """
    created_at = payload.get("created_at")
    if not isinstance(created_at, str):
        return payload

    previous = _read_json_object_if_exists(path)
    previous_created_at = previous.get("created_at")
    if not isinstance(previous_created_at, str):
        return payload

    previous_without_created_at = dict(previous)
    previous_without_created_at.pop("created_at", None)
    payload_without_created_at = dict(payload)
    payload_without_created_at.pop("created_at", None)
    if previous_without_created_at != payload_without_created_at:
        return payload

    stable_payload = dict(payload)
    stable_payload["created_at"] = previous_created_at
    return stable_payload


(
    _PREPARE_WRITE,
    _CREATE_TEMPORARY,
    _SERIALIZE_TEMPORARY,
    _REPLACE_TARGET,
    _NOTIFY_OBSERVERS,
    _CLEANUP_BEFORE_REPLACE,
    _CLEANUP_AFTER_REPLACE,
    _WRITE_DONE,
    _WRITE_FAILED_BEFORE_REPLACE,
    _WRITE_FAILED_AFTER_REPLACE,
    _INVALID_WRITE_PHASE,
) = range(11)


def _next_receipt_write_phase(phase: int, succeeded: bool, has_observers: bool) -> int:
    return decide("write_transition", phase, succeeded, has_observers)


def _discard_temporary_receipt(path: str, fd: int | None, identity: tuple[int, int] | None) -> None:
    if fd is not None:
        try:
            if identity is None:
                info = os.fstat(fd)
                identity = info.st_dev, info.st_ino
        except OSError:
            pass
        finally:
            try:
                os.close(fd)
            except OSError:
                pass
    if identity is None:
        return
    try:
        found = os.lstat(path)
        if (found.st_dev, found.st_ino) == identity:
            os.unlink(path)
    except OSError:
        pass


_RECEIPT_CHUNK_BYTES = 64 * 1024


def _write_verified_receipt_chunk(stream: BinaryIO, offset: int, intended: bytes) -> int:
    written = stream.write(intended)
    if not is_u32(written):
        raise OSError("invalid write count while staging receipt")
    stream.seek(offset)
    observed = stream.read(len(intended))
    verified = decide("receipt_verified_chunk_size", len(intended), written, observed == intended)
    if not verified:
        raise OSError("incomplete or corrupt write while staging receipt")
    return verified


class _ReceiptStage(io.RawIOBase):
    """Check bounded chunks emitted by the buffered text encoder on the same descriptor."""

    def __init__(self, stream: BinaryIO) -> None:
        super().__init__()
        self.stream = stream
        self.verified_size = 0
        self.failure: BaseException | None = None

    def writable(self) -> bool:
        return True

    def write(self, data: bytes | memoryview) -> int:
        if self.failure is not None:
            # Buffered close may retry a write after an earlier failure.
            raise self.failure
        view = memoryview(data)
        try:
            for start in range(0, len(view), _RECEIPT_CHUNK_BYTES):
                intended = bytes(view[start:start + _RECEIPT_CHUNK_BYTES])
                self.verified_size += _write_verified_receipt_chunk(self.stream, self.verified_size, intended)
        except BaseException as error:
            self.failure = error
            raise
        return len(view)


def _receipt_candidate_stamp(stat: os.stat_result) -> tuple[int, int, int]:
    # Some filesystems update timestamps on close, after the descriptor check.
    return stat.st_dev, stat.st_ino, stat.st_size


def _write_json_atomic_unchecked(path: str | Path, payload: dict[str, Any]) -> None:
    """
    Write write JSON atomic unchecked for the receipts flow.

    The side effect is the explicit file, receipt, parser, print, or instance-state update
    performed in this function.
    """
    target = Path(path)
    phase = _PREPARE_WRITE
    fd: int | None = None
    tmp_name: str | None = None
    temporary_identity: tuple[int, int] | None = None
    candidate_stamp: tuple[int, int, int] | None = None
    observation: ReceiptWriteObservation | None = None
    replaced = False
    try:
        while phase <= _NOTIFY_OBSERVERS:
            try:
                if phase == _PREPARE_WRITE:
                    payload_to_write = _payload_with_stable_created_at(
                        target, normalize_public_receipt_paths(payload)
                    )
                    observers = _RECEIPT_WRITE_OBSERVERS.get()
                    if observers:
                        observation = ReceiptWriteObservation(
                            target.resolve(), receipt_payload_digest(payload_to_write)
                        )
                elif phase == _CREATE_TEMPORARY:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    fd, tmp_name = tempfile.mkstemp(prefix=f"{target.name}.", dir=str(target.parent))
                    temporary = os.fstat(fd)
                    temporary_identity = temporary.st_dev, temporary.st_ino
                elif phase == _SERIALIZE_TEMPORARY:
                    # Keep ownership of the raw descriptor through fdopen and
                    # stream failures. Advance only after the stream and fd close.
                    if fd is None:
                        raise RuntimeError("receipt serialization has no temporary descriptor")
                    serializing_fd, fd = fd, None
                    try:
                        with os.fdopen(serializing_fd, "w+b", buffering=0, closefd=False) as fh:
                            staged = _ReceiptStage(fh)
                            with io.TextIOWrapper(io.BufferedWriter(staged, _RECEIPT_CHUNK_BYTES),
                                                  encoding="utf-8") as text:
                                json.dump(payload_to_write, text, ensure_ascii=True, indent=2, sort_keys=True)
                                text.write("\n")
                            file_stat = os.fstat(serializing_fd)
                            if file_stat.st_size != staged.verified_size:
                                raise OSError("receipt candidate has an unexpected size")
                            candidate_stamp = _receipt_candidate_stamp(file_stat)
                    finally:
                        os.close(serializing_fd)
                elif phase == _REPLACE_TARGET:
                    if tmp_name is None or fd is not None or candidate_stamp is None:
                        raise RuntimeError("receipt replacement has no closed temporary file")
                    if _receipt_candidate_stamp(os.lstat(tmp_name)) != candidate_stamp:
                        raise OSError("receipt candidate changed before replacement")
                    os.replace(tmp_name, target)
                    replaced = True
                elif phase == _NOTIFY_OBSERVERS:
                    if observation is None or not replaced:
                        raise RuntimeError("receipt notification requires a replaced target and captured observation")
                    for observer in observers:
                        observer(observation)
            except Exception:
                phase = _next_receipt_write_phase(phase, False, observation is not None)
                if phase in (_CLEANUP_BEFORE_REPLACE, _CLEANUP_AFTER_REPLACE):
                    if tmp_name is None:
                        raise RuntimeError("receipt cleanup has no temporary file")
                    cleanup_path, tmp_name = tmp_name, None
                    cleanup_fd, fd = fd, None
                    # A successful replace gives up ownership of the old
                    # pathname. An observer might already have reused it.
                    if not replaced:
                        _discard_temporary_receipt(cleanup_path, cleanup_fd, temporary_identity)
                    phase = _next_receipt_write_phase(phase, True, observation is not None)
                if phase not in (_WRITE_FAILED_BEFORE_REPLACE, _WRITE_FAILED_AFTER_REPLACE):
                    raise RuntimeError("receipt failure did not reach a failure state")
                raise
            phase = _next_receipt_write_phase(phase, True, observation is not None)
        if phase != _WRITE_DONE:
            raise RuntimeError("receipt write did not reach a completion state")
    except BaseException:
        # The ordinary failure path consumes its cleanup step above. Keep a
        # best-effort fallback if the decision dispatcher itself raises.
        if tmp_name is not None and not replaced:
            _discard_temporary_receipt(tmp_name, fd, temporary_identity)
        raise


def write_json_atomic(path: str | Path, payload: dict[str, Any]) -> None:
    """
    Write write JSON atomic for the receipts flow.

    The side effect is the explicit file, receipt, parser, print, or instance-state update
    performed in this function.
    """
    target = Path(path)
    if not receipt_writes_enabled() or tracked_receipt_write_blocked(target):
        return
    _write_json_atomic_unchecked(target, payload)


def write_local_state_json_atomic(path: str | Path, payload: dict[str, Any]) -> None:
    """
    Write write local state JSON atomic for the receipts flow.

    The side effect is the explicit file, receipt, parser, print, or instance-state update
    performed in this function.
    """
    target = Path(path)
    if tracked_receipt_write_blocked(target):
        return
    _write_json_atomic_unchecked(target, payload)


def base_receipt(organ_id: str, fixture_id: str, command: str | None = None) -> dict[str, Any]:
    """
    Serialize `microcosm_core.receipts.base_receipt` into the payload shape expected by
    receipts.

    The mapping keys match the receipts, cards, or tests that consume this value downstream.
    """
    return {
        "schema_version": f"{organ_id}_receipt_v1",
        "receipt_id": f"{organ_id}_receipt_v1",
        "organ_id": organ_id,
        "fixture_id": fixture_id,
        "created_at": utc_now(),
        "status": "pending",
        "command": command,
        "anti_claim": ANTI_CLAIM,
        "secret_exclusion_scan": {"status": "not_run"},
        "authority_ceiling": AUTHORITY_CEILING,
        "receipt_paths": [],
    }


def write_receipt(path: str | Path, payload: dict[str, Any]) -> dict[str, Any]:
    """
    Write write receipt for the receipts flow.

    The side effect is the explicit file, receipt, parser, print, or instance-state update
    performed in this function.
    """
    write_json_atomic(path, payload)
    return payload
