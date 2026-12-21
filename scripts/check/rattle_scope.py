"""Inventory Python behavior around Rattle calls without importing the runners."""
from __future__ import annotations

import ast
from pathlib import Path


_FUNCTION = (ast.FunctionDef, ast.AsyncFunctionDef)
_SCOPE_BOUNDARY = (*_FUNCTION, ast.ClassDef, ast.Lambda)
_LIMITS = (
    "Syntactic reachability follows local names, including callbacks passed as values. "
    "It does not resolve dynamic dispatch, external calls, lambdas, class bodies, or "
    "definition-time expressions. Counts are syntax sites, not execution paths. "
    "Every Python body remains unproved, including extraction of Rattle inputs."
)


def _entrypoints(root: Path) -> dict[str, str | None]:
    path = root / "src/microcosm_core/runtime_shell.py"
    if not path.is_file():
        return {}
    entries = {}
    for declaration in ast.parse(path.read_bytes()).body:
        if not (isinstance(declaration, ast.AnnAssign)
                and getattr(declaration.target, "id", None) == "RUNTIME_STEPS"
                and isinstance(declaration.value, ast.Tuple)):
            continue
        for step in declaration.value.elts:
            if not isinstance(step, ast.Call) or getattr(step.func, "id", None) != "RuntimeStep":
                continue
            fields = {keyword.arg: keyword.value for keyword in step.keywords}
            organ = getattr(fields.get("organ_id"), "value", None)
            runner = fields.get("runner")
            if (isinstance(runner, ast.Call) and len(runner.args) == 1
                    and not runner.keywords and getattr(runner.func, "id", None) == "_keyword_command_runner"):
                runner = runner.args[0]
            if isinstance(organ, str):
                entries[organ] = (
                    runner.attr if isinstance(runner, ast.Attribute) and isinstance(runner.value, ast.Name)
                    else None
                )
    return entries


def _body_nodes(statements):
    for node in statements:
        yield node
        if not isinstance(node, _SCOPE_BOUNDARY):
            yield from _body_nodes(ast.iter_child_nodes(node))


def _functions(statements, prefix=""):
    for node in _body_nodes(statements):
        if isinstance(node, _FUNCTION):
            name = prefix + node.name
            yield name, node
            yield from _functions(node.body, name + ".")


def _reachable_functions(tree, entry):
    imports_rattle = any(
        isinstance(node, ast.ImportFrom) and node.module == "plectis.rattle"
        and any(alias.name == "decide" and not alias.asname for alias in node.names)
        for node in tree.body
    )
    definitions = dict(_functions(tree.body))
    bodies = {name: list(_body_nodes(node.body)) for name, node in definitions.items()}
    bindings = {
        name: {n.arg for n in ast.walk(definitions[name].args) if isinstance(n, ast.arg)}
        | {n.id for n in nodes if isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del))}
        | {n.asname or n.name.partition(".")[0] for n in nodes if isinstance(n, ast.alias)}
        for name, nodes in bodies.items()
    }

    def resolve(name, owner, default=None):
        while owner:
            nested = f"{owner}.{name}"
            if nested in definitions:
                return nested
            if name in bindings[owner]:
                return None
            owner = owner.rpartition(".")[0]
        return name if name in definitions else default

    pending = [entry] if entry in definitions else []
    reached = {}
    while pending:
        name = pending.pop()
        if name in reached:
            continue
        nodes = bodies[name]
        refs = {
            target for node in nodes if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)
            if (target := resolve(node.id, name)) is not None
        }
        calls = [node for node in nodes if isinstance(node, ast.Call)]
        rattle_calls = [
            node for node in calls if imports_rattle and isinstance(node.func, ast.Name)
            and node.func.id == "decide" and node.args
            and isinstance(getattr(node.args[0], "value", None), str)
            and resolve("decide", name, "plectis.rattle.decide") == "plectis.rattle.decide"
        ]
        reached[name] = {
            "conditional_sites": sum(isinstance(n, (ast.If, ast.IfExp, ast.Assert, ast.match_case)) for n in nodes)
            + sum(len(n.values) - 1 for n in nodes if isinstance(n, ast.BoolOp))
            + sum(len(n.ifs) for n in nodes if isinstance(n, ast.comprehension)),
            "loop_sites": sum(isinstance(n, (ast.For, ast.AsyncFor, ast.While, ast.comprehension)) for n in nodes),
            "exception_sites": sum(isinstance(n, (ast.ExceptHandler, ast.Raise, ast.Assert)) for n in nodes)
            + sum(bool(n.finalbody) for n in nodes if isinstance(n, (ast.Try, ast.TryStar))),
            "rattle_calls": sorted({call.args[0].value for call in rattle_calls}),
            "external_or_dynamic_calls": sum(
                not isinstance(call.func, ast.Name) or resolve(call.func.id, name) is None
                for call in calls if call not in rattle_calls
            ),
            "unresolved_scopes": sum(isinstance(n, (ast.ClassDef, ast.Lambda)) for n in nodes),
        }
        pending.extend(sorted(refs - reached.keys()))
    return dict(sorted(reached.items()))


def scope(root: Path, registry: dict[str, dict], rules: list) -> dict[str, dict]:
    """Return a JSON-ready static inventory keyed by registered component ID."""
    entries = _entrypoints(root)
    result = {}
    for organ, row in sorted(registry.items()):
        runner = row["runner"]
        path = Path("src", *runner.split(".")).with_suffix(".py")
        entry = entries.get(organ)
        exists = (root / path).is_file()
        functions = _reachable_functions(ast.parse((root / path).read_bytes()), entry) if exists else {}
        source = path.as_posix()
        result[organ] = {
            "runner": runner,
            "source": source,
            "entry": entry,
            "entry_issue": None if functions else (
                "runner_source_missing" if not exists else "runner_entry_unresolved"
            ),
            "functions": functions,
            "unresolved_hooks": [
                {"rule": rule.name, "source": rule.source, "symbol": symbol}
                for rule in rules if rule.organ == organ and rule.runtime and rule.details
                for symbol in [rule.details["symbol"]]
                if rule.source != source or rule.name not in functions.get(symbol, {}).get("rattle_calls", [])
            ],
            "limits": _LIMITS,
        }
    return result
