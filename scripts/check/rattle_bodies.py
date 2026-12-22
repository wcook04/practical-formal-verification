"""Lower a closed subset of Python return expressions to total Rattle.

The executable branches and the AnTT postcondition are emitted separately
from the source AST. The executable uses a typed expression. Only exact,
passive field loads may cross a branch.
There is no Python module import or evaluation in this parser.
"""
from __future__ import annotations

import ast
from dataclasses import dataclass, field
import re

from rattle_contracts import specification


@dataclass(frozen=True)
class Test:
    op: str
    terms: tuple

    def expression(self, invert=False):
        if self.op == "not":
            return self.terms[0].expression(not invert)
        if self.op in ("or", "and"):
            glue = " || " if (self.op == "or") != invert else " && "
            return "(" + glue.join(x.expression(invert) for x in self.terms) + ")"
        op = self.op
        if invert:
            op = {"==": "!=", "!=": "==", "<=": ">", ">=": "<", "<": ">=", ">": "<="}[op]
        x, n = self.terms
        return f"({x} {op} {n})"

    def branches(self):
        if self.op not in ("and", "or"):
            return ["    " + self.expression()]
        # Return at the first determined result, reversing comparisons and
        # applying De Morgan's laws for the early false path.
        stop = self.op == "or"
        exit_value = "true" if stop else "false"
        branches = [f"    if {term.expression(not stop)} {{ return {exit_value}; }}"
                    for term in self.terms[:-1]]
        return branches + self.terms[-1].branches()


def _literal(node):
    if isinstance(node, ast.Constant) and type(node.value) is str:
        return node.value
    raise ValueError("expected a fixed string")


def _plain_call(node, names, count):
    return (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
            and node.func.id in names and not node.keywords and len(node.args) == count)


def _alternatives(column, codes):
    tests = tuple(Test("==", (column, code)) for code in codes)
    if not tests:
        raise ValueError("empty alternative list")
    return tests[0] if len(tests) == 1 else Test("or", tests)


def _type_test(column, typename, strict):
    if not isinstance(typename, ast.Name):
        raise ValueError("expected one built-in type")
    name = typename.id
    if name == "str":
        return Test("or", (Test("==", (column, 4)), Test(">=", (column, 12))))
    codes = {"bool": (1, 7), "int": (2, 8) if strict else (1, 2, 7, 8),
             "float": (3, 9), "list": (5, 10), "dict": (6, 11)}
    if name not in codes:
        raise ValueError(f"unsupported type {name}")
    return _alternatives(column, codes[name])


