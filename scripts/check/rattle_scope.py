"""Inventory Python behavior around Rattle calls without importing the runners."""
from __future__ import annotations

import ast
from collections import defaultdict
from pathlib import Path


_FUNCTION = (ast.FunctionDef, ast.AsyncFunctionDef)
_SCOPE_BOUNDARY = (*_FUNCTION, ast.ClassDef, ast.Lambda)
_LIMITS = (
    "Syntactic reachability follows local names, including callbacks passed as values. "
    "It does not resolve dynamic dispatch, external calls, lambdas, class bodies, or "
    "definition-time expressions. Counts and source lines describe syntax sites, not execution paths. "
    "Input counts retain their first line. Effect sites are candidates identified from API names "
    "or literal operations, not verified effects. Receiver types, aliases through assignments, "
    "indirect calls, and implicit operations can leave sites unclassified. "
    "A verified-helper marker records decorator syntax only. The inventory itself does not prove "
    "Python bodies, extraction of Rattle inputs, or external effects."
)

_API_EFFECTS = {
    sink: kind
    for kind, names in {
        "file_read": """os.read microcosm_core.schemas.read_json_strict
            microcosm_core.schemas.read_jsonl_strict""",
        "file_observe": """os.stat os.lstat os.listdir os.scandir os.readlink os.getcwd
            os.access os.path.exists os.path.isdir os.path.isfile glob.glob glob.iglob""",
        "file_write": """os.write os.mkdir os.makedirs os.chmod os.chown os.symlink os.link
            microcosm_core.receipts.write_json_atomic microcosm_core.receipts.write_receipt
            microcosm_core.receipts.write_local_state_json_atomic""",
        "file_copy": "shutil.copy shutil.copy2 shutil.copyfile shutil.copytree",
        "file_rename": "os.rename os.renames os.replace shutil.move",
        "file_cleanup": "os.unlink os.remove os.rmdir os.removedirs shutil.rmtree",
        "file_open": "os.open tempfile.TemporaryDirectory tempfile.NamedTemporaryFile tempfile.mkstemp tempfile.mkdtemp",
        "stream_read": "json.load tomllib.load",
        "stream_write": "json.dump",
        "process": """subprocess.run subprocess.Popen subprocess.call subprocess.check_call
            subprocess.check_output subprocess.getoutput subprocess.getstatusoutput
            asyncio.create_subprocess_exec asyncio.create_subprocess_shell os.system os.popen
            os.fork os.forkpty os.posix_spawn os.posix_spawnp os.kill os.killpg os.waitpid""",
        "db_connect": "sqlite3.connect psycopg.connect psycopg2.connect",
        "transport": """urllib.request.urlopen urllib.request.urlretrieve socket.create_connection
            socket.socket socket.getaddrinfo http.client.HTTPConnection http.client.HTTPSConnection
            requests.get requests.post requests.put requests.patch requests.delete requests.head
            requests.request httpx.get httpx.post httpx.put httpx.patch httpx.delete httpx.head httpx.request""",
        "clock": """time.time time.time_ns time.monotonic time.monotonic_ns time.perf_counter
            time.perf_counter_ns datetime.datetime.now datetime.datetime.utcnow datetime.date.today
            microcosm_core.receipts.utc_now""",
        "wait": "time.sleep asyncio.sleep",
        "environment_read": "os.getenv os.getenvb os.environ.get os.environb.get",
        "environment_write": """os.putenv os.unsetenv os.chdir os.environ.update os.environ.pop
            os.environ.clear os.environ.setdefault""",
        "module_load": "importlib.import_module importlib.util.module_from_spec",
        "stdio": "print input",
    }.items()
    for sink in names.split()
}
_METHOD_EFFECTS = {
    "read_text": "file_read", "read_bytes": "file_read",
    "write_text": "file_write", "write_bytes": "file_write",
    "glob": "file_observe", "rglob": "file_observe", "iterdir": "file_observe",
    "exists": "file_observe", "is_file": "file_observe", "is_dir": "file_observe",
    "is_symlink": "file_observe", "stat": "file_observe", "lstat": "file_observe",
    "readlink": "file_observe", "resolve": "file_observe",
    "mkdir": "file_write", "touch": "file_write", "rename": "file_rename",
    "unlink": "file_cleanup", "rmdir": "file_cleanup",
    "read": "stream_read", "readline": "stream_read", "readlines": "stream_read",
    "write": "stream_write", "writelines": "stream_write",
    "exec_module": "module_load",
}
_SQL_READ = {"SELECT", "EXPLAIN", "VALUES"}
_SQL_WRITE = {"INSERT", "UPDATE", "DELETE", "REPLACE", "CREATE", "DROP", "ALTER", "VACUUM"}
_SQL_OTHER = {"WITH", "PRAGMA", "BEGIN", "COMMIT", "ROLLBACK", "ATTACH", "DETACH"}
_DECODERS = {"json.loads", "tomllib.loads", "microcosm_core.schemas.loads_json_strict"}


