#!/usr/bin/env python3
"""Bind the component decisions to Plectis sources. Only --verify runs Rattle."""
from __future__ import annotations

import argparse
import ast
from dataclasses import dataclass
from hashlib import sha256
import json
from itertools import product
import os
from pathlib import Path
import re
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
STUDY = ROOT / "formal/rattle"
RECORD = STUDY / "verification.json"
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from microcosm_core.secret_exclusion_scan import PASS, load_forbidden_classes, scan_json_payload
from rattle_toolchain import PINS, verify
from rattle_parity import PARITY
from rattle_codegen import render
from rattle_scope import scope
from rattle_bodies import lower
from rattle_bindings import validate_bindings, validate_value_use
from rattle_exercise import original
from plectis.rattle._projection import project

GENERATED = ROOT / "src/plectis/rattle/_generated.py"
SCOPE = GENERATED.with_name("_scope.json")

IDENT = r"[a-z][a-z0-9_]*"
DECISION = re.compile(
    rf'// ({IDENT})\nfn ({IDENT})'
    rf'\(({IDENT}: (?:bool|u32)(?:, {IDENT}: (?:bool|u32))*)\) -> bool\n'
    r'    ensures \{ result ≡ ([^{}\n]+) \}\n\{\n(.+)\n\}', re.S
)


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def fingerprint(value) -> str:
    return digest(json.dumps(value, sort_keys=True, separators=(",", ":")).encode())


def read(path):
    def unique(pairs):
        obj = dict(pairs)
        require(len(obj) == len(pairs), f"duplicate JSON key in {path}")
        return obj
    return json.loads(path.read_bytes(), object_pairs_hook=unique)


def index(rows):
    entries = {row["organ_id"]: row for row in rows}
    require(entries and len(entries) == len(rows), "empty or duplicate component registry")
    return entries


@dataclass(frozen=True)
class Decision:
    organ: str
    name: str
    args: dict[str, str]
    code: str
    cases: list
    binding: str
    runtime: bool = False
    source: str = ""
    details: dict | None = None
    plan: tuple | None = None
    node: ast.FunctionDef | None = None
    raw: list | None = None


def check_cases(organ, args, cases, *, result="bool"):
    for case in cases:
        require(type(case) is list and len(case) == len(args) + 1, f"{organ}: wrong arity")
        for x, typ in zip(case, [*args.values(), result], strict=True):
            valid = type(x) is bool if typ == "bool" else type(x) is int and 0 <= x < 2**32
            require(valid, f"{organ}: expected {typ}, found {x!r}")
    require(len(set(map(tuple, cases))) == len(cases), f"{organ}: duplicate example")
    require(len({tuple(c[:-1]) for c in cases}) == len(cases), f"{organ}: contradictory examples")
    # Each argument must change the specified answer with all other inputs fixed.
    for i, name in enumerate(args):
        outcomes = {}
        for case in cases:
            others = tuple(case[:i] + case[i+1:-1])
            outcomes.setdefault(others, set()).add(case[-1])
        require(any(len(v) >= 2 for v in outcomes.values()), f"{organ}: no witness for {name}")


WITHHELD = {}


def withheld_stub(module):
    """True for the stub a standalone export writes in place of a withheld source module."""
    marks = {n.targets[0].id: n.value.value for n in module.body
             if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name)
             and isinstance(n.value, ast.Constant)}
    return marks.get("PUBLIC_MICROCOSM_STUB") is True and type(marks.get("WITHHELD_PRIVATE_SOURCE_REF")) is str


def retained_derivation(root, path, claim):
    """Read a withheld derivation's digest from the retained generated backend.

    A standalone export cannot rehash a source body it does not carry. The
    retained module records the digest beside the same source, symbol and
    anchor. The saved record still binds that module and the rule's fingerprint,
    so a changed digest fails the later comparisons.
    """
    wanted = {k: claim[k] for k in ("source", "symbol", "anchor")}
    found = set()
    generated = root / GENERATED.relative_to(ROOT)
    for node in ast.walk(ast.parse(generated.read_text(encoding="utf-8"))):
        if not isinstance(node, ast.Dict):
            continue
        try:
            row = ast.literal_eval(node)
        except ValueError:
            continue
        if row.get("derivation") == wanted:
            found.add(row.get("derivation_sha256"))
    require(len(found) == 1 and re.fullmatch("[0-9a-f]{64}", str(next(iter(found)))),
            f"{path}: source withheld and no single retained digest for {claim['symbol']}")
    WITHHELD[path.as_posix()] = claim["symbol"]
    return found.pop()


