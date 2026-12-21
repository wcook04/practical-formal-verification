#!/usr/bin/env python3
"""Bind the component decisions to Plectis sources. Only --verify runs Rattle."""
from __future__ import annotations

import argparse
import ast
from dataclasses import dataclass
from hashlib import sha256
import json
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


def hook(root, claim):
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
    return digest("\n".join(lines).encode())


def inventory(root=ROOT):
    study = root / "formal/rattle"
    registry = index(read(root / "core/organ_registry.json")["implemented_organs"])
    atlas = index(read(root / "core/organ_atlas.json")["organs"])
    claims = read(study / "claims.json")
    require(registry.keys() == atlas.keys() == claims.keys(), "registry, atlas and claim IDs differ")
    found = {}
    names = set()
    for path in sorted((study / "decisions").glob("*.rt")):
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
            bound = fingerprint([name, path.stem, code, claim, hook(root, claim),
                                 row["runner"], row["claim_ceiling"]])
            found[organ] = Decision(organ, name, args, code, claim["cases"], bound)
            names.add(name)
    require(found.keys() == registry.keys(), f"missing decisions: {sorted(registry.keys()-found.keys())}")
    return [found[k] for k in sorted(found)]


def evidence(decisions):
    # Bind the harness too. Refreshing a record requires a fresh prover run.
    paths = ["formal/rattle/Lib.antt", "formal/rattle/packing.rt",
             "formal/components/budget_packing/BudgetPacking.dfy",
             "scripts/check/check_rattle.py", "scripts/check/rattle_toolchain.py",
             "scripts/check/rattle_parity.py"]
    paths.extend(f"src/microcosm_core/organs/{organ}.py" for organ in PARITY)
    paths.extend(["src/plectis/components/budget_packing/__init__.py",
                  "src/plectis/components/budget_packing/_adapter.py",
                  "src/plectis/components/budget_packing/_generated/BudgetPacking.py"])
    data = {
        "schema": "plectis.rattle.decisions.v1",
        "status": "pass",
        "authority_ceiling": "Total Rattle decision contracts on normalized bool and u32 inputs at MIR.",
        "anti_claim": "No proof of the Python callers, data extraction, whole components or native execution.",
        "receipt_paths": [str(RECORD.relative_to(ROOT))],
        "toolchain": PINS,
        "sources_sha256": {p: digest((ROOT / p).read_bytes()) for p in paths},
        "decision_bindings_sha256": {d.organ: d.binding for d in decisions},
        "decision_count": len(decisions),
        "example_count": sum(len(d.cases) for d in decisions),
    }
    return data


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
    artifacts = {"linux_executable", "macos_executable", "linux_theorem", "macos_theorem", "program"}
    require(results.keys() == artifacts | {"rejected_constant_returns", "interpreted_examples",
            "python_comparisons", "packing_steps", "budget_mutant_rejected"}, "wrong result fields")
    body = {**expected, "results": results}
    require(fingerprint(record) == fingerprint({**body, "secret_exclusion_scan": scan_record(body)}),
            "stale verification inputs")
    require(results.get("rejected_constant_returns") == {"true": expected["decision_count"],
                                                        "false": expected["decision_count"]},
            "missing mutation controls")
    require(results.get("budget_mutant_rejected") is True, "budget mutant missing")
    require(results.get("interpreted_examples") == expected["example_count"], "example count mismatch")
    for artifact in artifacts:
        require(re.fullmatch("[0-9a-f]{64}", results[artifact]), f"invalid {artifact} digest")
    require(results["linux_theorem"] == results["macos_theorem"], "target theorems differ")
    parity = results["python_comparisons"]
    require(results["packing_steps"] == parity.get("provider_context_recipe_budget_policy"),
            "packing step comparison count mismatch")
    require(parity.keys() == PARITY.keys() and parity.keys() <= bindings.keys()
            and all(type(x) is int and x > 0 for x in parity.values()), "invalid Python comparison counts")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", type=Path, metavar="RATTLE_ROOT",
                        help="run the pinned toolchain from this local source tree")
    parser.add_argument("--record", action="store_true", help="retain fresh full-run evidence")
    args = parser.parse_args()
    if args.record and not args.verify:
        parser.error("--record requires --verify RATTLE_ROOT")
    decisions = inventory()
    baseline = evidence(decisions)
    if args.verify:
        results = verify(args.verify.resolve(), STUDY, decisions)
        require(evidence(inventory()) == baseline, "verification inputs changed during execution")
        record = {**baseline, "results": results}
        record["secret_exclusion_scan"] = scan_record(record)
        if not args.record:
            saved = read(RECORD)
            check_record(saved, baseline)
            for key in results:
                require(results[key] == saved["results"][key], f"Rattle {key} changed")
    else:
        record = read(RECORD)
    check_record(record, baseline)
    if args.record:
        with tempfile.NamedTemporaryFile("w", dir=STUDY, delete=False) as out:
            json.dump(record, out, indent=2, sort_keys=True)
            out.write("\n")
        Path(out.name).chmod(0o644)
        Path(out.name).replace(RECORD)
    label = "fresh theorem and verdict checks" if args.verify else "retained bindings only, prover not run"
    comparisons = record["results"]["python_comparisons"]
    print(f"Rattle: {len(decisions)} decisions, {baseline['example_count']} examples, "
          f"{sum(comparisons.values())} Python comparisons across {len(comparisons)} components "
          f"({label}).")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, RuntimeError, TypeError) as error:
        sys.exit(f"Rattle check failed: {error}")
