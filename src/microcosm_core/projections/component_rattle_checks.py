"""Recorded facts about the Rattle proof run, and names of numbered states.

Maintenance only, used when the component index is built. Every number comes
from the proof record, the retained run evidence, the check script or the .rt
sources. Nothing here runs a prover, a replay or a test.
"""
from __future__ import annotations

import ast
import re

VERIFICATION = "formal/rattle/verification.json"
TOOLCHAIN = "scripts/check/rattle_toolchain.py"
MANIFEST = "formal/rattle/evidence/manifest.json"
RULE_EXERCISE = "formal/rattle/evidence/Rattle-rule-exercise.csv"
# The two named wrong implementations: label in the check script, key in the record.
MUTANT_RESULTS = {"ignore_spent": "budget_mutant_rejected", "wrong_priority": "replay_priority_mutant_rejected"}


def _only(items, what):
    items = list(items)
    if len(items) != 1:
        raise ValueError(f"{TOOLCHAIN}: expected one {what}, found {len(items)}")
    return items[0]


def _function(tree, name):
    return _only((node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == name), name)


def _constant(node, values):
    """Evaluate a string constant, a name bound to one, or a sum of these."""
    if isinstance(node, ast.Constant) and type(node.value) is str:
        return node.value
    if isinstance(node, ast.Name) and node.id in values:
        return values[node.id]
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        return _constant(node.left, values) + _constant(node.right, values)
    raise ValueError(f"{TOOLCHAIN}: line {node.lineno} is not a string constant")


def _toolchain(source):
    """Read the pins, proof runs, targets and named wrong implementations from the check script's syntax."""
    tree = ast.parse(source)
    pins = _only((ast.literal_eval(node.value) for node in tree.body if isinstance(node, ast.Assign)
                  and [getattr(target, "id", None) for target in node.targets] == ["PINS"]), "PINS")
    run, verify = _function(tree, "run"), _function(tree, "verify")
    target = _only((node for node in ast.walk(run) if isinstance(node, ast.IfExp)
                    and getattr(node.test, "id", None) == "native"
                    and all(isinstance(item, ast.Constant) and "-" in str(item.value) for item in (node.body, node.orelse))),
                   "target choice")
    _only((node for node in ast.walk(run) if isinstance(node, ast.If) and isinstance(node.body[0], ast.Raise)
           and "directory.glob('*.axioms')" in ast.unparse(node.test)), "axiom file check")
    _only((node for node in ast.walk(_function(tree, "check_rejections")) if isinstance(node, ast.Constant)
           and node.value == "The hypotheses hold, and the goal fails"), "counterexample check")
    texts, decisions = {}, {}
    for node in ast.walk(verify):
        if not (isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name)):
            continue
        name, value = node.targets[0].id, node.value
        if isinstance(value, (ast.Constant, ast.BinOp)):
            try:
                texts[name] = _constant(value, texts)
            except ValueError:
                continue
        elif isinstance(value, ast.Call) and getattr(value.func, "id", None) == "next":
            decisions[name] = _only((item.comparators[0].value for item in ast.walk(value)
                                     if isinstance(item, ast.Compare)), "named contract")
    runs, mutants = [], []
    for call in sorted((node for node in ast.walk(verify) if isinstance(node, ast.Call)
                        and getattr(node.func, "id", None) == "run"), key=lambda node: node.lineno):
        options = {item.arg: item.value for item in call.keywords}
        if not isinstance(call.args[2], ast.Constant):
            continue  # a batch of constant bodies, counted in the record
        label = call.args[2].value
        if "reject" not in options:
            runs.append((label, target.body.value if "native" in options else target.orelse.value))
            continue
        change = _only((node for node in ast.walk(call) if isinstance(node, ast.Call)
                        and isinstance(node.func, ast.Attribute) and node.func.attr == "replace"), "text replacement")
        mutants.append({"label": label, "contract": decisions[change.func.value.value.id],
                        "original": _constant(change.args[0], texts),
                        "replacement": _constant(change.args[1], texts)})
    if [row["label"] for row in mutants] != list(MUTANT_RESULTS):
        raise ValueError(TOOLCHAIN + ": the named wrong implementations changed")
    release = _only(re.findall(r"^# (\S+/rattle) (v\d+\.\d+\.\d+[a-z0-9-]*)\.", source, re.M), "release comment")
    baseline = _only(re.findall(r"pre-integration outputs \(([0-9a-f]{10,40})\)", source), "baseline commit")
    return pins, release, runs, mutants, baseline