def hook(root, claim, decision=None, arity=0, parsed=None, derivation=False):
    path = Path(claim["source"])
    require(path.parts[0] in {"src", "examples"} and ".." not in path.parts
            and path.suffix == ".py" and (root / path).resolve() == root / path,
            f"invalid source path {path}")
    if parsed is None:
        parsed = {}
    if path not in parsed:
        text = (root / path).read_text(encoding="utf-8")
        parsed[path] = (text.splitlines(), ast.parse(text))
    source, module = parsed[path]
    symbol = claim["symbol"]
    if derivation and withheld_stub(module):
        return retained_derivation(root, path, claim)
    nodes = [n for n in module.body if isinstance(n, ast.FunctionDef) and n.name == symbol]
    require(len(nodes) == 1, f"{path}: cannot resolve {symbol}")
    node = nodes[0]
    lines = source[node.lineno-1:node.end_lineno]
    require(sum(claim["anchor"] in line for line in lines) == 1,
            f"{path}: missing or ambiguous anchor in {symbol}")
    if decision is not None:
        calls = [n for n in ast.walk(node) if isinstance(n, ast.Call)
                 and isinstance(n.func, ast.Name) and n.func.id == "decide"
                 and n.args and isinstance(n.args[0], ast.Constant)
                 and n.args[0].value == decision]
        require(len(calls) == 1 and len(calls[0].args) == arity + 1
                and not calls[0].keywords, f"{path}: missing or invalid call to {decision}")
        require(path.parts[0] == "src" and any(
            isinstance(n, ast.ImportFrom) and n.module == "plectis.rattle"
            and any(a.name == "decide" and not a.asname for a in n.names)
            for n in ast.walk(module)), f"{path}: missing Rattle import")
    return digest("\n".join(lines).encode())


def component_rules(root, group, parsed=None):
    study = root / "formal/rattle"
    registry = index(read(root / "core/organ_registry.json")["implemented_organs"])
    atlas = index(read(root / "core/organ_atlas.json")["organs"])
    require(registry.keys() == atlas.keys(), "registry and atlas IDs differ")
    shared = group == "shared"
    packets = read(study / ("claims.json" if group == "decisions" else group + ".json"))
    require(packets.keys() == ({"replay", "crown"} if shared else registry.keys()),
            f"missing or unexpected {group} IDs")
    many = group in {"outcomes", "shared"}
    bindings = read(study / "bindings.json") if group == "decisions" else {}
    if many:
        for organ, packet in packets.items():
            require(set(packet) == {"rules", "flow", "open"} and packet["rules"] and
                    all(isinstance(packet[k], list) and packet[k] and
                        all(type(x) is str and x.strip() for x in packet[k]) for k in ("flow", "open")),
                    f"{organ}: expected rules, flow and remaining obligations")
    found = {}
    paths = [study / "shared.rt"] if shared else sorted((study / group).glob("*.rt"))
    for path in paths:
        for code in path.read_text(encoding="utf-8").strip().split("\n\n"):
            match = DECISION.fullmatch(code)
            require(match, f"invalid decision block: {path.name} {code[:70]}")
            organ, name, signature, contract, body = match.groups()
            key = (organ, name if many else "")
            require(organ in packets and key not in found, f"unknown or duplicate decision {organ} / {name}")
            require(shared or atlas[organ]["family"] == path.stem, f"wrong family for {organ}")
            require(not re.search(r'[#"/]|\b(fn|unsafe|requires|ensures|ghost)\b', body),
                    f"{organ}: expected a single pure decision body")
            pairs = [arg.split(": ") for arg in signature.split(", ")]
            args = dict(pairs)
            require(len(args) == len(pairs) and all(re.search(rf"\b{key}\b", contract) for key in args),
                    f"{organ}: missing or duplicate contract parameter")
            claim = packets[organ]["rules"][name] if many else packets[organ]
            require(set(claim) == {"claim", "outside", "source", "symbol", "anchor", "cases"}
                    and all(type(v) is str and v.strip() for k, v in claim.items() if k != "cases"),
                    f"invalid claim: {organ}")
            check_cases(name, args, claim["cases"])
            target = bindings.pop(organ, claim)
            details = {"name": name, "role": "runtime", "group": group, "inputs": args,
                       "claim": claim["claim"], "outside": claim["outside"],
                       "source": target["source"], "symbol": target["symbol"],
                       "proof_source": path.relative_to(root).as_posix()}
            if target is not claim:
                require(set(target) == {"source", "symbol", "anchor", "connection"}
                        and target["connection"].strip() and claim["anchor"] != target["anchor"],
                        f"{name}: incomplete or redundant binding")
                details.update(derivation={k: claim[k] for k in ("source", "symbol", "anchor")},
                               connection=target["connection"],
                               derivation_sha256=hook(root, claim, parsed=parsed, derivation=True))
            require(target["anchor"] == f'"{name}"', f"{organ}: no backend call")
            source_hash = hook(root, target, name, len(args), parsed)
            row = registry.get(organ, {})
            bound = fingerprint([organ, code, claim, details, source_hash,
                                 row.get("runner"), row.get("claim_ceiling")])
            if shared:
                details["scope"] = organ
            found[key] = Decision("" if shared else organ, name, args, code, claim["cases"], bound,
                                  True, target["source"], details)
    expected = {(k, n) for k, packet in packets.items() for n in (packet["rules"] if many else [""])}
    require(found.keys() == expected and not bindings, f"unmatched {group}: {expected-found.keys()}, {bindings.keys()}")
    return [found[k] for k in sorted(found)]


