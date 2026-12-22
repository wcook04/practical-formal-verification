"""Fresh, offline Rattle runs. Never use the compiler's unproved build mode."""
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

# xymoxy/rattle v0.1.4-arm64-macos. The port supplies its own AnTT library.
PINS = {
    "source_revision": "23e1d86d50aeb44bf79bbd6028bfda08609e6bea",
    "build/rattle": "d495e2714fe033d5f216598cbd0d5310f93709d8720b687519ecd0c218fd68c6",
    "build/libantt_facade.dylib": "6cb1bdf3f3be88c7c9ae2adb16c582df4b65dbbc1b25bda87eb5c8999c32101e",
    "rattle/bootstrap/macos/prove_macos.py": "b189ede9254cf717b0a016c06c3d54c4a9f29e458fb48f8756e8c46bfefa1f64",
    "rattle/bootstrap/macos/generate_mounts.py": "89ab35deddca12272c0e8cbc6f37175a19b1dfa9a31d891c01b1d3ff2dd22b3b",
    "rattle/bootstrap/macos/generate_sources.py": "ff02e07ae1da01d0bc45239b38c3ceae044a1b19237aceb4ba4e6a61b6e5bc90",
    "logic": "7687711a4d6877d1e9086934145c6e92cda9b10fcd5c7fcdbdb13c5b9ca1f985",
}


def checksum(path):
    return sha256(path.read_bytes()).hexdigest()


def check_tools(root):
    # source_revision documents the release. Executed files and logic have separate byte pins.
    for name, pinned in PINS.items():
        if "/" in name and checksum(root / name) != pinned:
            raise ValueError(f"toolchain hash mismatch: {name}")


def trial_program(decisions, reference):
    """Make every decision reachable and prove the tests themselves return success."""
    calls = []
    for name, rows in [(d.name, d.cases) for d in decisions] + sorted(reference.items()):
        for case in rows:
            args = ", ".join(str(x).lower() for x in case[:-1])
            expected = str(case[-1]).lower()
            calls.append(f"    if {name}({args}) != {expected} {{ return false; }}")
    # Keep each linear proof context small, including the 130-item batch boundary.
    trials, branches = [], []
    for start in range(0, len(calls), 12):
        i = len(trials) + 1
        trials.append("\n".join([f"fn trial_{i}() -> bool", "    ensures { result ≡ true }",
                                 "{", *calls[start:start+12], "    true", "}"]))
        branches.append(f"    if !trial_{i}() {{ return {1 + (i - 1) % 255}; }}")
    trials.append("\n".join(["fn main() -> u8", "    ensures { result ≡ 0 }", "{", *branches,
                             "    0", "}"]))
    return "\n\n".join(trials) + "\n"


def check_rejections(exit_code, log, names, *, numeric=False):
    # A crash, parse error, timeout, hole or a failed main is not a caught defect.
    blocks = re.split("^error: ", log, flags=re.M)[1:]
    failures = set()
    for block in blocks:
        message = re.match(r".([a-z0-9_]+). has goals that its tactic doesn't prove\n", block)
        expected = ("goal returns-then-source_changed-clause-exact," if names == {"replay_state"}
                    else "goal returns,")
        if numeric:
            expected = "goal returns-clause-exact,"
        if (not message or expected not in block
                or "The hypotheses hold, and the goal fails" not in block):
            raise ValueError(f"unexpected negative diagnostic: {block[:500]}")
        failures.add(message[1])
    if exit_code != 1 or failures != names or len(blocks) != len(names):
        raise ValueError(f"wrong proof failures, missing {sorted(names - failures)}: {log[-600:]}")