def _imports(nodes):
    aliases = {}
    for node in nodes:
        if isinstance(node, ast.Import):
            for item in node.names:
                head = item.name.partition(".")[0]
                aliases[item.asname or head] = item.name if item.asname else head
        if isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            aliases.update((item.asname or item.name, f"{node.module}.{item.name}") for item in node.names)
    return aliases


def _qualified(node, lookup):
    if isinstance(node, ast.Name):
        return lookup(node.id)
    if isinstance(node, ast.Attribute):
        base = _qualified(node.value, lookup)
        return f"{base}.{node.attr}" if base else None
    return None


def _open_kind(call, mode_position):
    if any(isinstance(arg, ast.Starred) for arg in call.args):
        return ("file_open",)
    if len(call.args) <= mode_position and any(kw.arg is None for kw in call.keywords):
        if not any(kw.arg == "mode" for kw in call.keywords):
            return ("file_open",)
    mode = next(
        (kw.value for kw in call.keywords if kw.arg == "mode"),
        call.args[mode_position] if len(call.args) > mode_position else ast.Constant("r"),
    )
    if not (isinstance(mode, ast.Constant) and isinstance(mode.value, str)):
        return ("file_open",)
    if "+" in mode.value:
        return ("file_read", "file_write")
    return ("file_write",) if any(flag in mode.value for flag in "wax") else ("file_read",)


def _effect_kinds(target, member, call):
    if target in {"open", "io.open", "builtins.open"}:
        return _open_kind(call, 1)
    if target in _API_EFFECTS:
        return (_API_EFFECTS[target],)
    if target and (target.startswith(("os.exec", "os.spawn")) or target == "multiprocessing.Process"):
        return ("process",)
    if member in {"execute", "executemany", "executescript"} and call.args:
        statement = call.args[0]
        if isinstance(statement, ast.Constant) and isinstance(statement.value, str):
            keyword = statement.value.lstrip().split(maxsplit=1)
            if keyword:
                head = keyword[0].upper()
                if head in _SQL_READ:
                    return ("db_read",)
                if head in _SQL_WRITE:
                    return ("db_write",)
                if head in _SQL_OTHER:
                    return ("db_execute",)
    if member == "open":
        return _open_kind(call, 0)
    if member in _METHOD_EFFECTS:
        return (_METHOD_EFFECTS[member],)
    return ()


