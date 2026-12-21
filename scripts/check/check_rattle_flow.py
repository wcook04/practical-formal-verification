#!/usr/bin/env python3
"""Check the static CPython transfer shape of the installed component inventory."""
from __future__ import annotations

import argparse
from bisect import bisect_left
from collections import Counter, defaultdict
import dis
import json
from pathlib import Path
import sys
from types import CodeType


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from plectis.rattle import behavior, is_u32
from plectis.rattle.trace import _exit_kind, _transfer_kind


_JUMP_CODES = frozenset(dis.hasjrel) | frozenset(dis.hasjabs) | frozenset(getattr(dis, "hasjump", ()))
_JUMPS = {
    "JUMP", "JUMP_FORWARD", "JUMP_BACKWARD", "JUMP_ABSOLUTE",
    "JUMP_BACKWARD_NO_INTERRUPT", "JUMP_NO_INTERRUPT",
}
_CONDITIONALS = {
    "FOR_ITER", "SEND", "JUMP_IF_FALSE", "JUMP_IF_TRUE",
    "JUMP_IF_FALSE_OR_POP", "JUMP_IF_TRUE_OR_POP",
} | {
    f"{prefix}_IF_{condition}"
    for prefix in ("POP_JUMP", "POP_JUMP_FORWARD", "POP_JUMP_BACKWARD")
    for condition in ("TRUE", "FALSE", "NONE", "NOT_NONE")
}
_RETURNS = {"RETURN_VALUE", "RETURN_CONST"}
_YIELDS = {"YIELD_VALUE", "YIELD_FROM"}
_RAISES = {"RAISE_VARARGS", "RERAISE"}
_LIMITS = (
    "Source is compiled and disassembled without execution. Rattle checks decoded edge "
    "and exit classifications and rejects invalid destinations. Exception ranges give "
    "candidate handler edges from every covered instruction. A syntactic edge can be "
    "infeasible. CPython's compilation, exception-table decoding and instruction "
    "metadata are trusted. The check does not cover implicit unwinding outside declared "
    "ranges, stack or value semantics, dynamic calls, alternative entry points, "
    "runtime event offsets, or external effects."
)


class FlowError(ValueError):
    """A code object or transfer is outside the checked shape."""


def _code_index(module: CodeType) -> dict[str, list[CodeType]]:
    bodies = defaultdict(list)
    pending = [module]
    while pending:
        code = pending.pop()
        pending.extend(value for value in code.co_consts if isinstance(value, CodeType))
        if code is not module:
            bodies[code.co_qualname.replace(".<locals>.", ".")].append(code)
    return bodies


