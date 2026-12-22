"""Check the served source files against the checkout, the index and the refusal rules."""
import ast
import base64
import copy
import hashlib
import json
from pathlib import Path

import pytest

from microcosm_core import component_programs
from microcosm_core.component_api_contract import openapi_document
from microcosm_core.component_http import ComponentApplication, load_snapshot

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "receipts/code_lens/code_lens_join_index_v0.json"


@pytest.fixture(scope="module")
def index():
    return json.loads(INDEX.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def snapshot():
    return load_snapshot(source_root=component_programs.CODE_ROOT)


@pytest.fixture(scope="module")
def outline(snapshot):
    return snapshot.programs.outline()


def call(snapshot, path, query="", **environ):
    result = []
    body = b"".join(ComponentApplication(snapshot)(
        {"REQUEST_METHOD": "GET", "PATH_INFO": "/api/v1" + path, "QUERY_STRING": query, **environ},
        lambda status, headers: result.append((int(status[:3]), dict(headers)))))
    return *result[0], body


def validate(name, value):
    jsonschema = pytest.importorskip("jsonschema")
    schemas = openapi_document()["components"]["schemas"]
    jsonschema.Draft202012Validator({"$ref": "#/components/schemas/" + name, "components": {"schemas": schemas}}).validate(value)


def test_outline_records_each_file_once_and_every_contract_call(snapshot, outline, index):
    status, headers, body = call(snapshot, "/programs")
    assert status == 200 and headers["ETag"] and json.loads(body)["data"] == outline
    validate("ProgramsResponse", json.loads(body))
    files = outline["files"]
    paths = [row["path"] for row in files]
    assert len(files) == len(set(paths)) == 108 and all(row["reason"] is None for row in files)
    uses = [(paths[file], line, name) for item in [*outline["programs"], outline["shared"]]
            for file, line, name in item["uses"]]
    assert len(uses) == 877 and len(outline["shared"]["uses"]) == 53
    assert {name for *_, name in uses} == set(index["rattle"]["rule_details"])
    for item in [*outline["programs"], outline["shared"]]:
        assert {file for file, *_ in item["uses"] + item["computations"]} <= set(item["files"])
    runners = {row["organ_id"]: row["runner_source_ref"] for row in index["nodes"]["organ"]}
    assert all(paths[item["files"][0]] == runners[item["component_id"]] for item in outline["programs"])
    # Two files belong to a component and to the shared code.
    owned = {file for item in outline["programs"] for file in item["files"]}
    assert sorted(paths[file] for file in owned & set(outline["shared"]["files"])) == [
        "src/microcosm_core/engine_room/metabolism_runtime.py",
        "src/microcosm_core/organs/provider_context_recipe_budget_policy.py"]


def test_call_lines_are_the_only_calls_in_the_served_files(outline):
    """Each decide or dispatch call that names a contract is on its recorded line, and there is no other."""
    kinds, recorded = {}, {}
    for item in [*outline["programs"], outline["shared"]]:
        for file, line, name in item["uses"]:
            recorded[name] = (outline["files"][file]["path"], line)
    found = {}
    for row in outline["files"]:
        for node in ast.walk(ast.parse((ROOT / row["path"]).read_text(encoding="utf-8"))):
            if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in ("decide", "dispatch")
                    and node.args and isinstance(node.args[0], ast.Constant) and node.args[0].value in recorded):
                found.setdefault(node.args[0].value, []).append((row["path"], node.lineno))
            elif isinstance(node, ast.FunctionDef):
                kinds[row["path"], node.lineno] = node.name
    assert len(found) == 627 and all(found[name] == [recorded[name]] for name in found)
    # The other 250 contracts are compiled from the helper whose def line is recorded.
    assert all(recorded[name] in kinds for name in set(recorded) - set(found)) and len(recorded) - len(found) == 250


