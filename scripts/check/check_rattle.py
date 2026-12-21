#!/usr/bin/env python3
"""Bind the component decisions to Plectis sources. Only --verify runs Rattle."""
from __future__ import annotations

import argparse
import ast
from dataclasses import dataclass
from hashlib import sha256
import json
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

GENERATED = ROOT / "src/plectis/rattle/_generated.py"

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


def check_cases(organ, args, cases):
    for case in cases:
        require(type(case) is list and len(case) == len(args) + 1, f"{organ}: wrong arity")
        for x, typ in zip(case, [*args.values(), "bool"], strict=True):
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
        require(any(len(v) == 2 for v in outcomes.values()), f"{organ}: no witness for {name}")


def hook(root, claim, decision=None, arity=0):
    path = Path(claim["source"])
    require(path.parts[0] in {"src", "examples"} and ".." not in path.parts
            and path.suffix == ".py" and (root / path).resolve() == root / path,
            f"invalid source path {path}")
    source = (root / path).read_text(encoding="utf-8")
    symbol = claim["symbol"]
    nodes = [n for n in ast.parse(source).body if isinstance(n, ast.FunctionDef) and n.name == symbol]
    require(len(nodes) == 1, f"{path}: cannot resolve {symbol}")
    node = nodes[0]
    lines = source.splitlines()[node.lineno-1:node.end_lineno]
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
            for n in ast.walk(ast.parse(source))), f"{path}: missing Rattle import")
    return digest("\n".join(lines).encode())


def component_rules(root, group):
    study = root / "formal/rattle"
    registry = index(read(root / "core/organ_registry.json")["implemented_organs"])
    atlas = index(read(root / "core/organ_atlas.json")["organs"])
    claims = read(study / ("claims.json" if group == "decisions" else "behavior.json"))
    require(registry.keys() == atlas.keys() == claims.keys(), "registry, atlas and claim IDs differ")
    found = {}
    names = set()
    for path in sorted((study / group).glob("*.rt")):
        for code in path.read_text(encoding="utf-8").strip().split("\n\n"):
            match = DECISION.fullmatch(code)
            require(match, f"invalid decision block: {path.name} {code[:70]}")
            organ, name, signature, contract, body = match.groups()
            require(organ in registry and organ not in found and name not in names,
                    f"unknown or duplicate decision {organ} / {name}")
            require(atlas[organ]["family"] == path.stem, f"wrong family for {organ}")
            require(not re.search(r'[#"/]|\b(fn|unsafe|requires|ensures|ghost)\b', body),
                    f"{organ}: expected a single pure decision body")
            pairs = [arg.split(": ") for arg in signature.split(", ")]
            args = dict(pairs)
            require(len(args) == len(pairs) and all(re.search(rf"\b{key}\b", contract) for key in args),
                    f"{organ}: missing or duplicate contract parameter")
            claim = claims[organ]
            require(set(claim) == {"claim", "outside", "source", "symbol", "anchor", "cases"}
                    and all(type(v) is str and v.strip() for k, v in claim.items() if k != "cases"),
                    f"invalid claim: {organ}")
            check_cases(organ, args, claim["cases"])
            row = registry[organ]
            runtime = claim["anchor"] == f'"{name}"'
            require(runtime or group == "decisions", f"{organ}: no backend call")
            source_hash = hook(root, claim, name if runtime else None, len(args))
            bound = fingerprint([name, path.stem, code, claim, source_hash,
                                 row["runner"], row["claim_ceiling"]])
            details = {
                "name": name, "role": "runtime" if runtime else "reference_only",
                "inputs": args, "claim": claim["claim"], "outside": claim["outside"],
                "source": claim["source"], "symbol": claim["symbol"],
                "proof_source": path.relative_to(root).as_posix(),
            }
            found[organ] = Decision(organ, name, args, code, claim["cases"], bound, runtime,
                                    claim["source"], details)
            names.add(name)
    require(found.keys() == registry.keys(), f"missing decisions: {sorted(registry.keys()-found.keys())}")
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


def inventory(root=ROOT):
    decisions = (component_rules(root, "decisions") + component_rules(root, "behavior")
                 + [packing_rule(root), replay_rule(root)])
    require(len({d.name for d in decisions}) == len(decisions), "duplicate rule across groups")
    return decisions


