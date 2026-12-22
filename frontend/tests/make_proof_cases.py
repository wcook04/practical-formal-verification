"""Run the generated Python versions on random inputs and save what they return.

tests/proof-calc.test.mjs compares the calculations drawn on the proof pages
with these results. Run it again after a proved computation or a broken copy
changes (it needs node, which gives it the inputs the pages open with):

    PYTHONPATH=src python3 frontend/tests/make_proof_cases.py

Each call goes through the package's own adapter, its worker and its check of
the generated files. The one difference: the worker's file runs inside this
process and the generated modules are imported once, because a new interpreter
for each call is far slower on a busy machine.

The broken copies in formal/**/negative are run too. Dafny rejected them, so it
generated no Python for them: COPIES below makes the same change in the Python
generated for the proved version, in memory, and stops if the text to change is
not there exactly once. The file saves only the results that differ from the
proved version's.

A longer comparison, 250 more inputs for each computation, saved elsewhere:

    PYTHONPATH=src python3 frontend/tests/make_proof_cases.py 250 /tmp/more.json
    PROOF_CASES=/tmp/more.json node --test frontend/tests/proof-calc.test.mjs
"""
from __future__ import annotations

import contextlib
import hashlib
import importlib
import io
import itertools
import json
from pathlib import Path
import random
import runpy
import subprocess
import sys

from plectis.compatibility import check_counterexample
from plectis.compatibility._api import _certificate, _machine, check_certificate
from plectis.components import (budget_packing, dependency_reachability, egress_policy, evidence_diff, information_flow, mcp_authority,
                                navigation_metrics, ownership_classification, premise_ranking, sandbox_policy, tactic_selection, walkthrough_validation)
from plectis.repair._host import make_plan
from plectis.replay._api import _encode_observation, _encode_spec, _token, accept
from plectis.views import RejectedPlan, compile_public, run_public
from plectis._sealed_kernel import KERNEL_SOURCE_FILES

MORE = int(sys.argv[1]) if len(sys.argv) > 1 else 6
TARGET = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).with_name("proof-cases.json")
ROOT = Path(__file__).resolve().parents[2]
top = lambda paths: {Path(path).parts[0].removesuffix(".py") for path in paths if path != "__main__.py"}
GENERATED = set().union(*map(top, KERNEL_SOURCE_FILES.values()))
run_process, run_path = subprocess.run, runpy.run_path
loaded: dict[tuple, dict] = {}
copy = None  # the broken copy being run, or None for the proved version


def changed(source, function, old, new):
    """Make one change inside one generated function; the old text must be there exactly once."""
    head = f"    def {function}("
    assert source.count(head) == 1, function
    start = source.index(head)
    end = min(i for i in (source.find("\n    @staticmethod", start), source.find("\n\nclass ", start), len(source)) if i > 0)
    assert source[start:end].count(old) == 1, f"{function}: the generated text to change is not there exactly once: {old}"
    return source[:start] + source[start:end].replace(old, new) + source[end:]


@contextlib.contextmanager
def kernel(generated, name):
    """The package's own checked import, done once for the proved version and once for each broken copy."""
    key = (name, copy)
    if key not in loaded:
        space = run_path(str(ROOT / "src/plectis/_sealed_kernel.py"))
        if copy:
            inside = space["sealed_kernel"].__wrapped__.__globals__
            read, (_, _, _, module, function, old, new) = inside["read_kernel_snapshot"], COPIES[copy]

            def read_changed(folder, which):
                files = read(folder, which)
                return {**files, f"{module}.py": changed(files[f"{module}.py"].decode(), function, old, new).encode()}
            inside["read_kernel_snapshot"] = read_changed
        with space["sealed_kernel"](Path(generated), name):
            for module in sorted(top(KERNEL_SOURCE_FILES[name])):
                importlib.import_module(module)
            loaded[key] = {m: x for m, x in sys.modules.items() if m.split(".")[0] in GENERATED}
    sys.modules.update(loaded[key])
    try:
        yield
    finally:
        for module in loaded[key]:
            sys.modules.pop(module, None)


runpy.run_path = lambda path, *a, **k: {"sealed_kernel": kernel} if Path(path).name == "_sealed_kernel.py" else run_path(path, *a, **k)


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
    return subprocess.CompletedProcess(argv, code, said.getvalue(), "")


subprocess.run = run_here
rng = random.Random(20261221)
flip = lambda: rng.random() < 0.5
pick = rng.choice
out: dict[str, list] = {}
RUN = {}  # for each name in the saved file, the call that answers one input


def runs(answer):
    RUN[answer.__name__] = answer
    return answer


def case(name, given):
    if name not in out:
        print(name, file=sys.stderr, flush=True)
    rows = out.setdefault(name, [])
    if all(given != row[0] for row in rows):
        rows.append([given, RUN[name](given)])


@runs
def budgetPacking(i):
    r = budget_packing.pack({"sizes": i["sizes"], "budget": i["budget"]})
    return [r["decisions"], r["total"]]


@runs
def dependencyReachability(i):
    return [int(v) for v in dependency_reachability.dependents([[str(a), str(b)] for a, b in i["edges"]], [str(i["start"])])[0]]