def run(root, work, label, code, *, native=False, library=False, reject=None, numeric=False):
    directory = work / label
    directory.mkdir()
    source = directory / "main.rt"
    source.write_text(code, encoding="utf-8")
    output = directory / ("tests.macos" if native else "tests.elf")
    if library:
        output = directory / "libplectis_rattle.dylib"
    command = [
        sys.executable, "-I", "-B", str(root / "rattle/bootstrap/macos/prove_macos.py"),
        "--threads", "6", "--logic-cache", str(work / "logic"), "--work", str(directory),
        "--crate-name", "plectis", "--proof", f"Lib.antt={work / 'Lib.antt'}",
        "--target", "arm64-macos" if native else "x86_64-linux",
        *(["--crate-type", "cdylib", "--soname", output.name] if library else []),
        str(source), str(output),
    ]
    print(f"Rattle: {label}", flush=True)
    proc = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          text=True, timeout=600)
    if reject is not None:
        check_rejections(proc.returncode, proc.stdout, reject, numeric=numeric)
        return
    theorem = directory / "plectis.theorem"
    if (proc.returncode or "[prove] theorem PROVED" not in proc.stdout
            or "[prove] VERDICT PASSED" not in proc.stdout or "error:" in proc.stdout):
        raise RuntimeError(f"{label} failed: {proc.stdout[:3000]}")
    if checksum(work / "logic/linux_logic.hashes") != PINS["logic"]:
        raise ValueError("unexpected AnTT logic library manifest")
    magic = b"\xcf\xfa\xed\xfe" if native else b"\x7fELF"
    if not output.read_bytes().startswith(magic):
        raise ValueError("unexpected verdict output format")
    if not theorem.stat().st_size or list(directory.glob("*.axioms")):
        raise ValueError("empty result or undeclared assumptions")
    return output, checksum(theorem)


def compare_library(path, decisions):
    """Differential runtime tests. Cover every bit vector and sample numeric boundaries."""
    from plectis.rattle import _load_library, decide
    from plectis.rattle._generated import RULES

    native = _load_library(path, checksum(path), RULES)
    count = 0
    for d in decisions:
        axes = [(False, True) if t == "bool" else (0, 1, 2**32 - 1) for t in d.args.values()]
        rows = set(product(*axes))
        for case in d.cases:
            args = tuple(case[:-1])
            rows.add(args)
            for i, x in enumerate(args):
                if type(x) is int:
                    for n in (x - 1, x + 1):
                        if 0 <= n < 2**32:
                            rows.add((*args[:i], n, *args[i + 1:]))
        for args in sorted(rows):
            actual = native[d.name](*args)
            expected = decide(d.name, *args)
            if type(actual) is not type(expected) or actual != expected:
                raise ValueError(f"native disagreement: {d.name}{args} = {actual}, expected {expected}")
            count += 1
    native_counts = body_parity(decisions, lambda name, *facts: native[name](*facts))
    if native_counts != body_parity(decisions, decide):
        raise ValueError("native and portable body comparison sets differ")
    return count, native_counts


def body_parity(decisions, dispatch):
    """Check the projected and out-of-domain paths against the unmodified expression."""
    from plectis.rattle._projection import project
    from rattle_exercise import exercise, original

    counts = dict(comparisons=0, exceptions=0, fallbacks=0, predicates=0)
    for decision in decisions:
        if decision.plan is None:
            continue
        reference = original(decision.node)

        def invoke(*values):
            facts = project(decision.plan, values, dispatch)
            if facts is None:
                counts["fallbacks"] += 1
                return reference(*values)
            return dispatch(decision.name, *facts)

        checked = exercise(decision.node, decision.raw, invoke)
        counts["comparisons"] += checked["comparisons"]
        counts["exceptions"] += checked["exceptions"]
        counts["predicates"] += 1
    return counts


