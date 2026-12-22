"""Validated read views of the retained Rattle section of the component index.

The section is produced when the index is built
(``microcosm_core.projections.component_rattle_index``). This module performs
no file reads, imports no checker and runs no Rattle decision. It checks that
the retained records agree with each other and with the counts the proof record
states, then projects bounded views for the HTTP API.
"""
from __future__ import annotations

import copy
import hashlib
import re

SCHEMA = "plectis_component_rattle_v1"
COMPONENT_KINDS = ("decisions", "predicates", "outcomes", "values")
KIND_ORDER = COMPONENT_KINDS
SHARED_KINDS = ("decisions", "protocol", "priority", "projection", "packing", "values")
MAX_CONTRACT_TEXT_BYTES = 8 * 1024
MAX_CASES = 64
MAX_TEXT_CASES = 12
MAX_TEXTS_BYTES = 1_000_000
# One question per contract and per Dafny computation and one sentence per component, written for readers.
PLAIN_WORDS = "core/plain_words.json"
PLAIN_WORDS_SCHEMA = "plectis_plain_words_v1"
MAX_QUESTION = 90
MAX_DOES = 110
MAX_PYTHON_CASES = 32
MAX_RULE_BYTES = 48 * 1024
REPLAY_MODES = ("admitted_both_backends", "metadata_or_build_witness_only")
CASES_ORIGINS = ("authored_examples", "projected_python_examples", "exhaustive", "checker_examples")
# Counts stated by formal/rattle/verification.json and the coverage run. A
# rebuilt section that disagrees fails the build and fails snapshot loading.
EXPECTED = {"components": 88, "component_contracts": 824, "shared_contracts": 53, "values": 111,
            "kinds": {"decisions": 176, "predicates": 250, "outcomes": 299, "values": 99}}
_NAME = re.compile(r"[a-z][a-z0-9_]*\Z")
_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*\Z")
_CALL = re.compile(r"\b([a-z][a-z0-9_]*)\(")
_SHA = re.compile(r"[0-9a-f]{64}\Z")
_TOP = {"schema", "status", "section_schema", "totals", "kinds", "shared_kinds", "proof_domain", "authority_ceiling",
        "anti_claim", "open", "replay_limited", "shared", "hashes", "source_refs", "evidence", "components",
        "rule_details", "case_notes", "helpers", "functions_scope", "checks", "source_sha256"}
CHECK_IDS = ("preconditions", "constant_boolean_bodies", "zero_value_bodies", "wrong_implementations", "axioms",
             "examples", "native_against_portable", "body_parity", "outputs_before_integration", "toolchain",
             "theorems", "tests_per_backend", "ordinary_replay")
# Authority fields that a public surface must never carry with the JSON value
# true (tests/test_secret_exclusion_scan.py scans for the same names). Python
# examples taken from negative fixtures are served as Python text instead.
AUTHORITY_FIELDS = frozenset({
    "release_authorized", "provider_calls_authorized", "source_mutation_authorized",
    "whole_system_correctness_claim", "proof_correctness_claim", "publication_authorized",
    "hosted_public_authorized", "credential_equivalent_payloads_exported", "provider_payload_bodies_exported",
    "unsafe_payload_bodies_in_receipt"})
_FIXTURE_SOURCE = re.compile(r"fixtures/first_wave/[a-z][a-z0-9_]*/input/[a-z][a-z0-9_]*\.json\Z")
_TOTALS = {"components", "contracts", "component_contracts", "shared_contracts", "values", "value_postconditions",
           "arithmetic_helpers", "function_bodies", "bodies_with_contract", "verified_helpers",
           "components_proved_end_to_end", "examples", "tests_per_backend", "replays_admitted", "replays_total"}
_RULE = {"name", "kind", "symbol", "source", "line", "inputs", "input_order", "result", "claim", "outside", "proof_source",
         "examples", "in_ordinary_replay"}
_COMPONENT = {"contracts", "by_kind", "postconditions", "function_bodies", "bodies_with_contract", "verified_helpers",
              "replay", "proved_end_to_end", "entry", "runner", "flow", "open", "rules", "functions"}
# A stored function row leaves out a zero count, an empty list and a false flag;
# the read view puts these values back.
_FUNCTION_DEFAULTS = {"contracts": [], "verified_helper": False, "entry": False, "loops": 0, "conditionals": 0,
                      "reads": {}, "effects": {}}
_HOST = {"host_id", "label", "contracts", "values", "by_kind", "sources", "flow", "open", "rule_names", "rules"}
SUMMARY_FIELDS = ("contracts", "by_kind", "postconditions", "function_bodies", "bodies_with_contract",
                  "verified_helpers", "replay", "proved_end_to_end")


