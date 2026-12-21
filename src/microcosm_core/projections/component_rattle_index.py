"""Build the retained Rattle section of the component index.

Maintenance only. This reads the checked Rattle records, the installed rule
inventory and the retained run evidence once, when the index is built. It never
runs a prover, a replay or a Rattle decision. Requests read the result from the
validated snapshot.
"""
from __future__ import annotations

import ast
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import runpy

from microcosm_core.component_programs import public_source
from microcosm_core.component_rattle import (
    COMPONENT_KINDS, KIND_ORDER, MAX_CASES, MAX_CONTRACT_TEXT_BYTES, MAX_DOES, MAX_PYTHON_CASES,
    MAX_QUESTION, PLAIN_WORDS, PLAIN_WORDS_SCHEMA, SCHEMA, SHARED_KINDS, does_ok, question_ok,
    validate_rattle_section,
)
from microcosm_core.projections.component_rattle_checks import (
    TOOLCHAIN, build_checks, value_names,
)

EVIDENCE = "formal/rattle/evidence/"
REPLAY_MODES = {"admitted and traced": "admitted_both_backends",
                "metadata tests only": "metadata_or_build_witness_only"}
GROUP_KIND = {"decisions": "decisions", "behavior": "decisions", "bodies": "predicates",
              "outcomes": "outcomes", "values": "values"}

KINDS = {
    "decisions": ("Decision", "A yes-or-no decision the component makes, proved for every value of its declared "
                  "Boolean and unsigned 32-bit inputs."),
    "predicates": ("Compiled predicate", "The body of a Boolean helper function, compiled to Rattle and proved equal "
                   "to the rule stated from its Python expression."),
    "outcomes": ("Outcome rule", "A yes-or-no stage result such as source admission, cache reuse or final report "
                 "acceptance."),
    "values": ("Computed value", "A number the component computes, proved equal to an exact equation and to further "
               "named postconditions."),
}
SHARED_KIND_TEXT = {
    "decisions": ("Shared decision", "A yes-or-no stage result in the common component harness or the replay "
                  "admission path."),
    "protocol": ("Effect protocol", "The next step of a receipt write, queue update, worker capture, JSON read or "
                 "control-flow check, chosen from observations made in Python."),
    "priority": ("Replay priority", "The first failing check, in a fixed order, that decides a replay result."),
    "projection": ("Input projection", "The mapping from an observed Python field to a Boolean or unsigned 32-bit "
                   "input of a contract."),
    "packing": ("Budget packing", "One step of the ordered budget packing loop."),
    "values": ("Computed value", "A number computed in shared code, proved equal to an exact equation and to "
               "further named postconditions."),
}
# Shared hosts in reading order: label, the rules each holds and the record that
# carries its execution path. Every one of the 53 shared rules has one host.
HOSTS = (
    ("crown", "Component harness", "shared", ("shared:crown", "values:harness")),
    ("replay", "Replay admission", "shared", ("shared:replay", "values:replay")),
    ("priority", "Replay priority", None, ("priority",)),
    ("worker", "Replay worker", "effects", ("effects:worker", "values:worker")),
    ("writes", "Receipt writes", "effects", ("effects:writes", "values:receipt")),
    ("queue", "Queue updates in SQLite", "effects", ("effects:queue", "values:queue")),
    ("json", "JSON reading", "effects", ("effects:json", "values:schema")),
    ("projection", "Input projection", None, ("projection", "values:projection")),
    ("trace", "Control-flow tracing", "effects", ("effects:trace",)),
    ("budget", "Budget packing", None, ("packing",)),
)
PRIORITY = ("replay_state", "replay_report", "replay_producer", "replay_drift")
OPEN = [
    "Every input of a contract is an observation made in Python and trusted as given: field access, exact type "
    "checks, string comparisons, lengths and the conversion of unbounded numbers.",
    "Parsing, loops, numerical work outside the models, callbacks, exceptions and dynamic dispatch run as Python.",
    "Time, process scheduling, filesystem durability and the database implementation lie outside the proofs.",
    "No Python function body has a proof of its own semantics, and no component is proved end to end.",
    "The proofs assume that the Rattle compiler, the checker and the imported logic are sound; the generated "
    "Python and the native machine code are checked by tests.",
    "Four public replays were limited to metadata or existing build-witness tests.",
]
ARITHMETIC = "formal/rattle/arithmetic.rt"
# What scripts/check/rattle_scope.py follows from the entry function
# (_reachable_functions): loads of a name that resolves to a def in the file.
FUNCTIONS_SCOPE = (
    "The entry function and every function, nested functions included, that scripts/check/rattle_scope.py reaches "
    "from it by following function names inside the same Python file, whether the name is called or passed as a "
    "callback; method calls, functions in other modules, class bodies, lambdas, decorators and default arguments "
    "are not followed, and functions outside this inventory can also call contracts.")