def clauses(code):
    """Names of the clauses between a Rattle function's signature and its body."""
    names = re.findall(r"^    ([a-z_]+)\b", code[:code.index("\n{")], re.M)
    if not names or set(names) - {"ensures", "requires"}:
        raise ValueError("unexpected clause in a Rattle contract: " + code.splitlines()[0])
    return names


def build_checks(toolchain, toolchain_sha256, verification, manifest, codes, helpers, proof_refs, exercised):
    """Return the check rows. ``codes`` maps every contract to its text; ``helpers`` the functions they call."""
    if verification["sources_sha256"].get(TOOLCHAIN) != toolchain_sha256:
        raise ValueError("the proof record was made with a different " + TOOLCHAIN)
    pins, (project, release), runs, mutants, baseline = _toolchain(toolchain)
    results = verification["results"]
    if results["linux_theorem"] != results["macos_theorem"]:
        raise ValueError("the two targets have different theorem digests")
    if verification["toolchain"] != pins:
        raise ValueError("the proof record names a different toolchain")
    if not all(results[MUTANT_RESULTS[row["label"]]] is True for row in mutants):
        raise ValueError("a named wrong implementation was not rejected")
    called = {name: text for name, text in helpers.items() if name not in codes}
    preconditions = sum("requires" in clauses(code) for code in codes.values())
    called_preconditions = sum("requires" in clauses(code) for code in called.values())
    if preconditions or called_preconditions:
        raise ValueError("a Rattle contract has a precondition; the served statement must change")
    constant, body = results["rejected_constant_returns"], results["body_parity"]
    parity = results["python_comparisons"]
    replayed = sum(flag for _, flag in exercised.values())
    tests = manifest["report_facts"]["tests_per_backend"]
    coverage_commit = _only(re.findall(r"at commit ([0-9a-f]{40})", manifest["basis"]), "coverage commit")

    def source(ref, *where):
        return {"ref": ref, "where": list(where)}

    def row(identity, statement, facts, *sources):
        return {"id": identity, "statement": statement, "facts": facts, "sources": list(sources)}

    return [
        row("preconditions",
            f"No contract has a precondition. The {len(codes)} contracts and the {len(called)} shared functions they "
            "call have ensures clauses only, so each contract covers every value of its declared inputs.",
            {"contracts": len(codes), "contracts_with_a_precondition": preconditions,
             "shared_functions": len(called), "shared_functions_with_a_precondition": called_preconditions},
            *(source(ref) for ref in proof_refs)),
        row("constant_boolean_bodies",
            f"Each of the {verification['boolean_count']} contracts with a Boolean result was tried with its body "
            "replaced by true and then by false. The prover rejected every one with a counterexample.",
            {"contracts": verification["boolean_count"], "rejected_with_body_true": constant["true"],
             "rejected_with_body_false": constant["false"]},
            source(VERIFICATION, "boolean_count", "results.rejected_constant_returns"),
            source(TOOLCHAIN, "verify", "check_rejections")),
        row("zero_value_bodies",
            f"Each of the {verification['value_count']} computed-value contracts was tried with its body replaced by 0. "
            "The prover rejected every one with a counterexample to its exact equation.",
            {"contracts": verification["value_count"], "rejected_with_body_zero": results["rejected_value_returns"]},
            source(VERIFICATION, "value_count", "results.rejected_value_returns"),
            source(TOOLCHAIN, "verify", "check_rejections")),
        row("wrong_implementations",
            "Two named wrong implementations were tried and rejected: one replaces the budget test with a "
            "test that ignores the amount already spent, and one swaps the first two checks of the replay state.",
            {"rejected": [{**item, "record": "results." + MUTANT_RESULTS[item["label"]]} for item in mutants]},
            source(VERIFICATION, *("results." + key for key in MUTANT_RESULTS.values())), source(TOOLCHAIN, "verify")),
        row("axioms",
            "The proof runs added no axioms. The check script stops with an error if the prover writes an axiom file.",
            {"axiom_files": 0, "proof_runs": [label for label, _ in runs]},
            source(TOOLCHAIN, "run"), source(VERIFICATION, "status")),
        row("examples",
            f"All {verification['example_count']:,} Rattle examples were proved in the same program as the contracts. "
            "That program was also run by Rattle's interpreter for its intermediate representation (MIR).",
            {"examples": verification["example_count"], "interpreted_examples": results["interpreted_examples"]},
            source(VERIFICATION, "example_count", "results.interpreted_examples"),
            source(TOOLCHAIN, "trial_program", "verify")),
        row("native_against_portable",
            f"The native macOS library and the generated Python gave the same answer on {results['native_comparisons']:,} "
            "rows of inputs: the contracts' examples, every combination of Boolean inputs with the numbers 0, 1 and "
            "4294967295, and each number in an example plus one and minus one where that fits in 32 bits.",
            {"comparisons": results["native_comparisons"]},
            source(VERIFICATION, "results.native_comparisons"), source(TOOLCHAIN, "compare_library")),
        row("body_parity",
            f"For the {body['predicates']} compiled predicates, the original Python expression and the version that "
            f"calls Rattle agreed on {body['comparisons']:,} lists of Python arguments. On {body['exceptions']:,} of "
            f"them both raised the same exception. On {body['fallbacks']:,} the version that calls Rattle used the "
            "original expression, because the input projection does not cover those arguments.",
            {"predicates": body["predicates"], "comparisons": body["comparisons"],
             "same_exception": body["exceptions"], "used_the_original_expression": body["fallbacks"]},
            source(VERIFICATION, "results.body_parity"), source(TOOLCHAIN, "body_parity")),
        row("outputs_before_integration",
            f"{sum(parity.values())} outputs of Python functions in {len(parity)} components and "
            f"{results['packing_steps']} running totals of the budget packing loop were recorded at commit {baseline}, "
            "before Rattle was added. The check requires the current Python to give the same outputs, and the proof "
            "run proves that the contracts return them.",
            {"python_outputs": sum(parity.values()), "by_component": dict(parity),
             "packing_totals": results["packing_steps"], "commit": baseline},
            source(VERIFICATION, "results.python_comparisons", "results.packing_steps"), source(TOOLCHAIN, "verify")),
        row("toolchain",
            f"The proofs were run with {project} {release}. The check script compares the compiler, the AnTT "
            "library and the driver scripts with recorded SHA-256 digests before it runs them, and the list of logic "
            "libraries after each accepted proof run.",
            {"project": project, "release": release, "source_revision": pins["source_revision"],
             "sha256": {key: value for key, value in pins.items() if key != "source_revision"}},
            source(TOOLCHAIN, "PINS", "check_tools", "run"), source(VERIFICATION, "toolchain")),
        row("theorems",
            "The contracts and their examples were proved for two targets, and both runs gave the same theorem digest. "
            "The contracts were proved again when the native macOS library was built.",
            {"runs": [{"label": label, "target": target, "theorem_sha256": results[label + "_theorem"]}
                      for label, target in runs]},
            source(VERIFICATION, *(f"results.{label}_theorem" for label, _ in runs)), source(TOOLCHAIN, "run")),
        row("tests_per_backend",
            f"The coverage run at commit {coverage_commit[:10]} recorded {tests:,} tests for each of the two backends, "
            "the native library and the generated Python.",
            {"tests_per_backend": tests, "commit": coverage_commit}, source(MANIFEST, "report_facts.tests_per_backend")),
        row("ordinary_replay",
            f"Of the {len(exercised)} component contracts, {replayed} were reached on an ordinary public replay in the "
            f"recorded coverage run. The other {len(exercised) - replayed} were reached only by tests of their callers.",
            {"component_contracts": len(exercised), "reached_on_an_ordinary_replay": replayed,
             "reached_only_by_caller_tests": len(exercised) - replayed},
            source(RULE_EXERCISE, "exercise"), source(MANIFEST, "basis")),
    ]