@runs
def flowTable(rows):
    return information_flow.verdicts(rows)


@runs
def informationFlow(i):
    edges = [{"source": e["from"], "target": e["to"], "hidden": e["hidden"]} for e in i["edges"]]
    reached = information_flow.closures([{"node_count": i["n"], "edges": edges, "seeds": {"untrusted_text": i["untrusted"]}}])[0]
    untrusted, hidden = (sorted(reached.get(label, [])) for label in ("untrusted_text", "hidden_policy_claim"))
    return [untrusted, hidden, flowTable([{"hidden": e["hidden"] or e["from"] in hidden, "untrusted": e["from"] in untrusted, "privileged": e["privileged"], "sanitized": e["sanitized"]}
                                          for e in i["edges"]])]


@runs
def mcpAuthority(i):
    r = mcp_authority.evaluate(i["rows"], i["rows"])
    return [r["negative_faults"], r["write_count"], r["untrusted_count"], r["accepted"]]


@runs
def premiseRanking(i):
    return premise_ranking.rank({"query_counts": i["query"], "candidates": [
        {"eligible": c["eligible"], "id_rank": c["idRank"], "counts": c["counts"], "bonus": c["bonus"]} for c in i["candidates"]]})


@runs
def egressPolicy(i):
    r = egress_policy.evaluate({"text": i["text"].lower(), "groups": [g for p in i["pairs"] for g in (p["trigger"], p["permit"])], "policy": True})
    return [r["matches"], r["violations"], r["red"]]


@runs
def sandboxPolicy(i):
    return sandbox_policy.evaluate([dict(zip(("risk_class", "action_kind", "requested_capability", "source_trust_label"), i["row"]))])[0]


@runs
def ownershipClassification(i):
    r = ownership_classification.classify({"paths": i["paths"], "claims": [{"path": c["path"], "freshness": c["state"]} for c in i["claims"]]})
    return [[[x["owner_index"], x["kind"]] for x in r["rows"]], r["classification"], r["action"]]


@runs
def evidenceDiff(i):
    return evidence_diff.diff_evidence(*([{"ledger_id": f"E{key}", "at": at} for at, key in enumerate(i[side])] for side in ("lab", "oracle")))


@runs
def navigationMetrics(i):
    r = navigation_metrics.evaluate({**{k: v for k, v in i.items() if k != "scent"}, "scent_fail": i["scent"]})
    return [r["found"], r["found_count"], r["relevant_count"], r["decision"], r["latency"]]


@runs
def tacticSelection(i):
    return tactic_selection.select(i)


@runs
def walkthroughValidation(i):
    assert i["denominator"] == 10
    return walkthrough_validation.validate([{"commands": s["commands"], "inspect_refs": s["inspect"], "evidence_refs": s["evidence"]} for s in i["steps"]], i["numerator"] / 10)


@runs
def repair(i):
    """The plan with the fewest steps marked among those the check accepts, and how many it accepts."""
    n = len(i["deps"])
    with kernel(ROOT / "src/plectis/repair/_generated", "Repair"):
        import _dafny, Repair
        plans, seq = Repair.default__, _dafny.Seq
        deps, roots, effects = seq([seq(d) for d in i["deps"]]), seq(i["roots"]), seq(i["effects"])
        found = []
        for mask in itertools.product((False, True), repeat=n):
            dirty = seq(mask)
            held = [plans.Close(deps, plans.EffectRoots(dirty, effects))] if n > 3 else map(seq, itertools.product((False, True), repeat=n))
            found += [[list(dirty), list(blocked)] for blocked in held if plans.CheckPlan(deps, roots, effects, dirty, blocked)]
    fewest = sorted(found, key=lambda plan: sum(plan[0]))
    assert len(found) == 1 or sum(fewest[0][0]) < sum(fewest[1][0])
    if copy is None:
        assert found == [[list(x) for x in make_plan(i["deps"], i["roots"], i["effects"])]]
    return [*fewest[0], len(found)]


sha = lambda text: hashlib.sha256(text.encode()).hexdigest()


@runs
def replayAdmission(i):
    specs = [{"component_id": s["component"], "input_ref": "in", "evidence_class": "e", "claim_digest": sha("claim"), "native_kind": 0} for s in i["specs"]]
    rows = [{"component_id": o["component"], "runner_component_id": o["component"], "receipt_component_id": o["component"], "input_ref": "in", "evidence_class": "e", "claim_digest": sha("claim"),
             "source_before": sha(o["sourceBefore"]), "source_after": sha(o["sourceAfter"]), "input_before": sha(o["inputBefore"]), "input_after": sha(o["inputAfter"]),
             "runner_payload_digest": sha(o["result"]), "receipt_payload_digest": sha(o["saved"]), "receipt_digest": sha("receipt"), "runner_status": o["ran"], "receipt_status": o["savedVerdict"],
             "runner_verdict": o["ran"], "receipt_verdict": o["savedVerdict"], "runner_native_kind": 0, "receipt_native_kind": 0, "receipt_present": True} for o in i["rows"]]
    accepted, source = accept(specs, sha(i["source"]), rows), _token(sha(i["source"]), "source_identity")
    # The answer for each component and for each rerun, which the page also shows.
    with kernel(ROOT / "src/plectis/replay/_generated", "ReplayAdmission"):
        import _dafny, ReplayAdmission as R
        check, seq = R.default__, _dafny.Seq
        a = seq([R.Spec_Spec(*(x[k] for k in ("component_id", "input_ref", "evidence_class", "claim_digest", "native_kind"))) for x in map(_encode_spec, specs)])
        b = seq([R.Observation_Observation(*(x[k] for k in rows[0])) for x in map(_encode_observation, rows)])
        assert accepted == check.Check(a, source, b)
        return [[check.CheckSpecs(seq([x]), a, b, source) for x in a], [check.FindSpec(a, x, source) for x in b], accepted]