SOURCE_REFS = ["formal/rattle/verification.json", "formal/rattle/claims.json", "formal/rattle/behavior.json",
               "formal/rattle/outcomes.json", "formal/rattle/bodies.json", "formal/rattle/values.json",
               "formal/rattle/shared.json", "formal/rattle/effects.json", "formal/rattle/replay_cases.json",
               "src/plectis/rattle/_scope.json", "src/plectis/rattle/_generated.py",
               EVIDENCE + "manifest.json", EVIDENCE + "Rattle-calculations.csv",
               EVIDENCE + "Rattle-rule-exercise.csv", EVIDENCE + "Rattle-replay-modes.csv"]


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _read(root, ref):
    path = root / ref
    if path.is_symlink() or not path.is_file():
        raise ValueError("missing Rattle record: " + ref)
    return path.read_bytes()


def _json(root, ref):
    return json.loads(_read(root, ref).decode("utf-8"))


def _csv(root, ref, digest):
    data = _read(root, ref)
    if _sha(data) != digest:
        raise ValueError("retained Rattle evidence differs from its manifest: " + ref)
    return list(csv.DictReader(io.StringIO(data.decode("utf-8"))))


def _evidence(root):
    manifest = _json(root, EVIDENCE + "manifest.json")
    files = manifest["files"]
    calculations = _csv(root, EVIDENCE + "Rattle-calculations.csv", files["Rattle-calculations.csv"]["sha256"])
    exercise = _csv(root, EVIDENCE + "Rattle-rule-exercise.csv", files["Rattle-rule-exercise.csv"]["sha256"])
    modes = _csv(root, EVIDENCE + "Rattle-replay-modes.csv", files["Rattle-replay-modes.csv"]["sha256"])
    for name, rows in (("Rattle-calculations.csv", calculations), ("Rattle-rule-exercise.csv", exercise),
                       ("Rattle-replay-modes.csv", modes)):
        if len(rows) != files[name]["rows"]:
            raise ValueError("retained Rattle evidence row count differs: " + name)
    replay = {}
    for row in calculations:
        if row["ordinary_replay"] not in {"True", "False"} or row["calculation"] in replay:
            raise ValueError("invalid calculation evidence row")
        replay[row["calculation"]] = row["ordinary_replay"] == "True"
    exercised = {}
    for row in exercise:
        if row["exercise"] not in {"Replay", "Caller test"} or row["rule"] in exercised:
            raise ValueError("invalid rule exercise row")
        exercised[row["rule"]] = (row["component"], row["exercise"] == "Replay")
    mode = {}
    for row in modes:
        if row["replay"] not in REPLAY_MODES or row["component"] in mode:
            raise ValueError("invalid replay mode row")
        mode[row["component"]] = REPLAY_MODES[row["replay"]]
    bindings = [{"ref": EVIDENCE + name, "sha256": item["sha256"], "rows": item["rows"]}
                for name, item in sorted(files.items())]
    return manifest, replay, exercised, mode, bindings


def _proof_ref(decision):
    if decision.details and decision.details.get("proof_source"):
        return decision.details["proof_source"]
    if decision.name in PRIORITY[1:]:
        return "formal/rattle/lifecycle.rt"
    return {"replay_state": "formal/rattle/replay.rt", "packed_total": "formal/rattle/packing.rt",
            "project_json_value": "formal/rattle/projection.rt",
            "project_integer_rank": "formal/rattle/projection.rt"}[decision.name]