class UnknownRule(ValueError):
    """The requested name is not a retained Rattle rule."""


def _require(ok, message):
    if not ok:
        raise ValueError("invalid Rattle section: " + message)


def _text(value, limit=4000):
    return type(value) is str and value.strip() == value and 0 < len(value) <= limit and "\u2014" not in value


def _texts(value, maximum=32, limit=4000):
    return type(value) is list and len(value) <= maximum and all(_text(item, limit) for item in value)


def _count(value):
    return type(value) is int and 0 <= value < 2 ** 31


def _rule(row, kinds):
    _require(type(row) is dict and _RULE <= set(row) and set(row) <= _RULE | {
        "expression", "parameters", "postconditions", "shared_implementation", "arguments", "value_names", "question"}, "rule fields")
    name = row["name"]
    _require(type(name) is str and _NAME.fullmatch(name) and len(name) <= 160, "rule name")
    _require(row["kind"] in kinds, "rule kind: " + name)
    _require(row["symbol"] is None or (type(row["symbol"]) is str and _NAME.fullmatch(row["symbol"].lstrip("_"))),
             "rule symbol: " + name)
    _require(_text(row["source"], 300) and row["source"].endswith(".py") and ".." not in row["source"]
             and row["source"].split("/", 1)[0] in {"src", "examples"}, "rule source: " + name)
    _require(row["line"] is None or (type(row["line"]) is int and row["line"] > 0), "rule line: " + name)
    _require(type(row["inputs"]) is dict and 0 < len(row["inputs"]) <= 16 and all(
        _NAME.fullmatch(key) and value in {"bool", "u32"} for key, value in row["inputs"].items())
        and type(row["input_order"]) is list and sorted(row["input_order"]) == sorted(row["inputs"])
        and len(set(row["input_order"])) == len(row["input_order"]), "rule inputs: " + name)
    _require(row["result"] in {"bool", "u32"}, "rule result: " + name)
    _require(_text(row["claim"]) and _text(row["outside"]), "rule text: " + name)
    _require(type(row["proof_source"]) is str and row["proof_source"].startswith("formal/rattle/")
             and row["proof_source"].endswith(".rt") and ".." not in row["proof_source"], "proof source: " + name)
    _require(type(row["examples"]) is int and row["examples"] > 0, "rule examples: " + name)
    _require(row["in_ordinary_replay"] in (None, True, False), "rule replay: " + name)
    _require(("expression" in row) == (row["kind"] == "predicates") == ("parameters" in row), "predicate fields: " + name)
    if "expression" in row:
        _require(_text(row["expression"], 2000) and _texts(row["parameters"], 16, 80), "predicate expression: " + name)
    if "value_names" in row:
        types = {**row["inputs"], "result": row["result"]}
        _require(type(row["value_names"]) is dict and row["value_names"] and all(
            types.get(slot) == "u32" and type(names) is dict and 1 < len(names) <= 64 and all(
                type(number) is str and number.isdecimal() and str(int(number)) == number and int(number) < 2 ** 32
                and _text(label, 80) for number, label in names.items())
            for slot, names in row["value_names"].items()), "value names: " + name)
    is_value = row["kind"] == "values"
    _require(("postconditions" in row) == is_value == ("arguments" in row) == ("shared_implementation" in row),
             "value fields: " + name)
    if is_value:
        _require(type(row["postconditions"]) is list and row["postconditions"] and all(
            type(item) is str and _NAME.fullmatch(item) for item in row["postconditions"]), "postconditions: " + name)
        _require(row["shared_implementation"] is None or (type(row["shared_implementation"]) is str
                 and _NAME.fullmatch(row["shared_implementation"])), "shared implementation: " + name)
        _require(_texts(row["arguments"], 16, 400) and len(row["arguments"]) == len(row["inputs"]), "arguments: " + name)
        _require(type(row["in_ordinary_replay"]) is bool, "value replay evidence: " + name)


def _plain(value, limit):
    """One line for readers, with typographic apostrophes and quotation marks."""
    return _text(value, limit) and not set(value) & {"\n", "'", '"'}


def question_ok(value):
    return _plain(value, MAX_QUESTION) and value.endswith("?")


def does_ok(value):
    return _plain(value, MAX_DOES)


