from __future__ import annotations

import dis
from pathlib import Path
import sys
from textwrap import dedent
from types import CodeType

import pytest


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/check"))
import check_rattle_flow as flow


def _example_body(source: str) -> CodeType:
    return next(
        constant for constant in compile(dedent(source), "fixture.py", "exec").co_consts
        if isinstance(constant, CodeType)
    )


def test_inventory_compiles_without_importing_or_executing_callers(tmp_path):
    source = tmp_path / "src" / "example.py"
    source.parent.mkdir()
    source.write_text(dedent("""
        def run(items):
            def callback(value):
                for item in value:
                    if item:
                        yield item
            try:
                yield from callback(items)
            except ValueError:
                raise

        raise AssertionError("runner source must never execute")
    """), encoding="utf-8")
    result = flow.verify_flow(tmp_path, {
        "example": {
            "source": "src/example.py",
            "entry": "run",
            "functions": {"run": {}, "run.callback": {}},
        },
    })
    assert result["status"] == "pass", result["issues"]
    assert result["summary"]["checked_functions"] == 2
    assert result["issues"] == []
    data = result["components"]["example"]
    assert set(data["functions"]) == {"run", "run.callback"}
    assert data["counts"]["entry"] == 2
    assert data["counts"]["generator_entry"] == 2
    for kind in (
        "return", "yield", "yield_resume", "sequential", "jump", "branch_taken",
        "branch_untaken", "exception_handler", "illegal_transfer_rejections", "illegal_exit_rejections",
    ):
        assert data["counts"][kind] > 0


def test_missing_and_ambiguous_inventory_bodies_are_reported(tmp_path):
    source = tmp_path / "src" / "example.py"
    source.parent.mkdir()
    source.write_text(dedent("""
        def run():
            helper()

        if choose:
            def helper():
                return False
        else:
            def helper():
                return True
    """), encoding="utf-8")
    result = flow.verify_flow(tmp_path, {
        "example": {
            "source": "src/example.py",
            "entry": "run",
            "functions": {"run": {}, "helper": {}, "absent": {}},
        },
    })
    assert result["status"] == "blocked"
    assert result["summary"]["checked_functions"] == 1
    assert result["summary"]["expected_functions"] == 3
    missing, ambiguous = result["issues"]
    assert missing["reason"] == "missing body"
    assert missing["function"] == "absent"
    assert missing["candidate_lines"] == []
    assert ambiguous["reason"] == "ambiguous body"
    assert ambiguous["function"] == "helper"
    assert len(ambiguous["candidate_lines"]) == 2


@pytest.mark.parametrize(
    ("classifier", "reason"),
    [
        ("_transfer_kind", "accepted illegal destination"),
        ("_exit_kind", "accepted illegal exit"),
    ],
)
def test_real_offsets_distinguish_a_false_acceptance(monkeypatch, classifier, reason):
    code = _example_body("""
        def f(flag):
            if flag:
                return 1
            raise ValueError
    """)
    decide = getattr(flow, classifier)
    monkeypatch.setattr(flow, classifier, lambda *inputs: decide(*inputs) or 1)
    with pytest.raises(flow.FlowError, match=reason):
        flow.check_body(code)


def test_jump_destinations_must_resolve_to_instruction_offsets(monkeypatch):
    code = _example_body("""
        def f(flag):
            while flag:
                flag = False
            return flag
    """)
    instructions = tuple(dis.get_instructions(code))
    jump = next(item for item in instructions if item.opcode in flow._JUMP_CODES)
    broken_jump = jump._replace(argval=len(code.co_code))
    monkeypatch.setattr(
        flow.dis, "get_instructions",
        lambda current: iter(broken_jump if item.offset == jump.offset else item for item in instructions),
    )
    with pytest.raises(flow.FlowError, match="open jump target"):
        flow.check_body(code)


def test_unknown_jump_does_not_fall_through_as_sequential(monkeypatch):
    code = _example_body("""
        def f(flag):
            if flag:
                return 1
            return 0
    """)
    instructions = tuple(dis.get_instructions(code))
    jump = next(item for item in instructions if item.opcode in flow._JUMP_CODES)
    unrecognized_jump = jump._replace(opname="POP_JUMP_FUTURE")
    monkeypatch.setattr(
        flow.dis, "get_instructions",
        lambda current: iter(unrecognized_jump if item.offset == jump.offset else item for item in instructions),
    )
    with pytest.raises(flow.FlowError, match="unknown jump instruction"):
        flow.check_body(code)