def test_use_lines_equal_the_published_rule_lines(outline, index):
    """A use has the file and line of the contract's record, and the call that begins there quotes the name."""
    paths = [row["path"] for row in outline["files"]]
    uses = {name: (paths[file], line) for item in [*outline["programs"], outline["shared"]]
            for file, line, name in item["uses"]}
    section = index["rattle"]
    details = {row["name"]: row for item in [*section["components"].values(), *section["shared"]] for row in item["rules"]}
    assert uses == {name: (row["source"], row["line"]) for name, row in details.items()}
    assert len(uses) == len(set(uses.values())) == 877
    trees = {path: ast.parse((ROOT / path).read_text(encoding="utf-8")) for path in paths}
    calls = {}
    for path, tree in trees.items():
        for node in ast.walk(tree):
            if isinstance(node, ast.Call):
                calls.setdefault((path, node.lineno), []).append(node)
    for name, row in details.items():
        if row["kind"] == "predicates":
            assert any(isinstance(node, ast.FunctionDef) and node.lineno == row["line"]
                       and any(isinstance(item, ast.Name) and item.id == "verified" for item in node.decorator_list)
                       for node in ast.walk(trees[row["source"]])), name
        else:
            assert any(isinstance(item, ast.Constant) and item.value == name
                       for node in calls[uses[name]] for item in node.args), name


def test_computations_name_the_definition_line(outline):
    rows = [(outline["files"][file]["path"], line, proof) for item in [*outline["programs"], outline["shared"]]
            for file, line, proof in item["computations"]]
    assert len(rows) == 16 and len({proof for *_, proof in rows}) == 16
    for path, line, proof in rows:
        assert (ROOT / path).read_text(encoding="utf-8").splitlines()[line - 1].lstrip().startswith("def "), proof


def test_shape_gives_columns_and_marks_comment_and_docstring_lines(outline):
    text = '"""Doc.\n\nmore\n"""\nx = 1  # note\n    \n# only\ndef f():\n    """One."""\n    return """a\n  b"""\n' + "y" * 200 + "\n"
    packed = base64.b64decode(component_programs.shape(text))
    pairs = list(zip(packed[::2], packed[1::2], strict=True))
    assert pairs == [(0, 7 + 128), (0, 0), (0, 4 + 128), (0, 3 + 128), (0, 13), (0, 0), (0, 6 + 128), (0, 8),
                     (4, 14 + 128), (4, 15), (2, 6), (0, 119)]
    for row in outline["files"]:
        assert len(base64.b64decode(row["shape"])) == 2 * row["lines"]


def test_source_is_the_exact_file_with_every_definition(snapshot, outline, index):
    inventoried = 0
    for row in outline["files"]:
        status, _, body = call(snapshot, "/programs/source/" + row["module"])
        data = json.loads(body)["data"]
        assert status == 200 and data["text"].encode() == (ROOT / row["path"]).read_bytes()
        assert hashlib.sha256(data["text"].encode()).hexdigest() == data["sha256"] == row["sha256"]
        assert component_programs.public_source(data["text"])
        lines = data["text"].splitlines()
        assert len(lines) == data["lines"]
        for start, end, name, listed in data["functions"]:
            assert f"def {name}" in lines[start - 1] and start <= end <= len(lines)
            inventoried += listed
    assert inventoried == index["rattle"]["totals"]["function_bodies"]
    validate("ProgramSourceResponse", json.loads(body))


def test_unknown_malformed_and_unlisted_files_are_refused(snapshot):
    assert call(snapshot, "/programs/source/microcosm_core.cli")[0] == 404
    for name in ("Bad-Name", "..", "a/b", "a..b", "a" * 161, "", "plectis.rattle."):
        assert call(snapshot, "/programs/source/" + name)[0] == 400, name
    assert call(snapshot, "/programs", "x=1")[0] == call(snapshot, "/programs/source/microcosm_core.receipts", "x=1")[0] == 400