# Names of numbered states ----------------------------------------------------

def _module_names(tree):
    """Module-level names for numbers: integer constants, strings indexed by a code, and codes of strings."""
    constants, groups, sequences, codes, strings = {}, {}, {}, {}, {}
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and any(getattr(base, "id", None) == "IntEnum" for base in node.bases):
            members = {item.targets[0].id: item.value.value for item in node.body if isinstance(item, ast.Assign)}
            constants.update({f"{node.name}.{key}": (key, value) for key, value in members.items()})
            groups.update({f"{node.name}.{key}": {value: name for name, value in members.items()} for key in members})
        if not (isinstance(node, ast.Assign) and len(node.targets) == 1):
            continue
        target, value = node.targets[0], node.value
        if isinstance(target, ast.Name):
            if isinstance(value, ast.Constant) and type(value.value) is int:
                constants[target.id] = (target.id, value.value)
            elif isinstance(value, ast.Constant) and type(value.value) is str:
                strings[target.id] = value.value
            elif isinstance(value, ast.Tuple) and value.elts and all(
                    isinstance(item, ast.Constant) and type(item.value) is str for item in value.elts):
                sequences[target.id] = {index: item.value for index, item in enumerate(value.elts)}
            elif isinstance(value, ast.Dict) and value.keys and all(
                    isinstance(item, ast.Constant) and type(item.value) is int for item in value.values) and all(
                    getattr(key, "id", None) in strings for key in value.keys):
                codes[target.id] = {item.value: strings[key.id] for key, item in zip(value.keys, value.values)}
        elif (isinstance(target, ast.Tuple) and isinstance(value, ast.Call) and getattr(value.func, "id", None) == "range"
                and len(value.args) == 1 and getattr(value.args[0], "value", None) == len(target.elts)):
            group = {index: item.id for index, item in enumerate(target.elts)}
            constants.update({name: (name, index) for index, name in group.items()})
            groups.update({name: group for name in group.values()})
    return constants, groups, sequences, codes