def check_body(code: CodeType) -> dict:
    """Validate edges for one compiler-emitted code object."""
    instructions = tuple(dis.get_instructions(code))
    offsets = tuple(instruction.offset for instruction in instructions)
    known = set(offsets)
    end = len(code.co_code)
    if not offsets or not all(is_u32(offset) and offset < end for offset in offsets) or not is_u32(end):
        raise FlowError("invalid or unsupported instruction offsets")
    if tuple(sorted(known)) != offsets or offsets[0] != 0:
        raise FlowError("instruction offsets are not strictly ordered from zero")
    first_resume = next((item.offset for item in instructions if item.opname == "RESUME"), None)
    if first_resume is None:
        raise FlowError("missing entry RESUME")
    counts = Counter()

    def transfer(source, successor, target, shape, destinations):
        allowed = {offset for offset, _, _ in destinations}
        missing = allowed - known
        if missing:
            raise FlowError(f"offset {source} has an open destination {next(iter(missing))}")
        for offset, expected, kind in destinations:
            observed = _transfer_kind(offset, successor, target, shape)
            if type(observed) is not int or observed != expected:
                raise FlowError(f"offset {source} to {offset} classified as {observed}, expected {kind}")
            counts[kind] += 1
        illegal = next((offset for offset in offsets[:3] if offset not in allowed), end)
        rejected = _transfer_kind(illegal, successor, target, shape)
        if type(rejected) is not int or rejected != 0:
            raise FlowError(f"offset {source} accepted illegal destination {illegal} as {rejected}")
        counts["illegal_transfer_rejections"] += 1

    def exit_at(offset, kind, returning=False, yielding=False, unwinding=False):
        expected = 1 if returning else 2 if yielding else 3
        observed = _exit_kind(offset, offset, returning, yielding, unwinding, True)
        if type(observed) is not int or observed != expected:
            raise FlowError(f"offset {offset} classified as exit {observed}, expected {kind}")
        counts[kind] += 1
        alternative = offsets[1] if len(offsets) > 1 and offset == offsets[0] else offsets[0]
        cases = [(end, False)]
        if not unwinding and alternative != offset:
            cases.append((alternative, True))
        for illegal, known_offset in cases:
            rejected = _exit_kind(illegal, offset, returning, yielding, unwinding, known_offset)
            if type(rejected) is not int or rejected != 0:
                raise FlowError(f"offset {offset} accepted illegal exit at {illegal} as {rejected}")
            counts["illegal_exit_rejections"] += 1

    handlers = tuple(dis.Bytecode(code).exception_entries)
    protected = set()
    for handler in handlers:
        if (handler.start not in known or (handler.end != end and handler.end not in known)
                or handler.target not in known or not handler.start < handler.end):
            raise FlowError(f"invalid exception range {handler.start}:{handler.end} to {handler.target}")
        start = bisect_left(offsets, handler.start)
        stop = bisect_left(offsets, handler.end)
        for offset in offsets[start:stop]:
            protected.add(offset)
            transfer(offset, offset, handler.target, 4, [(handler.target, 5, "exception_handler")])

    for index, instruction in enumerate(instructions):
        source = instruction.offset
        op = instruction.opname
        successor = offsets[index + 1] if index + 1 < len(offsets) else None
        if op in _RETURNS:
            exit_at(source, "return", returning=True)
            continue
        if op in _RAISES:
            if source not in protected:
                exit_at(source, "raise_unwind", unwinding=True)
            continue
        if op in _YIELDS:
            exit_at(source, "yield", yielding=True)
        if instruction.opcode in _JUMP_CODES:
            if op not in _JUMPS and op not in _CONDITIONALS:
                raise FlowError(f"offset {source} has an unknown jump instruction {op}")
            target = instruction.argval
            if not is_u32(target) or target not in known:
                raise FlowError(f"offset {source} has an open jump target {target}")
            if op in _JUMPS:
                transfer(source, source, target, 2, [(target, 2, "jump")])
            else:
                branches = [(target, 3, "branch_taken")]
                if target != successor:
                    branches.append((successor, 4, "branch_untaken"))
                else:
                    counts["coincident_branches"] += 1
                transfer(source, successor, target, 3, branches)
            continue
        if op.startswith(("JUMP", "POP_JUMP", "RETURN_", "YIELD_", "RAISE_")) and op not in (
            _YIELDS | {"RETURN_GENERATOR"}
        ):
            raise FlowError(f"offset {source} has an unknown transfer instruction {op}")
        if op == "RETURN_GENERATOR":
            shape, expected, kind = 5, 6, "generator_entry"
        elif source == first_resume:
            shape, expected, kind = 5, 6, "entry"
        elif op == "RESUME" or op in _YIELDS:
            shape, expected, kind = 6, 7, "yield_resume"
        else:
            shape, expected, kind = 1, 1, "sequential"
        transfer(source, successor, source, shape, [(successor, expected, kind)])

    return {
        "line": code.co_firstlineno,
        "instructions": len(instructions),
        "exception_ranges": len(handlers),
        "counts": dict(sorted(counts.items())),
    }


