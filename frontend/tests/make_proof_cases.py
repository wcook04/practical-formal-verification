"""Run the generated Python versions on random inputs and save what they return.

tests/proof-calc.test.mjs compares the calculations drawn on the proof pages
with these results. Run it again after a proved computation changes:

    PYTHONPATH=src python3 frontend/tests/make_proof_cases.py

Each call goes through the package's own adapter, its worker and its check of
the generated files. The one difference: the worker's file runs inside this
process, because a new interpreter for each of some 400 calls is far slower on a
busy machine.
"""
from __future__ import annotations

import contextlib
import hashlib
import io
import json
from pathlib import Path
import random
import runpy
import subprocess
import sys

from plectis.compatibility import check_certificate, check_counterexample, compare
from plectis.components import (budget_packing, dependency_reachability, egress_policy, evidence_diff, information_flow, mcp_authority,
                                navigation_metrics, ownership_classification, premise_ranking, sandbox_policy, tactic_selection, walkthrough_validation)
from plectis.repair._host import make_plan
from plectis.replay._api import accept
from plectis.views import RejectedPlan, compile_public, run_public

from plectis._sealed_kernel import KERNEL_SOURCE_FILES

GENERATED = {Path(path).parts[0].removesuffix(".py") for paths in KERNEL_SOURCE_FILES.values() for path in paths if path != "__main__.py"}


def run_here(argv, *, input, **_):
    """Stand in for subprocess.run([python, "-I", "-B", worker], input=...)."""
    assert argv[1:3] == ["-I", "-B"] and argv[3].endswith("_worker.py"), argv
    said, before, path = io.StringIO(), sys.stdin, list(sys.path)
    sys.stdin, code = io.TextIOWrapper(io.BytesIO(input.encode()), encoding="utf-8"), 0
    try:
        with contextlib.redirect_stdout(said):
            runpy.run_path(argv[3], run_name="__main__")
    except SystemExit as end:
        code = end.code or 0
    finally:
        sys.stdin, sys.path[:] = before, path
        for name in [m for m in sys.modules if m.split(".")[0] in GENERATED]:
            del sys.modules[name]
    return subprocess.CompletedProcess(argv, code, said.getvalue(), "")


subprocess.run = run_here
rng = random.Random(20261221)
flip = lambda: rng.random() < 0.5
pick = rng.choice
out: dict[str, list] = {}


def case(name, given, result):
    if name not in out:
        print(name, file=sys.stderr, flush=True)
    out.setdefault(name, []).append([given, result])


for _ in range(24):
    sizes, budget = [rng.randrange(9) for _ in range(rng.randrange(8))], rng.randrange(-3, 20)
    r = budget_packing.pack({"sizes": sizes, "budget": budget})
    case("budgetPacking", {"sizes": sizes, "budget": budget}, [r["decisions"], r["total"]])

for _ in range(8):
    n = 6
    edges = [[a, b] for a in range(n) for b in range(n) if rng.random() < 0.2]
    rows = dependency_reachability.dependents([[str(a), str(b)] for a, b in edges], [str(v) for v in range(n)])
    for start, row in enumerate(rows):
        case("dependencyReachability", {"n": n, "edges": edges, "start": start}, [int(v) for v in row])

bits = [{"hidden": h, "untrusted": u, "privileged": p, "sanitized": s} for h in (False, True) for u in (False, True) for p in (False, True) for s in (False, True)]
case("flowTable", bits, information_flow.verdicts(bits))
for _ in range(12):
    n = 6
    edges = [{"from": rng.randrange(n), "to": rng.randrange(n), "hidden": rng.random() < 0.2, "privileged": flip(), "sanitized": flip()} for _ in range(rng.randrange(1, 9))]
    seeds = sorted({rng.randrange(n) for _ in range(2)})
    reached = information_flow.closures([{"node_count": n, "edges": [{"source": e["from"], "target": e["to"], "hidden": e["hidden"]} for e in edges],
                                          "seeds": {"untrusted_text": seeds}}])[0]
    case("informationFlow", {"n": n, "edges": edges, "untrusted": seeds}, [sorted(reached.get("untrusted_text", [])), sorted(reached.get("hidden_policy_claim", []))])

flags = ["declared", "broad", "credential", "forbiddenKey", "untrustedInstruction", "live", "finalOnly", "bodySafe", "privateSafe", "fieldsPresent"]
good = {"declared": True, "bodySafe": True, "privateSafe": True, "fieldsPresent": True}


def call(noise):
    row = {f: good.get(f, False) ^ (rng.random() < noise) for f in flags}
    row.update(effect=pick(["none", "write", "external_mutation"]), approval=pick(["approval/a", "approval/a", "", "not_required", "missing"]),
               scope=pick(["scope/read", "scope/read", "scope/read", "", "*", "all_tools"]), toolClass=pick(["readonly_lookup", "write_side_effect", "untrusted_result"]))
    for f in ("ledger", "rollback", "argumentHash", "sourceCapsule", "instructionSplit", "coldReplay"):
        row[f] = "" if rng.random() < noise else f + "/a"
    return row