def value_names(tree, rule, symbol, inputs, result):
    """Names the caller's module gives to the numbers one contract takes or returns.

    ``{argument or "result": {number: name}}``. A name counts only when the
    module compares it with the value passed to or returned by this contract,
    passes it as that argument, or looks the value up in a named table. One
    name alone is a limit or a size, so an entry needs two.
    """
    constants, groups, sequences, codes = _module_names(tree)
    functions = [node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)]
    owner = next((node for node in functions if node.name == symbol), None)
    calls = [] if owner is None else [node for node in ast.walk(owner) if isinstance(node, ast.Call)
                                      and getattr(node.func, "id", None) == "decide" and node.args
                                      and getattr(node.args[0], "value", None) == rule]
    if len(calls) != 1 or len(calls[0].args) != len(inputs) + 1:
        return {}
    call = calls[0]
    returned = any(isinstance(node, ast.Return) and node.value is call for node in ast.walk(owner))
    found = {}

    def named(node):
        if isinstance(node, (ast.Tuple, ast.Set, ast.List)):
            return {key: value for item in node.elts for key, value in named(item).items()}
        key = node.id if isinstance(node, ast.Name) else (
            f"{node.value.id}.{node.attr}" if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) else None)
        if key not in constants:
            return {}
        name, value = constants[key]
        return dict(groups.get(key, {value: name}))

    def branches(node):
        return [*branches(node.body), *branches(node.orelse)] if isinstance(node, ast.IfExp) else [node]

    def assigned(function, name):
        return [branch for node in ast.walk(function) if isinstance(node, ast.Assign)
                and any(getattr(target, "id", None) == name for target in node.targets) for branch in branches(node.value)]

    def compared(function, name):
        names = {}
        for node in ast.walk(function):
            if isinstance(node, ast.Compare) and getattr(node.left, "id", None) == name:
                for item in node.comparators:
                    names.update(named(item))
        return names

    def produces(node):
        return node is call or (returned and isinstance(node, ast.Call) and getattr(node.func, "id", None) == symbol)

    def argument(function, node):
        if not isinstance(node, ast.Name) or node.id in constants:
            return named(node)
        names = compared(function, node.id)
        for value in assigned(function, node.id):
            names.update(named(value))
            table = value.func.value if (isinstance(value, ast.Call) and isinstance(value.func, ast.Attribute)
                                         and value.func.attr == "get") else getattr(value, "value", None)
            names.update(codes.get(getattr(table, "id", None), {}))
        return names

    parameters = [item.arg for item in owner.args.args]
    for (name, kind), passed in zip(inputs, call.args[1:]):
        if kind != "u32":
            continue
        names = argument(owner, passed)
        if isinstance(passed, ast.Name) and passed.id in parameters:
            for function in functions:
                for site in ast.walk(function):
                    if not (isinstance(site, ast.Call) and getattr(site.func, "id", None) == symbol):
                        continue
                    position = parameters.index(passed.id)
                    actual = site.args[position] if position < len(site.args) else next(
                        (item.value for item in site.keywords if item.arg == passed.id), None)
                    if actual is not None:
                        names.update(argument(function, actual))
        found[name] = names
    if result == "u32":
        names = {}
        for function in functions:
            holders = {target.id for node in ast.walk(function) if isinstance(node, ast.Assign)
                       and any(produces(branch) for branch in branches(node.value))
                       for target in node.targets if isinstance(target, ast.Name)}
            for holder in holders:
                names.update(compared(function, holder))
            for node in ast.walk(function):
                if isinstance(node, ast.Subscript) and (produces(node.slice) or getattr(node.slice, "id", None) in holders):
                    names.update(sequences.get(getattr(node.value, "id", None), {}))
        found["result"] = names
    return {slot: {str(number): names[number] for number in sorted(names)}
            for slot, names in found.items() if len(names) > 1}
