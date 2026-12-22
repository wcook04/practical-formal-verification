"""Differential checks for the pure Python expressions compiled to Rattle."""

from __future__ import annotations

import ast
from collections.abc import Callable, Iterator, Sequence
from copy import deepcopy
from itertools import combinations
from typing import Any


_TYPES = {cls.__name__: cls for cls in (bool, dict, float, int, list, str)}
_BUILTINS = {**_TYPES, "isinstance": isinstance, "len": len, "type": type}
_INT_MAX = 2**32 - 1
_NUMERIC_COMPARISONS = (ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE)


class _DictSubclass(dict):
    pass


class _ListSubclass(list):
    pass


class _IntSubclass(int):
    pass


class _FloatSubclass(float):
    pass


class _StrSubclass(str):
    pass


def _call(expr: ast.AST, name: str, arity: int) -> bool:
    return (
        isinstance(expr, ast.Call)
        and isinstance(expr.func, ast.Name)
        and expr.func.id == name
        and len(expr.args) == arity
        and not expr.keywords
    )


def _literal(expr: ast.AST, kind: type) -> bool:
    return isinstance(expr, ast.Constant) and type(expr.value) is kind


def _field(expr: ast.AST, names: set[str]) -> bool:
    return (
        isinstance(expr, ast.Call)
        and isinstance(expr.func, ast.Attribute)
        and expr.func.attr == "get"
        and isinstance(expr.func.value, ast.Name)
        and expr.func.value.id in names
        and len(expr.args) == 1
        and not expr.keywords
        and _literal(expr.args[0], str)
    )


def _operand(expr: ast.AST, names: set[str]) -> bool:
    return (isinstance(expr, ast.Name) and expr.id in names) or _field(expr, names)


def _type_name(expr: ast.AST) -> bool:
    return isinstance(expr, ast.Name) and expr.id in _TYPES


def _comparison(expr: ast.Compare, names: set[str]) -> bool:
    if len(expr.ops) != 1 or len(expr.comparators) != 1:
        return False
    lhs, op, rhs = expr.left, expr.ops[0], expr.comparators[0]
    if isinstance(op, (ast.Is, ast.IsNot)):
        if _call(lhs, "type", 1):
            return _operand(lhs.args[0], names) and _type_name(rhs)
        return _operand(lhs, names) and (_literal(rhs, bool) or _literal(rhs, type(None)))
    if isinstance(op, (ast.In, ast.NotIn)):
        return (
            _operand(lhs, names)
            and isinstance(rhs, (ast.List, ast.Tuple))
            and all(_literal(item, str) for item in rhs.elts)
        )
    if isinstance(op, (ast.Eq, ast.NotEq)) and _literal(rhs, str):
        return _operand(lhs, names)
    return (
        isinstance(op, _NUMERIC_COMPARISONS)
        and _literal(rhs, int)
        and rhs.value >= 0
        and (_operand(lhs, names) or (_call(lhs, "len", 1) and _operand(lhs.args[0], names)))
    )


def _boolean(expr: ast.AST, names: set[str]) -> bool:
    if isinstance(expr, ast.BoolOp):
        return isinstance(expr.op, (ast.And, ast.Or)) and all(
            _boolean(child, names) for child in expr.values
        )
    if isinstance(expr, ast.UnaryOp):
        return isinstance(expr.op, ast.Not) and (
            _operand(expr.operand, names) or _boolean(expr.operand, names)
        )
    if isinstance(expr, ast.Compare):
        return _comparison(expr, names)
    if _call(expr, "bool", 1):
        return _operand(expr.args[0], names)
    if _call(expr, "isinstance", 2):
        return _operand(expr.args[0], names) and _type_name(expr.args[1])
    return False


def _expression(node: ast.FunctionDef) -> tuple[list[str], ast.expr]:
    if not isinstance(node, ast.FunctionDef):
        raise ValueError("Expected one synchronous function definition")
    args = node.args
    names = [arg.arg for arg in args.args]
    if (
        not names
        or len(names) != len(set(names))
        or set(names).intersection(_BUILTINS)
        or args.posonlyargs
        or args.defaults
        or args.vararg
        or args.kwonlyargs
        or args.kwarg
    ):
        raise ValueError(f"{node.name}: expected ordinary named arguments")
    body = node.body
    if body and isinstance(body[0], ast.Expr) and _literal(body[0].value, str):
        body = body[1:]
    if len(body) != 1 or not isinstance(body[0], ast.Return) or not _boolean(body[0].value, set(names)):
        raise ValueError(f"{node.name}: unsupported return expression")
    return names, body[0].value


def original(node: ast.FunctionDef) -> Callable[..., bool]:
    """Compile only the checked return expression, with no module-level bindings."""
    names, expr = _expression(node)
    reference = ast.parse("def _reference():\n    pass\n")
    function = reference.body[0]
    function.args.args = [ast.arg(arg=name) for name in names]
    function.body = [ast.Return(value=deepcopy(expr))]
    namespace: dict[str, Any] = {"__builtins__": dict(_BUILTINS)}
    exec(compile(ast.fix_missing_locations(reference), f"<rattle:{node.name}>", "exec"), namespace)
    return namespace["_reference"]


_MUTANT_CONTAINERS = (dict, list, tuple, _DictSubclass, _ListSubclass)
_MUTANT_SCALARS = (type(None), str, bool, int, float, _IntSubclass, _FloatSubclass, _StrSubclass)


def _data(value: Any) -> bool:
    if type(value) is dict:
        return all(type(key) is str and _data(item) for key, item in value.items())
    if type(value) is list:
        return all(_data(item) for item in value)
    return type(value) in (type(None), str, bool, int, float)