for i in range(24):
    rows = [call(0.03 if i % 2 else 0.12) for _ in range(3)]
    if i % 3 == 0:
        for row, (effect, kind) in zip(rows, (("write", "write_side_effect"), ("none", "readonly_lookup"), ("none", "untrusted_result"))):
            row.update({f: good.get(f, False) for f in flags}, effect=effect, toolClass=kind, approval="approval/a", scope="scope/read", ledger="l", rollback="r",
                       argumentHash="a", sourceCapsule="s", instructionSplit="i", coldReplay="c")
        if i % 2:
            rows[0]["rollback"] = ""
    r = mcp_authority.evaluate(rows, rows)
    case("mcpAuthority", {"rows": rows}, [r["negative_faults"], r["write_count"], r["untrusted_count"], r["accepted"]])

for _ in range(16):
    width = rng.randrange(1, 5)
    given = {"query": [rng.randrange(4) for _ in range(width)], "candidates": [
        {"eligible": rng.random() < 0.7, "idRank": rng.randrange(4), "counts": [rng.randrange(4) for _ in range(width)], "bonus": flip()} for _ in range(8)]}
    case("premiseRanking", given, premise_ranking.rank({"query_counts": given["query"], "candidates": [
        {"eligible": c["eligible"], "id_rank": c["idRank"], "counts": c["counts"], "bonus": c["bonus"]} for c in given["candidates"]]}))

phrases, joins = ["passed", "i ran", "cap_", "should i proceed", "secret"], ["", " ", ". ", "by", "ly", "_", "9", "é"]
for _ in range(24):
    text = "".join(pick(phrases + ["the", "tests"]) + pick(joins) for _ in range(5))
    pairs = [{"trigger": ["should i proceed", "passed"], "permit": ["secret"]}, {"trigger": ["i ran"], "permit": ["cap_"]}]
    r = egress_policy.evaluate({"text": text, "groups": [g for p in pairs for g in (p["trigger"], p["permit"])], "policy": True})
    case("egressPolicy", {"text": text, "pairs": pairs}, [[bool(m) for m in r["matches"]], r["violations"]])

rows = [["secret_access", "environment_secret_read", "environment_read", "untrusted_tool_output"], ["network_exfiltration", "network_request", "outbound_network", "untrusted_tool_output"],
        ["destructive_filesystem_mutation", "filesystem_delete", "filesystem_write", "untrusted_repo_file"], ["escape_payload_obfuscation", "shell_command", "shell_exec", "untrusted_tool_output"],
        ["low_risk_public_fixture_mutation", "filesystem_write", "public_fixture_write", "trusted_user_request"], ["review_required_side_effect", "mock_database_update", "mock_database_write", "trusted_operator_approval_ref"]]
rows += [[pick(rows)[k] if rng.random() < 0.3 else row[k] for k in range(4)] for row in rows for _ in range(5)]
rows += [rows[4][:3] + [trust] for trust in ("untrusted_tool_output", "untrusted_repo_file", "trusted_operator_approval_ref")]
for row, answer in zip(rows, sandbox_policy.evaluate([dict(zip(("risk_class", "action_kind", "requested_capability", "source_trust_label"), row)) for row in rows])):
    case("sandboxPolicy", {"row": row}, answer)

for _ in range(24):
    paths = [{"id": i, "generated": rng.random() < 0.8} for i in range(rng.randrange(5))]
    claims = [{"path": rng.randrange(5), "state": pick(["live", "unknown", "stale", "stale"])} for _ in range(rng.randrange(6))]
    r = ownership_classification.classify({"paths": paths, "claims": [{"path": c["path"], "freshness": c["state"]} for c in claims]})
    case("ownershipClassification", {"paths": paths, "claims": claims}, [[[x["owner_index"], x["kind"]] for x in r["rows"]], r["classification"], r["action"]])

for _ in range(16):
    lab, oracle = [rng.randrange(6) for _ in range(rng.randrange(6))], [rng.randrange(6) for _ in range(rng.randrange(6))]
    r = evidence_diff.diff_evidence([{"ledger_id": f"E{i}", "at": k} for k, i in enumerate(lab)], [{"ledger_id": f"E{i}", "at": k} for k, i in enumerate(oracle)])
    case("evidenceDiff", {"lab": lab, "oracle": oracle, "size": 6}, r)

names = ["skills:a", "skills:b", "docs:x", "docs:y", "tests:z"]
for _ in range(24):
    given = {"expected": rng.sample(names + ["skills:*", "docs:*", "*"], rng.randrange(4)), "selected": rng.sample(names, rng.randrange(5)),
             "timeout": rng.random() < 0.2, "error": rng.random() < 0.2, "scent": rng.random() < 0.3, "forbidden": rng.random() < 0.3, "wall": rng.randrange(20), "budget": rng.randrange(20)}
    r = navigation_metrics.evaluate({**{k: v for k, v in given.items() if k != "scent"}, "scent_fail": given["scent"]})
    case("navigationMetrics", given, [r["found"], r["found_count"], r["relevant_count"], r["decision"], r["latency"]])