def _plain_words(section, rules):
    """Every contract has a question and every component a sentence, or the section has none of them."""
    components = section["components"].values()
    if PLAIN_WORDS not in section["source_sha256"]:
        _require(not any("question" in row for row in rules) and not any("does" in item for item in components),
                 "plain words without their source")
        _require("computations" not in section, "plain words without their source")
        return
    computations = section.get("computations")
    _require(type(computations) is dict and all(_NAME.fullmatch(key) and question_ok(text)
                                                for key, text in computations.items()), "computation questions")
    for row in rules:
        _require(question_ok(row.get("question")), "question: " + row["name"])
    for organ, item in section["components"].items():
        _require(does_ok(item.get("does")), "sentence: " + organ)


def _claims_authority(value):
    """True when a JSON value carries an authority field set to true at any depth."""
    if type(value) is dict:
        return any(key in AUTHORITY_FIELDS and item is True or _claims_authority(item) for key, item in value.items())
    return type(value) is list and any(_claims_authority(item) for item in value)


def _python_cases(rows, arity):
    """Python examples: literal JSON values, or a negative-fixture reference with the argument as Python text."""
    _require(type(rows) is list and 0 < len(rows) <= MAX_PYTHON_CASES, "python case count")
    for row in rows:
        _require(type(row) is dict and set(row) in ({"arguments", "result"}, {"arguments", "result", "fixture"})
                 and type(row["arguments"]) is list and len(row["arguments"]) == arity
                 and type(row["result"]) is bool, "python case")
        if "fixture" not in row:
            _require(not _claims_authority(row["arguments"]), "python case carries an authority field set to true")
            continue
        fixture = row["fixture"]
        _require(type(fixture) is dict and set(fixture) == {"name", "source", "select", "field", "value_python"}
                 and type(fixture["name"]) is str and _NAME.fullmatch(fixture["name"])
                 and type(fixture["source"]) is str and _FIXTURE_SOURCE.fullmatch(fixture["source"])
                 and fixture["source"].endswith("/" + fixture["name"] + ".json")
                 and type(fixture["select"]) is list and len(fixture["select"]) <= 8
                 and all(type(item) is str and _text(item, 80) or type(item) is int and item >= 0
                         for item in fixture["select"])
                 and _text(fixture["field"], 80) and _text(fixture["value_python"], 400)
                 and all(_text(item, 400) for item in row["arguments"]), "python fixture case")


def _cases(rows, kinds, result, maximum, arity):
    """Stored Rattle examples, each ``[arguments..., result]`` in input order."""
    _require(type(rows) is list and 0 < len(rows) <= maximum, "case count")
    for row in rows:
        _require(type(row) is list and len(row) == arity + 1, "case")
        for value, kind in zip(row, [*kinds, result]):
            _require(type(value) is bool if kind == "bool" else type(value) is int and 0 <= value < 2 ** 32,
                     "case value type")


def _note(notes, ref):
    return type(ref) is int and 0 <= ref < len(notes)


def _source_text(text, name):
    """Check one retained block of Rattle source: its fields, its line range and its hash."""
    _require(type(text) is dict and set(text) == {"source", "line_start", "line_end", "text", "source_sha256", "sha256"},
             "contract text fields: " + name)
    _require(type(text["source"]) is str and text["source"].startswith("formal/rattle/")
             and text["source"].endswith(".rt") and ".." not in text["source"], "contract text source: " + name)
    _require(type(text["line_start"]) is int and type(text["line_end"]) is int
             and 0 < text["line_start"] <= text["line_end"], "contract text lines: " + name)
    _require(type(text["text"]) is str and len(text["text"].encode("utf-8")) <= MAX_CONTRACT_TEXT_BYTES
             and text["text"].count("\n") == text["line_end"] - text["line_start"] + 1
             and f"fn {name}(" in text["text"], "contract text body: " + name)
    _require(_SHA.fullmatch(text["source_sha256"] or "") and
             hashlib.sha256(text["text"].encode("utf-8")).hexdigest() == text["sha256"], "contract text hash: " + name)


def _calls(text):
    """Names of the Rattle functions called in the body of one function's text."""
    return set(_CALL.findall(text[text.index("\n{") + 2:])) - {"if"}


def _helpers(helpers, details):
    """Every called function has its text, every retained text is called, and no call is left out."""
    _require(type(helpers) is dict and 0 < len(helpers) <= 64, "helpers")
    for name, helper in helpers.items():
        _require(type(helper) is dict and helper.get("name") == name and _NAME.fullmatch(name), "helper name")
        _source_text({key: value for key, value in helper.items() if key != "name"}, name)
        if name in details:
            _require({"name": name, **details[name]["contract_text"]} == helper, "helper differs from its contract: " + name)
    used = set()
    for name, detail in details.items():
        refs = detail.get("helper_refs", [])
        _require(type(refs) is list and refs == sorted(set(refs)) and set(refs) <= set(helpers)
                 and ("helper_refs" not in detail or refs), "helper refs: " + name)
        needed = _calls(detail["contract_text"]["text"]).union(*(_calls(helpers[ref]["text"]) for ref in refs))
        _require(needed == set(refs), "called Rattle functions: " + name)
        used.update(refs)
    _require(used == set(helpers), "unused helper")