def verify(root, study, decisions):
    from rattle_parity import PARITY, reference_cases

    check_tools(root)
    with tempfile.TemporaryDirectory(prefix="plectis-rattle-") as tmp:
        work = Path(tmp).resolve()
        (work / "Lib.antt").write_bytes((study / "Lib.antt").read_bytes())
        reference = reference_cases()
        # Freeze the actual pre-integration outputs (f2e161880e). This prevents
        # the integrated host from serving as its own regression oracle.
        encoded = json.dumps(reference, sort_keys=True, separators=(",", ":")).encode()
        if sha256(encoded).hexdigest() != "9b25632c8e164c6bb56f20c5a3cd3dec815a2561a69415dd88ed98a6d98262a6":
            raise ValueError("Python outcomes differ from the pre-integration baseline")
        if not set(PARITY.items()) <= {(d.organ, d.name) for d in decisions}:
            raise ValueError("comparison no longer bound to the corresponding decision")
        tests = trial_program(decisions, reference)
        parity = {organ: len(reference[name]) for organ, name in PARITY.items()}

        def assemble(parts):
            return "\n\n".join(["#![total]", *parts])

        arithmetic = (study / "arithmetic.rt").read_text().strip()
        # Only the host entry points need C symbols. Keep the shared
        # arithmetic implementations internal to the proved library.
        code = assemble([arithmetic, *(d.code for d in decisions)])
        program = code + "\n" + tests
        elf, linux = run(root, work, "linux", program)
        binary, mac = run(root, work, "macos", program, native=True)
        # Replay the same source using Rattle’s MIR interpreter. This does not execute the binaries.
        replay = work / "replay.mir"
        result = work / "outcome"
        compiler = root / "build/rattle"
        for step, dest, args in [("mir", replay, ["--untracked", work / "linux/main.rt"]),
                                 ("interpret", result, [replay])]:
            subprocess.run([compiler, step, "--crate-name", "plectis", "--output", dest, *args],
                           check=True, timeout=120)
        if result.read_bytes() != b"returned 0\n":
            raise RuntimeError(f"interpreter failure: {result.read_bytes()[:150]!r}")
        # Reprove the exact exports. Use a fixed install name so the private
        # directory used for this run never enters the Mach-O identity.
        exports = assemble([arithmetic, *(
            re.sub(r"^fn ", '#[unsafe(no_mangle)]\npub extern "C" fn ', d.code, flags=re.M)
            for d in decisions
        )])
        library, proof = run(root, work, "library", exports, native=True, library=True)
        comparisons, body_counts = compare_library(library, decisions)
        names = {d.name for d in decisions if type(d.cases[0][-1]) is bool}
        # Rattle limits how many failed declarations appear in one diagnostic.
        # Require one actual counterexample per mutant, in bounded groups.
        for answer in ("true", "false"):
            for start in range(0, len(names), 80):
                group = set(sorted(names)[start:start + 80])
                parts = [d.code.split("\n{", 1)[0] + "\n{\n    " + answer + "\n}"
                         for d in decisions if d.name in group]
                attempt = "\n\n".join(["#![total]", *parts, "fn main() -> u8 { 0 }"])
                run(root, work, f"always_{answer}_{start}", attempt, reject=group)
        computed = [d for d in decisions if d.details and d.details["group"] == "values"]
        # A constant result cannot satisfy the exact postcondition of any
        # computation with two different witnessed results.
        for start in range(0, len(computed), 48):
            batch = computed[start:start + 48]
            parts = [d.code.split("\n{", 1)[0] + "\n{\n    0\n}" for d in batch]
            run(root, work, f"zero_value_{start}", assemble([*parts, "fn main() -> u8 { 0 }"]),
                reject={d.name for d in batch}, numeric=True)
        original = "item <= budget - used"
        if code.count(original) != 1:
            raise ValueError("remaining-budget mutation no longer targets one branch")
        budget = next(d for d in decisions if d.name == "fits_recipe_section")
        run(root, work, "ignore_spent",
            assemble([budget.code.replace(original, "item <= budget"), "fn main() -> u8 { 0 }"]),
            reject={budget.name})
        first = "    if has_accepted_pass { return 0; }"
        second = "    if source_changed { return 1; }"
        branches = first + "\n" + second
        if code.count(branches) != 1:
            raise ValueError("replay priority mutation no longer targets one branch pair")
        replay = next(d for d in decisions if d.name == "replay_state")
        run(root, work, "wrong_priority",
            assemble([replay.code.replace(branches, second + "\n" + first), "fn main() -> u8 { 0 }"]),
            reject={replay.name})
        check_tools(root)
        return {
            "library_program": sha256(exports.encode()).hexdigest(),
            "library": checksum(library), "library_theorem": proof,
            "rejected_value_returns": len(computed),
            "body_parity": body_counts, "native_comparisons": comparisons, "replay_priority_mutant_rejected": True,
            "linux_executable": checksum(elf), "linux_theorem": linux,
            "macos_executable": checksum(binary), "macos_theorem": mac,
            "program": sha256(program.encode()).hexdigest(),
            "packing_steps": len(reference["packed_total"]),
            "interpreted_examples": sum(len(d.cases) for d in decisions), "python_comparisons": parity,
            "rejected_constant_returns": {"true": len(names), "false": len(names)},
            "budget_mutant_rejected": True,
        }, library.read_bytes()