def generated_code(decisions, native_digest):
    # Keep the installed API independent of checkout paths and data-file layout.
    # Emit ordinary literals, with no evaluation of text from the claim files.
    entries = {}
    for decision in decisions:
        if decision.organ:
            entries.setdefault(decision.organ, []).append(decision.details)
    lines = [render(decisions), f"NATIVE_SHA256 = {native_digest!r}", "", "COMPONENT_RULES = {"]
    for organ, rows in entries.items():
        lines.append(f"    {organ!r}: [")
        for row in rows:
            lines.append("        {")
            lines.extend(f"            {key!r}: {value!r}," for key, value in row.items())
            lines.append("        },")
        lines.append("    ],")
    return "\n".join([*lines, "}", ""])


def check_runtime(decisions):
    from plectis.rattle import decide
    for d in decisions:
        for case in d.cases:
            got = decide(d.name, *case[:-1])
            require(type(got) is type(case[-1]) and got == case[-1],
                    f"wrong runtime answer: {d.name} {case}")


def evidence(decisions):
    paths = ["formal/rattle/Lib.antt", "formal/rattle/packing.rt",
             "formal/components/budget_packing/BudgetPacking.dfy",
             "scripts/check/check_rattle.py", "scripts/check/rattle_toolchain.py",
             "scripts/check/rattle_parity.py", "scripts/check/rattle_codegen.py",
             "src/plectis/rattle/__init__.py",
             "src/plectis/components/budget_packing/__init__.py",
             "src/plectis/components/budget_packing/_adapter.py",
             "src/plectis/components/budget_packing/_generated/BudgetPacking.py"]
    paths += sorted({d.source for d in decisions})
    organs = sorted({d.organ for d in decisions if d.organ})
    return {
        "schema": "plectis.rattle.decisions.v2",
        "status": "pass",
        "authority_ceiling": "Total Rattle contracts on normalized bool and u32 inputs at MIR.",
        "anti_claim": "No proof of the Python callers, data extraction, whole components or native execution.",
        "receipt_paths": [str(RECORD.relative_to(ROOT))],
        "toolchain": PINS,
        "sources_sha256": {p: digest((ROOT / p).read_bytes()) for p in paths},
        "decision_bindings_sha256": {d.name: d.binding for d in decisions},
        "runtime_rules": {o: [d.name for d in decisions if d.organ == o and d.runtime] for o in organs},
        "reference_only": {d.organ: d.name for d in decisions if not d.runtime},
        "decision_count": sum(bool(d.organ) for d in decisions),
        "example_count": sum(len(d.cases) for d in decisions),
    }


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
    require(results.keys() == artifacts | {"rejected_constant_returns", "interpreted_examples",
            "python_comparisons", "packing_steps", "budget_mutant_rejected",
            "native_comparisons", "replay_priority_mutant_rejected"}, "wrong result fields")
    body = {**expected, "results": results}
    require(fingerprint(record) == fingerprint({**body, "secret_exclusion_scan": scan_record(body)}),
            "stale verification inputs")
    require(all(expected["runtime_rules"].values()), "component with no runtime binding")
    require(results.get("rejected_constant_returns") == {"true": expected["decision_count"],
                                                        "false": expected["decision_count"]},
            "missing mutation controls")
    require(results.get("budget_mutant_rejected") is True, "budget mutant missing")
    require(results.get("interpreted_examples") == expected["example_count"], "example count mismatch")
    for artifact in artifacts:
        require(re.fullmatch("[0-9a-f]{64}", results[artifact]), f"invalid {artifact} digest")
    require(results["linux_theorem"] == results["macos_theorem"], "target theorems differ")
    require(results["replay_priority_mutant_rejected"] is True, "replay mutant missing")
    require(type(results["native_comparisons"]) is int
            and results["native_comparisons"] >= expected["example_count"], "missing native comparisons")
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
    baseline = evidence(decisions)
    # Neither verification nor regeneration may consult a previously built library.
    os.environ["PLECTIS_RATTLE_BACKEND"] = "python"
    if args.record:
        # Supply the new rules for host comparisons in memory. No files are
        # replaced until the full proof run, controls and runtime checks pass.
        from types import ModuleType
        module = ModuleType("plectis.rattle._generated")
        exec(compile(generated_code(decisions, None), str(GENERATED), "exec"), vars(module))
        sys.modules[module.__name__] = module
    else:
        record = read(RECORD)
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
          f"{sum(map(len, runtime.values()))} live calls across {len(runtime)} components, "
          f"shared replay classifier and packing step, {baseline['example_count']} examples ({label}).")


if __name__ == "__main__":
    main()
