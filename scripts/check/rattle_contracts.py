"""Independently derive AnTT postconditions from the checked Python source."""

from __future__ import annotations

import ast


_U32_MAX = 2**32 - 1
_OPERATIONS = {"tag", "number_floor", "number_ceil", "number_exact", "length"}
_TYPES = {
    "bool": (1, 7),
    "int": (2, 8),
    "float": (3, 9),
    "list": (5, 10),
    "dict": (6, 11),
}
_BUILTINS = {*_TYPES, "str", "type", "len", "isinstance"}
_NUMERIC_OPERATORS = (ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE)


def _return_expression(node: ast.FunctionDef) -> tuple[dict[str, int], ast.expr]:
    if not isinstance(node, ast.FunctionDef):
        raise ValueError("expected a synchronous predicate")
    if len(node.decorator_list) != 1 or not (
        isinstance(node.decorator_list[0], ast.Name) and node.decorator_list[0].id == "verified"
    ):
        raise ValueError("expected one @verified decorator")
    args = node.args
    names = [arg.arg for arg in args.args]
    if (
        not names
        or len(set(names)) != len(names)
        or _BUILTINS.intersection(names)
        or args.posonlyargs
        or args.kwonlyargs
        or args.vararg
        or args.kwarg
        or args.defaults
    ):
        raise ValueError("expected ordinary parameters with no built-in shadowing")
    body = node.body[1:] if ast.get_docstring(node, clean=False) is not None else node.body
    if len(body) != 1 or not isinstance(body[0], ast.Return) or body[0].value is None:
        raise ValueError("expected one Boolean return expression")
    return dict(zip(names, range(len(names)), strict=True)), body[0].value


def _connective(operator: str, terms: list[str]) -> str:
    return "(" + f" {operator} ".join(terms) + ")"


def _negative(term: str) -> str:
    return f"(not {term})"


def _equals(column: str, value: int) -> str:
    return f"(eqb {column} {value})"