def _observations(nodes, calls, lookup, is_local, rattle_calls):
    inputs = defaultdict(list)
    effects = defaultdict(list)
    unresolved = set()
    callees = {call.func for call in calls}
    for node in nodes:
        if isinstance(node, ast.Subscript):
            container = _qualified(node.value, lookup)
            if container in {"os.environ", "os.environb"}:
                access = "environment_read" if isinstance(node.ctx, ast.Load) else "environment_write"
                effects[access].append([node.lineno, container])
            elif isinstance(node.ctx, ast.Load):
                literal_field = isinstance(node.slice, ast.Constant) and isinstance(node.slice.value, str)
                inputs["field_read" if literal_field else "index_read"].append(node.lineno)
        if isinstance(node, ast.Attribute) and isinstance(node.ctx, ast.Load) and node not in callees:
            inputs["attribute_read"].append(node.lineno)
        if isinstance(node, ast.Import):
            effects["module_load"].extend([node.lineno, alias.name] for alias in node.names)
        if isinstance(node, ast.ImportFrom):
            effects["module_load"].append([node.lineno, "." * node.level + (node.module or "")])
    for call in calls:
        if call in rattle_calls or is_local(call.func):
            continue
        target = _qualified(call.func, lookup)
        member = call.func.attr if isinstance(call.func, ast.Attribute) else None
        kinds = _effect_kinds(target, member, call)
        if kinds:
            for kind in kinds:
                effects[kind].append([call.lineno, target or member])
        elif member == "get" or target in {"getattr", "builtins.getattr"}:
            inputs["field_read"].append(call.lineno)
        elif target in _DECODERS:
            inputs["decode"].append(call.lineno)
        else:
            unresolved.add(call.lineno)
    return {
        "input_sites": {
            kind: {"count": len(lines), "first_line": min(lines)}
            for kind, lines in sorted(inputs.items())
        },
        "effect_sites": {kind: sorted(sites) for kind, sites in sorted(effects.items())},
        "unclassified_call_lines": sorted(unresolved),
    }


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
    module_imports = _imports(_body_nodes(tree.body))
    definitions = dict(_functions(tree.body))
    bodies = {name: list(_body_nodes(node.body)) for name, node in definitions.items()}
    bindings = {
        name: {n.arg for n in ast.walk(definitions[name].args) if isinstance(n, ast.arg)}
        | {n.id for n in nodes if isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del))}
        | {n.asname or n.name.partition(".")[0] for n in nodes if isinstance(n, ast.alias)}
        for name, nodes in bodies.items()
    }
    local_imports = {name: _imports(nodes) for name, nodes in bodies.items()}

    def lookup(name, owner):
        while owner:
            if f"{owner}.{name}" in definitions:
                return None
            if name in bindings[owner]:
                return local_imports[owner].get(name)
            owner = owner.rpartition(".")[0]
        if name in definitions:
            return None
        return module_imports.get(name, name if name in {"open", "getattr", "print", "input"} else None)

    def resolve(name, owner):
        while owner:
            nested = f"{owner}.{name}"
            if nested in definitions:
                return nested
            if name in bindings[owner]:
                return None
            owner = owner.rpartition(".")[0]
        return name if name in definitions else None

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
        rattle_calls = {
            node for node in calls if node.args
            and isinstance(getattr(node.args[0], "value", None), str)
            and _qualified(node.func, lambda symbol: lookup(symbol, name)) == "plectis.rattle.decide"
        }
        verified_helper = any(
            _qualified(decorator, lambda symbol: lookup(symbol, name.rpartition(".")[0]))
            == "plectis.rattle.verified"
            for decorator in definitions[name].decorator_list
        )
        reached[name] = {
            "line": definitions[name].lineno,
            "conditional_sites": sum(isinstance(n, (ast.If, ast.IfExp, ast.Assert, ast.match_case)) for n in nodes)
            + sum(len(n.values) - 1 for n in nodes if isinstance(n, ast.BoolOp))
            + sum(len(n.ifs) for n in nodes if isinstance(n, ast.comprehension)),
            "loop_sites": sum(isinstance(n, (ast.For, ast.AsyncFor, ast.While, ast.comprehension)) for n in nodes),
            "exception_sites": sum(isinstance(n, (ast.ExceptHandler, ast.Raise, ast.Assert)) for n in nodes)
            + sum(bool(n.finalbody) for n in nodes if isinstance(n, (ast.Try, ast.TryStar))),
            "rattle_calls": sorted({call.args[0].value for call in rattle_calls}),
            "verified_helper": verified_helper,
            "external_or_dynamic_calls": sum(
                not isinstance(call.func, ast.Name) or resolve(call.func.id, name) is None
                for call in calls if call not in rattle_calls
            ),
            "unresolved_scopes": sum(isinstance(n, (ast.ClassDef, ast.Lambda)) for n in nodes),
            **_observations(
                nodes, calls, lambda symbol: lookup(symbol, name),
                lambda func: isinstance(func, ast.Name) and resolve(func.id, name) is not None,
                rattle_calls,
            ),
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
        for rule in rules:
            if (rule.organ == organ and rule.source == source and rule.details
                    and rule.details.get("group") == "bodies"):
                body = functions.get(rule.details["symbol"])
                if body and body["verified_helper"]:
                    body["rattle_calls"] = sorted(set(body["rattle_calls"]) | {rule.name})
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
