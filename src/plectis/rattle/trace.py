"""Opt-in CPython control-transfer audit for explicitly selected modules.

Only the calling thread and frames entered during the audit are observed.
The report covers observed offsets and events. CPython tracing, disassembly
and exception-table decoding supply trusted facts for the Rattle checks.
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from dataclasses import asdict, dataclass, field
import dis
from functools import lru_cache
import sys
from types import CodeType, FrameType

from plectis.rattle import decide, is_u32


_EDGE_NAMES = (
    "unsupported", "sequential", "jump", "branch_taken", "branch_untaken",
    "exception_handler", "entry", "yield_resume",
)
_EXIT_NAMES = ("unsupported", "function_return", "yield", "exception_unwind")
_RETURN_OPS = frozenset({"RETURN_VALUE", "RETURN_CONST"})
_YIELD_OPS = frozenset({"YIELD_VALUE", "YIELD_FROM"})
_RAISE_OPS = frozenset({"RAISE_VARARGS", "RERAISE"})
_STOP_OPS = _RETURN_OPS | _YIELD_OPS | _RAISE_OPS | {"RETURN_GENERATOR"}
_ENTRY_OPS = _YIELD_OPS | {"RESUME"}
_JUMP_OPS = frozenset({"JUMP", "JUMP_FORWARD", "JUMP_ABSOLUTE", "JUMP_BACKWARD", "JUMP_BACKWARD_NO_INTERRUPT"})
_JUMP_CODES = frozenset(dis.hasjabs) | frozenset(dis.hasjrel) | frozenset(getattr(dis, "hasjump", ()))


@dataclass(frozen=True)
class TraceIssue:
    module: str
    function: str
    event: str
    source_offset: int
    observed_offset: int
    reason: str


@dataclass
class TraceReport:
    modules: tuple[str, ...]
    frames_entered: int = 0
    opcode_events: int = 0
    transfers: dict[str, int] = field(default_factory=dict)
    issue_count: int = 0
    issues: list[TraceIssue] = field(default_factory=list)
    completed: bool = False

    @property
    def passed(self) -> bool:
        return self.completed and self.opcode_events > 0 and self.issue_count == 0

    def summary(self) -> dict:
        """Return counters and bounded issues without frame or value objects."""
        return {**asdict(self), "passed": self.passed}


@dataclass(frozen=True)
class _Instruction:
    opname: str
    next_offset: int | None
    target: int | None
    shape: int


@dataclass(frozen=True)
class _Layout:
    instructions: dict[int, _Instruction]
    handlers: tuple
    event_owners: dict[int, int]

    def handler(self, offset: int) -> int | None:
        # CPython's encoded intervals are half-open and searched in table order.
        for entry in self.handlers:
            if entry.start <= offset < entry.end:
                return entry.target
        return None

    def event_owner(self, offset: int) -> int:
        # A prefixed instruction can also own several inline-cache entries.
        while offset in self.event_owners:
            offset = self.event_owners[offset]
        return offset


@lru_cache(maxsize=256)
def _layout(code: CodeType) -> _Layout:
    decoded = tuple(dis.get_instructions(code))
    next_offsets = {
        instruction.offset: decoded[index + 1].offset if index + 1 < len(decoded) else None
        for index, instruction in enumerate(decoded)
    }
    names = {instruction.offset: instruction.opname for instruction in decoded}
    first_resume = next((offset for offset, name in names.items() if name == "RESUME"), None)
    instructions = {}
    for instruction in decoded:
        offset, opname = instruction.offset, instruction.opname
        target = None
        shape = 1
        if opname in _STOP_OPS:
            shape = 0
        elif opname == "RESUME":
            shape = 5 if offset == first_resume else 6
        elif instruction.opcode in _JUMP_CODES:
            if opname in _JUMP_OPS:
                shape = 2
            elif opname.startswith(("POP_JUMP", "JUMP_IF")) or opname in {"FOR_ITER", "SEND"}:
                shape = 3
            else:
                shape = 0
            target = instruction.argval if is_u32(instruction.argval) else None
            if opname == "FOR_ITER" and names.get(target) == "END_FOR":
                # The instrumented loop exit may do the cleanup and skip its
                # bytecode. 3.13 also skips the iterator's POP_TOP.
                target = next_offsets[target]
                if sys.version_info[:2] == (3, 13) and names.get(target) == "POP_TOP":
                    target = next_offsets[target]
        instructions[offset] = _Instruction(opname, next_offsets[offset], target, shape)
    # CPython reports some exception events at the CALL's trailing cache slot.
    # dis omits those wordcode entries from the instruction sequence.
    event_owners = {
        cache_offset: offset
        for offset, following in next_offsets.items()
        if following is not None
        for cache_offset in range(offset + 2, following, 2)
    }
    if sys.version_info[:2] == (3, 11):
        # 3.11 can report only the first EXTENDED_ARG for the combined
        # instruction. Later versions trace the prefix and opcode separately.
        for instruction in reversed(decoded):
            following = next_offsets[instruction.offset]
            if instruction.opname == "EXTENDED_ARG" and following is not None:
                instructions[instruction.offset] = instructions[following]
                event_owners[following] = instruction.offset
    return _Layout(instructions, tuple(dis.Bytecode(code).exception_entries), event_owners)


def _transfer_kind(observed: int, successor: int, target: int, shape: int) -> int:
    return decide("classify_observed_trace_transfer", observed, successor, target, shape)


def _exit_kind(
    observed: int,
    expected: int,
    returning: bool,
    yielding: bool,
    unwinding: bool,
    known_offset: bool,
) -> int:
    return decide("classify_observed_trace_exit", observed, expected, returning, yielding, unwinding, known_offset)


@dataclass
class _Frame:
    module: str
    name: str
    layout: _Layout
    offset: int
    trace_lines: bool
    trace_opcodes: bool
    exceptional: bool = False
    saw_opcode: bool = False


class _Audit:
    def __init__(self, report: TraceReport, issue_limit: int):
        self.report = report
        self.modules = frozenset(report.modules)
        self.issue_limit = issue_limit
        self.frames: dict[int, _Frame] = {}
        self.transfer = lru_cache(maxsize=8192)(_transfer_kind)
        self.exit = lru_cache(maxsize=2048)(_exit_kind)

    def issue(self, state: _Frame, event: str, observed: int, reason: str) -> None:
        self.report.issue_count += 1
        if len(self.report.issues) < self.issue_limit:
            self.report.issues.append(
                TraceIssue(state.module, state.name, event, state.offset, observed, reason)
            )

    def count(self, state: _Frame, event: str, observed: int, kind: int, names: tuple[str, ...]) -> None:
        if type(kind) is not int or not 0 < kind < len(names):
            self.issue(state, event, observed, "transfer rejected or unsupported")
            return
        name = names[kind]
        self.report.transfers[name] = self.report.transfers.get(name, 0) + 1

    def on_call(self, frame: FrameType, event: str, _arg: object):
        if event != "call":
            return None
        module = frame.f_globals.get("__name__")
        if type(module) is not str or module not in self.modules:
            return None
        code = frame.f_code
        state = _Frame(
            module, code.co_qualname, _layout(code), frame.f_lasti,
            frame.f_trace_lines, frame.f_trace_opcodes,
        )
        entry = state.layout.instructions.get(state.offset)
        if entry is None or entry.opname not in _ENTRY_OPS:
            self.issue(state, event, state.offset, "expected frame entry or generator resume")
        self.frames[id(frame)] = state
        self.report.frames_entered += 1
        local = self.on_event
        # Install the local callback before enabling opcodes so CPython 3.13+
        # instruments the first invocation of a code object too.
        frame.f_trace = local
        frame.f_trace_lines = False
        frame.f_trace_opcodes = True
        return local

    def on_event(self, frame: FrameType, event: str, _arg: object):
        key = id(frame)
        state = self.frames[key]
        observed = frame.f_lasti
        previous = state.layout.instructions.get(state.offset)
        if event == "exception":
            source = state.layout.event_owner(observed)
            destination = state.layout.instructions.get(source)
            if (
                previous is not None
                and previous.opname == "SEND"
                and previous.target == source
                and destination is not None
                and destination.opname == "END_SEND"
            ):
                # Newer CPython can fuse SEND and END_SEND without an opcode
                # callback at the latter. Its exception event still gives the
                # real jump destination, which must match the decoded target.
                self.check_opcode(state, previous, source)
                state.offset = source
            elif source != state.offset:
                self.issue(state, event, observed, "exception offset differs from last observation")
            state.exceptional = True
        elif event == "opcode":
            self.report.opcode_events += 1
            self.check_opcode(state, previous, observed)
            state.offset = observed
            state.exceptional = False
            state.saw_opcode = True
        elif event == "return":
            self.check_exit(state, previous, observed)
            del self.frames[key]
            # A suspended generator keeps its frame. Remove the local callback
            # so it does not retain the audit when resumed after the context.
            frame.f_trace = None
            frame.f_trace_lines = state.trace_lines
            frame.f_trace_opcodes = state.trace_opcodes
            return None
        else:
            self.issue(state, event, observed, "unsupported trace event")
        return self.on_event

    def check_opcode(self, state: _Frame, previous: _Instruction | None, observed: int) -> None:
        if previous is None or observed not in state.layout.instructions:
            self.issue(state, "opcode", observed, "offset missing from disassembly")
            return
        shape = previous.shape
        target = previous.target
        successor = previous.next_offset
        if state.exceptional or previous.opname in _RAISE_OPS:
            handler = state.layout.handler(state.offset)
            # Delegation can report an exception while consuming iteration
            # termination. SEND takes its jump and END_SEND falls through.
            delegated_exit = (
                (previous.opname == "SEND" and target == observed)
                or (previous.opname == "END_SEND" and successor == observed)
            )
            if not delegated_exit or handler == observed:
                shape, target = 4, handler
        if (shape in {1, 3, 5, 6} and successor is None) or (shape in {2, 3, 4} and target is None):
            self.issue(state, "opcode", observed, "required destination missing from disassembly")
            return
        try:
            kind = self.transfer(
                observed,
                successor if successor is not None else state.offset,
                target if target is not None else state.offset,
                shape,
            )
        except (KeyError, RuntimeError, TypeError, ValueError):
            self.issue(state, "opcode", observed, "Rattle transfer decision unavailable")
            return
        self.count(state, "opcode", observed, kind, _EDGE_NAMES)

    def check_exit(self, state: _Frame, previous: _Instruction | None, observed: int) -> None:
        if previous is None or not is_u32(observed):
            self.issue(state, "return", observed, "terminal offset missing or outside the audit domain")
            return
        if not state.saw_opcode and not state.exceptional:
            self.issue(state, "return", observed, "frame segment had no opcode events")
            return
        exceptional = state.exceptional or previous.opname in _RAISE_OPS
        returning = not exceptional and previous.opname in _RETURN_OPS
        yielding = not exceptional and previous.opname in _YIELD_OPS
        unwinding = exceptional and state.layout.handler(state.offset) is None
        expected = state.offset
        if not exceptional and previous.opname == "SEND" and previous.next_offset is not None:
            # A fused SEND can suspend without a separate YIELD_VALUE callback.
            # Use only the adjacent decoded YIELD_VALUE as its permitted exit.
            delegated_yield = state.layout.instructions.get(previous.next_offset)
            if delegated_yield is not None and delegated_yield.opname == "YIELD_VALUE":
                yielding = True
                expected = previous.next_offset
                previous = delegated_yield
        if yielding and sys.version_info[:2] == (3, 13) and previous.next_offset is not None:
            # CPython 3.13 reports the instruction pointer already advanced at yield.
            expected = previous.next_offset
        known_offset = state.layout.event_owner(observed) in state.layout.instructions
        try:
            kind = self.exit(
                observed, expected, returning, yielding, unwinding, known_offset
            )
        except (KeyError, RuntimeError, TypeError, ValueError):
            self.issue(state, "return", observed, "Rattle exit decision unavailable")
            return
        self.count(state, "return", observed, kind, _EXIT_NAMES)


@contextmanager
def audit_control_flow(modules: Iterable[str], *, issue_limit: int = 32) -> Iterator[TraceReport]:
    """Observe newly entered frames in exact module names until the context exits.

    The report passes only after at least one opcode event and no rejected
    observations. A preexisting trace function prevents installing this audit.
    """
    if sys.implementation.name != "cpython" or sys.version_info < (3, 11):
        raise RuntimeError("control-flow auditing requires CPython 3.11 or later")
    if sys.gettrace() is not None:
        raise RuntimeError("an existing thread trace is active")
    if isinstance(modules, str):
        raise TypeError("modules must be an iterable of module names")
    names = tuple(modules)
    if not names or any(type(name) is not str or not name for name in names):
        raise ValueError("at least one nonempty module name is required")
    if type(issue_limit) is not int or issue_limit < 1:
        raise ValueError("issue_limit must be a positive integer")

    report = TraceReport(tuple(sorted(set(names))))
    audit = _Audit(report, issue_limit)
    tracer = audit.on_call
    anchor = sys._getframe()
    previous_opcodes = anchor.f_trace_opcodes
    # CPython 3.12 requires an opcode-enabled frame when installing the trace.
    anchor.f_trace_opcodes = True
    try:
        sys.settrace(tracer)
        yield report
    finally:
        if sys.gettrace() is not tracer:
            report.issue_count += 1
            if len(report.issues) < issue_limit:
                report.issues.append(TraceIssue("", "", "audit", -1, -1, "thread trace changed during audit"))
        sys.settrace(None)
        anchor.f_trace_opcodes = previous_opcodes
        for state in audit.frames.values():
            audit.issue(state, "audit", state.offset, "frame did not produce a terminal event")
        audit.frames.clear()
        report.completed = True