def _functions(rows, item, rule_names, organ):
    """Check one component's function inventory against its counts."""
    _require(type(rows) is list and 0 < len(rows) <= 256, "functions: " + organ)
    for row in rows:
        _require(type(row) is dict and {"name", "line"} <= set(row) <= {"name", "line", *_FUNCTION_DEFAULTS}
                 and type(row["name"]) is str and len(row["name"]) <= 200
                 and all(_IDENTIFIER.fullmatch(part) for part in row["name"].split("."))
                 and type(row["line"]) is int and row["line"] > 0, "function fields: " + organ)
        _require(all(value != _FUNCTION_DEFAULTS[key] for key, value in row.items() if key in _FUNCTION_DEFAULTS)
                 and row.get("verified_helper", True) is True and row.get("entry", True) is True
                 and all(_count(row.get(key, 0)) for key in ("loops", "conditionals")), "function values: " + organ)
        calls = row.get("contracts", [])
        _require(type(calls) is list and calls == sorted(set(calls)) and set(calls) <= rule_names,
                 "function contracts: " + organ)
        for key in ("reads", "effects"):
            _require(type(row.get(key, {})) is dict and all(
                _NAME.fullmatch(kind) and _count(value) and value for kind, value in row.get(key, {}).items()),
                "function " + key + ": " + organ)
    order = [(row["line"], row["name"]) for row in rows]
    _require(order == sorted(order) and len({row["name"] for row in rows}) == len(rows), "function order: " + organ)
    _require([row["name"] for row in rows if "entry" in row] == [item["entry"]], "entry function: " + organ)
    _require(item["function_bodies"] == len(rows)
             and item["bodies_with_contract"] == sum("contracts" in row for row in rows)
             and item["verified_helpers"] == sum("verified_helper" in row for row in rows),
             "function counts: " + organ)


INPUT_OPERATIONS = ("tag", "length", "number", "number_floor", "number_ceil", "number_exact")


def _input_plan(plan, row):
    """How a compiled predicate's Python arguments become its inputs: one column per input, and the literal codes."""
    name = row["name"]
    _require(type(plan) is dict and set(plan) == {"columns", "literals"}, "input plan fields: " + name)
    columns, literals = plan["columns"], plan["literals"]
    _require(type(columns) is list and len(columns) == len(row["input_order"]) and all(
        type(column) is list and len(column) == 3 and type(column[0]) is int and 0 <= column[0] < len(row["parameters"])
        and (column[1] is None or _text(column[1], 200)) and column[2] in INPUT_OPERATIONS for column in columns),
        "input plan columns: " + name)
    _require(type(literals) is dict and all(type(key) is str and key and len(key) <= 400 for key in literals)
             and sorted(literals.values()) == list(range(13, 13 + len(literals))), "input plan literals: " + name)


def _detail(name, detail, row, owner, notes):
    _require(type(detail) is dict and {"contract_text", "cases", "case_count", "cases_origin", "cases_note_ref",
                                       "owner"} <= set(detail)
             and set(detail) <= {"contract_text", "cases", "case_count", "cases_origin", "cases_note_ref", "owner",
                                 "helper_refs", "input_plan",
                                 "python_cases", "python_case_count", "python_cases_note_ref"},
             "rule detail fields: " + name)
    _require(detail["cases_origin"] in CASES_ORIGINS and _note(notes, detail["cases_note_ref"]), "cases origin: " + name)
    _require((detail["cases_origin"] == "projected_python_examples") == (row["kind"] == "predicates"),
             "predicate cases origin: " + name)
    _require(detail["owner"] == owner, "rule owner: " + name)
    _source_text(detail["contract_text"], name)
    _require(detail["contract_text"]["source"] == row["proof_source"], "contract text proof source: " + name)
    _require(detail["case_count"] == row["examples"], "case count: " + name)
    _cases(detail["cases"], [row["inputs"][key] for key in row["input_order"]], row["result"], MAX_CASES,
           len(row["input_order"]))
    _require(len(detail["cases"]) == min(MAX_CASES, row["examples"]), "retained cases: " + name)
    _require(("python_cases" in detail) == ("python_case_count" in detail) == ("python_cases_note_ref" in detail)
             == (row["kind"] == "predicates"),
             "python cases: " + name)
    # An index saved before the plans were recorded has none of them.
    _require("input_plan" not in detail or row["kind"] == "predicates", "input plan of a contract that is not compiled")
    if "input_plan" in detail:
        _input_plan(detail["input_plan"], row)
    if "python_cases" in detail:
        _python_cases(detail["python_cases"], len(row["parameters"]))
        _require(type(detail["python_case_count"]) is int and len(detail["python_cases"]) == min(
            MAX_PYTHON_CASES, detail["python_case_count"]), "python case count: " + name)
        _require(_note(notes, detail["python_cases_note_ref"]), "python case note: " + name)