def _fingerprint(value: Any, *, identity: bool = False) -> tuple:
    kind = type(value)
    if kind in _MUTANT_CONTAINERS:
        items = (
            tuple(
                (_fingerprint(key, identity=identity), _fingerprint(item, identity=identity))
                for key, item in value.items()
            )
            if kind in (dict, _DictSubclass)
            else tuple(_fingerprint(item, identity=identity) for item in value)
        )
        return kind, id(value) if identity else None, items
    if kind is float:
        return kind, value.hex()
    if kind in _MUTANT_SCALARS:
        return kind, value
    return kind, id(value)


def _mutations(expr: ast.expr, names: list[str]) -> tuple[list[Any], list[list[str]]]:
    keys = {name: set() for name in names}
    parameters = set(names)
    probes: list[Any] = [
        None, False, True, -1, 0, 1, 2, _INT_MAX, _INT_MAX + 1,
        -0.5, 0.0, 1.0, float("nan"), float("inf"),
        "", "0", "☃", [], [None], {}, {"unused": True}, (), ("x",),
        _DictSubclass(), _ListSubclass([1]), _IntSubclass(1), _FloatSubclass(1.0), _StrSubclass("x"),
    ]
    for child in ast.walk(expr):
        if _field(child, parameters):
            keys[child.func.value.id].add(child.args[0].value)
        if isinstance(child, ast.Compare):
            rhs = child.comparators[0]
            if _literal(rhs, int):
                for number in (rhs.value - 1, rhs.value, rhs.value + 1):
                    probes.append(number)
                    if -1 <= number <= _INT_MAX + 1:
                        probes.append(float(number))
                    if _call(child.left, "len", 1) and 0 <= number <= 256:
                        probes.extend(
                            ("x" * number, [None] * number, dict.fromkeys(map(str, range(number))))
                        )
            elif _literal(rhs, str):
                probes.extend((rhs.value, _StrSubclass(rhs.value), rhs.value + "☃"))
            elif isinstance(rhs, (ast.List, ast.Tuple)):
                probes.extend(item.value for item in rhs.elts)
    return list({_fingerprint(value): value for value in probes}.values()), [
        sorted(keys[name]) for name in names
    ]


def _set_arg(args: Sequence[Any], index: int, value: Any) -> tuple:
    return (*args[:index], value, *args[index + 1 :])


def _vectors(args: Sequence[Any], probes: list[Any], fields: list[list[str]]) -> Iterator[tuple]:
    for index, (value, keys) in enumerate(zip(args, fields, strict=True)):
        for probe in probes:
            yield _set_arg(args, index, probe)
        if type(value) is not dict and not keys:
            continue
        row = value if type(value) is dict else {}
        yield _set_arg(args, index, _DictSubclass(row))
        for key in keys:
            missing = dict(row)
            missing.pop(key, None)
            yield _set_arg(args, index, missing)
            for probe in probes:
                yield _set_arg(args, index, {**row, key: probe})
        for left, right in combinations(keys, 2):
            for guard in (False, True):
                yield _set_arg(args, index, {**row, left: guard, right: None})
                yield _set_arg(args, index, {**row, left: None, right: guard})
    for left, right in combinations(range(len(args)), 2):
        for guard in (False, True):
            yield _set_arg(_set_arg(args, left, guard), right, None)
            yield _set_arg(_set_arg(args, left, None), right, guard)


def _observe(fn: Callable[..., Any], args: tuple, *, label: str) -> tuple:
    arguments = deepcopy(args)
    before = _fingerprint(arguments, identity=True)
    try:
        result = fn(*arguments)
        outcome = ("value", type(result), result)
    except Exception as error:
        outcome = ("exception", type(error), str(error))
    try:
        changed = _fingerprint(arguments, identity=True) != before
    except RecursionError:
        changed = True
    if changed:
        raise AssertionError(f"{label} mutated arguments for {args!r}")
    return outcome


def exercise(
    node: ast.FunctionDef, cases: Sequence[Sequence[Any]], invoke: Callable[..., Any]
) -> dict[str, int]:
    """Check declared results and systematically vary their raw input values."""
    names, expr = _expression(node)
    reference = original(node)
    probes, fields = _mutations(expr, names)
    seen: dict[tuple, tuple] = {}
    exceptions = 0

    def compare(args: tuple) -> tuple:
        nonlocal exceptions
        fingerprint = _fingerprint(args)
        if fingerprint in seen:
            return seen[fingerprint]
        expected = _observe(reference, args, label=f"{node.name} original")
        observed = _observe(invoke, args, label=f"{node.name} generated")
        if expected != observed:
            raise AssertionError(
                f"{node.name}{args!r}: original returned {expected!r}, generated returned {observed!r}"
            )
        seen[fingerprint] = expected
        exceptions += expected[0] == "exception"
        return expected

    if not cases:
        raise ValueError(f"{node.name}: at least one declared case is required")
    for case in cases:
        if (
            len(case) != len(names) + 1
            or type(case[-1]) is not bool
            or not all(_data(value) for value in case[:-1])
        ):
            raise ValueError(
                f"{node.name}: case requires one JSON argument per parameter and a boolean result"
            )
        args = tuple(case[:-1])
        if compare(args) != ("value", bool, case[-1]):
            raise AssertionError(f"{node.name}{args!r}: incorrect declared result {case[-1]!r}")
        for vector in _vectors(args, probes, fields):
            compare(vector)
    return {"comparisons": len(seen), "exceptions": exceptions, "mismatches": 0}