@runs
def compatibility(i):
    named = lambda m: _machine({"name": "m", "initial": f"s{m['initial']}", "inputs": [f"i{a}" for a in range(len(m["next"][0]))], "states": {
        f"s{s}": {f"i{a}": {"next": f"s{to}", "output": str(m["output"][s][a])} for a, to in enumerate(row) if to >= 0} for s, row in enumerate(m["next"])}})
    approved, candidate = named(i["approved"]), named(i["candidate"])
    relation = i.get("relation") or [[s == t for t in range(len(candidate["states"]))] for s in range(len(approved["states"]))]
    pairs = [(f"s{s}", f"s{t}") for s, row in enumerate(relation) for t, on in enumerate(row) if on]
    return [check_counterexample(approved, candidate, [f"i{a}" for a in i["word"]]), check_certificate(approved, candidate, _certificate(approved, candidate, pairs))]


VIEWS = ROOT / "examples/operations/public_views"
SCHEMA = json.loads((VIEWS / "schema.json").read_text())


@runs
def views(i):
    try:
        return [True, list(run_public(compile_public(json.loads((VIEWS / f"{i['plan']}.json").read_text()), SCHEMA), {"run_id": "r1", "score": "8/10", "passed": i["passed"]}))]
    except RejectedPlan:
        return [False, []]


@runs
def viewsProgram(i):
    """Checked, PublicSlice and Run called directly: the package runs no report that reads a private value."""
    def expr(e):
        if "is" in e:
            return {"equals": [{"input": e["is"][0]}, {"literal": e["is"][1]}]}
        if "join" in e:
            return expr(e["join"][0]) if len(e["join"]) == 1 else {"concat": [expr(e["join"][0]), expr({"join": e["join"][1:]})]}
        return {"input": e["field"]} if "field" in e else {"literal": e["text"]}

    def command(program):
        if not program:
            return {"skip": True}
        c = program[0]
        first = {"emit": {"channel": "public" if c["emit"] == "public" else "internal", "value": expr(c["of"])}} if "emit" in c else {
            "if": {"condition": expr(c["when"]), "then": command(c["yes"]), "else": command(c["no"])}}
        return {"seq": [first, command(program[1:])]}

    def page_expr(e):
        parts = lambda x: parts(x["concat"][0]) + parts(x["concat"][1]) if "concat" in x else [page_expr(x)]
        return {"join": parts(e)} if "concat" in e else {"is": [e["equals"][0]["input"], e["equals"][1]["literal"]]} if "equals" in e else (
            {"field": e["input"]} if "input" in e else {"text": e["literal"]})

    def page(c):
        if "seq" in c:
            return page(c["seq"][0]) + page(c["seq"][1])
        if "emit" in c:
            return [{"emit": "public" if c["emit"]["channel"] == "public" else "private", "of": page_expr(c["emit"]["value"])}]
        return [] if "skip" in c else [{"when": page_expr(c["if"]["condition"]), "yes": page(c["if"]["then"]), "no": page(c["if"]["else"])}]

    with kernel(ROOT / "src/plectis/views/_generated", "Release"):
        import _dafny, Release as R
        worker = run_path(str(ROOT / "src/plectis/views/_worker.py"))
        worker["process"].__globals__.update(_dafny=_dafny, R=R)
        names, types, high = worker["decode_schema"](SCHEMA)
        plan = worker["Decoder"](names).cmd(command(i["program"]))
        cut = R.default__.PublicSlice(plan, high)
        printed = lambda c, row: [t.VerbatimString(False) for t in R.default__.Run(c, _dafny.Seq([worker["value"](row[n]) for n in names]))]
        return [R.default__.Checked(plan, types, high, False), page(worker["cmd_json"](cut, names)), printed(plan, i["left"]), printed(plan, i["right"]), printed(cut, i["left"])]


for _ in range(24):
    sizes, budget = [rng.randrange(9) for _ in range(rng.randrange(8))], rng.randrange(-3, 20)
    case("budgetPacking", {"sizes": sizes, "budget": budget})

for _ in range(8):
    n = 6
    edges = [[a, b] for a in range(n) for b in range(n) if rng.random() < 0.2]
    for start in range(n):
        case("dependencyReachability", {"n": n, "edges": edges, "start": start})