def _checks(section, rows):
    """The recorded checks must agree with the retained contracts and with each other."""
    checks, totals, sources = section["checks"], section["totals"], section["source_sha256"]
    _require(type(checks) is list and [row.get("id") for row in checks] == list(CHECK_IDS), "check rows")
    for row in checks:
        _require(set(row) == {"id", "statement", "facts", "sources"} and _text(row["statement"], 600)
                 and type(row["facts"]) is dict and row["facts"] and type(row["sources"]) is list and row["sources"]
                 and all(set(item) == {"ref", "where"} and item["ref"] in sources and _texts(item["where"], 16, 120)
                         for item in row["sources"]), "check fields: " + row["id"])
    facts = {row["id"]: row["facts"] for row in checks}
    booleans = sum(row["result"] == "bool" for row in rows)
    _require(facts["preconditions"] == {
        "contracts": totals["contracts"], "contracts_with_a_precondition": 0,
        "shared_functions": totals["arithmetic_helpers"], "shared_functions_with_a_precondition": 0}, "preconditions")
    _require(facts["constant_boolean_bodies"] == {"contracts": booleans, "rejected_with_body_true": booleans,
                                                  "rejected_with_body_false": booleans}, "constant Boolean bodies")
    _require(facts["zero_value_bodies"] == {"contracts": totals["values"], "rejected_with_body_zero": totals["values"]},
             "zero value bodies")
    names = {row["name"] for row in rows}
    _require(all(item["contract"] in names for item in facts["wrong_implementations"]["rejected"]),
             "wrong implementations")
    _require(facts["examples"] == {"examples": totals["examples"], "interpreted_examples": totals["examples"]},
             "checked examples")
    _require(facts["body_parity"]["predicates"] == sum(row["kind"] == "predicates" for row in rows), "body parity")
    before = facts["outputs_before_integration"]
    _require(before["python_outputs"] == sum(before["by_component"].values())
             and set(before["by_component"]) <= set(section["components"]), "outputs before integration")
    _require({row["label"] + "_theorem": row["theorem_sha256"] for row in facts["theorems"]["runs"]}
             == {key: section["hashes"][key] for key in ("linux_theorem", "macos_theorem", "library_theorem")},
             "theorem digests")
    _require(facts["tests_per_backend"]["tests_per_backend"] == totals["tests_per_backend"], "tests per backend")
    component_rows = [row for item in section["components"].values() for row in item["rules"]]
    replayed = sum(row["in_ordinary_replay"] is True for row in component_rows)
    _require(facts["ordinary_replay"] == {
        "component_contracts": len(component_rows), "reached_on_an_ordinary_replay": replayed,
        "reached_only_by_caller_tests": len(component_rows) - replayed}, "ordinary replay split")