def verify_flow(root: Path, components=None) -> dict:
    """Return component and function counts and fail-closed diagnostics."""
    if sys.implementation.name != "cpython" or sys.version_info < (3, 11):
        raise FlowError("static flow checking requires CPython 3.11 or later")
    root = root.resolve()
    issues = []
    if components is None:
        components = behavior()["components"]
        registry = json.loads((root / "core/organ_registry.json").read_bytes())["implemented_organs"]
        registered = {row["organ_id"] for row in registry}
        if registered != components.keys():
            issues.append({
                "reason": "inventory differs from registry",
                "missing": sorted(registered - components.keys()),
                "unexpected": sorted(components.keys() - registered),
            })
    modules = {}
    summary = Counter()
    for organ, entry in sorted(components.items()):
        path = Path(entry["source"])
        functions = {}
        counts = Counter()
        expected = len(entry["functions"])
        summary["expected_functions"] += expected
        modules[organ] = {
            "source": entry["source"], "expected_functions": expected,
            "functions": functions, "counts": counts,
        }
        try:
            file = root / path
            if not path.parts or path.parts[0] != "src" or file.resolve() != file or path.suffix != ".py":
                raise FlowError("invalid inventory source path")
            if entry.get("entry_issue") or entry.get("entry") not in entry["functions"]:
                raise FlowError("inventory does not resolve the registered entry point")
            index = _code_index(compile(file.read_bytes(), path.as_posix(), "exec", dont_inherit=True, optimize=0))
        except (OSError, SyntaxError, FlowError) as exc:
            detail = str(exc) if isinstance(exc, FlowError) else type(exc).__name__
            issues.append({"component": organ, "reason": detail})
            continue
        for name in sorted(entry["functions"]):
            candidates = index.get(name, [])
            if len(candidates) != 1:
                issues.append({
                    "component": organ, "function": name,
                    "reason": "ambiguous body" if candidates else "missing body",
                    "candidate_lines": sorted(code.co_firstlineno for code in candidates),
                })
                continue
            try:
                body = check_body(candidates[0])
            except (OSError, ValueError, TypeError, KeyError, RuntimeError) as exc:
                detail = str(exc) if isinstance(exc, FlowError) else f"classifier or disassembly unavailable ({type(exc).__name__})"
                issues.append({"component": organ, "function": name, "reason": detail})
                continue
            functions[name] = body
            counts.update(body["counts"])
            counts["instructions"] += body["instructions"]
            counts["exception_ranges"] += body["exception_ranges"]
            counts["checked_functions"] += 1
        summary.update(counts)
    return {
        "status": "pass" if not issues and summary["checked_functions"] else "blocked",
        "python": ".".join(map(str, sys.version_info[:3])),
        "component_count": len(modules),
        "summary": dict(sorted(summary.items())),
        "components": modules,
        "issues": issues,
        "limits": _LIMITS,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="include per-component and per-function counts")
    args = parser.parse_args(argv)
    result = verify_flow(ROOT)
    if args.json:
        print(json.dumps(result, sort_keys=True, indent=2))
    else:
        counts = result["summary"]
        print(
            f'Rattle static flow: {result["status"]} on CPython {result["python"]}. '
            f'{counts.get("checked_functions", 0)}/{counts.get("expected_functions", 0)} '
            f'bodies in {result["component_count"]} components, {len(result["issues"])} issues.'
        )
        print(
            f'{counts.get("instructions", 0)} instructions, {counts.get("exception_handler", 0)} '
            f'candidate exception transfers, {counts.get("illegal_transfer_rejections", 0)} '
            f'illegal transfer probes and {counts.get("illegal_exit_rejections", 0)} illegal exit probes rejected.'
        )
        for issue in result["issues"][:20]:
            print(json.dumps(issue, sort_keys=True))
        print(result["limits"])
    return int(result["status"] != "pass")


if __name__ == "__main__":
    raise SystemExit(main())
