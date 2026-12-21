"""Checked component decisions on normalized facts.

The portable implementation is generated from the total Rattle functions.
A source checkout can also run the matching local verdict-built library.
Neither implementation validates the facts supplied by its callers.
"""
from __future__ import annotations

from functools import cache
from hashlib import sha256
import os
from pathlib import Path
import sys

from ._projection import verified

__all__ = ["backend", "behavior", "coverage", "decide", "is_u32", "verified"]


def is_u32(value: object) -> bool:
    return type(value) is int and 0 <= value < 2**32


def _load_library(path, expected, rules):
    """Use only the checked bytes, even if the input path is later replaced."""
    import ctypes
    import tempfile

    image = path.read_bytes()
    if sha256(image).hexdigest() != expected:
        raise RuntimeError("Rattle library digest mismatch")
    with tempfile.TemporaryDirectory(prefix="plectis-native-") as tmp:
        private = Path(tmp) / "libplectis_rattle.dylib"
        private.write_bytes(image)
        library = ctypes.CDLL(str(private))
    functions = {}
    types = {"b": ctypes.c_bool, "u": ctypes.c_uint32}
    for name, (signature, portable) in rules.items():
        fn = library[name]
        fn.argtypes = [types[t] for t in signature]
        fn.restype = {bool: ctypes.c_bool, int: ctypes.c_uint32}[portable.__annotations__["return"]]
        functions[name] = fn
    return functions


@cache
def _select():
    from ._generated import NATIVE_SHA256, RULES

    mode = os.environ.get("PLECTIS_RATTLE_BACKEND", "auto")
    if mode not in ("auto", "native", "python"):
        raise ValueError("PLECTIS_RATTLE_BACKEND must be auto, native or python")
    if mode != "python" and NATIVE_SHA256 and sys.platform == "darwin" and os.uname().machine == "arm64":
        source = Path(__file__).resolve().parents[2]
        path = source.parent / ".microcosm" / "rattle" / f"{NATIVE_SHA256}.dylib"
        if source.name == "src" and path.is_file():
            return "native", _load_library(path, NATIVE_SHA256, RULES)
    if mode == "native":
        raise RuntimeError("No matching Rattle library. Run make build-rattle in an Apple Silicon checkout.")
    return "python", {name: fn for name, (_, fn) in RULES.items()}


def backend() -> str:
    """Return the implementation selected for this process."""
    return _select()[0]


def coverage() -> dict[str, list[dict]]:
    """Return the component contracts and their limits, keyed by registry ID.

    The role records a source binding, not whether a particular run reached
    it. The shared replay classifier and packing step are additional rules.
    """
    from copy import deepcopy
    from ._generated import COMPONENT_RULES

    return deepcopy(COMPONENT_RULES)


def behavior() -> dict:
    """Describe flow, proof boundaries and syntactic reachability for the installed rules.

    Each call reads a fresh copy of the checked inventory. The scope describes
    reviewed build inputs. It does not attest to an individual execution.
    """
    from importlib.resources import files
    import json

    return json.loads(files(__package__).joinpath("_scope.json").read_bytes())


def decide(name: str, *facts: bool | int) -> bool | int:
    """Run the named decision. Never coerce values or truncate a Python integer."""
    from ._generated import RULES

    signature, _ = RULES[name]
    if len(facts) != len(signature):
        raise TypeError(f"{name} expects {len(signature)} arguments")
    for i, (kind, value) in enumerate(zip(signature, facts), 1):
        if kind == "b" and type(value) is not bool:
            raise TypeError(f"{name} argument {i} must be a bool")
        if kind == "u" and not is_u32(value):
            raise TypeError(f"{name} argument {i} must be a u32")
    return _select()[1][name](*facts)