def _contract_text(files, ref, code, name):
    source = files[ref]
    block = code.strip("\n")
    if source.count(block) != 1:
        raise ValueError("Rattle rule text is missing or repeated in its source: " + name)
    start = source.index(block)
    line_start = source.count("\n", 0, start) + 1
    line_end = line_start + block.count("\n")
    text = "\n".join(source.splitlines()[line_start - 1:line_end]) + "\n"
    if f"fn {name}(" not in text or len(text.encode("utf-8")) > MAX_CONTRACT_TEXT_BYTES:
        raise ValueError("unbounded Rattle rule text: " + name)
    return {"source": ref, "line_start": line_start, "line_end": line_end, "text": text,
            "source_sha256": _sha(source.encode("utf-8")), "sha256": _sha(text.encode("utf-8"))}


_RT_FUNCTION = re.compile(r"^fn ([a-z][a-z0-9_]*)\(.*?^\}$", re.S | re.M)
_RT_CALL = re.compile(r"\b([a-z][a-z0-9_]*)\(")


def _called(code):
    """Names of the Rattle functions called in the body of one function's text."""
    body = code[code.index("\n{") + 2:]
    return sorted(set(_RT_CALL.findall(body)) - {"if"})


def _helper_texts(files, inventory):
    """Every Rattle function a contract calls, with its exact text, and the names each contract needs.

    A called function is one of the shared functions of arithmetic.rt or another
    contract; the calls of a called function are followed too.
    """
    shared = {match[1]: match[0] for match in _RT_FUNCTION.finditer(files[ARITHMETIC])}
    contracts = {decision.name: decision for decision in inventory}
    if set(shared) & set(contracts):
        raise ValueError("a shared Rattle function has the name of a contract")
    used, needs = {}, {}
    for decision in inventory:
        names, pending = set(), _called(decision.code)
        while pending:
            name = pending.pop()
            if name in names:
                continue
            if name in shared:
                ref, code = ARITHMETIC, shared[name]
            elif name in contracts:
                ref, code = _proof_ref(contracts[name]), contracts[name].code
            else:
                raise ValueError(f"{decision.name} calls a Rattle function with no source text: {name}")
            names.add(name)
            used[name] = {"name": name, **_contract_text(files, ref, code, name)}
            pending.extend(_called(code))
        needs[decision.name] = sorted(names)
    return dict(sorted(used.items())), needs


def _functions(packet, entry):
    """Inventory rows in line order. A count of zero, an empty list and a false flag are left out."""
    rows = []
    for name, item in sorted(packet.items(), key=lambda pair: (pair[1]["line"], pair[0])):
        row = {"name": name, "line": item["line"], "contracts": list(item["rattle_calls"]),
               "verified_helper": item["verified_helper"], "entry": name == entry,
               "loops": item["loop_sites"], "conditionals": item["conditional_sites"],
               "reads": {key: site["count"] for key, site in item["input_sites"].items()},
               "effects": {key: len(sites) for key, sites in item["effect_sites"].items()}}
        rows.append({key: value for key, value in row.items() if value})
    return rows


def _line(parsed, root, decision):
    """Return the line of the rule's call, or the definition line of a compiled helper."""
    details = decision.details or {}
    if "line" in details:
        return details["line"]
    source = details.get("source") or decision.source
    symbol = _symbol(decision)
    if source not in parsed:
        parsed[source] = ast.parse(_read(root, source).decode("utf-8"))
    tree = parsed[source]
    nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == symbol]
    if not nodes:
        return None
    if details.get("group") == "bodies":
        return nodes[0].lineno
    for node in nodes:
        for call in ast.walk(node):
            if (isinstance(call, ast.Call) and isinstance(call.func, ast.Name)
                    and call.func.id in {"decide", "dispatch"} and call.args
                    and isinstance(call.args[0], ast.Constant) and call.args[0].value == decision.name):
                return call.lineno
    return nodes[0].lineno if len(nodes) == 1 else None


def _symbol(decision):
    details = decision.details or {}
    if details.get("symbol"):
        return details["symbol"]
    if decision.name in PRIORITY[1:]:
        return decision.code.splitlines()[0][3:]
    return {"replay_state": "_component_execution_state", "packed_total": "_recipe_projection",
            "project_json_value": "project", "project_integer_rank": "project"}.get(decision.name)