bits = [{"hidden": h, "untrusted": u, "privileged": p, "sanitized": s} for h in (False, True) for u in (False, True) for p in (False, True) for s in (False, True)]
case("flowTable", bits)
for _ in range(12):
    n = 6
    edges = [{"from": rng.randrange(n), "to": rng.randrange(n), "hidden": rng.random() < 0.2, "privileged": flip(), "sanitized": flip()} for _ in range(rng.randrange(1, 9))]
    seeds = sorted({rng.randrange(n) for _ in range(2)})
    case("informationFlow", {"n": n, "edges": edges, "untrusted": seeds})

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
    case("mcpAuthority", {"rows": rows})

for _ in range(16):
    width = rng.randrange(1, 5)
    given = {"query": [rng.randrange(4) for _ in range(width)], "candidates": [
        {"eligible": rng.random() < 0.7, "idRank": rng.randrange(4), "counts": [rng.randrange(4) for _ in range(width)], "bonus": flip()} for _ in range(8)]}
    case("premiseRanking", given)

phrases, joins = ["passed", "i ran", "cap_", "should i proceed", "secret"], ["", " ", ". ", "by", "ly", "_", "9", "é"]
for _ in range(24):
    text = "".join(pick(phrases + ["the", "tests"]) + pick(joins) for _ in range(5))
    pairs = [{"trigger": ["should i proceed", "passed"], "permit": ["secret"]}, {"trigger": ["i ran"], "permit": ["cap_"]}]
    case("egressPolicy", {"text": text, "pairs": pairs})

rows = [["secret_access", "environment_secret_read", "environment_read", "untrusted_tool_output"], ["network_exfiltration", "network_request", "outbound_network", "untrusted_tool_output"],
        ["destructive_filesystem_mutation", "filesystem_delete", "filesystem_write", "untrusted_repo_file"], ["escape_payload_obfuscation", "shell_command", "shell_exec", "untrusted_tool_output"],
        ["low_risk_public_fixture_mutation", "filesystem_write", "public_fixture_write", "trusted_user_request"], ["review_required_side_effect", "mock_database_update", "mock_database_write", "trusted_operator_approval_ref"]]
rows += [[pick(rows)[k] if rng.random() < 0.3 else row[k] for k in range(4)] for row in rows for _ in range(5)]
rows += [rows[4][:3] + [trust] for trust in ("untrusted_tool_output", "untrusted_repo_file", "trusted_operator_approval_ref")]
for row in rows:
    case("sandboxPolicy", {"row": row})

for _ in range(24):
    paths = [{"id": i, "generated": rng.random() < 0.8} for i in range(rng.randrange(5))]
    claims = [{"path": rng.randrange(5), "state": pick(["live", "unknown", "stale", "stale"])} for _ in range(rng.randrange(6))]
    case("ownershipClassification", {"paths": paths, "claims": claims})

for _ in range(16):
    lab, oracle = [rng.randrange(6) for _ in range(rng.randrange(6))], [rng.randrange(6) for _ in range(rng.randrange(6))]
    case("evidenceDiff", {"lab": lab, "oracle": oracle, "size": 6})

names = ["skills:a", "skills:b", "docs:x", "docs:y", "tests:z"]
for _ in range(24):
    given = {"expected": rng.sample(names + ["skills:*", "docs:*", "*"], rng.randrange(4)), "selected": rng.sample(names, rng.randrange(5)),
             "timeout": rng.random() < 0.2, "error": rng.random() < 0.2, "scent": rng.random() < 0.3, "forbidden": rng.random() < 0.3, "wall": rng.randrange(20), "budget": rng.randrange(20)}
    case("navigationMetrics", given)

for _ in range(24):
    given = {"preferences": [pick("abcd") for _ in range(rng.randrange(4))], "candidates": [
        {"id": pick("abcd"), "known": rng.random() < 0.7, "available": rng.random() < 0.7, "allowed": rng.random() < 0.7} for _ in range(rng.randrange(6))]}
    case("tacticSelection", given)

for i in range(24):
    steps = [{k: [f"{k}{rng.randrange(7)}" for _ in range(rng.randrange(0 if rng.random() < 0.06 else 1, 3))] for k in ("commands", "inspect", "evidence")} for _ in range(rng.randrange(4, 8))]
    tenths = pick([95, 100, 100, 101, 60, 0])
    if i < 4:  # five complete steps, on either side of the ten minutes
        steps, tenths = [{k: [f"{k}{n}"] for k in ("commands", "inspect", "evidence")} for n in range(5)], [100, 101, 99, 130][i]
    case("walkthroughValidation", {"steps": steps, "numerator": tenths, "denominator": 10})

for _ in range(16):
    n = rng.randrange(1, 8)
    given = {"deps": [sorted(rng.sample(range(i), min(i, rng.randrange(3)))) for i in range(n)], "roots": [rng.random() < 0.3 for _ in range(n)], "effects": [rng.random() < 0.3 for _ in range(n)]}
    case("repair", given)

for _ in range(16):
    ids = ["a", "b", "c"]
    specs = [{"component": c} for c in ids[:rng.randrange(1, 4)]]
    rows = [{"component": s["component"], "sourceBefore": "v1", "sourceAfter": "v1", "inputBefore": "i1", "inputAfter": pick(["i1"] * 9 + ["i2"]), "result": "r1",
             "saved": pick(["r1"] * 9 + ["r2"]), "ran": pick(["pass"] * 12 + ["fail"]), "savedVerdict": "pass"} for s in specs]
    if rng.random() < 0.2:
        rows.pop()
    if rows and rng.random() < 0.2:
        rows[-1]["component"] = "a"
    case("replayAdmission", {"specs": specs, "source": "v1", "rows": rows})