class _Specification:
    def __init__(self, indices: dict[str, int], plan: object):
        self.indices = indices
        if not isinstance(plan, (tuple, list)) or len(plan) != 2:
            raise ValueError("expected projection columns and literal spellings")
        columns, spellings = plan
        if not isinstance(columns, (tuple, list)) or not 1 <= len(columns) <= 10:
            raise ValueError("expected one to ten projection columns")
        self.columns = {}
        for position, column in enumerate(columns):
            if not isinstance(column, (tuple, list)) or len(column) != 3:
                raise ValueError("invalid projection column")
            index, key, operation = column
            if (
                type(index) is not int
                or not 0 <= index < len(indices)
                or (key is not None and type(key) is not str)
                or type(operation) is not str
                or operation not in _OPERATIONS
            ):
                raise ValueError("invalid projection column parameter, key or operation")
            address = (index, key, operation)
            if address in self.columns:
                raise ValueError("duplicate projection column")
            self.columns[address] = f"v{position}"

        if type(spellings) is not dict or any(
            type(word) is not str or not word or type(tag) is not int or not 13 <= tag <= _U32_MAX
            for word, tag in spellings.items()
        ):
            raise ValueError("invalid literal spelling or reserved tag")
        if len(set(spellings.values())) != len(spellings):
            raise ValueError("colliding literal spelling tags")
        self.spellings = spellings
        self.used_columns = set()
        self.used_spellings = set()

    def access(self, operand: ast.expr, operation: str = "tag") -> str:
        match operand:
            case ast.Name(id=name, ctx=ast.Load()):
                key = None
            case ast.Call(
                func=ast.Attribute(
                    value=ast.Name(id=name, ctx=ast.Load()), attr="get", ctx=ast.Load()
                ),
                args=[ast.Constant(value=key)],
                keywords=[],
            ) if type(key) is str:
                pass
            case _:
                raise ValueError("expected a parameter or a literal key on a parameter")
        if name not in self.indices:
            raise ValueError("projection references an unknown parameter")
        address = (self.indices[name], key, operation)
        if address not in self.columns:
            raise ValueError(f"missing projection column {address!r}")
        self.used_columns.add(address)
        return self.columns[address]

    def spelling(self, literal: ast.expr) -> int:
        if not isinstance(literal, ast.Constant) or type(literal.value) is not str:
            raise ValueError("expected a string literal")
        word = literal.value
        if not word:
            return 4
        tag = self.spellings.get(word)
        if word not in self.used_spellings:
            if tag != 13 + len(self.used_spellings):
                raise ValueError(f"literal spelling tag disagrees with source for {word!r}")
            self.used_spellings.add(word)
        return tag

    def truth(self, operand: ast.expr) -> str:
        return f"(leb 7 {self.access(operand)})"

    def type_membership(self, operand: ast.expr, kind: ast.expr, *, exact: bool) -> str:
        column = self.access(operand)
        if not isinstance(kind, ast.Name) or not isinstance(kind.ctx, ast.Load):
            raise ValueError("expected a built-in type name")
        if kind.id == "str":
            return _connective("||", [_equals(column, 4), f"(leb 12 {column})"])
        if kind.id not in _TYPES:
            raise ValueError(f"unsupported type {kind.id}")
        tags = (1, 2, 7, 8) if kind.id == "int" and not exact else _TYPES[kind.id]
        return _connective("||", [_equals(column, tag) for tag in tags])

    def compare(self, left: ast.expr, op: ast.cmpop, right: ast.expr) -> str:
        if isinstance(op, (ast.Is, ast.IsNot)):
            match left:
                case ast.Call(func=ast.Name(id="type"), args=[operand], keywords=[]):
                    term = self.type_membership(operand, right, exact=True)
                case _:
                    if not isinstance(right, ast.Constant) or (
                        right.value is not None and type(right.value) is not bool
                    ):
                        raise ValueError("expected Boolean or null identity")
                    tag = 0 if right.value is None else 7 if right.value is True else 1
                    term = _equals(self.access(left), tag)
            return _negative(term) if isinstance(op, ast.IsNot) else term

        if isinstance(op, (ast.In, ast.NotIn)):
            if not isinstance(right, (ast.Tuple, ast.List)) or not right.elts:
                raise ValueError("expected nonempty tuple or list of string literals")
            column = self.access(left)
            terms = [_equals(column, self.spelling(item)) for item in right.elts]
            term = terms[0] if len(terms) == 1 else _connective("||", terms)
            return _negative(term) if isinstance(op, ast.NotIn) else term

        if not isinstance(right, ast.Constant):
            raise ValueError("expected a literal comparison")
        if type(right.value) is str and isinstance(op, (ast.Eq, ast.NotEq)):
            column, bound = self.access(left), self.spelling(right)
        elif (
            isinstance(op, _NUMERIC_OPERATORS)
            and type(right.value) is int
            and 0 <= right.value <= _U32_MAX - 2
        ):
            match left:
                case ast.Call(func=ast.Name(id="len"), args=[operand], keywords=[]):
                    column, bound = self.access(operand, "length"), right.value
                case _:
                    if isinstance(op, (ast.Eq, ast.NotEq)):
                        observation = "number_exact"
                    elif isinstance(op, (ast.Gt, ast.LtE)):
                        observation = "number_ceil"
                    else:
                        observation = "number_floor"
                    column, bound = self.access(left, observation), right.value + 1
        else:
            raise ValueError("unsupported comparison")
        match op:
            case ast.Eq():
                return _equals(column, bound)
            case ast.NotEq():
                return _negative(_equals(column, bound))
            case ast.Lt():
                return f"(ltb {column} {bound})"
            case ast.LtE():
                return f"(leb {column} {bound})"
            case ast.Gt():
                return f"(ltb {bound} {column})"
            case ast.GtE():
                return f"(leb {bound} {column})"
        raise ValueError("unsupported comparison operator")

    def render(self, expr: ast.expr) -> str:
        match expr:
            case ast.BoolOp(op=ast.And(), values=parts) if len(parts) >= 2:
                return _connective("&&", [self.render(part) for part in parts])
            case ast.BoolOp(op=ast.Or(), values=parts) if len(parts) >= 2:
                return _connective("||", [self.render(part) for part in parts])
            case ast.UnaryOp(op=ast.Not(), operand=operand):
                match operand:
                    case ast.Name() | ast.Call(func=ast.Attribute()):
                        return _negative(self.truth(operand))
                    case _:
                        return _negative(self.render(operand))
            case ast.Compare(left=left, ops=[op], comparators=[right]):
                return self.compare(left, op, right)
            case ast.Call(func=ast.Name(id="bool"), args=[value], keywords=[]):
                return self.truth(value)
            case ast.Call(func=ast.Name(id="isinstance"), args=[value, kind], keywords=[]):
                return self.type_membership(value, kind, exact=False)
        raise ValueError("unsupported Boolean return expression")


def specification(node: ast.FunctionDef, plan: object) -> str:
    """Render the Boolean specification and require the plan to match the source."""
    indices, expr = _return_expression(node)
    binding = _Specification(indices, plan)
    contract = binding.render(expr)
    if binding.used_columns != binding.columns.keys():
        raise ValueError("unused projection column")
    if {column[0] for column in binding.used_columns} != set(indices.values()):
        raise ValueError("unused predicate parameter")
    if binding.used_spellings != binding.spellings.keys():
        raise ValueError("unused literal spelling")
    return contract