def validate_rattle_section(section, component_ids):
    """Check the retained section against itself and the registered component IDs."""
    # An index saved before contract 1.10.0 lacks these two; component_programs checks program_files.
    _require(type(section) is dict and set(section) - {"program_files", "computations"} == _TOP, "root fields")
    _require(section["section_schema"] == SCHEMA and section["schema"] == "plectis.rattle.decisions.v5"
             and section["status"] == "pass", "schema or status")
    components, details = section["components"], section["rule_details"]
    _require(type(components) is dict and set(components) == set(component_ids)
             and len(components) == len(component_ids), "component coverage")
    _require(type(details) is dict, "rule details")
    notes = section["case_notes"]
    _require(type(notes) is list and 0 < len(notes) <= 64 and len(set(notes)) == len(notes)
             and all(_text(note, 600) for note in notes), "case notes")
    names = []
    for organ, item in components.items():
        _require(type(item) is dict and set(item) - {"does"} == _COMPONENT, "component fields: " + organ)
        rules = item["rules"]
        _require(type(rules) is list and 6 <= len(rules) <= 32, "component rule count: " + organ)
        for row in rules:
            _rule(row, COMPONENT_KINDS)
            _detail(row["name"], details.get(row["name"]), row, {"type": "component", "id": organ}, notes)
            names.append(row["name"])
        kinds = [row["kind"] for row in rules]
        _require(kinds == sorted(kinds, key=KIND_ORDER.index), "component rule order: " + organ)
        _require(item["by_kind"] == {kind: kinds.count(kind) for kind in COMPONENT_KINDS}, "by_kind: " + organ)
        _require(item["contracts"] == len(rules) and item["by_kind"]["values"] >= 1, "contracts: " + organ)
        _require(item["postconditions"] == sum(len(row.get("postconditions", [])) for row in rules), "postconditions")
        _require(all(_count(item[key]) for key in ("function_bodies", "bodies_with_contract", "verified_helpers"))
                 and item["bodies_with_contract"] <= item["function_bodies"]
                 and item["verified_helpers"] <= item["function_bodies"], "function inventory: " + organ)
        _require(item["replay"] in REPLAY_MODES and item["proved_end_to_end"] is False, "replay or whole proof: " + organ)
        _require(_text(item["entry"], 200) and _text(item["runner"], 200) and _texts(item["flow"]) and _texts(item["open"]),
                 "component flow: " + organ)
    hosts = section["shared"]
    _require(type(hosts) is list and hosts, "shared hosts")
    for host in hosts:
        _require(type(host) is dict and set(host) == _HOST and _NAME.fullmatch(host["host_id"])
                 and _text(host["label"], 80), "shared host fields")
        for row in host["rules"]:
            _rule(row, SHARED_KINDS)
            _detail(row["name"], details.get(row["name"]), row, {"type": "shared", "id": host["host_id"]}, notes)
            names.append(row["name"])
        _require(host["rule_names"] == [row["name"] for row in host["rules"]]
                 and host["contracts"] == len(host["rules"])
                 and host["values"] == sum(row["kind"] == "values" for row in host["rules"]), "host counts")
        _require(host["by_kind"] == {kind: sum(row["kind"] == kind for row in host["rules"]) for kind in SHARED_KINDS
                                     if any(row["kind"] == kind for row in host["rules"])}, "host kinds")
        _require(host["sources"] == sorted({row["source"] for row in host["rules"]}), "host sources")
        _require(_texts(host["flow"]) and _texts(host["open"]), "host flow")
    _require(len({host["host_id"] for host in hosts}) == len(hosts), "duplicate host")
    _require(len(names) == len(set(names)) and set(details) == set(names), "rule identity")
    _helpers(section["helpers"], details)
    _require(_text(section["functions_scope"], 800), "functions scope")
    for organ, item in components.items():
        _functions(item["functions"], item, set(names), organ)
    used = {detail[key] for detail in details.values() for key in ("cases_note_ref", "python_cases_note_ref")
            if key in detail}
    _require(used == set(range(len(notes))), "unused case note")
    all_rules = [row for item in components.values() for row in item["rules"]] + [
        row for host in hosts for row in host["rules"]]
    totals = section["totals"]
    _require(type(totals) is dict and set(totals) == _TOTALS and all(_count(value) for value in totals.values()), "totals")
    recomputed = {
        "components": len(components), "contracts": len(all_rules),
        "component_contracts": sum(item["contracts"] for item in components.values()),
        "shared_contracts": sum(host["contracts"] for host in hosts),
        "values": sum(row["kind"] == "values" for row in all_rules),
        "value_postconditions": sum(len(row.get("postconditions", [])) for row in all_rules),
        "function_bodies": sum(item["function_bodies"] for item in components.values()),
        "bodies_with_contract": sum(item["bodies_with_contract"] for item in components.values()),
        "verified_helpers": sum(item["verified_helpers"] for item in components.values()),
        "components_proved_end_to_end": sum(item["proved_end_to_end"] for item in components.values()),
        "examples": sum(row["examples"] for row in all_rules),
        "replays_admitted": sum(item["replay"] == REPLAY_MODES[0] for item in components.values()),
        "replays_total": len(components)}
    _require(all(totals[key] == value for key, value in recomputed.items()), "totals disagree with records")
    _require(totals["contracts"] == totals["component_contracts"] + totals["shared_contracts"], "contract sum")
    for key in ("components", "component_contracts", "shared_contracts", "values"):
        _require(totals[key] == EXPECTED[key], "count mismatch for " + key)
    kinds = section["kinds"]
    _require(type(kinds) is list and [row.get("id") for row in kinds] == list(COMPONENT_KINDS), "kinds")
    for row in kinds:
        _require(set(row) == {"id", "label", "description", "count"} and _text(row["label"], 80)
                 and _text(row["description"], 400), "kind fields")
        _require(row["count"] == EXPECTED["kinds"][row["id"]] == sum(
            item["by_kind"][row["id"]] for item in components.values()), "count mismatch for kind " + row["id"])
    shared_kinds = section["shared_kinds"]
    _require(type(shared_kinds) is list and [row.get("id") for row in shared_kinds] == list(SHARED_KINDS), "shared kinds")
    for row in shared_kinds:
        _require(set(row) == {"id", "label", "description", "count"} and _text(row["label"], 80)
                 and _text(row["description"], 400) and row["count"] == sum(
                     r["kind"] == row["id"] for host in hosts for r in host["rules"]), "shared kind fields")
    _require(sum(row["count"] for row in shared_kinds) == totals["shared_contracts"], "shared kind sum")
    _require(section["replay_limited"] == sorted(organ for organ, item in components.items()
                                                  if item["replay"] != REPLAY_MODES[0]), "replay limited")
    _require(all(_text(section[key], 600) for key in ("proof_domain", "authority_ceiling", "anti_claim")), "ceilings")
    _require(_texts(section["open"], 16, 400), "open")
    hashes = section["hashes"]
    _require(type(hashes) is dict and set(hashes) == {"scope_sha256", "predicate_sha256", "linux_theorem",
                                                      "macos_theorem", "library_theorem"}
             and all(_SHA.fullmatch(value or "") for value in hashes.values()), "hashes")
    _require(_texts(section["source_refs"], 64, 300), "source refs")
    sources = section["source_sha256"]
    _require(type(sources) is dict and set(section["source_refs"]) <= set(sources)
             and all(_SHA.fullmatch(value or "") for value in sources.values()), "source hashes")
    for text in [row["contract_text"] for row in details.values()] + list(section["helpers"].values()):
        _require(sources.get(text["source"]) == text["source_sha256"], "contract source binding")
    _plain_words(section, all_rules)
    _checks(section, all_rules)
    evidence = section["evidence"]
    _require(type(evidence) is dict and set(evidence) == {"basis", "origin", "files"} and _text(evidence["basis"], 800)
             and type(evidence["files"]) is list and all(
                 type(row) is dict and set(row) == {"ref", "sha256", "rows"} and sources.get(row["ref"]) == row["sha256"]
                 for row in evidence["files"]), "evidence bindings")
    return section