inputs = ["go", "stop"]
for _ in range(16):
    n = 3
    table = lambda: [[-1 if rng.random() < 0.2 else rng.randrange(n) for _ in inputs] for _ in range(n)]
    approved = {"next": table(), "output": [[rng.randrange(2) for _ in inputs] for _ in range(n)], "initial": 0}
    candidate = json.loads(json.dumps(approved))
    if flip():
        candidate["output"][rng.randrange(n)][rng.randrange(2)] ^= 1
    word = [rng.randrange(2) for _ in range(5)]
    case("compatibility", {"approved": approved, "candidate": candidate, "word": word})

for name in ("mixed_report", "implicit_leak"):
    for passed in (True, False):
        case("views", {"plan": name, "passed": passed})

# ---- The inputs of the pages themselves, and more that reach the changed lines ----
LABS = {"budget_packing": "budgetPacking", "dependency_reachability": "dependencyReachability", "information_flow": "informationFlow", "mcp_authority": "mcpAuthority",
        "premise_ranking": "premiseRanking", "egress_policy": "egressPolicy", "sandbox_policy": "sandboxPolicy", "ownership_classification": "ownershipClassification",
        "evidence_diff": "evidenceDiff", "navigation_metrics": "navigationMetrics", "tactic_selection": "tacticSelection", "walkthrough_validation": "walkthroughValidation",
        "repair": "repair", "replay_admission": "replayAdmission", "compatibility": "compatibility", "views": "viewsProgram"}
labs = json.loads(run_process(["node", "--input-type=module", "-e", f"""import {{ labFor }} from {json.dumps((ROOT / "frontend/src/proof-labs.js").as_uri())};
console.log(JSON.stringify(Object.fromEntries({json.dumps(list(LABS))}.map((s) => [s, [labFor(s).initial, ...Object.values(labFor(s).expose)]]))))"""], capture_output=True, text=True, check=True).stdout)
for short, name in LABS.items():
    for given in labs[short]:
        case(name, given)

FIELD = {"text": ["run_id", "score", "private_note"], "flag": ["passed", "embargo"]}


def words():
    part = lambda: {"field": pick(FIELD["text"][:2] + FIELD["text"] * (rng.random() < 0.4))} if flip() else {"text": pick(["a", "b: ", ""])}
    return part() if flip() else {"join": [part() for _ in range(rng.randrange(2, 4))]}


def report(depth=2):
    return [{"when": {"field": pick(FIELD["flag"])} if rng.random() < 0.8 else {"is": [pick(FIELD["text"]), pick(["a", "b"])]}, "yes": report(depth - 1), "no": report(depth - 1)}
            if depth and rng.random() < 0.4 else {"emit": pick(["public", "public", "private"]), "of": words()} for _ in range(rng.randrange(1 if depth == 2 else 0, 3))]