def replay_rule(root):
    study = root / "formal/rattle"
    code = (study / "replay.rt").read_text(encoding="utf-8").strip()
    signature, = re.findall(r"^fn replay_state\((.+)\) -> u32$", code, re.M)
    args = dict(arg.split(": ") for arg in signature.split(", "))
    require(list(args.values()) == ["bool"] * 9, "replay state signature changed")
    cases = read(study / "replay_cases.json")
    require({c[-1] for c in cases} == set(range(10)), "missing replay outcome")
    for case in cases:
        require(len(case) == 10 and all(type(x) is bool for x in case[:-1])
                and type(case[-1]) is int and case[-1] == (case[:-1]+[True]).index(True),
                "replay case violates state precedence")
    claim = {"source": "src/microcosm_core/component_replay.py",
             "symbol": "_component_execution_state", "anchor": '"replay_state"'}
    bound = fingerprint([code, cases, hook(root, claim, "replay_state", len(args))])
    return Decision("", "replay_state", args, code, cases, bound, True, claim["source"])


def packing_rule(root):
    code = (root / "formal/rattle/packing.rt").read_text(encoding="utf-8").strip()
    claim = {"source": "src/microcosm_core/organs/provider_context_recipe_budget_policy.py",
             "symbol": "_recipe_projection", "anchor": '"packed_total"'}
    cases = [[6, 6, 10, 6], [6, 4, 10, 10], [12, 0, 10, 12], [2**32-1, 1, 2**32-1, 2**32-1]]
    bound = fingerprint([code, cases, hook(root, claim, "packed_total", 3)])
    return Decision("", "packed_total", {"used": "u32", "item": "u32", "budget": "u32"},
                    code, cases, bound, True, claim["source"])


def lifecycle_rules(root, parsed):
    """Prove exact precedence and check every flag combination against first-failure order."""
    expected = {"replay_report": 5, "replay_producer": 7, "replay_drift": 3}
    for code in (root / "formal/rattle/lifecycle.rt").read_text().strip().split("\n\n"):
        owner, declaration = code.splitlines()[:2]
        match = re.fullmatch(rf"fn ({IDENT})\((.+)\) -> u32", declaration)
        require(match and owner.startswith("// "), "missing replay declaration or binding")
        name, signature = match.groups()
        args = dict(field.split(": ") for field in signature.split(", "))
        require(list(args.values()) == ["bool"] * expected.pop(name), f"bad signature for {name}")
        cases = [[*flags, (*flags, True).index(True)] for flags in product((False, True), repeat=len(args))]
        claim = {"source": "src/microcosm_core/component_replay.py",
                 "symbol": owner[3:], "anchor": f'"{name}"'}
        bound = fingerprint([code, cases, hook(root, claim, name, len(args), parsed)])
        yield Decision("", name, args, code, cases, bound, True, claim["source"])
    require(not expected, f"missing replay priorities: {expected.keys()}")


def projection_rules(root, parsed):
    code, rank = (root / "formal/rattle/projection.rt").read_text().strip().split("\n\n")
    claim = {"source": "src/plectis/rattle/_projection.py", "symbol": "project",
             "anchor": 'dispatch("project_json_value",'}
    cases = [[family, 0, 13, family] for family in range(7)]
    cases += [[family, 1, 13, expected] for family, expected in enumerate((0, 7, 8, 9, 13, 10, 11))]
    cases.extend([[4, 5, 0, 12], [4, 5, 12, 12], [4, 1, 2**32-1, 2**32-1], [7, 1, 99, 0]])
    cases = [[True, *row] for row in cases] + [[False, 4, 1, 13, 0], [False, 0, 0, 12, 0]]
    args = {"present": "bool", "family": "u32", "extent": "u32", "spelling": "u32"}
    binding = fingerprint([code, cases, hook(root, claim, parsed=parsed)])
    yield Decision("", "project_json_value", args, code, cases, binding, True, claim["source"])
    claim["anchor"] = 'dispatch("project_integer_rank",'
    args = {"negative": "bool", "magnitude": "u32"}
    cases = [[negative, n, 0 if negative else min(n + 1, 2**32 - 1)]
             for negative in (False, True) for n in (0, 1, 2, 2**32 - 3, 2**32 - 2, 2**32 - 1)]
    binding = fingerprint([rank, cases, hook(root, claim, parsed=parsed)])
    yield Decision("", "project_integer_rank", args, rank, cases, binding, True, claim["source"])


def predicate_cases(root, organ, cases):
    """Resolve explicit overclaim examples from the component's negative fixtures."""
    resolved = []
    for row in cases:
        if type(row) is list:
            resolved.append(row)
            continue
        require(type(row) is dict and set(row) == {"negative_fixture", "select", "field", "expected"}
                and re.fullmatch(IDENT, row["negative_fixture"]) and re.fullmatch(IDENT, organ)
                and type(row["select"]) is list and type(row["field"]) is str
                and type(row["expected"]) is bool, f"{organ}: invalid negative case reference")
        key = row["negative_fixture"]
        path = root / "fixtures/first_wave" / organ / "input" / (key + ".json")
        require(path.resolve() == path, f"{organ}: indirect fixture path")
        obj = read(path)
        require(obj.get("expected_negative_case_id") == key, f"{organ}: wrong negative case identity")
        for selector in row["select"]:
            require((type(selector) is str and type(obj) is dict)
                    or (type(selector) is int and selector >= 0 and type(obj) is list),
                    f"{organ}: invalid fixture selector")
            obj = obj[selector]
        field = row["field"]
        require(type(obj) is dict and field in obj, f"{organ}: missing negative fixture field")
        resolved.append([{field: obj[field]}, row["expected"]])
    return resolved