def validate_index_rattle(index):
    """Validate the optional section of a component index; no I/O."""
    if "rattle" not in index:
        return
    from microcosm_core.component_programs import validate_program_files
    validate_rattle_section(index["rattle"], [row["organ_id"] for row in index["nodes"]["organ"]])
    validate_program_files(index)
    if "computations" in index["rattle"]:
        slugs = [row["proof_id"].split("::")[-1] for row in index["nodes"]["proof"]]
        if "explorer" in index:
            slugs += [row["core_id"] for row in index["explorer"].get("cores", [])]
            _require(sorted(slugs) == sorted(index["rattle"]["computations"]), "computation coverage")
        else:  # The shared computations are recorded in the explorer section, which an older index lacks.
            _require(set(slugs) <= set(index["rattle"]["computations"]), "computation coverage")


def _named_counts(counts):
    """Add the two counts under names that say what they count; the older names stay."""
    return {**counts, "functions_calling_a_contract": counts["bodies_with_contract"],
            "functions_inventoried": counts["function_bodies"]}


def overview(section):
    """The top-level object served in /overview (both views)."""
    result = {key: copy.deepcopy(section[key]) for key in (
        "schema", "status", "totals", "kinds", "shared_kinds", "proof_domain", "authority_ceiling", "anti_claim",
        "open", "replay_limited", "hashes", "source_refs")}
    result["totals"] = _named_counts(result["totals"])
    result["shared"] = [{key: copy.deepcopy(value) for key, value in host.items() if key != "rules"}
                        for host in section["shared"]]
    result["evidence"] = copy.deepcopy(section["evidence"])
    return result


def component_summary(section, organ):
    item = section["components"][organ]
    result = _named_counts({key: copy.deepcopy(item[key]) for key in SUMMARY_FIELDS})
    result["rule_names"] = [row["name"] for row in item["rules"]]
    result["rule_kinds"] = [row["kind"] for row in item["rules"]]
    return result


def component_words(section, organ):
    """The component's sentence for readers, as fields of its record; none when the index has no plain words."""
    item = section["components"][organ]
    return {"does": item["does"]} if "does" in item else {}


def computation_words(section, slug):
    """The question of one Dafny computation, as a field of its record; none when the index has no plain words."""
    return {"question": section["computations"][slug]} if section and "computations" in section else {}