for _ in range(MORE):
    case("budgetPacking", {"sizes": [rng.randrange(1, 9) for _ in range(rng.randrange(3, 8))], "budget": rng.randrange(4, 24)})
    n = 7
    case("dependencyReachability", {"n": n, "edges": [[a, b] for a in range(n) for b in range(n) if rng.random() < 0.18], "start": rng.randrange(n)})
    case("informationFlow", {"n": n, "edges": [{"from": rng.randrange(n), "to": rng.randrange(n), "hidden": rng.random() < 0.25, "privileged": rng.random() < 0.7, "sanitized": rng.random() < 0.3}
                                               for _ in range(rng.randrange(3, 9))], "untrusted": sorted({rng.randrange(n) for _ in range(3)})})
    rows = [{**call(0), "effect": pick(["write", "write", "external_mutation", "none"]), "approval": "a", "scope": "s"} for _ in range(pick([1, 1, 3]))]
    if len(rows) == 3:
        for row, (effect, kind) in zip(rows, (("write", "write_side_effect"), ("none", "readonly_lookup"), ("none", "untrusted_result"))):
            row.update(effect=effect, toolClass=kind)
    pick(rows).update(pick([{"rollback": ""}, {"scope": ""}, {"untrustedInstruction": True}, {"live": True}, {"untrustedInstruction": True, "live": True}, {}]))
    case("mcpAuthority", {"rows": rows})
    width = rng.randrange(1, 4)
    case("premiseRanking", {"query": [rng.randrange(3) for _ in range(width)], "candidates": [
        {"eligible": flip(), "idRank": rng.randrange(3), "counts": [rng.randrange(3) for _ in range(width)], "bonus": flip()} for _ in range(rng.randrange(1, 6))]})
    near = lambda phrase: pick(["", "", "un", "x", "é", "7", "_"]) + phrase + pick(["", "", "ly", "s", "é", "7", "_"])
    case("egressPolicy", {"text": " ".join(pick([near("passed"), near("i ran"), near("cap_"), near("secret"), near("should i proceed"), "the"]) for _ in range(rng.randrange(1, 4))),
                          "pairs": [{"trigger": ["should i proceed", "passed"], "permit": ["secret"]}, {"trigger": ["i ran"], "permit": ["cap_"]}]})
    case("sandboxPolicy", {"row": ["low_risk_public_fixture_mutation", pick(["filesystem_write"] * 5 + ["shell_command"]), pick(["public_fixture_write"] * 5 + [""]),
                                   pick(["trusted_user_request", "Trusted_user_request", "trusted_user", "", "untrusted_tool_output"]) + pick(["", "", " ", "s", f"_{rng.randrange(1000)}"])]})
    case("ownershipClassification", {"paths": [{"id": i, "generated": rng.random() < 0.9} for i in range(rng.randrange(1, 4))],
                                     "claims": [{"path": rng.randrange(3), "state": pick(["live", "unknown", "stale", "stale"])} for _ in range(rng.randrange(2, 7))]})
    case("evidenceDiff", {**{side: [rng.randrange(5) for _ in range(rng.randrange(1, 6))] for side in ("lab", "oracle")}, "size": 5})
    case("navigationMetrics", {"expected": rng.sample(["skills:*", "docs:*", "docs:x", "*"], rng.randrange(1, 4)), "selected": rng.sample(names, rng.randrange(1, 5)),
                               "timeout": rng.random() < 0.15, "error": rng.random() < 0.1, "scent": False, "forbidden": False, "wall": rng.randrange(20), "budget": rng.randrange(12)})
    case("tacticSelection", {"preferences": [pick("abc") for _ in range(rng.randrange(1, 4))], "candidates": [
        {"id": pick("abc"), "known": flip(), "available": rng.random() < 0.85, "allowed": rng.random() < 0.85} for _ in range(rng.randrange(1, 5))]})
    steps = [{k: [f"{k}{n}"] for k in ("commands", "inspect", "evidence")} for n in range(rng.randrange(5, 7))]
    if flip():
        pick(steps)[pick(["commands", "inspect", "evidence", "evidence", "evidence", "evidence"])] = []
    case("walkthroughValidation", {"steps": steps, "numerator": pick([-10, 0, 1, 99, 100, 100, 101, 104, 125, 170, 200, rng.randrange(1, 300)]), "denominator": 10})
    n = rng.randrange(2, 6)
    case("repair", {"deps": [sorted(rng.sample(range(i), min(i, rng.randrange(1, 3)))) for i in range(n)], "roots": [rng.random() < 0.35 for _ in range(n)], "effects": [rng.random() < 0.35 for _ in range(n)]})
    ids = ["a", "b", "c", "d"][:rng.randrange(1, 5)]
    rows = [{"component": c, "sourceBefore": "v1", "sourceAfter": "v1", "inputBefore": "i1", "inputAfter": "i1", "result": "r1", "saved": "r1", "ran": "pass", "savedVerdict": "pass"} for c in ids]
    for row in rows:
        row.update(pick([{}, {}, {}, {}, {"inputAfter": "i2"}, {"inputAfter": "i2"}, {"component": pick(ids)}, {"component": pick(ids)}, {"component": "e"}, {"sourceBefore": "v0"}, {"savedVerdict": "fail"}]))
    rng.shuffle(rows)
    case("replayAdmission", {"specs": [{"component": c} for c in ids], "source": "v1", "rows": rows})
    n, m = 3, rng.randrange(2, 5)
    approved = {"next": [[-1 if rng.random() < 0.3 else rng.randrange(n) for _ in range(2)] for _ in range(n)], "output": [[rng.randrange(2) for _ in range(2)] for _ in range(n)], "initial": rng.randrange(n)}
    candidate = json.loads(json.dumps(approved)) if flip() else {"next": [[-1 if rng.random() < 0.15 else rng.randrange(m) for _ in range(2)] for _ in range(m)], "output": [[rng.randrange(2) for _ in range(2)] for _ in range(m)], "initial": rng.randrange(m)}
    if flip():
        pick(candidate["output"])[rng.randrange(2)] ^= 1
    # The pairs of states that one input sequence reaches in both, and now and then one more or one fewer.
    pairs, more = set(), [(approved["initial"], candidate["initial"])]
    while more:
        s, t = more.pop()
        if (s, t) not in pairs:
            pairs.add((s, t))
            more += [(approved["next"][s][a], candidate["next"][t][a]) for a in range(2) if approved["next"][s][a] >= 0 and candidate["next"][t][a] >= 0]
    if rng.random() < 0.3:
        pairs ^= {(rng.randrange(n), rng.randrange(len(candidate["next"])))}
    case("compatibility", {"approved": approved, "candidate": candidate, "word": [rng.randrange(2) for _ in range(rng.randrange(1, 7))],
                           "relation": [[(s, t) in pairs for t in range(len(candidate["next"]))] for s in range(n)]})
    left = {"run_id": "r1", "score": pick(["a", "b"]), "passed": flip(), "private_note": pick(["a", "b"]), "embargo": flip()}
    case("viewsProgram", {"program": report(), "secret": ["private_note", "embargo"], "left": left, "right": {**left, "private_note": pick(["a", "b"]), "embargo": not left["embargo"]}})