@pytest.fixture
def small_root(tmp_path, index):
    for path in [*index["rattle"]["program_files"], component_programs.GENERATED]:
        target = tmp_path / path.removeprefix("src/")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((ROOT / path).read_bytes())
    return tmp_path


def test_a_changed_missing_or_linked_file_is_never_served(small_root, index):
    changed, missing, linked = (small_root / path for path in (
        "microcosm_core/receipts.py", "microcosm_core/schemas.py", "plectis/rattle/trace.py"))
    changed.write_bytes(changed.read_bytes() + b"\n")
    missing.unlink()
    linked.unlink()
    linked.symlink_to(ROOT / "src/plectis/rattle/trace.py")
    with (small_root / "plectis/rattle/_generated.py").open("a") as stream:
        stream.write("\n")
    sources = component_programs.load_sources(index, small_root)
    programs = component_programs.Programs(index, sources)
    for module, reason in (("microcosm_core.receipts", "sha256_differs"), ("microcosm_core.schemas", "missing"),
                           ("plectis.rattle.trace", "missing")):
        row = programs.source(module)
        assert (row["availability"], row["reason"], row["text"], row["functions"]) == ("unavailable", reason, None, [])
        validate("ProgramSource", row)
    unavailable = {row["path"]: row for row in programs.outline()["files"] if row["reason"]}
    assert len(unavailable) == 3 and all(row["shape"] is None and row["lines"] > 0 for row in unavailable.values())
    generated = programs.generated("benchmark_citations_ok")
    assert generated["reason"] == "sha256_differs" and generated["text"] is None


def test_credentials_and_home_paths_are_refused(small_root, index):
    index = copy.deepcopy(index)
    path = "src/microcosm_core/schemas.py"
    for addition in ("/Users/" + "alice/notes.txt", "/home/" + "alice/", "sk-" + "a" * 32, "ghp_" + "a" * 36):
        assert not component_programs.public_source("x = '" + addition + "'\n")
        text = (ROOT / path).read_text(encoding="utf-8") + f"# {addition}\n"
        (small_root / path.removeprefix("src/")).write_text(text, encoding="utf-8")
        index["rattle"]["program_files"][path]["sha256"] = hashlib.sha256(text.encode()).hexdigest()
        assert component_programs.load_sources(index, small_root)[path] == (None, "text_not_public")
    # Markers that the components' own scanners search for name no person.
    assert component_programs.public_source('MARKERS = ("/Users/", "/home/")\nA = "/Users/example/file"\n')


def test_generated_python_is_the_function_the_portable_implementation_runs(snapshot):
    source = (ROOT / component_programs.GENERATED).read_text(encoding="utf-8")
    lines = source.splitlines(keepends=True)
    definitions = {node.name: node for node in ast.parse(source).body if isinstance(node, ast.FunctionDef)}
    for name, encoded in snapshot.rattle_rules.items():
        row = json.loads(encoded)["generated_python"]
        node = definitions[name]
        assert (row["line_start"], row["line_end"]) == (node.lineno, node.end_lineno)
        assert row["text"] == "".join(lines[node.lineno - 1:node.end_lineno])
        assert hashlib.sha256(row["text"].encode()).hexdigest() == row["sha256"]
        assert row["source_sha256"] == hashlib.sha256(source.encode()).hexdigest()


def test_without_a_source_root_the_records_stay_and_no_text_is_read(outline):
    snapshot = load_snapshot()
    bare = snapshot.programs.outline()
    assert {row["reason"] for row in bare["files"]} == {"not_loaded"}
    assert [row["sha256"] for row in bare["files"]] == [row["sha256"] for row in outline["files"]]
    assert [item["uses"] for item in bare["programs"]] == [item["uses"] for item in outline["programs"]]
    detail = json.loads(snapshot.components["navigation_fitness_benchmark"])["source_files"]
    assert [row["module"] for row in detail] == ["microcosm_core.organs.navigation_fitness_benchmark",
                                                "microcosm_core.engine_room.navigation_fitness_benchmark"]