@dataclass
class Lowering:
    parameters: tuple[str, ...]
    columns: list = field(default_factory=list)
    spellings: dict = field(default_factory=dict)

    def column(self, node, operation="tag"):
        key = None
        if (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)
                and node.func.attr == "get" and not node.keywords and len(node.args) == 1):
            key = _literal(node.args[0])
            node = node.func.value
        if not isinstance(node, ast.Name) or node.id not in self.parameters:
            raise ValueError("expected a parameter or a literal field on a parameter")
        column = (self.parameters.index(node.id), key, operation)
        if column not in self.columns:
            self.columns.append(column)
        return "v" + str(self.columns.index(column))

    def spelling(self, node):
        word = _literal(node)
        if not word:
            return 4
        return self.spellings.setdefault(word, 13 + len(self.spellings))

    def truth(self, node):
        return Test(">=", (self.column(node), 7))

    def parse(self, node):
        if isinstance(node, ast.BoolOp):
            op = "and" if isinstance(node.op, ast.And) else "or"
            return Test(op, tuple(self.parse(x) for x in node.values))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            arg = node.operand
            term = (self.truth(arg) if isinstance(arg, ast.Name) or
                    (isinstance(arg, ast.Call) and isinstance(arg.func, ast.Attribute))
                    else self.parse(arg))
            return Test("not", (term,))
        if _plain_call(node, {"bool"}, 1):
            return self.truth(node.args[0])
        if _plain_call(node, {"isinstance"}, 2):
            return _type_test(self.column(node.args[0]), node.args[1], False)
        if not isinstance(node, ast.Compare) or len(node.ops) != 1:
            raise ValueError("expected a supported Boolean operation")
        left, op, right = node.left, node.ops[0], node.comparators[0]
        if isinstance(op, (ast.Is, ast.IsNot)):
            if _plain_call(left, {"type"}, 1):
                term = _type_test(self.column(left.args[0]), right, True)
            elif isinstance(right, ast.Constant) and type(right.value) in (bool, type(None)):
                tag = 0 if right.value is None else 7 if right.value else 1
                term = Test("==", (self.column(left), tag))
            else:
                raise ValueError("only Boolean and null identities are supported")
            return Test("not", (term,)) if isinstance(op, ast.IsNot) else term
        if isinstance(op, (ast.In, ast.NotIn)) and isinstance(right, (ast.Tuple, ast.List)):
            term = _alternatives(self.column(left), [self.spelling(x) for x in right.elts])
            return Test("not", (term,)) if isinstance(op, ast.NotIn) else term
        compare = {ast.Eq: "==", ast.NotEq: "!=", ast.Gt: ">", ast.GtE: ">=", ast.Lt: "<", ast.LtE: "<="}
        if not isinstance(right, ast.Constant) or type(op) not in compare:
            raise ValueError("expected a comparison with a literal")
        if type(right.value) is str and isinstance(op, (ast.Eq, ast.NotEq)):
            return Test(compare[type(op)], (self.column(left), self.spelling(right)))
        if type(right.value) is int and 0 <= right.value <= 2**32 - 3:
            operator = compare[type(op)]
            if _plain_call(left, {"len"}, 1):
                return Test(operator, (self.column(left.args[0], "length"), right.value))
            # With an integer bound n, x < n iff floor(x) < n. The
            # inclusive comparison instead uses ceil(x) <= n.
            operation = {"<": "number_floor", ">=": "number_floor",
                         ">": "number_ceil", "<=": "number_ceil"}.get(operator, "number_exact")
            return Test(operator, (self.column(left, operation), right.value + 1))
        raise ValueError("unsupported comparison operand")


BUILTINS = {"bool", "str", "int", "list", "dict", "float", "len", "type", "isinstance"}


def lower(node, name):
    if not isinstance(node, ast.FunctionDef) or not re.fullmatch("[a-z][a-z0-9_]*", name):
        raise ValueError("expected ordinary predicate and valid Rattle name")
    args = node.args
    params = tuple(x.arg for x in args.args)
    if (not params or args.vararg or args.kwarg or args.posonlyargs or args.kwonlyargs
            or args.defaults or BUILTINS.intersection(params)):
        raise ValueError("unsupported or shadowing parameters")
    if (len(node.decorator_list) != 1 or not isinstance(node.decorator_list[0], ast.Name)
            or node.decorator_list[0].id != "verified"):
        raise ValueError("expected exactly one @verified decorator")
    statements = node.body[int(ast.get_docstring(node, clean=False) is not None):]
    if len(statements) != 1 or not isinstance(statements[0], ast.Return):
        raise ValueError("expected a single return expression")
    lowering = Lowering(params)
    condition = lowering.parse(statements[0].value)
    if set(range(len(params))) != {i for i, _, _ in lowering.columns}:
        raise ValueError("unused predicate parameter")
    if not 1 <= len(lowering.columns) <= 10:
        raise ValueError("expected one to ten projected values")
    signature = {f"v{i}": "u32" for i in range(len(lowering.columns))}
    declaration = ", ".join(f"{column}: u32" for column in signature)
    plan = (tuple(lowering.columns), lowering.spellings)
    code = "\n".join([f"fn {name}({declaration}) -> bool",
                      "    ensures { result ≡ " + specification(node, plan) + " }",
                      "{", *condition.branches(), "}"])
    return code, signature, plan