def _claim(decision, packets):
    details = decision.details or {}
    if details.get("claim"):
        return details["claim"], details["outside"]
    return packets[decision.name]


RECORD_FILES = {"decisions": "formal/rattle/claims.json", "behavior": "formal/rattle/behavior.json",
                "outcomes": "formal/rattle/outcomes.json", "shared": "formal/rattle/shared.json",
                "values": "formal/rattle/values.json"}
NO_REPLAY = " None of them comes from a replay run."
PROVED = " The proof run proves the stated answer for every example, and the installed backend is checked against each."


def _cases_origin(decision):
    """Say where a rule's examples come from, as scripts/check/check_rattle.py builds them."""
    group = (decision.details or {}).get("group")
    name = decision.name
    if group in RECORD_FILES:
        return "authored_examples", ("Examples written by hand in " + RECORD_FILES[group] + ". Changing each input "
                "alone must change the answer in at least one pair of examples." + PROVED + NO_REPLAY)
    if group == "effects":
        return "authored_examples", ("Examples written by hand in formal/rattle/effects.json, with distinct inputs "
                                     "and more than one answer." + PROVED + NO_REPLAY)
    if group == "bodies":
        return "projected_python_examples", ("The Rattle inputs obtained by passing each of the "
                "Python examples listed for this contract through the input projection; examples that give the same inputs appear once." + PROVED + NO_REPLAY)
    if name == "replay_state":
        return "authored_examples", ("Examples written by hand in formal/rattle/replay_cases.json. Each must follow "
                "the fixed order and all ten results must appear." + PROVED + NO_REPLAY)
    if name in PRIORITY[1:]:
        count = len(decision.args)
        return "exhaustive", (f"Every combination of the {count} Boolean inputs ({2 ** count} rows), generated by "
                "scripts/check/check_rattle.py with the answer set to the position of the first true input."
                + PROVED.replace("example", "row"))
    if name == "packed_total":
        return "checker_examples", ("Four examples written into scripts/check/check_rattle.py." + PROVED + NO_REPLAY)
    if name == "project_json_value":
        return "checker_examples", ("Examples generated in scripts/check/check_rattle.py: each type family with and "
                "without content, four boundary rows and two absent fields." + PROVED + NO_REPLAY)
    if name == "project_integer_rank":
        return "checker_examples", ("Examples generated in scripts/check/check_rattle.py for six chosen magnitudes, "
                "negative and nonnegative, with each answer computed from the rule's formula." + PROVED + NO_REPLAY)
    raise ValueError("no recorded origin for the examples of " + name)


def _python_cases_note(record_cases):
    fixtures = sum(type(row) is dict for row in record_cases)
    note = ("Python argument values written by hand in formal/rattle/bodies.json. Each is checked by calling the "
            "original Python function, which must return the stated answer.")
    if fixtures:
        lead = "One of them takes" if fixtures == 1 else f"{fixtures} of them take"
        note += f" {lead} a field from a named negative fixture under fixtures/first_wave in place of a literal value."
    return note + NO_REPLAY


def _python_case(organ, record, case):
    """One Python example as served.

    A literal example in formal/rattle/bodies.json is served as it is written.
    An example taken from a named negative fixture is served as a reference to
    that fixture, with the argument as Python source text: such a fixture
    deliberately sets an authority field to true, and the public index never
    carries that field as a JSON value outside the fixture itself.
    """
    if type(record) is list:
        if record != case:
            raise ValueError("resolved Python example differs from its record")
        return {"arguments": list(case[:-1]), "result": case[-1]}
    field = record["field"]
    if case[:-1] != [{field: case[0][field]}] or case[-1] is not record["expected"]:
        raise ValueError("resolved fixture example differs from its reference")
    return {"arguments": [repr(argument) for argument in case[:-1]], "result": case[-1],
            "fixture": {"name": record["negative_fixture"],
                        "source": f"fixtures/first_wave/{organ}/input/{record['negative_fixture']}.json",
                        "select": list(record["select"]), "field": field, "value_python": repr(case[0][field])}}


def _cases(decision, result):
    """Stored as the records store them, ``[arguments..., result]``; the read view names the two parts."""
    return [list(case) for case in decision.cases[:MAX_CASES]]


