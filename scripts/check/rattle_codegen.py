"""Translate the executable subset used by Plectis's Rattle decisions."""

from __future__ import annotations

from keyword import iskeyword
import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from check_rattle import Decision


_NAME = r"[a-z][a-z0-9_]*"
_TYPE = r"bool|u32"
_PARAMETER = rf"{_NAME}: (?:{_TYPE})"
_DECLARATION = re.compile(
    rf'(?:// [^\n]*\n)*(?:#\[unsafe\(no_mangle\)\]\npub extern "C" )?'
    rf"fn (?P<name>{_NAME})\((?P<parameters>{_PARAMETER}(?:, {_PARAMETER})*)\)"
    rf" -> (?P<result>{_TYPE})\n"
    rf"(?:    ensures(?: {_NAME})? \{{[^{{}}]+\}}\n)+"
)
_TOKEN = re.compile(r"\s+|[a-z][a-z0-9_]*|[0-9]+|&&|\|\||==|!=|<=|>=|[{}();,!<>+*/%\-]")
_TYPE_CODES = {"bool": "b", "u32": "u"}
_PYTHON_TYPES = {"bool": "bool", "u32": "int"}
_U32_MAX = 2**32 - 1
_RESERVED = {"bool", "u32", "true", "false", "fn", "ensures", "result", "int"}

# Operator precedence in the executable Rattle grammar, highest first.
_PRECEDENCE = {op: 4 for op in ("*", "/", "%")}
_PRECEDENCE.update({"+": 3, "-": 3})
_COMPARISONS = {"==", "!=", "<=", ">=", "<", ">"}
_PRECEDENCE.update({op: 2 for op in _COMPARISONS})
_PRECEDENCE.update({"&&": 1, "||": 0})


class _Body:
    def __init__(self, body: str, parameters: dict[str, str], result: str, callees: dict):
        self.callees = callees
        self.tokens: list[str] = []
        self.parameters = parameters
        self.result = result
        self.index = 0
        self.uses_arithmetic = False
        if "//" in body or "/*" in body:
            raise ValueError("unsupported token in executable body")
        cursor = 0
        while cursor < len(body):
            token = _TOKEN.match(body, cursor)
            if token is None:
                raise ValueError(f"unsupported token near {body[cursor:cursor + 24]!r}")
            if not token[0].isspace():
                self.tokens.append(token[0])
            cursor = token.end()

    def peek(self) -> str:
        return self.tokens[self.index] if self.index < len(self.tokens) else ""

    def take(self, expected: str | None = None) -> str:
        token = self.peek()
        if not token or (expected is not None and token != expected):
            raise ValueError(f"expected {expected or 'expression'}, found {token or 'end of body'}")
        self.index += 1
        return token

    def atom(self) -> tuple[str, str]:
        token = self.take()
        if token == "!":
            value, kind = self.atom()
            if kind != "bool":
                raise ValueError("! requires a Boolean operand")
            return f"(not {value})", "bool"
        if token == "(":
            value = self.expression()
            self.take(")")
            return value
        if token in {"true", "false"}:
            return token.title(), "bool"
        if token in self.parameters:
            return token, self.parameters[token]
        if token in self.callees:
            parameters, result = self.callees[token]
            self.take("(")
            arguments = []
            for kind in parameters:
                if arguments:
                    self.take(",")
                arguments.append(self.expression_of(kind))
            self.take(")")
            return f"{token}({', '.join(arguments)})", result
        if token.isdecimal() and len(token) <= 10 and int(token) <= _U32_MAX:
            if len(token) > 1 and token[0] == "0":
                raise ValueError("expected a canonical decimal literal")
            return token, "u32"
        raise ValueError(f"unknown parameter or unsupported literal {token!r}")

    def expression(self, minimum: int = 0) -> tuple[str, str]:
        left, left_kind = self.atom()
        compared = False
        while (level := _PRECEDENCE.get(op := self.peek(), -1)) >= minimum:
            self.take()
            right, right_kind = self.expression(level + 1)
            if op in _COMPARISONS:
                if compared:
                    raise ValueError("chained comparison requires parentheses")
                compared = True
            if op in {"==", "!="}:
                required = left_kind
            else:
                required = "bool" if op in {"&&", "||"} else "u32"
            if left_kind != required or right_kind != required:
                raise ValueError(f"{op} requires two {required} operands")
            if op in {"+", "-", "*", "/", "%"}:
                self.uses_arithmetic = True
                python_op = "//" if op == "/" else op
                left, left_kind = f"_checked_u32({left} {python_op} {right})", "u32"
            else:
                python_op = {"&&": "and", "||": "or"}.get(op, op)
                left, left_kind = f"({left} {python_op} {right})", "bool"
        return left, left_kind

    def expression_of(self, expected: str) -> str:
        value, kind = self.expression()
        if kind != expected:
            raise ValueError(f"expected {expected} expression, found {kind}")
        return value

    def block(self, indent: str, *, function: bool = False) -> list[str]:
        self.take("{")
        lines = []
        while self.peek() != "}":
            if self.peek() == "if":
                self.take()
                condition = self.expression_of("bool")
                lines.append(f"{indent}if {condition}:")
                lines.extend(self.block(indent + "    "))
                if self.peek() == "else":
                    self.take()
                    lines.append(f"{indent}else:")
                    lines.extend(self.block(indent + "    "))
            elif self.peek() == "return" or function:
                explicit = self.peek() == "return"
                if explicit:
                    self.take()
                lines.append(f"{indent}return {self.expression_of(self.result)}")
                if explicit:
                    self.take(";")
                self.take("}")
                return lines
            else:
                raise ValueError("expected an if statement or explicit return inside a branch")
        self.take("}")
        if function or not lines:
            raise ValueError("expected a final function return or a nonempty branch")
        return lines

    def render(self) -> list[str]:
        lines = self.block("    ", function=True)
        if self.peek():
            raise ValueError("unexpected tokens after the function body")
        return lines