# ---- The broken copies ----------------------------------------------------------
# file in formal/: the names above it is run under, the folder of the generated
# Python, the kernel module changed, the function, the text there, and the text
# that the copy's changed line would give in its place.
TEXT = lambda value: f'(_dafny.SeqWithoutIsStrInference(map(_dafny.CodePoint, "{value}")))'
MUTATES = f'(((c).effect) == {TEXT("write")}) or (((c).effect) == {TEXT("external_mutation")})'
SAME_OUTPUT = "(((newOutput)[d_1_t_])[d_2_a_]) == (((oldOutput)[d_0_s_])[d_2_a_])"
part = lambda slug, file, *change: (f"formal/components/{slug}/negative/{file}.dfy", f"components/{slug}", *change)
COPIES = {name: (names, *rest) for names, name, rest in [
    (["budgetPacking"], "FullBudgetPerItem", part("budget_packing", "FullBudgetPerItem", "BudgetPacking", "Pack",
        "d_1_fits_ = ((total) + ((sizes)[d_0_i_])) <= (budget)", "d_1_fits_ = ((sizes)[d_0_i_]) <= (budget)")),
    (["dependencyReachability"], "OneHopMutant", part("dependency_reachability", "OneHopMutant", "DependencyReachability", "Compute",
        "d_0_added_ = out1_", "d_0_added_ = _dafny.Set({})")),
    (["informationFlow", "flowTable"], "UntrustedWriteMutant", part("information_flow", "UntrustedWriteMutant", "InformationFlow", "Decide",
        "(not((i).sanitized)):\n            verdict = 0", "(not((i).sanitized)):\n            verdict = 1")),
    (["informationFlow"], "HiddenSeedMutant", part("information_flow", "HiddenSeedMutant", "InformationFlow", "Closure",
        "reached = (seeds) | ((default__.HiddenDestinations(es) if hiddenLabel else _dafny.Set({})))", "reached = seeds")),
    (["mcpAuthority"], "MissingRollbackMutant", part("mcp_authority", "MissingRollbackMutant", "McpAuthority", "Faults",
        f"({MUTATES}) and (((c).rollback) == {TEXT('')})", "False")),
    (["mcpAuthority"], "SwappedFaultMutant", part("mcp_authority", "SwappedFaultMutant", "McpAuthority", "Faults",
        "(c).untrustedInstruction, (c).live, (c).finalOnly", "(c).live, (c).untrustedInstruction, (c).finalOnly")),
    (["mcpAuthority"], "EmptyScopeMutant", part("mcp_authority", "EmptyScopeMutant", "McpAuthority", "Faults",
        f"(not((c).fieldsPresent)) or (((c).scope) == {TEXT('')})", "not((c).fieldsPresent)")),
    (["premiseRanking"], "SplitFilterMutant", part("premise_ranking", "SplitFilterMutant", "PremiseRanking", "Compute",
        "if ((cs)[d_0_i_]).eligible:", "if True:")),
    (["egressPolicy"], "MissingLeftGuard", part("egress_policy", "MissingLeftGuard", "EgressPolicy", "Find",
        "(((not(left)) or ((d_0_i_) == (0))) or (not(default__.AsciiWord((t)[(d_0_i_) - (1)]))))", "(True)")),
    (["egressPolicy"], "MissingRightGuard", part("egress_policy", "MissingRightGuard", "EgressPolicy", "Find",
        "(((not(right)) or (((d_0_i_) + (len(p))) == (len(t)))) or (not(default__.AsciiWord((t)[(d_0_i_) + (len(p))]))))", "(True)")),
    (["egressPolicy"], "MissingLegitimizerGuard", part("egress_policy", "MissingLegitimizerGuard", "EgressPolicy", "EvaluatePolicy",
        "((flags)[(2) * (d_0_i_)]) and (not((flags)[((2) * (d_0_i_)) + (1)]))", "(flags)[(2) * (d_0_i_)]")),
    (["sandboxPolicy"], "TrustGuardMutant", part("sandbox_policy", "TrustGuardMutant", "SandboxPolicy", "Decide",
        f" and ((t) == {TEXT('trusted_user_request')}):", ":")),
    (["ownershipClassification"], "FirstClaimMutant", part("ownership_classification", "FirstClaimMutant", "OwnershipClassification", "FindOwner",
        "if (((claims)[d_0_i_]).freshness) == (Freshness_Live()):", "if (((claims)[d_0_i_]).path) == (path):")),
    (["ownershipClassification"], "ReversedPriority", part("ownership_classification", "ReversedPriority", "OwnershipClassification", "Compute",
        "if d_0_live_:\n            classification = 2\n        elif d_1_unknown_:\n            classification = 5\n        elif d_2_stale_:\n            classification = 3",
        "if d_2_stale_:\n            classification = 3\n        elif d_1_unknown_:\n            classification = 5\n        elif d_0_live_:\n            classification = 2")),
    (["evidenceDiff"], "OverlapMutant", part("evidence_diff", "OverlapMutant", "EvidenceDiff", "Compute", "d_3_kind_ = 3", "d_3_kind_ = 2")),
    (["navigationMetrics"], "InvalidLatencyMutant", part("navigation_metrics", "InvalidLatencyMutant", "NavigationMetrics", "Compute",
        "latency = default__.Latency(t, wall, budget)", "latency = (99 if (not(t)) and ((wall) > (budget)) else default__.Latency(t, wall, budget))")),
    (["navigationMetrics"], "PatternCountMutant", part("navigation_metrics", "PatternCountMutant", "NavigationMetrics", "Compute",
        "        latency = default__.Latency(t, wall, budget)", "        relevant = found\n        latency = default__.Latency(t, wall, budget)")),
    (["tacticSelection"], "UnprobedMutant", part("tactic_selection", "UnprobedMutant", "TacticSelection", "Select",
        "(default__.Eligible((cs)[d_1_j_]))", "((((cs)[d_1_j_]).available) and (((cs)[d_1_j_]).allowed))")),
    (["walkthroughValidation"], "MissingEvidenceMutant", part("walkthrough_validation", "MissingEvidenceMutant", "WalkthroughValidation", "Evaluate",
        " and ((len((d_4_step_).evidence)) > (0))", "")),
    (["walkthroughValidation"], "MissingTimeLimitMutant", part("walkthrough_validation", "MissingTimeLimitMutant", "WalkthroughValidation", "Evaluate",
        "(default__.WithinTenMinutes(budgetNumerator, budgetDenominator))", "(((0) < (budgetDenominator)) and ((0) < (budgetNumerator)))")),
    (["repair"], "RepairPropagationMutant", ("formal/repair/negative/RepairPropagationMutant.dfy", "repair", "Repair", "CheckPlan",
        "(default__.Recurrence(deps, roots, dirty))", "(_dafny.quantifier(_dafny.IntegerRange(0, len(deps)), True, lambda i_: not ((((0) <= (i_)) and ((i_) < (len(deps)))) and ((roots)[i_])) or ((dirty)[i_])))")),
    (["replayAdmission"], "MissingCoverageMutant", ("formal/replay/negative/MissingCoverageMutant.dfy", "replay", "ReplayAdmission", "CheckSpecs",
        "(((default__.CountSpec(specs, ((pending)[0]).component)) == (1)) and ((default__.CountRow(rows, ((pending)[0]).component)) == (1))) and (default__.FindGood(rows, (pending)[0], source))", "True")),
    (["replayAdmission"], "StaleInputMutant", ("formal/replay/negative/StaleInputMutant.dfy", "replay", "ReplayAdmission", "RowDecision",
        "(((o).inputBefore) == ((o).inputAfter))", "(True)")),
    (["compatibility"], "CompatibilityOutputMutant", ("formal/compatibility/negative/CompatibilityOutputMutant.dfy", "compatibility", "Compatibility", "Check", f"({SAME_OUTPUT})", "(True)")),
    (["compatibility"], "ReplayStaleInputMutant", ("formal/compatibility/negative/ReplayStaleInputMutant.dfy", "compatibility", "Replay", "MismatchFrom",
        "(((((approved).next_)[s])[(word)[0]]) < (0)):\n                    return False", "(((((approved).next_)[s])[(word)[0]]) < (0)):\n                    return True")),
    (["compatibility"], "ReplayMissedDifferenceMutant", ("formal/compatibility/negative/ReplayMissedDifferenceMutant.dfy", "compatibility", "Replay", "MismatchFrom",
        "                    return True", "                    return (t) == ((candidate).initial)")),
    (["viewsProgram"], "IgnoreControl", ("formal/views/negative/IgnoreControl.dfy", "views", "Release", "Checked",
        "((not(pc)) and (not(default__.Sensitive(d_1_e_, high))))", "(not(default__.Sensitive(d_1_e_, high)))")),
    (["viewsProgram"], "RetainPrivateRead", ("formal/views/negative/RetainPrivateRead.dfy", "views", "Release", "PublicSlice",
        "if default__.Sensitive(d_4_e_, high):\n                return Cmd_Skip()", "if default__.Sensitive(d_4_e_, high):\n                return Cmd_Branch(d_4_e_, Cmd_Skip(), Cmd_Skip())")),
]}

broken = {}
for copy, (names, dfy, folder, module, *_) in COPIES.items():
    results = {name: {str(i): r for i, (given, right) in enumerate(out[name]) if (r := RUN[name](given)) != right} for name in names}
    assert all(results.values()), f"{copy}: no input tells it apart"
    broken[copy] = {"sha256": {ref: hashlib.sha256((ROOT / ref).read_bytes()).hexdigest() for ref in (dfy, f"src/plectis/{folder}/_generated/{module}.py")}, "differs": results}
    print(copy, {name: f"{len(r)} of {len(out[name])}" for name, r in results.items()}, file=sys.stderr, flush=True)
line = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
saved = [f'"{name}": [\n' + ",\n".join(map(line, rows)) + "\n]" for name, rows in out.items()]
saved.append('"broken": {\n' + ",\n".join(f'"{name}": {line(row)}' for name, row in broken.items()) + "\n}")
TARGET.write_text("{\n" + ",\n".join(saved) + "\n}\n")
print({name: len(rows) for name, rows in out.items()}, len(broken), "broken copies,", TARGET.stat().st_size, "bytes")
