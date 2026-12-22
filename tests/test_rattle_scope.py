from __future__ import annotations

import json
from pathlib import Path
import sys
from textwrap import dedent
from types import SimpleNamespace


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/check"))
from rattle_scope import scope


def _write(root, file, source):
    path = root / file
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(dedent(source), encoding="utf-8")


def _rule(name, symbol, source="src/demo.py", runtime=True):
    return SimpleNamespace(
        organ="demo", name=name, runtime=runtime, source=source, details={"symbol": symbol}
    )


def test_inventory_traverses_callbacks_without_executing_runner(tmp_path):
    _write(tmp_path, "src/microcosm_core/runtime_shell.py", """
        RUNTIME_STEPS: tuple = (
            RuntimeStep(organ_id="demo", runner=_keyword_command_runner(demo.bundle)),
        )
    """)
    _write(tmp_path, "src/demo.py", """
        from plectis.rattle import decide

        raise RuntimeError("the inventory must never import a runner")

        def bundle(items, dynamic):
            def callback(value):
                if value and gate(value):
                    return leaf(value) if value else False
                return False
            for value in items:
                try:
                    if value:
                        dynamic(value)
                except ValueError:
                    raise
                finally:
                    finalize()
            return invoke_external(callback)

        def gate(value):
            return decide("predicate", observe(value))

        def leaf(value):
            return [entry for entry in value if entry]

        def unused():
            return decide("unreached", True)
    """)
    rules = [
        _rule("predicate", "gate"),
        _rule("unreached", "unused"),
        _rule("delegated", "helper", source="src/external.py"),
        _rule("reference_only", "unused", runtime=False),
    ]
    result = scope(tmp_path, {"demo": {"runner": "demo"}}, rules)
    assert json.loads(json.dumps(result)) == result
    model = result["demo"]
    assert model["entry"] == "bundle"
    assert model["entry_issue"] is None
    bodies = model["functions"]
    assert set(bodies) == {"bundle", "bundle.callback", "gate", "leaf"}
    assert {
        "conditional_sites": 1,
        "loop_sites": 1,
        "exception_sites": 3,
        "rattle_calls": [],
        "external_or_dynamic_calls": 3,
        "unresolved_scopes": 0,
    }.items() <= bodies["bundle"].items()
    assert bodies["bundle.callback"]["conditional_sites"] == 3
    assert bodies["leaf"]["conditional_sites"] == bodies["leaf"]["loop_sites"] == 1
    assert bodies["gate"]["rattle_calls"] == ["predicate"]
    assert bodies["gate"]["external_or_dynamic_calls"] == 1
    assert {hook["rule"] for hook in model["unresolved_hooks"]} == {"unreached", "delegated"}
    assert "extraction of Rattle inputs" in model["limits"]


def test_unknown_runner_and_shadowed_function_are_explicit(tmp_path):
    _write(tmp_path, "src/microcosm_core/runtime_shell.py", """
        RUNTIME_STEPS: tuple = (
            RuntimeStep(organ_id="demo", runner=demo.bundle),
            RuntimeStep(organ_id="factory", runner=choose_runner(factory)),
            RuntimeStep(organ_id="missing", runner=missing.run),
        )
    """)
    source = """
        from plectis.rattle import decide

        def bundle(gate, decide):
            def callback():
                return decide("also_not_rattle")
            gate()
            return decide("not_rattle"), callback()

        def gate():
            return True
    """
    _write(tmp_path, "src/demo.py", source)
    _write(tmp_path, "src/factory.py", source)
    result = scope(tmp_path, {name: {"runner": name} for name in ("demo", "factory", "missing")}, [])
    functions = result["demo"]["functions"]
    assert set(functions) == {"bundle", "bundle.callback"}
    assert functions["bundle"]["rattle_calls"] == functions["bundle.callback"]["rattle_calls"] == []
    assert functions["bundle"]["external_or_dynamic_calls"] == 2
    assert functions["bundle.callback"]["external_or_dynamic_calls"] == 1
    assert result["factory"]["entry_issue"] == "runner_entry_unresolved"
    assert result["missing"]["entry_issue"] == "runner_source_missing"