def component_list_row(section, organ):
    """The three facts the component list shows for each row."""
    item = section["components"][organ]
    return {"contracts": item["contracts"], "by_kind": dict(item["by_kind"]), "replay": item["replay"]}


def component_detail(section, organ):
    item = section["components"][organ]
    result = component_summary(section, organ)
    result.update({key: copy.deepcopy(item[key]) for key in ("entry", "runner", "flow", "open", "rules")})
    result["functions"] = [copy.deepcopy({**_FUNCTION_DEFAULTS, **row}) for row in item["functions"]]
    result["functions_scope"] = section["functions_scope"]
    return result


def listing(section):
    """The /rattle object: the overview object, each shared host's rules, the rule index and the recorded checks."""
    result = overview(section)
    result["shared"] = copy.deepcopy(section["shared"])
    result["rule_index"] = rule_rows(section)
    result["checks"] = copy.deepcopy(section["checks"])
    return result


def rule_rows(section):
    """One searchable row per rule: components by ID, then shared hosts in host order."""
    rows = []
    owners = [("component", organ, section["components"][organ]["rules"]) for organ in sorted(section["components"])]
    owners += [("shared", host["host_id"], host["rules"]) for host in section["shared"]]
    for owner_type, owner_id, rules in owners:
        rows.extend({"name": row["name"], "kind": row["kind"], "owner_type": owner_type, "owner_id": owner_id,
                     "symbol": row["symbol"], "claim": row["claim"], "in_ordinary_replay": row["in_ordinary_replay"],
                     **({"question": row["question"]} if "question" in row else {})}
                    for row in rules)
    return rows


def rule_index(section):
    """Map every rule name to its full detail view."""
    rows = {}
    for organ, item in section["components"].items():
        for row in item["rules"]:
            rows[row["name"]] = row
    for host in section["shared"]:
        for row in host["rules"]:
            rows[row["name"]] = row
    notes = section["case_notes"]
    result = {}
    for name, detail in section["rule_details"].items():
        view = {**copy.deepcopy(rows[name]), **copy.deepcopy(detail)}
        view["helpers"] = [copy.deepcopy(section["helpers"][ref]) for ref in view.pop("helper_refs", [])]
        view["cases"] = [{"arguments": case[:-1], "result": case[-1]} for case in view["cases"]]
        if "input_plan" in view:
            plan = view["input_plan"]
            view["input_plan"] = [
                {"input": key, "argument": view["parameters"][position], "field": field, "operation": operation,
                 "constants": dict(plan["literals"]) if operation == "tag" else {}}
                for key, (position, field, operation) in zip(view["input_order"], plan["columns"], strict=True)]
        view["cases_note"] = notes[view.pop("cases_note_ref")]
        if "python_cases_note_ref" in view:
            view["python_cases_note"] = notes[view.pop("python_cases_note_ref")]
        result[name] = view
    return result


def texts(section):
    """Every contract's text and first examples in one object, for a page that draws all the rules."""
    contracts = {}
    for name, view in rule_index(section).items():
        contracts[name] = {
            **{key: view[key] for key in ("input_order", "inputs", "result", "kind", "owner", "question") if key in view},
            "text": view["contract_text"]["text"], "helpers": [helper["name"] for helper in view["helpers"]],
            "cases": view["cases"][:MAX_TEXT_CASES]}
    return {"contracts": contracts, "helpers": {name: item["text"] for name, item in section["helpers"].items()}}


def coverage_facets(section, denominator):
    """Three component-presence facets in the existing metric shape."""
    components = section["components"]

    def metric(ids, kind, **extra):
        ids = sorted(ids)
        return {"numerator": len(ids), "denominator": denominator, "percentage": round(100 * len(ids) / denominator, 1),
                "component_ids": ids, "kind": kind, **extra}

    return {
        "rattle_contracts": metric(
            [organ for organ, item in components.items() if item["contracts"]],
            "components with at least one proved Rattle contract called from their backend code; whole-component "
            "proof is separate and absent",
            record_count=sum(item["contracts"] for item in components.values())),
        "rattle_values": metric(
            [organ for organ, item in components.items() if item["by_kind"]["values"]],
            "components with at least one proved computed-value contract",
            record_count=sum(item["by_kind"]["values"] for item in components.values())),
        "rattle_replay_both_backends": metric(
            [organ for organ, item in components.items() if item["replay"] == REPLAY_MODES[0]],
            "public replay admitted under both the native and the portable Rattle backend in the retained run; "
            "the server runs no replay"),
    }