def build_rattle_section(root, inventory=None):
    """Return the validated Rattle section. ``inventory`` lets tests pass decisions."""
    root = Path(root).resolve()
    if inventory is None:
        inventory = runpy.run_path(str(root / "scripts/check/check_rattle.py"))["inventory"](root)
    import sys
    sys.path.insert(0, str(root / "src"))
    from plectis.rattle import behavior, coverage
    scope, rules_by_component = behavior(), coverage()
    verification = _json(root, "formal/rattle/verification.json")
    manifest, calc_replay, exercised, replay_mode, evidence = _evidence(root)
    registry = [row["organ_id"] for row in _json(root, "core/organ_registry.json")["implemented_organs"]]
    by_name = {decision.name: decision for decision in inventory}
    if len(by_name) != len(inventory):
        raise ValueError("duplicate Rattle rule name")
    proof_refs = sorted({ARITHMETIC, *(_proof_ref(decision) for decision in inventory)})
    files = {ref: _read(root, ref).decode("utf-8") for ref in proof_refs}
    for ref, text in files.items():
        expected = verification["sources_sha256"].get(ref)
        if expected is not None and expected != _sha(text.encode("utf-8")):
            raise ValueError("Rattle source differs from the verification record: " + ref)
    helpers, helper_needs = _helper_texts(files, inventory)
    claims = _claims_without_details(root)
    bodies = _json(root, "formal/rattle/bodies.json")
    parsed = {}
    calculations = {row["calculation"]: row for row in _calc_rows(root, manifest)}
    # Each note is shared by many rules; the section stores it once and every
    # rule detail names it by position (the read view puts the text back).
    case_notes = []

    def note_ref(note):
        if note not in case_notes:
            case_notes.append(note)
        return case_notes.index(note)

    def rule(decision, kind):
        details = decision.details or {}
        claim, outside = _claim(decision, claims)
        result_type = details.get("result", "bool" if decision.code.split("->", 1)[1].strip().startswith("bool") else "u32")
        row = {"name": decision.name, "kind": kind, "symbol": _symbol(decision),
               "source": details.get("source") or decision.source, "line": _line(parsed, root, decision),
               "inputs": dict(decision.args), "input_order": list(decision.args), "result": result_type, "claim": claim, "outside": outside,
               "proof_source": _proof_ref(decision), "examples": len(decision.cases),
               "in_ordinary_replay": None}
        if not decision.organ and row["symbol"]:
            if row["source"] not in parsed:
                parsed[row["source"]] = ast.parse(_read(root, row["source"]).decode("utf-8"))
            names = value_names(parsed[row["source"]], decision.name, row["symbol"], list(decision.args.items()),
                                result_type)
            if names:
                row["value_names"] = names
        if kind == "predicates":
            row["expression"] = details["expression"]
            row["parameters"] = list(details["parameters"])
        if details.get("group") == "values":
            row.update(postconditions=list(details["postconditions"]),
                       shared_implementation=details.get("calculation"),
                       arguments=list(details["arguments"]))
            row["in_ordinary_replay"] = calc_replay[decision.name]
            evidence_row = calculations[decision.name]
            if evidence_row["postconditions"].split() != row["postconditions"] or (
                    (evidence_row["shared_implementation"] or None) != row["shared_implementation"]):
                raise ValueError("calculation evidence disagrees with the checked record: " + decision.name)
        if decision.name in exercised:
            component, replayed = exercised[decision.name]
            if decision.organ != component or (row["in_ordinary_replay"] not in (None, replayed)):
                raise ValueError("rule exercise evidence disagrees: " + decision.name)
            row["in_ordinary_replay"] = replayed
        origin, note = _cases_origin(decision)
        detail = {"contract_text": _contract_text(files, row["proof_source"], decision.code, decision.name),
                  "cases": _cases(decision, result_type), "case_count": len(decision.cases),
                  "cases_origin": origin, "cases_note_ref": note_ref(note)}
        if helper_needs[decision.name]:
            detail["helper_refs"] = helper_needs[decision.name]
        if decision.plan is not None:
            columns, literals = decision.plan
            detail["input_plan"] = {"columns": [list(column) for column in columns], "literals": dict(literals)}
        if decision.raw is not None:
            record_cases = bodies[decision.organ][details["symbol"]]["cases"]
            if len(record_cases) != len(decision.raw):
                raise ValueError("Python examples differ from their record: " + decision.name)
            detail["python_cases"] = [_python_case(decision.organ, record, case) for record, case in
                                      zip(record_cases[:MAX_PYTHON_CASES], decision.raw[:MAX_PYTHON_CASES])]
            detail["python_case_count"] = len(decision.raw)
            detail["python_cases_note_ref"] = note_ref(_python_cases_note(record_cases))
        return row, detail

    components, details = {}, {}
    for organ in registry:
        packet = scope["components"][organ]
        rows = rules_by_component[organ]
        ordered = sorted(rows, key=lambda item: KIND_ORDER.index(GROUP_KIND[item["group"]]))
        component_rules = []
        for item in ordered:
            decision = by_name[item["name"]]
            if decision.organ != organ:
                raise ValueError("Rattle rule owner differs: " + item["name"])
            row, detail = rule(decision, GROUP_KIND[item["group"]])
            component_rules.append(row)
            details[row["name"]] = {**detail, "owner": {"type": "component", "id": organ}}
        functions = packet["functions"]
        by_kind = {kind: sum(row["kind"] == kind for row in component_rules) for kind in COMPONENT_KINDS}
        components[organ] = {
            "contracts": len(component_rules), "by_kind": by_kind,
            "postconditions": sum(len(row.get("postconditions", [])) for row in component_rules),
            "function_bodies": len(functions),
            "bodies_with_contract": sum(bool(row["rattle_calls"]) for row in functions.values()),
            "verified_helpers": sum(bool(row["verified_helper"]) for row in functions.values()),
            "replay": replay_mode[organ], "proved_end_to_end": packet["whole_component_proved"],
            "entry": packet["entry"], "runner": packet["runner"], "flow": list(packet["flow"]),
            "open": list(packet["open"]), "rules": component_rules,
            "functions": _functions(functions, packet["entry"])}

    shared_owner = {}
    for decision in inventory:
        if decision.organ:
            continue
        details_ = decision.details or {}
        if decision.name in PRIORITY:
            key, kind = "priority", "priority"
        elif decision.name == "packed_total":
            key, kind = "packing", "packing"
        elif decision.name in {"project_json_value", "project_integer_rank"}:
            key, kind = "projection", "projection"
        elif details_.get("group") == "values":
            key, kind = "values:" + details_["scope"], "values"
        elif details_.get("group") == "effects":
            key, kind = "effects:" + details_["scope"], "protocol"
        else:
            key, kind = "shared:" + details_["scope"], "decisions"
        shared_owner.setdefault(key, []).append((decision, kind))
    records = {"shared": _json(root, "formal/rattle/shared.json"), "effects": _json(root, "formal/rattle/effects.json")}
    shared = []
    used = set()
    for host_id, label, record, keys in HOSTS:
        host_rules = []
        for key in keys:
            used.add(key)
            for decision, kind in shared_owner.get(key, []):
                row, detail = rule(decision, kind)
                host_rules.append(row)
                details[row["name"]] = {**detail, "owner": {"type": "shared", "id": host_id}}
        packet = records[record][host_id] if record else {"flow": [], "open": []}
        shared.append({"host_id": host_id, "label": label, "contracts": len(host_rules),
                       "values": sum(row["kind"] == "values" for row in host_rules),
                       "by_kind": {kind: sum(row["kind"] == kind for row in host_rules) for kind in SHARED_KINDS
                                   if any(row["kind"] == kind for row in host_rules)},
                       "sources": sorted({row["source"] for row in host_rules}),
                       "flow": list(packet["flow"]), "open": list(packet["open"]),
                       "rule_names": [row["name"] for row in host_rules], "rules": host_rules})
    if set(shared_owner) != used:
        raise ValueError("shared Rattle rules without a host: " + ", ".join(sorted(set(shared_owner) - used)))

    results = verification["results"]
    toolchain = _read(root, TOOLCHAIN)
    checks = build_checks(toolchain.decode("utf-8"), _sha(toolchain), verification, manifest,
                          {decision.name: decision.code for decision in inventory},
                          {name: helper["text"] for name, helper in helpers.items()}, proof_refs, exercised)
    all_rules = [row for item in components.values() for row in item["rules"]] + [
        row for host in shared for row in host["rules"]]
    from microcosm_core.projections.component_workflow_cores import core_ids
    words = plain_words(root, [row["name"] for row in all_rules], components,
                        [*(path.parent.name for path in (root / "formal/components").glob("*/metadata.json")), *core_ids()])
    for row in all_rules:
        row["question"] = words["contracts"][row["name"]]
    for organ, item in components.items():
        item["does"] = words["components"][organ]
    kind_counts = {kind: sum(item["by_kind"][kind] for item in components.values()) for kind in COMPONENT_KINDS}
    section = {
        "schema": verification["schema"], "status": verification["status"],
        "section_schema": SCHEMA,
        "totals": {
            "components": len(components), "contracts": len(all_rules),
            "component_contracts": sum(item["contracts"] for item in components.values()),
            "shared_contracts": sum(host["contracts"] for host in shared),
            "values": sum(row["kind"] == "values" for row in all_rules),
            "value_postconditions": sum(len(row.get("postconditions", [])) for row in all_rules),
            "arithmetic_helpers": len(verification["arithmetic_helpers"]),
            "function_bodies": sum(item["function_bodies"] for item in components.values()),
            "bodies_with_contract": sum(item["bodies_with_contract"] for item in components.values()),
            "verified_helpers": sum(item["verified_helpers"] for item in components.values()),
            "components_proved_end_to_end": sum(bool(item["proved_end_to_end"]) for item in components.values()),
            "examples": sum(row["examples"] for row in all_rules),
            "tests_per_backend": manifest["report_facts"]["tests_per_backend"],
            "replays_admitted": sum(item["replay"] == "admitted_both_backends" for item in components.values()),
            "replays_total": len(components)},
        "kinds": [{"id": kind, "label": KINDS[kind][0], "description": KINDS[kind][1], "count": kind_counts[kind]}
                  for kind in COMPONENT_KINDS],
        "shared_kinds": [{"id": kind, "label": SHARED_KIND_TEXT[kind][0], "description": SHARED_KIND_TEXT[kind][1],
                          "count": sum(row["kind"] == kind for host in shared for row in host["rules"])}
                         for kind in SHARED_KINDS],
        "proof_domain": "Every value of the declared Boolean and unsigned 32-bit inputs, at Rattle's intermediate "
                        "representation (MIR). The observations come from Python.",
        "authority_ceiling": verification["authority_ceiling"], "anti_claim": verification["anti_claim"],
        "open": list(OPEN),
        "replay_limited": sorted(organ for organ, item in components.items()
                                 if item["replay"] != "admitted_both_backends"),
        "shared": shared,
        "hashes": {"scope_sha256": verification["scope_sha256"], "predicate_sha256": verification["predicate_sha256"],
                   "linux_theorem": results["linux_theorem"], "macos_theorem": results["macos_theorem"],
                   "library_theorem": results["library_theorem"]},
        "source_refs": list(SOURCE_REFS),
        "evidence": {"basis": manifest["basis"], "origin": dict(manifest["origin"]), "files": evidence},
        "components": components,
        "rule_details": dict(sorted(details.items())),
        "case_notes": case_notes,
        "helpers": helpers,
        "functions_scope": FUNCTIONS_SCOPE,
        "checks": checks,
        "program_files": _program_files(root, all_rules),
        "computations": words["computations"],
        "source_sha256": {ref: _sha(_read(root, ref)) for ref in sorted(
            {*SOURCE_REFS, *proof_refs, TOOLCHAIN, PLAIN_WORDS})},
    }
    validate_rattle_section(section, registry)
    return section