def predicate_rules(root, parsed, projections):
    study = root / "formal/rattle"
    records = read(study / "bodies.json")
    registry = index(read(root / "core/organ_registry.json")["implemented_organs"])
    require(records.keys() == registry.keys(), "body records must cover the registry")
    # Use the projection that is about to be checked even during regeneration.
    namespace = {}
    exec(compile(render(projections), "projection.rt", "exec", dont_inherit=True), namespace)
    seen = set()
    source_helpers = {}
    for packet in records.values():
        for symbol, record in packet.items():
            source_helpers.setdefault(Path(record["source"]), set()).add(symbol)
    for path, symbols in source_helpers.items():
        require(path in parsed and path.parts[:2] == ("src", "microcosm_core"),
                f"predicate requires an existing backend owner: {path}")
        validate_bindings(parsed[path][1], symbols)
    for organ, helpers in records.items():
        require(helpers, f"{organ}: empty body catalog")
        for symbol, record in helpers.items():
            path = Path(record["source"])
            lines, tree = parsed[path]
            node, = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == symbol]
            require(set(record) == {"source", "claim", "cases"} and record["claim"].strip(),
                    f"{organ}: incomplete Python body claim")
            owner = ".".join((*path.with_suffix("").parts[1:], symbol))
            require(owner not in seen, f"duplicate body binding: {owner}")
            seen.add(owner)
            name = "body_" + organ + "_" + symbol.lstrip("_")
            code, signature, plan = lower(node, name)
            reference = original(node)
            vectors = {}
            raw = predicate_cases(root, organ, record["cases"])
            for row in raw:
                require(type(row) is list and len(row) == len(node.args.args) + 1 and type(row[-1]) is bool
                        and reference(*row[:-1]) is row[-1], f"{owner}: bad raw example {row!r}")
                facts = project(plan, row[:-1], lambda rule, *args: namespace[rule](*args))
                if facts is not None:
                    require(vectors.setdefault(facts, row[-1]) is row[-1], f"{owner}: lossy projection")
            require(set(vectors.values()) == {False, True}, f"{owner}: both projected outcomes required")
            cases = [[*facts, expected] for facts, expected in vectors.items()]
            code = "// " + organ + "\n" + code
            details = {
                "name": name, "role": "runtime", "group": "bodies", "inputs": signature,
                "source": str(path), "symbol": symbol, "owner": owner,
                "parameters": [a.arg for a in node.args.args], "claim": record["claim"],
                "expression": ast.unparse(node.body[-1].value), "projection": plan,
                "outside": "Field access, literal interning, Python objects outside the domain and caller effects.",
                "proof_source": "formal/rattle/predicates.rt",
            }
            binding = fingerprint([record, raw, details, code, cases, [p.binding for p in projections],
                                   lines[node.decorator_list[0].lineno-1:node.end_lineno]])
            yield Decision(organ, name, signature, code, cases, binding, True, str(path), details,
                           plan, node, raw)
    decorated = {".".join((*path.with_suffix("").parts[1:], n.name))
                 for path, (_, tree) in parsed.items() if path.parts[0] == "src"
                 for n in tree.body if isinstance(n, ast.FunctionDef)
                 if any(isinstance(x, ast.Name) and x.id == "verified" for x in n.decorator_list)}
    require(decorated == seen, f"unbound verified bodies: {decorated ^ seen}")


def predicate_file(decisions):
    return ("\n\n".join(d.code for d in decisions if d.plan is not None) + "\n").encode()


def effect_rules(root, parsed):
    study = root / "formal/rattle"
    records = read(study / "effects.json")
    require(records.keys() == {"writes", "json", "queue", "trace", "worker"}, "missing effect model")
    blocks = (study / "effects.rt").read_text().strip().split("\n\n")
    for block in blocks:
        key, code = block.split("\n", 1)
        match = re.fullmatch(rf"fn ({IDENT})\((.+)\) -> (bool|u32)", code.splitlines()[0])
        require(match and key.startswith("// "), "invalid protocol declaration")
        name, signature, result = match.groups()
        args = dict(item.split(": ") for item in signature.split(", "))
        group = key[3:]
        record = records[group]["rules"].pop(name)
        require(set(record) == {"source", "symbol", "cases", "outside", "claim"}
                and record["outside"] and record["claim"], f"{name}: invalid effect record")
        claim = {**record, "anchor": f'"{name}"'}
        cases = claim["cases"]
        require(cases and len({tuple(c[:-1]) for c in cases}) == len(cases)
                and len({c[-1] for c in cases}) > 1, f"{name}: repeated or vacuous examples")
        for case in cases:
            require(len(case) == len(args) + 1 and all(
                type(x) is bool if kind == "bool" else type(x) is int and 0 <= x < 2**32
                for x, kind in zip(case, [*args.values(), result], strict=True)
            ), f"{name}: invalid example {case}")
        bound = fingerprint([code, claim, hook(root, claim, name, len(args), parsed)])
        details = {"name": name, "inputs": args, "result": result, "role": "runtime", "scope": group,
                   "group": "effects", "proof_source": "formal/rattle/effects.rt",
                   **{k: v for k, v in record.items() if k != "cases"}}
        yield Decision("", name, args, block, cases, bound, True, record["source"], details)
    require(all(not item["rules"] and item["flow"] and item["open"] for item in records.values()),
            "unmatched protocol rules or missing boundaries")