@pytest.mark.parametrize("attack", ["missing", "extra", "hash", "lines", "fields", "runner"])
def test_a_changed_file_record_fails_closed(index, attack):
    index = copy.deepcopy(index)
    files = index["rattle"]["program_files"]
    path = "src/microcosm_core/receipts.py"
    if attack == "missing":
        del files[path]
    elif attack == "extra":
        files["src/microcosm_core/cli.py"] = dict(files[path])
    elif attack == "hash":
        files[path]["sha256"] = "0" * 63
    elif attack == "lines":
        files[path]["lines"] = 3
    elif attack == "fields":
        files[path]["text"] = "x"
    else:
        files[index["nodes"]["organ"][0]["runner_source_ref"]]["sha256"] = "0" * 64
    with pytest.raises(ValueError, match="program files"):
        component_programs.validate_program_files(index)
    del index["rattle"]["program_files"]
    component_programs.validate_program_files(index)


def test_whole_dafny_files_are_served_on_the_detail_routes_only(snapshot, index):
    expected = {"/proofs/" + row["proof_id"]: 1 for row in index["nodes"]["proof"]}
    expected |= {"/cores/" + row["core_id"]: len(row["specification_refs"]) for row in index["explorer"]["cores"]}
    assert len(expected) == 16 and expected["/cores/compatibility"] == 2 and sum(expected.values()) == 17
    for path, count in expected.items():
        status, _, body = call(snapshot, path)
        payload = json.loads(body)
        data = payload["data"]["proof"] if path.startswith("/proofs/") else payload["data"]
        assert status == 200 and len(data["source_files"]) == count
        validate("ProofResponse" if path.startswith("/proofs/") else "CoreResponse", payload)
        texts = {row["ref"]: row for row in data["source_files"]}
        for ref, row in texts.items():
            assert row["availability"] == "available" and row["reason"] is None
            assert row["text"].encode() == (ROOT / ref).read_bytes()
            assert hashlib.sha256(row["text"].encode()).hexdigest() == row["sha256"]
            assert row["lines"] == len(row["text"].splitlines())
        for excerpt in data["excerpts"]:
            lines = texts[excerpt["ref"].split("#")[0]]["text"].splitlines(keepends=True)
            assert "".join(lines[excerpt["line_start"] - 1:excerpt["line_end"]]) == excerpt["text"]
        # Every line changed in an altered copy lies inside an excerpt.
        for control in data["negative_controls"]:
            source = control.get("changed_from_ref") or data["source_files"][0]["ref"]
            spans = [(row["line_start"], row["line_end"]) for row in data["excerpts"] if row["ref"].split("#")[0] == source]
            for change in control["changed_lines"]:
                if change["original"] is not None and not change["original"].startswith("include "):
                    assert any(start <= change["line"] <= end for start, end in spans), (path, change)
    for path, query in (("/overview", ""), ("/overview", "view=map"), ("/proofs", ""), ("/cores", "")):
        assert b'"availability":"available","lines"' not in call(snapshot, path, query)[2]


def test_a_changed_dafny_file_is_never_served(tmp_path, index):
    files, _ = component_programs.proof_files(index)
    ref, digest = files["proof::dafny::mcp_authority"][0]
    target = tmp_path / ref
    target.parent.mkdir(parents=True)
    target.write_bytes((ROOT / ref).read_bytes() + b"\n")
    assert component_programs.load_proof_sources([(ref, digest)], tmp_path)[0]["reason"] == "sha256_differs"
    target.unlink()
    for root, reason in ((tmp_path, "missing"), (None, "not_loaded")):
        row = component_programs.load_proof_sources([(ref, digest)], root)[0]
        assert row == {"ref": ref, "sha256": digest, "lines": None, "availability": "unavailable",
                       "reason": reason, "text": None}
    with pytest.raises(ValueError):
        component_programs.load_proof_sources([("formal/../secrets.dfy", digest)], tmp_path)
