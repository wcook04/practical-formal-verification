"""
Implements schemas for the public Plectis package.

Callers enter through `StrictJsonError`, `DuplicateJsonKeyError`, `StrictJsonObjectError`,
`loads_json_strict`, `read_json_strict`, and `read_jsonl_strict`; dependencies include
`json`, `pathlib`, and `typing`. Importing it does not authorize release work or hidden
private-state access; those effects live behind explicit calls.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from plectis.rattle import decide, is_u32


_JSON_ENCODINGS = (
    "utf-8", "utf-8-sig", "utf-16-le", "utf-16-be", "utf-16",
    "utf-32-le", "utf-32-be", "utf-32",
)


class StrictJsonError(ValueError):
        """
        Raised when strict Json Error fails inside `microcosm_core.schemas`.

        The dedicated type lets callers catch that failure without masking the original
        message.
        """


class DuplicateJsonKeyError(StrictJsonError):
        """
        Raised when duplicate Json Key Error fails inside `microcosm_core.schemas`.

        The dedicated type lets callers catch that failure without masking the original
        message.
        """


class StrictJsonObjectError(StrictJsonError):
        """
        Raised when strict Json Object Error fails inside `microcosm_core.schemas`.

        The dedicated type lets callers catch that failure without masking the original
        message.
        """


def _first_repeated_pair(pairs: list[tuple[str, Any]]) -> int:
    """Return the first repeated key's one-based pair index, or zero."""
    positions: dict[str, int] = {}
    first_positions = (
        positions.setdefault(key, index)
        for index, (key, _value) in enumerate(pairs, start=1)
    )
    count = len(pairs)
    if not is_u32(count):
        return next(
            (index for index, first in enumerate(first_positions, start=1) if first < index),
            0,
        )

    # All positions are in 1..count. A trailing zero marks a missing pair.
    for start in range(1, count + 1, 3):
        first = next(first_positions)
        second = next(first_positions, 0)
        third = next(first_positions, 0)
        repeated = decide("json_first_repeated_pair", start, first, second, third)
        if repeated:
            return repeated
    return 0


def _reject_duplicate_keys(source: str):
    """
    Compute reject duplicate keys from `source`.

    Inputs are `source`; notable helpers are `DuplicateJsonKeyError`; invalid cases raise
    from the explicit checks in the body.
    """
    def hook(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
        """
        Derive hook without touching module import state.

        Inputs are `pairs`; notable helpers are `DuplicateJsonKeyError`; invalid cases raise
        from the explicit checks in the body.
        """
        seen = dict(pairs)
        if len(seen) != len(pairs):
            repeated = _first_repeated_pair(pairs)
            if type(repeated) is not int or not 1 < repeated <= len(pairs):
                # An inconsistent diagnostic must never admit a duplicate.
                raise DuplicateJsonKeyError(f"{source}: duplicate JSON key (invalid pair index)")
            key = pairs[repeated - 1][0]
            raise DuplicateJsonKeyError(f"{source}: duplicate JSON key {key!r}")
        return seen

    return hook


def _decode_json_bytes(text: bytes | bytearray) -> str:
    prefix = text[:4]
    length = len(prefix)
    first, second, third, fourth = prefix.ljust(4, b"\0")
    if all(is_u32(value) for value in (length, first, second, third, fourth)):
        encoding = _JSON_ENCODINGS[
            decide("json_prefix_encoding", length, first, second, third, fourth)
        ]
    else:
        encoding = json.detect_encoding(text)
    return text.decode(encoding, "surrogatepass")


def loads_json_strict(text: str, source: str = "<memory>") -> Any:
    """
    Compute loads JSON strict from `text` and `source`.

    Inputs are `text` and `source`; notable helpers are `loads`, `StrictJsonError`, and
    `_reject_duplicate_keys`; invalid cases raise from the explicit checks in the body.
    """
    try:
        parse_object = _reject_duplicate_keys(source)
        if type(text) is bytes or type(text) is bytearray:
            decoded = _decode_json_bytes(text)
            return json.JSONDecoder(object_pairs_hook=parse_object).decode(decoded)
        return json.loads(text, object_pairs_hook=parse_object)
    except DuplicateJsonKeyError:
        raise
    except json.JSONDecodeError as exc:
        raise StrictJsonError(f"{source}: invalid JSON: {exc}") from exc


def read_json_strict(path: str | Path) -> Any:
    """
    Read read JSON strict for `microcosm_core.schemas`.

    Input comes from `path`; malformed or missing data follows the exceptions and checks
    visible in the body.
    """
    source = Path(path)
    return loads_json_strict(source.read_text(encoding="utf-8"), str(source))


def _is_jsonl_space(character: str) -> bool:
    codepoint = ord(character)
    if is_u32(codepoint):
        return decide("jsonl_blank_codepoint", codepoint)
    return character.isspace()


def read_jsonl_strict(path: str | Path) -> list[object]:
    """
    Read read JSONl strict for `microcosm_core.schemas`.

    Input comes from `path`; malformed or missing data follows the exceptions and checks
    visible in the body.
    """
    source = Path(path)
    rows: list[object] = []
    with source.open("r", encoding="utf-8") as fh:
        for line_number, line in enumerate(fh, start=1):
            if all(_is_jsonl_space(character) for character in line):
                continue
            row = loads_json_strict(line, f"{source}:{line_number}")
            if not isinstance(row, dict):
                raise StrictJsonObjectError(
                    f"{source}:{line_number} is not a JSON object"
                )
            rows.append(row)
    return rows