def plain_words(root, contracts, components, computations):
    """Read the reader questions and sentences; each contract, component and computation must have exactly one."""
    def unique(pairs):
        if len(dict(pairs)) != len(pairs):
            raise ValueError("duplicate name in " + PLAIN_WORDS)
        return dict(pairs)

    words = json.loads(_read(root, PLAIN_WORDS).decode("utf-8"), object_pairs_hook=unique)
    if set(words) != {"schema_version", "contracts", "components", "computations"} or words["schema_version"] != PLAIN_WORDS_SCHEMA:
        raise ValueError("unsupported fields or schema_version in " + PLAIN_WORDS)
    question = f"one line of at most {MAX_QUESTION} characters that ends in '?', with no straight quotation mark"
    for key, expected, accepted, rule in (
            ("contracts", contracts, question_ok, question), ("computations", computations, question_ok, question),
            ("components", components, does_ok, f"one line of at most {MAX_DOES} characters, with no straight quotation mark")):
        for problem, names in (("missing", set(expected) - set(words[key])), ("unknown", set(words[key]) - set(expected)),
                               ("not " + rule, {name for name, text in words[key].items() if not accepted(text)})):
            if names:
                raise ValueError(f"{PLAIN_WORDS}: {key} {problem}: " + ", ".join(sorted(names)[:10]))
    return words


