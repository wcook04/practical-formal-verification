"""Check the static module bindings required by lowered Python helpers."""

from __future__ import annotations

import ast
from copy import copy
import symtable

from rattle_bodies import BUILTINS


def _mentions_verified(decorators: list[ast.expr]) -> bool:
    return any(
        isinstance(node, ast.Name) and node.id == "verified"
        for decorator in decorators
        for node in ast.walk(decorator)
    )


class _ModuleBindings(ast.NodeVisitor):
    """Collect module bindings without counting comprehension iteration locals."""

    def __init__(self) -> None:
        self.names: set[str] = set()

    def visit_Name(self, node: ast.Name) -> None:
        if isinstance(node.ctx, (ast.Store, ast.Del)):
            self.names.add(node.id)

    def visit_alias(self, node: ast.alias) -> None:
        self.names.add(node.asname or node.name.split(".", 1)[0])

    def visit_ExceptHandler(self, node: ast.ExceptHandler) -> None:
        if node.name is not None:
            self.names.add(node.name)
        self.generic_visit(node)

    def visit_MatchAs(self, node: ast.MatchAs) -> None:
        if node.name is not None:
            self.names.add(node.name)
        self.generic_visit(node)

    visit_MatchStar = visit_MatchAs

    def visit_MatchMapping(self, node: ast.MatchMapping) -> None:
        if node.rest is not None:
            self.names.add(node.rest)
        self.generic_visit(node)

    def visit_comprehension(self, node: ast.comprehension) -> None:
        self.visit(node.iter)
        for condition in node.ifs:
            self.visit(condition)

    def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
        self.names.add(node.name)
        for decorator in node.decorator_list:
            self.visit(decorator)
        self.visit(node.args)
        if node.returns is not None:
            self.visit(node.returns)

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_Lambda(self, node: ast.Lambda) -> None:
        self.visit(node.args)

    def visit_ClassDef(self, node: ast.ClassDef) -> None:
        self.names.add(node.name)
        for expression in (*node.decorator_list, *node.bases, *node.keywords):
            self.visit(expression)


def _nested_global_bindings(table: symtable.SymbolTable) -> set[str]:
    names = {
        symbol.get_name()
        for symbol in table.get_symbols()
        if symbol.is_declared_global() and (symbol.is_assigned() or symbol.is_imported())
    }
    for child in table.get_children():
        names.update(_nested_global_bindings(child))
    return names


def validate_bindings(tree: ast.Module, helpers: set[str]) -> None:
    """Reject source bindings that invalidate compiled helper name resolution."""
    builtin_names = BUILTINS | {"__builtins__"}
    reserved = builtin_names | {"verified"}
    if helpers & reserved:
        raise ValueError("verified helper uses a reserved binding")

    direct_helpers = {
        node for node in tree.body
        if isinstance(node, ast.FunctionDef)
        and not getattr(node, "type_params", ())
        and len(node.decorator_list) == 1
        and isinstance(node.decorator_list[0], ast.Name)
        and node.decorator_list[0].id == "verified"
    }
    for node in ast.walk(tree):
        if (isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
                and _mentions_verified(node.decorator_list) and node not in direct_helpers):
            raise ValueError(f"{node.name}: expected a direct module-level @verified function")
    if {node.name for node in direct_helpers} != helpers or len(direct_helpers) != len(helpers):
        raise ValueError("verified helper definitions do not match declared names")
    if not helpers:
        return

    if any(isinstance(node, ast.ImportFrom) and any(a.name == "*" for a in node.names)
           for node in ast.walk(tree)):
        raise ValueError("star import can replace verified bindings")

    # Remove only the allowed bindings, retaining all code that can introduce
    # another binding. Python's own symbol table tracks scope and assignment.
    sanitized = copy(tree)
    sanitized.body = []
    imported = False
    for index, node in enumerate(tree.body):
        if isinstance(node, ast.ImportFrom) and node.level == 0 and node.module == "plectis.rattle":
            trusted = [a for a in node.names if a.name == "verified" and a.asname in (None, "verified")]
            if trusted:
                if imported or len(trusted) != 1:
                    raise ValueError("expected a single direct import of plectis.rattle.verified")
                imported = True
                node = copy(node)
                node.names = [alias for alias in node.names if alias not in trusted]
                if not node.names:
                    continue
        elif node in direct_helpers:
            if not imported:
                raise ValueError(f"{node.name}: verified is not imported before its use")
            node = copy(node)
            node.name = f"_rattle_binding_check_definition_{index}"
        sanitized.body.append(node)

    try:
        table = symtable.symtable(ast.unparse(sanitized), "<verified bindings>", "exec")
    except SyntaxError as error:
        raise ValueError(f"invalid verified module scope: {error.msg}") from error
    bindings = _ModuleBindings()
    bindings.visit(sanitized)
    for child in table.get_children():
        bindings.names.update(_nested_global_bindings(child))
    violations = (reserved | helpers) & bindings.names
    if violations:
        raise ValueError("rebound verified module names: " + ", ".join(sorted(violations)))


def validate_value_use(tree, caller, call, name):
    """Reject simple ways to bypass a computed value. This is a static check."""
    if any(isinstance(arg, (ast.Starred, ast.Constant)) for arg in call.args[1:]):
        raise ValueError(f"{name}: expected explicit observed arguments")
    target = call.func.id
    if target == "decide":
        imports = [n for n in tree.body if isinstance(n, ast.ImportFrom)
                   and n.level == 0 and n.module == "plectis.rattle"
                   and any(a.name == target and not a.asname for a in n.names)]
        bindings = _ModuleBindings()
        for node in tree.body:
            if node not in imports:
                bindings.visit(node)
        if len(imports) != 1 or target in bindings.names:
            raise ValueError(f"{name}: expected direct unshadowed Rattle import")
    elif target != "dispatch" or target not in {a.arg for a in caller.args.args}:
        raise ValueError(f"{name}: expected projection dispatcher parameter")

    local = _ModuleBindings()
    for node in caller.body:
        local.visit(node)
    if target in local.names or (target == "decide" and any(
            isinstance(n, ast.arg) and n.arg == target for n in ast.walk(caller))):
        raise ValueError(f"{name}: shadowed dispatcher")
    parents = {child: parent for parent in ast.walk(caller) for child in ast.iter_child_nodes(parent)}
    node = call
    while node is not caller:
        parent = parents[node]
        if isinstance(parent, (ast.Lambda, ast.FunctionDef, ast.AsyncFunctionDef)) and parent is not caller:
            raise ValueError(f"{name}: nested dispatcher")
        if isinstance(parent, ast.Expr) or (
                isinstance(parent, ast.If) and isinstance(parent.test, ast.Constant)
                and node in (parent.orelse if parent.test.value else parent.body)):
            raise ValueError(f"{name}: discarded or unreachable result")
        if isinstance(parent, ast.Assign):
            for dest in parent.targets:
                if isinstance(dest, ast.Name) and not any(
                        isinstance(n, ast.Name) and n.id == dest.id and isinstance(n.ctx, ast.Load)
                        and n.lineno > parent.lineno for n in ast.walk(caller)):
                    raise ValueError(f"{name}: unused assignment")
        node = parent