def render(decisions: list[Decision], *, arithmetic=()) -> str:
    """Render ordinary Python functions from the verified Rattle program bodies."""
    functions = []
    rules = {}
    callees = {}
    helpers = {d.name for d in arithmetic}
    used_arithmetic = False
    for decision in [*arithmetic, *sorted(decisions, key=lambda item: item.name)]:
        try:
            match = _DECLARATION.match(decision.code)
            if match is None:
                raise ValueError("unsupported function declaration")
            name, signature, result = match.group("name", "parameters", "result")
            parameters = [tuple(field.split(": ")) for field in signature.split(", ")]
            if name != decision.name or parameters != list(decision.args.items()):
                raise ValueError("declaration does not match decision name and parameters")
            if name in rules:
                raise ValueError("duplicate function name")
            for identifier in (name, *decision.args):
                if iskeyword(identifier) or identifier in _RESERVED:
                    raise ValueError(f"reserved name {identifier!r}")

            # Calls can only target earlier typed rules, so cycles are impossible.
            body = _Body(decision.code[match.end():], decision.args, result, callees)
            lines = body.render()
            used_arithmetic |= body.uses_arithmetic
            callees[name] = (tuple(decision.args.values()), result)
            arguments = [f"{arg}: {_PYTHON_TYPES[kind]}" for arg, kind in parameters]
            signature = f"def {name}({', '.join(arguments)}) -> {_PYTHON_TYPES[result]}:"
            if len(signature) > 100:
                one_per_line = "\n".join(f"    {arg}," for arg in arguments)
                signature = f"def {name}(\n{one_per_line}\n) -> {_PYTHON_TYPES[result]}:"
            functions.append("\n".join([signature, *lines]))
            rules[name] = "".join(_TYPE_CODES[kind] for _, kind in parameters)
        except ValueError as error:
            raise ValueError(f"{decision.name}: {error}") from error

    source = [
        '"""Generated from the executable Rattle decision bodies. Do not edit."""',
        "from collections.abc import Callable",
    ]
    if used_arithmetic:
        source.append(
            "def _checked_u32(value: int) -> int:\n"
            f"    if not 0 <= value <= {_U32_MAX}:\n"
            '        raise OverflowError("u32 arithmetic out of range")\n'
            "    return value"
        )
    source.extend(functions)
    entries = ["RULES: dict[str, tuple[str, Callable[..., bool | int]]] = {"]
    entries.extend(f'    "{name}": ("{signature}", {name}),' for name, signature in rules.items() if name not in helpers)
    source.append("\n".join([*entries, "}"]))
    return "\n\n\n".join(source) + "\n"