# These registered wrappers delegate calculations to imported engine modules.
COMPONENT_ENGINES = {
    "annex_knowledge_routing": "annex_knowledge_router",
    "bridge_campaign_dag_validation": "bridge_campaign_dag",
    "engine_room_demo": "demo",
    "derived_fact_provider_runtime": "derived_fact_provider_engine",
}


VALUE_HOSTS = {
    "receipt": "src/microcosm_core/receipts.py",
    "worker": "src/microcosm_core/component_replay_worker.py",
    "schema": "src/microcosm_core/schemas.py",
    "queue": "src/microcosm_core/engine_room/metabolism_runtime.py",
    "harness": "src/microcosm_core/organs/_crown_jewel_common.py",
    "replay": "src/microcosm_core/component_replay.py",
    "projection": "src/plectis/rattle/_projection.py",
}


def exact_computation(name, args, contract):
    # Keep this numeric subset explicit. A lower bound or a self-referential
    # equation could admit several results even if a constant mutant fails.
    equations = re.findall(r"\bensures exact\s*\{\s*result ≡ ([^{}]+)\}", contract)
    require(len(equations) == 1 and re.fullmatch(r"[a-z0-9_\s()+*/&|\-]+", equations[0])
            and not re.search(r"\bresult\b", equations[0])
            and all(re.search(rf"\b{arg}\b", equations[0]) for arg in args),
            f"{name}: missing exact equation or unbound input")


def value_rule(root, block, metadata, registry, parsed):
    """Bind a computed result to one declared Python use and its observed inputs."""
    heading, code = block.split("\n", 1)
    match = re.fullmatch(rf"fn ({IDENT})\((.+)\) -> (u32)", code.splitlines()[0])
    require(match, f"invalid computation signature in {heading}")
    name, signature, result = match.groups()
    record = metadata.pop(name, None)
    require(isinstance(record, dict), f"unknown or duplicate computation {name}")
    organ = record["organ"]
    fields = {"source", "symbol", "claim", "outside", "cases", "organ"}
    if "calculation" in record:
        fields.add("calculation")
    if organ:
        require(organ in registry, f"{name}: unknown component")
        owner = "src/" + registry[organ]["runner"].replace(".", "/") + ".py"
        if organ in COMPONENT_ENGINES and record["source"] != owner:
            owner = f"src/microcosm_core/engine_room/{COMPONENT_ENGINES[organ]}.py"
        group = organ
    else:
        fields.add("scope")
        group = record["scope"]
        require(group in VALUE_HOSTS, f"{name}: unknown shared owner")
        owner = VALUE_HOSTS[group]
    require(heading == "// " + group and set(record) == fields and record["source"] == owner
            and all(type(record[k]) is str and record[k].strip() for k in fields - {"cases", "organ"}),
            f"{name}: wrong computation binding or scope")
    pairs = [item.split(": ") for item in signature.split(", ")]
    args = dict(pairs)
    require(len(pairs) == len(args) and all(t in {"bool", "u32"} for t in args.values()),
            f"{name}: invalid arguments")
    contract, boundary, body = code.partition("\n{")
    require(boundary, f"{name}: missing computation body")
    exact_computation(name, args, contract)
    if "calculation" in record:
        expected = record["calculation"] + "(" + ", ".join(args) + ")"
        require(body.strip() == expected + "\n}", f"{name}: different arithmetic implementation")
    cases = record["cases"]
    require(type(cases) is list and cases, f"{name}: missing examples")
    check_cases(name, args, cases, result=result)
    claim = {**record, "anchor": f'"{name}"'}
    projected = group == "projection"
    binding = hook(root, claim, None if projected else name, len(args), parsed)
    _, tree = parsed[Path(owner)]
    symbol = record["symbol"]
    caller, = [fn for fn in tree.body if isinstance(fn, ast.FunctionDef) and fn.name == symbol]
    call_name = "dispatch" if projected else "decide"
    calls = [n for n in ast.walk(caller) if isinstance(n, ast.Call)
             and isinstance(n.func, ast.Name) and n.func.id == call_name
             and n.args and isinstance(n.args[0], ast.Constant) and n.args[0].value == name]
    require(len(calls) == 1 and not calls[0].keywords and len(calls[0].args) == len(args) + 1,
            f"{name}: missing or ambiguous call")
    call = calls[0]
    validate_value_use(tree, caller, call, name)
    details = {"name": name, "inputs": args, "result": result, "role": "runtime",
               "group": "values", "proof_source": "formal/rattle/values.rt",
               "line": call.lineno, "arguments": [ast.unparse(arg) for arg in call.args[1:]],
               "postconditions": re.findall(r"ensures ([a-z0-9_]+) ", contract),
               **{k: v for k, v in record.items() if k not in {"cases", "organ"}}}
    bound = fingerprint([code, record, binding, details])
    return Decision(organ, name, args, block, cases, bound, True, owner, details)