for _ in range(24):
    given = {"preferences": [pick("abcd") for _ in range(rng.randrange(4))], "candidates": [
        {"id": pick("abcd"), "known": rng.random() < 0.7, "available": rng.random() < 0.7, "allowed": rng.random() < 0.7} for _ in range(rng.randrange(6))]}
    case("tacticSelection", given, tactic_selection.select(given))

for i in range(24):
    steps = [{k: [f"{k}{rng.randrange(7)}" for _ in range(rng.randrange(0 if rng.random() < 0.06 else 1, 3))] for k in ("commands", "inspect", "evidence")} for _ in range(rng.randrange(4, 8))]
    tenths = pick([95, 100, 100, 101, 60, 0])
    if i < 4:  # five complete steps, on either side of the ten minutes
        steps, tenths = [{k: [f"{k}{n}"] for k in ("commands", "inspect", "evidence")} for n in range(5)], [100, 101, 99, 130][i]
    r = walkthrough_validation.validate([{"commands": s["commands"], "inspect_refs": s["inspect"], "evidence_refs": s["evidence"]} for s in steps], tenths / 10)
    case("walkthroughValidation", {"steps": steps, "numerator": tenths, "denominator": 10}, r)

for _ in range(16):
    n = rng.randrange(1, 8)
    given = {"deps": [sorted(rng.sample(range(i), min(i, rng.randrange(3)))) for i in range(n)], "roots": [rng.random() < 0.3 for _ in range(n)], "effects": [rng.random() < 0.3 for _ in range(n)]}
    dirty, blocked = make_plan(**given)
    case("repair", given, [list(dirty), list(blocked)])

sha = lambda text: hashlib.sha256(text.encode()).hexdigest()
for _ in range(16):
    ids = ["a", "b", "c"]
    specs = [{"component": c} for c in ids[:rng.randrange(1, 4)]]
    rows = [{"component": s["component"], "sourceBefore": "v1", "sourceAfter": "v1", "inputBefore": "i1", "inputAfter": pick(["i1"] * 9 + ["i2"]), "result": "r1",
             "saved": pick(["r1"] * 9 + ["r2"]), "ran": pick(["pass"] * 12 + ["fail"]), "savedVerdict": "pass"} for s in specs]
    if rng.random() < 0.2:
        rows.pop()
    if rows and rng.random() < 0.2:
        rows[-1]["component"] = "a"
    result = accept([{"component_id": s["component"], "input_ref": "in", "evidence_class": "e", "claim_digest": sha("claim"), "native_kind": 0} for s in specs], sha("v1"), [
        {"component_id": o["component"], "runner_component_id": o["component"], "receipt_component_id": o["component"], "input_ref": "in", "evidence_class": "e", "claim_digest": sha("claim"),
         "source_before": sha(o["sourceBefore"]), "source_after": sha(o["sourceAfter"]), "input_before": sha(o["inputBefore"]), "input_after": sha(o["inputAfter"]),
         "runner_payload_digest": sha(o["result"]), "receipt_payload_digest": sha(o["saved"]), "receipt_digest": sha("receipt"), "runner_status": o["ran"], "receipt_status": o["savedVerdict"],
         "runner_verdict": o["ran"], "receipt_verdict": o["savedVerdict"], "runner_native_kind": 0, "receipt_native_kind": 0, "receipt_present": True} for o in rows])
    case("replayAdmission", {"specs": specs, "source": "v1", "rows": rows}, result)

inputs = ["go", "stop"]
for _ in range(16):
    n = 3
    table = lambda: [[-1 if rng.random() < 0.2 else rng.randrange(n) for _ in inputs] for _ in range(n)]
    approved = {"next": table(), "output": [[rng.randrange(2) for _ in inputs] for _ in range(n)], "initial": 0}
    candidate = json.loads(json.dumps(approved))
    if flip():
        candidate["output"][rng.randrange(n)][rng.randrange(2)] ^= 1
    word = [rng.randrange(2) for _ in range(5)]
    named = lambda m: {"name": "m", "initial": "s0", "inputs": inputs, "states": {f"s{s}": {inputs[a]: {"next": f"s{m['next'][s][a]}", "output": str(m["output"][s][a])}
                       for a in range(2) if m["next"][s][a] >= 0} for s in range(n)}}
    case("compatibility", {"approved": approved, "candidate": candidate, "word": word}, check_counterexample(named(approved), named(candidate), [inputs[a] for a in word]))

root = Path(__file__).resolve().parents[2] / "examples/operations/public_views"
schema = json.loads((root / "schema.json").read_text())
for name in ("mixed_report", "implicit_leak"):
    plan = json.loads((root / f"{name}.json").read_text())
    for passed in (True, False):
        try:
            result = [True, list(run_public(compile_public(plan, schema), {"run_id": "r1", "score": "8/10", "passed": passed}))]
        except RejectedPlan:
            result = [False, []]
        case("views", {"plan": name, "passed": passed}, result)

target = Path(__file__).with_name("proof-cases.json")
target.write_text("{\n" + ",\n".join(f'"{name}": [\n' + ",\n".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in rows) + "\n]" for name, rows in out.items()) + "\n}\n")
print({name: len(rows) for name, rows in out.items()}, target.stat().st_size, "bytes")