def test_real_registry_uses_the_registered_public_entrypoints():
    registry = json.loads((ROOT / "core/organ_registry.json").read_text())["implemented_organs"]
    inventory = scope(ROOT, {row["organ_id"]: row for row in registry}, [])
    assert len(inventory) == len(registry)
    assert all(row["entry_issue"] is None and row["functions"] for row in inventory.values())
    assert inventory["pattern_binding_contract"]["entry"] == "validate_substrate_bundle"
    assert inventory["pattern_assimilation_step"]["entry"] == "run_assimilation_bundle"
    assert inventory["batch9_macro_engines_capsule"]["entry"] == "run_batch9_bundle"


def test_inventory_locates_input_and_effect_sites_without_running_them(tmp_path):
    _write(tmp_path, "src/microcosm_core/runtime_shell.py", """
        RUNTIME_STEPS: tuple = (RuntimeStep(organ_id="demo", runner=demo.run),)
    """)
    source = dedent("""
        import os as operating_system
        import subprocess as child
        from datetime import datetime as Timestamp
        from plectis.rattle import verified
        from requests import get as fetch
        from sqlite3 import connect as database

        @verified
        def check(payload):
            return payload.get("kind") == "claim" and payload.get("public") is True

        def run(payload, source, target, connection, dynamic, mode):
            import json as encoding
            if not check(payload):
                return
            field = payload["key"]
            item = payload[1]
            text = source.read_text()
            encoding.loads(text)
            target.write_text(text)
            operating_system.replace(source, target)
            target.unlink()
            target.open("r+")
            target.open(mode)
            open(target, **dynamic)
            child.run(field)
            database(item)
            connection.execute("SELECT count(*) FROM sample")
            connection.execute("INSERT INTO sample VALUES (1)")
            connection.execute("PRAGMA application_id")
            connection.execute(dynamic)
            fetch(field)
            Timestamp.now()
            operating_system.environ["OBSERVATION"] = field
            observed = operating_system.environ["OBSERVATION"]
            dynamic(field)
    """)
    _write(tmp_path, "src/demo.py", source)
    functions = scope(tmp_path, {"demo": {"runner": "demo"}}, [])["demo"]["functions"]
    run = functions["run"]
    helper = functions["check"]

    def line(fragment):
        return next(number for number, text in enumerate(source.splitlines(), 1) if fragment in text)

    assert helper["verified_helper"] is True
    assert helper["line"] == line("def check(payload)")
    assert helper["input_sites"]["field_read"] == {"count": 2, "first_line": line("payload.get")}
    assert helper["effect_sites"] == {}
    assert run["verified_helper"] is False
    assert run["input_sites"]["field_read"]["count"] == 1
    assert run["input_sites"]["index_read"]["first_line"] == line("item = payload")
    assert run["input_sites"]["decode"]["first_line"] == line("encoding.loads(text)")
    effects = run["effect_sites"]
    assert effects["module_load"] == [[line("import json as encoding"), "json"]]
    assert effects["file_read"] == [
        [line("source.read_text()"), "read_text"],
        [line('target.open("r+")'), "open"],
    ]
    assert effects["file_write"] == [
        [line("target.write_text(text)"), "write_text"],
        [line('target.open("r+")'), "open"],
    ]
    assert effects["file_open"] == [
        [line("target.open(mode)"), "open"],
        [line("open(target, **dynamic)"), "open"],
    ]
    assert effects["file_rename"] == [[line("operating_system.replace"), "os.replace"]]
    assert effects["file_cleanup"] == [[line("target.unlink()"), "unlink"]]
    assert effects["process"] == [[line("child.run(field)"), "subprocess.run"]]
    assert effects["db_connect"] == [[line("database(item)"), "sqlite3.connect"]]
    assert effects["db_read"] == [[line("SELECT count(*)"), "execute"]]
    assert effects["db_write"] == [[line("INSERT INTO"), "execute"]]
    assert effects["db_execute"] == [[line("PRAGMA application_id"), "execute"]]
    assert effects["transport"] == [[line("fetch(field)"), "requests.get"]]
    assert effects["clock"] == [[line("Timestamp.now()"), "datetime.datetime.now"]]
    assert effects["environment_write"] == [[line("environ[\"OBSERVATION\"] ="), "os.environ"]]
    assert effects["environment_read"] == [[line("observed = operating_system"), "os.environ"]]
    assert run["unclassified_call_lines"] == [line("connection.execute(dynamic)"), line("dynamic(field)")]