def arithmetic_rules(root=ROOT):
    # Helpers have no separate host entry point. Each calling contract is
    # proved against the helper's guarantees in the same Rattle crate.
    from types import SimpleNamespace

    for code in (root / "formal/rattle/arithmetic.rt").read_text().strip().split("\n\n"):
        match = re.fullmatch(rf"fn ({IDENT})\((.+)\) -> u32", code.splitlines()[0])
        require(match and "ensures exact " in code, "invalid arithmetic helper")
        name, signature = match.groups()
        args = dict(x.split(": ") for x in signature.split(", "))
        exact_computation(name, args, code.partition("\n{")[0])
        yield SimpleNamespace(name=name, args=args, code=code)


def value_rules(root, parsed):
    study = root / "formal/rattle"
    records = read(study / "values.json")
    registry = index(read(root / "core/organ_registry.json")["implemented_organs"])
    blocks = re.split(r"\n\n(?=// )", (study / "values.rt").read_text().strip())
    decisions = [value_rule(root, block, records, registry, parsed) for block in blocks]
    require(not records, f"unmatched calculation records: {list(records)}")
    require({d.details["calculation"] for d in decisions if "calculation" in d.details}
            == {item.name for item in arithmetic_rules(root)}, "missing or unused arithmetic helper")
    require({d.organ for d in decisions if d.organ} == registry.keys(),
            "every component needs a bound computation")
    require({d.details["scope"] for d in decisions if not d.organ} == VALUE_HOSTS.keys(),
            "missing computation owner")
    return decisions