def _program_files(root, rules):
    """Record the SHA-256 and the number of lines of every source file the explorer draws.

    These are the files named by the contracts, by the twelve proved component
    computations and by the first caller of each workflow computation.
    """
    from microcosm_core.projections.component_workflow_cores import _CORES
    paths = {row["source"] for row in rules} | {core[-1][0].partition("#")[0] for core in _CORES.values()}
    for path in sorted((root / "formal/components").glob("*/metadata.json")):
        contract = json.loads(path.read_text(encoding="utf-8"))["contract"]
        paths |= {binding["runtime_refs"][0].partition("#")[0] for binding in contract["component_bindings"]}
    result = {}
    for ref in sorted(paths):
        data = _read(root, ref)
        text = data.decode("utf-8")
        if not public_source(text):
            raise ValueError("source text holds a credential or a home directory path: " + ref)
        result[ref] = {"sha256": _sha(data), "lines": len(text.splitlines())}
    return result


def _calc_rows(root, manifest):
    return _csv(root, EVIDENCE + "Rattle-calculations.csv", manifest["files"]["Rattle-calculations.csv"]["sha256"])


def _claims_without_details(root):
    """Claims for the seven shared rules whose checker records carry no text.

    Each restates the rule's own Rattle contract; the validator binds the
    contract text by hash, so a reader can compare the two.
    """
    return {
        "replay_state": ("Classify replay evidence by the first condition that holds, in this order: an accepted "
                         "pass, a changed source, a changed input, a changed receipt, a missing input, an "
                         "unavailable tool, a missing native witness, a rejected admission and a runner error. "
                         "With none of them the result is 9.",
                         "The evidence is normalised and each condition observed in Python. The proof covers "
                         "the precedence order."),
        "replay_report": ("Return the position of the first report condition that holds, in the order missing, "
                          "nonpass, inconsistent, missing_lab and missing_lake, or 5 when none holds.",
                          "The report is read and each condition observed in Python."),
        "replay_producer": ("Return the position of the first producer condition that holds, in the order missing, "
                            "duplicate, runner_id, receipt_id, status_differs, payload_differs and verdict_differs, "
                            "or 7 when none holds.",
                            "The producer rows are read and each field compared in Python."),
        "replay_drift": ("Return the position of the first difference that holds, in the order source, receipt and "
                         "input, or 3 when none holds.",
                         "The digests are computed and compared in Python."),
        "packed_total": ("One packing step adds an item to the running total exactly when the sum fits the budget "
                         "and otherwise leaves the total unchanged. An over-budget total stays unchanged and an "
                         "in-budget total stays in budget.",
                         "Section sizes are measured and the ordered packing loop runs in Python."),
        "project_json_value": ("Map an observed field to the single code read by a compiled predicate. A missing field "
                               "or an unknown type family gives zero, an empty value keeps its family code, a "
                               "nonempty value takes a separate code for its family, and a nonempty family 4 value "
                               "keeps its literal spelling rank from 12 upwards.",
                               "The key, the exact built-in type, the extent and membership among the expression's "
                               "string literals are observed in Python. Unsupported inputs take the original Python "
                               "expression."),
        "project_integer_rank": ("Zero represents every negative integer. A nonnegative magnitude below 2^32 - 2 maps "
                                 "to itself plus one, and larger magnitudes share the final rank 4294967295, above "
                                 "every permitted comparison literal.",
                                 "The sign and a magnitude capped to fit an unsigned 32-bit word come from Python."),
    }
