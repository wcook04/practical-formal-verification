import sys

import pytest

from plectis.rattle import trace


def _loop(enabled):
    total = 0
    if enabled:
        for number in range(3):
            total += number
    return total


def _catch(enabled):
    try:
        if enabled:
            raise ValueError("synthetic")
        return "normal"
    except ValueError:
        return "caught"


def _unwind():
    try:
        raise ValueError("synthetic")
    finally:
        label = "cleanup"


def _generator():
    try:
        yield "first"
    except ValueError:
        yield "caught"
    yield "last"


def _recursive_generator(depth):
    if depth:
        yield from _recursive_generator(depth - 1)
    yield depth


def _audit_calls():
    assert _loop(True) == 3
    assert _loop(False) == 0
    assert _catch(True) == "caught"
    assert _catch(False) == "normal"
    try:
        _unwind()
    except ValueError:
        pass
    gen = _generator()
    assert next(gen) == "first"
    assert gen.throw(ValueError) == "caught"
    assert list(gen) == ["last"]


def test_observed_edges_cover_branch_loop_exception_and_resume():
    with trace.audit_control_flow({__name__}) as report:
        _audit_calls()
        assert not report.completed
    summary = report.summary()
    assert summary["completed"] and summary["passed"], repr(report.issues)
    assert set(summary["transfers"]) == {
        "entry", "sequential", "jump", "branch_taken", "branch_untaken",
        "exception_handler", "function_return", "exception_unwind", "yield", "yield_resume",
    }
    assert summary["opcode_events"] > 40
    assert sys.gettrace() is None


def test_unexpected_destination_is_rejected():
    assert trace._transfer_kind(14, 12, 18, 1) == 0
    assert trace._transfer_kind(14, 12, 18, 3) == 0
    assert trace._transfer_kind(18, 12, 18, 3) == 3
    assert trace._transfer_kind(12, 12, 18, 3) == 4
    assert trace._transfer_kind(12, 12, 18, 42) == 0
    assert trace._exit_kind(14, 12, True, False, False, True) == 0
    assert trace._exit_kind(12, 12, False, False, True, False) == 0


def test_delegated_generator_exits_to_sequential_successor(monkeypatch):
    original = trace._Audit.check_opcode
    delegation_edges = []

    def observe(audit, state, previous, offset):
        sequential = audit.report.transfers.get("sequential", 0)
        original(audit, state, previous, offset)
        if state.exceptional and previous is not None and previous.opname == "END_SEND":
            delegation_edges.append(
                (offset, previous.next_offset, audit.report.transfers.get("sequential", 0) - sequential)
            )

    monkeypatch.setattr(trace._Audit, "check_opcode", observe)
    with trace.audit_control_flow({__name__}) as report:
        observed = list(_recursive_generator(3))

    assert observed == [0, 1, 2, 3]
    assert report.passed, repr(report.issues)
    if sys.version_info >= (3, 12):
        assert len(delegation_edges) == 3
    assert all(offset == successor and sequential == 1 for offset, successor, sequential in delegation_edges)


def test_rejected_decision_does_not_change_runner_result(monkeypatch):
    decide = trace.decide

    def reject(name, *facts):
        if name == "classify_observed_trace_transfer":
            return 0
        return decide(name, *facts)

    monkeypatch.setattr(trace, "decide", reject)
    with trace.audit_control_flow({__name__}, issue_limit=2) as report:
        # Two calls exercise a warm frame on interpreters that instrument lazily.
        assert _loop(True) == 3
        assert _loop(True) == 3

    assert not report.passed
    assert report.issue_count > len(report.issues) == 2
    assert all(issue.event in {"opcode", "return"} for issue in report.issues)


def test_audit_is_opt_in_and_empty_selection_does_not_pass():
    assert sys.gettrace() is None
    with trace.audit_control_flow({"unrelated.module"}) as report:
        _loop(True)
    assert report.frames_entered == 0
    assert report.opcode_events == 0
    assert not report.passed


def test_trace_is_restored_after_user_exception():
    with pytest.raises(ValueError, match="caller error"):
        with trace.audit_control_flow({__name__}) as report:
            raise ValueError("caller error")
    assert report.completed
    assert sys.gettrace() is None


def test_existing_trace_is_not_changed():
    def existing(_frame, _event, _arg):
        return existing

    sys.settrace(existing)
    try:
        with pytest.raises(RuntimeError, match="existing thread trace"):
            with trace.audit_control_flow({__name__}):
                pytest.fail("an existing tracer must stay installed")
        assert sys.gettrace() is existing
    finally:
        sys.settrace(None)