def scope_bytes(decisions):
    registry = index(read(ROOT / "core/organ_registry.json")["implemented_organs"])
    components = scope(ROOT, registry, decisions)
    for organ, packet in read(STUDY / "outcomes.json").items():
        entry = components[organ]
        require(not entry["entry_issue"], f"unresolved public runner: {organ}")
        entry.update(flow=packet["flow"], open=packet["open"], whole_component_proved=False)
    shared = read(STUDY / "shared.json")
    effects = read(STUDY / "effects.json")
    for key, item in {**shared, **effects}.items():
        item["rules"] = [d.details for d in decisions if d.details and d.details.get("scope") == key
                         and d.details.get("group") != "values"]
    values = {host: [d.details for d in decisions if d.details and d.details.get("group") == "values"
                     and d.details.get("scope") == host] for host in VALUE_HOSTS}
    inventory = {"values": values, "components": components, "shared": shared, "effects": effects,
                 "priority": {d.name: list(d.args) for d in decisions
                              if d.name in {"replay_state", "replay_report", "replay_producer", "replay_drift"}}}
    return (json.dumps(inventory, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode()


def inventory(root=ROOT):
    parsed = {}
    decisions = [d for group in ("decisions", "behavior", "outcomes", "shared")
                 for d in component_rules(root, group, parsed)]
    projections = list(projection_rules(root, parsed))
    decisions.extend(projections)
    decisions.extend(effect_rules(root, parsed))
    computed = value_rules(root, parsed)
    decisions.extend(computed)
    projections.extend(d for d in computed if d.details.get("scope") == "projection")
    decisions.extend(predicate_rules(root, parsed, projections))
    decisions.extend(lifecycle_rules(root, parsed))
    decisions.extend([packing_rule(root), replay_rule(root)])
    require(len({d.name for d in decisions}) == len(decisions), "duplicate rule across groups")
    return decisions


def generated_code(decisions, native_digest):
    # Keep the installed API independent of checkout paths and data-file layout.
    # Emit ordinary literals, with no evaluation of text from the claim files.
    entries = {}
    for decision in decisions:
        if decision.organ:
            entries.setdefault(decision.organ, []).append(decision.details)
    lines = [render(decisions, arithmetic=list(arithmetic_rules())), f"NATIVE_SHA256 = {native_digest!r}", "", "COMPONENT_RULES = {"]
    for organ, rows in entries.items():
        lines.append(f"    {organ!r}: [")
        for row in rows:
            lines.append("        {")
            lines.extend(f"            {key!r}: {value!r}," for key, value in row.items())
            lines.append("        },")
        lines.append("    ],")
    lines.extend(["}", "", "BODY_PLANS = {"])
    for d in decisions:
        if d.plan is not None:
            lines.append(f"    {d.details['owner']!r}: ({d.name!r}, {d.plan!r}),")
    return "\n".join([*lines, "}", ""])


def check_runtime(decisions):
    from plectis.rattle import decide
    for d in decisions:
        for case in d.cases:
            got = decide(d.name, *case[:-1])
            require(type(got) is type(case[-1]) and got == case[-1],
                    f"wrong runtime answer: {d.name} {case}")


def evidence(decisions):
    paths = ["formal/rattle/arithmetic.rt", "formal/rattle/values.json", "formal/rattle/values.rt",
             "scripts/check/rattle_bindings.py", "scripts/check/rattle_contracts.py",
             "scripts/check/check_rattle_flow.py", "scripts/check/rattle_bodies.py", "scripts/check/rattle_exercise.py",
             "formal/rattle/bodies.json", "formal/rattle/effects.json", "formal/rattle/effects.rt",
             "formal/rattle/projection.rt", "scripts/check/rattle_scope.py", "src/microcosm_core/runtime_shell.py",
             "formal/rattle/lifecycle.rt", "formal/rattle/Lib.antt", "formal/rattle/packing.rt",
             "formal/components/budget_packing/BudgetPacking.dfy",
             "scripts/check/check_rattle.py", "scripts/check/rattle_toolchain.py",
             "scripts/check/rattle_parity.py", "scripts/check/rattle_codegen.py",
             "src/plectis/rattle/__init__.py",
             "src/plectis/components/budget_packing/__init__.py",
             "src/plectis/components/budget_packing/_adapter.py",
             "src/plectis/components/budget_packing/_generated/BudgetPacking.py"]
    paths.extend(["formal/rattle/bindings.json", "formal/rattle/outcomes.json",
                  "formal/rattle/shared.json", "formal/rattle/shared.rt"])
    registry = read(ROOT / "core/organ_registry.json")["implemented_organs"]
    paths += sorted({d.source for d in decisions} |
                    {"src/" + r["runner"].replace(".", "/") + ".py" for r in registry} |
                    {d.details["derivation"]["source"] for d in decisions if d.details and "derivation" in d.details})
    organs = sorted({d.organ for d in decisions if d.organ})
    return {
        "schema": "plectis.rattle.decisions.v5",
        "status": "pass",
        "authority_ceiling": "Total Rattle contracts on normalized bool and u32 inputs at MIR.",
        "anti_claim": "No proof of the Python callers, data extraction, whole components or native execution.",
        "receipt_paths": [str(RECORD.relative_to(ROOT))],
        "toolchain": PINS,
        "arithmetic_helpers": [d.name for d in arithmetic_rules()],
        "value_count": sum(1 for d in decisions if d.details and d.details["group"] == "values"),
        "predicate_count": sum(d.plan is not None for d in decisions),
        "predicate_sha256": digest(predicate_file(decisions)),
        "scope_sha256": digest(scope_bytes(decisions)),
        "sources_sha256": {p: retained_source(p) if p in WITHHELD else digest((ROOT / p).read_bytes())
                           for p in paths},
        "decision_bindings_sha256": {d.name: d.binding for d in decisions},
        "runtime_rules": {o: [d.name for d in decisions if d.organ == o and d.runtime] for o in organs},
        "reference_only": {d.organ: d.name for d in decisions if not d.runtime},
        "boolean_count": sum(type(d.cases[0][-1]) is bool for d in decisions),
        "shared_rules": [d.name for d in decisions if not d.organ],
        "decision_count": sum(bool(d.organ) for d in decisions),
        "example_count": sum(len(d.cases) for d in decisions),
    }


def retained_source(path):
    """The saved record's digest of a source file this export withholds."""
    value = read(RECORD).get("sources_sha256", {}).get(path)
    require(type(value) is str and re.fullmatch("[0-9a-f]{64}", value), f"{path}: no retained source digest")
    return value


def scan_record(data):
    scan = scan_json_payload(data, path=data["receipt_paths"][0],
                             forbidden_classes=load_forbidden_classes(ROOT / "core/private_state_forbidden_classes.json"))
    require(scan["status"] == PASS, "Rattle record failed secret exclusion scan")
    return {k: scan[k] for k in ("status", "hit_count", "blocking_hit_count")}


def check_record(record, expected):
    results = record.get("results", {})
    bindings = record.get("decision_bindings_sha256", {})
    for key, value in expected["decision_bindings_sha256"].items():
        require(bindings.get(key) == value, f"stale Rattle source or claim: {key}")
    artifacts = {"linux_executable", "macos_executable", "linux_theorem", "macos_theorem", "program",
                 "library", "library_theorem", "library_program", "portable_module"}
    require(results.keys() == artifacts | {"rejected_constant_returns", "rejected_value_returns", "interpreted_examples",
            "python_comparisons", "packing_steps", "budget_mutant_rejected",
            "body_parity", "native_comparisons", "replay_priority_mutant_rejected"}, "wrong result fields")
    body = {**expected, "results": results}
    require(fingerprint(record) == fingerprint({**body, "secret_exclusion_scan": scan_record(body)}),
            "stale verification inputs")
    require(not expected["reference_only"] and all(expected["runtime_rules"].values()), "component with no runtime binding")
    require(results.get("rejected_constant_returns") == {"true": expected["boolean_count"],
                                                        "false": expected["boolean_count"]},
            "missing mutation controls")
    require(type(results.get("rejected_value_returns")) is int
            and results["rejected_value_returns"] == expected["value_count"],
            "missing computation mutation controls")
    require(results.get("budget_mutant_rejected") is True, "budget mutant missing")
    require(results.get("interpreted_examples") == expected["example_count"], "example count mismatch")
    for artifact in artifacts:
        require(re.fullmatch("[0-9a-f]{64}", results[artifact]), f"invalid {artifact} digest")
    require(results["linux_theorem"] == results["macos_theorem"], "target theorems differ")
    require(results["replay_priority_mutant_rejected"] is True, "replay mutant missing")
    require(type(results["native_comparisons"]) is int
            and results["native_comparisons"] >= expected["example_count"], "missing native comparisons")
    counts = results["body_parity"]
    require(type(counts) is dict and all(type(n) is int for n in counts.values())
            and counts.keys() == {"comparisons", "exceptions", "fallbacks", "predicates"}
            and counts["predicates"] == expected["predicate_count"]
            and 0 <= counts["exceptions"] <= counts["fallbacks"] < counts["comparisons"]
            and counts["comparisons"] - counts["fallbacks"] >= 2 * counts["predicates"],
            "invalid body comparison counts")
    parity = results["python_comparisons"]
    require(results["packing_steps"] == parity.get("provider_context_recipe_budget_policy"),
            "packing step comparison count mismatch")
    require(parity.keys() == PARITY.keys() and parity.keys() <= expected["runtime_rules"].keys()
            and all(type(x) is int and x > 0 for x in parity.values()), "invalid Python comparison counts")


def write_atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        out.write(content)
    Path(out.name).chmod(0o644)
    Path(out.name).replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", type=Path, metavar="RATTLE_ROOT",
                        help="run the pinned toolchain from this local source tree")
    parser.add_argument("--record", action="store_true", help="retain a new reviewed proof run and Python module")
    parser.add_argument("--build", action="store_true", help="retain the checked native library for this checkout")
    args = parser.parse_args()
    if (args.record or args.build) and not args.verify:
        parser.error("--record and --build require --verify RATTLE_ROOT")
    decisions = inventory()
    require(not (WITHHELD and args.verify), "cannot rerun the prover where a derivation source is withheld")
    baseline = evidence(decisions)
    # Neither verification nor regeneration may consult a previously built library.
    os.environ["PLECTIS_RATTLE_BACKEND"] = "python"
    if args.record:
        # Supply the new rules for host comparisons in memory. No files are
        # replaced until the full proof run, controls and runtime checks pass.
        from types import ModuleType
        module = ModuleType("plectis.rattle._generated")
        exec(compile(generated_code(decisions, None), str(GENERATED), "exec", dont_inherit=True), vars(module))
        sys.modules[module.__name__] = module
    else:
        require((STUDY / "predicates.rt").read_bytes() == predicate_file(decisions), "stale lowered predicates")
        record = read(RECORD)
        require(digest(SCOPE.read_bytes()) == baseline["scope_sha256"], "stale Rattle scope")
        check_record(record, baseline)
        compiled = generated_code(decisions, record["results"]["library"]).encode()
        require(GENERATED.read_bytes() == compiled and digest(compiled) == record["results"]["portable_module"],
                "stale generated Rattle backend")
    check_runtime(decisions)
    if args.verify:
        results, library = verify(args.verify.resolve(), STUDY, decisions)
        require(evidence(inventory()) == baseline, "verification inputs changed during execution")
        compiled = generated_code(decisions, results["library"]).encode()
        results["portable_module"] = digest(compiled)
        fresh = {**baseline, "results": results}
        fresh["secret_exclusion_scan"] = scan_record(fresh)
        check_record(fresh, baseline)
        if args.record:
            report = scope_bytes(decisions)
            require(digest(report) == baseline["scope_sha256"], "scope changed during execution")
            write_atomic(STUDY / "predicates.rt", predicate_file(decisions))
            write_atomic(SCOPE, report)
            write_atomic(GENERATED, compiled)
            write_atomic(RECORD, (json.dumps(fresh, indent=2, sort_keys=True) + "\n").encode())
            record = fresh
        else:
            for key in results:
                require(results[key] == record["results"][key], f"Rattle {key} changed")
        if args.build:
            path = ROOT / ".microcosm/rattle" / (results["library"] + ".dylib")
            write_atomic(path, library)
            print(f"Rattle: installed {path.relative_to(ROOT)}")
    label = "fresh theorem and verdict checks" if args.verify else "retained bindings only, prover not run"
    runtime = baseline["runtime_rules"]
    print(f"Rattle: {baseline['decision_count']} component decisions, "
          f"{sum(map(len, runtime.values()))} runtime bindings across {len(runtime)} components, "
          f"{len(baseline['shared_rules'])} additional rules, {baseline['example_count']} examples ({label}).")
    for path, symbol in sorted(WITHHELD.items()):
        print(f"Rattle: {path} is withheld from this export; the retained digest of {symbol} was used, not recomputed.")


if __name__ == "__main__":
    main()
