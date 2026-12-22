"""Numbers, code and commands quoted in the guides agree with the files they describe."""

import ast
import csv
import json
from pathlib import Path
import re

import pytest


ROOT = Path(__file__).resolve().parents[1]
RECORD = json.loads((ROOT / "formal/rattle/verification.json").read_text(encoding="utf-8"))
TOTALS = json.loads(
    (ROOT / "receipts/code_lens/code_lens_join_index_v0.json").read_text(encoding="utf-8")
)["rattle"]["totals"]

README = "README.md"
READ = "docs/guides/read-a-contract.md"
PROVED = "docs/guides/what-is-proved.md"
ADD = "docs/guides/add-a-contract.md"
FOLDER = "formal/rattle/README.md"
SITE = "frontend/README.md"
RUNBOOK = "docs/maintainers/validation.md"
GUIDES = (README, READ, PROVED, ADD, FOLDER, SITE, RUNBOOK, "docs/README.md",
          "docs/overview.md", "docs/guides/README.md", "docs/reference/README.md",
          "docs/reference/terminology.md")


def text(path: str) -> str:
    return " ".join((ROOT / path).read_text(encoding="utf-8").split())


def facts() -> dict[str, int]:
    """Every number the guides state, read from the record that owns it."""
    results = RECORD["results"]
    parity = results["body_parity"]
    changes = dict(re.findall(
        r"(\w+): (\d+)",
        (ROOT / "frontend/src/facts.js").read_text(encoding="utf-8").split("ONE_CHANGE", 1)[1],
    ))
    with (ROOT / "formal/rattle/evidence/Rattle-rule-exercise.csv").open(encoding="utf-8") as rows:
        reached = [row["exercise"] for row in csv.DictReader(rows)]
    values = (ROOT / "formal/rattle/values.rt").read_text(encoding="utf-8")
    return {
        "changeable": int(changes["contracts"]) - int(changes["contractsWithNoChange"]),
        "contracts": TOTALS["contracts"],
        "in_components": RECORD["decision_count"],
        "shared": len(RECORD["shared_rules"]),
        "components": len(RECORD["runtime_rules"]),
        "fewest": min(map(len, RECORD["runtime_rules"].values())),
        "boolean": RECORD["boolean_count"],
        "constants": sum(results["rejected_constant_returns"].values()),
        "whole": TOTALS["contracts"] - RECORD["boolean_count"],
        "values": RECORD["value_count"],
        "value_rules": len(re.findall(r"^\s+ensures ", values, re.M)),
        "predicates": RECORD["predicate_count"],
        "examples": RECORD["example_count"],
        "arithmetic": len(RECORD["arithmetic_helpers"]),
        "callers": TOTALS["bodies_with_contract"],
        "functions": TOTALS["function_bodies"],
        "native": results["native_comparisons"],
        "parity": parity["comparisons"],
        "fallbacks": parity["fallbacks"],
        "outputs": sum(results["python_comparisons"].values()),
        "reached": reached.count("Replay"),
        "tests_only": len(reached) - reached.count("Replay"),
        "dafny": len(list((ROOT / "formal/components").glob("*/metadata.json"))) + 4,
        **{f"change_{name}": int(count) for name, count in changes.items()},
    }


STATED = {
    README: (
        "They call {contracts} short functions, each proved",
        "**{contracts} contracts in Rattle.**",
        "{in_components} are called inside the {components} components",
        "at least six in each, and {shared} in code they share",
        "**{dafny} larger computations in Dafny**",
    ),
    READ: ("across all {contracts} contracts",),
    PROVED: (
        "{contracts} small functions",
        "Python in all {components} components",
        "The {boolean} with a true-or-false answer are one equation",
        "The other {whole} return a whole number",
        "{values} of those {whole} are called computed values, and they have {value_rules} rules",
        "The {examples} worked examples",
        "Rattle refused all {constants}",
        "each of the {values} computed values with `0`",
        "{change_changes} changes across {changeable} of the {contracts} functions",
        "The other {change_contractsWithNoChange} have no symbol it can change",
        "{change_noticedByExamples} give a wrong answer on a worked example",
        "Another {change_passedButBroken} pass every example",
        "For the last {change_noInputFound} it found no input",
        "the same answer on {native} rows",
        "For {predicates} contracts",
        "agreed on {parity} lists of arguments; {fallbacks} of those",
        "{callers} of the {functions} Python functions",
        "{reached} of the {in_components} contracts",
        "Only tests reached the other {tests_only}",
        "## The {dafny} Dafny computations",
    ),
    FOLDER: (
        "This folder holds {contracts} small functions",
        "{in_components} of the contracts are called inside components. The other {shared}",
        "| {predicates} | Compiled predicate |",
        "| {values} | Computed value |",
        "{in_components} component decisions, {in_components} runtime bindings across {components} "
        "components, {shared} additional rules, {plain_examples} examples",
        "on {native} rows of inputs",
        "{outputs} results of Python functions",
        "{parity} lists of arguments",
        "for the {boolean} true-or-false functions",
    ),
    SITE: ("{contracts} contracts proved in Rattle and {dafny} computations proved in Dafny",
           "Trying all {change_changes} one-symbol changes"),
    ADD: ("{in_components} component decisions, {in_components} runtime bindings across {components} "
          "components, {shared} additional rules, {plain_examples} examples",
          "{next} contracts across {components} components"),
    RUNBOOK: ("The {contracts} contracts in", "the {examples} worked examples"),
}


@pytest.mark.parametrize("path", STATED)
def test_guides_state_the_recorded_numbers(path):
    known = facts()
    assert known["fewest"] == 6
    assert len(known) >= 26, known
    shown = {name: f"{count:,}" for name, count in known.items()}
    shown |= {"plain_examples": str(known["examples"]), "next": str(known["contracts"] + 1)}
    page = text(path)
    for sentence in STATED[path]:
        assert sentence.format(**shown) in page, sentence.format(**shown)


@pytest.mark.parametrize("path", GUIDES)
def test_no_guide_gives_another_total(path):
    known = facts()
    allowed = {known[k] for k in ("contracts", "in_components", "shared", "boolean", "values",
                                  "predicates", "reached", "tests_only")} | {known["contracts"] + 1}
    for count in re.findall(r"(?<![\w.,])(\d[\d,]*)(?: Rattle| proved| compiled| computed)* "
                            r"(?:contracts|predicates|values)\b", text(path)):
        assert int(count.replace(",", "")) in allowed, f"{path}: {count}"


@pytest.mark.parametrize("path", (README, READ, ADD))
def test_quoted_code_is_the_code_in_the_repository(path):
    """Each block that names its file, and each contract, is copied from that file."""
    page = (ROOT / path).read_text(encoding="utf-8")
    checked = 0
    for block in re.findall(r"^```(?:python|text)\n(.*?)^```", page, re.M | re.S):
        named = re.match(r"(?:#|//) ((?:src|formal)/\S+)\n", block)
        if named:
            source, code = named[1], block[named.end():]
        elif block.startswith("fn flag_unchecked_test_pass"):
            source, code = "formal/rattle/decisions/agent_reliability_and_safety.rt", block
        elif block.startswith("{\n"):
            source, code = "formal/rattle/values.rt", block
        else:
            continue
        original = (ROOT / source).read_text(encoding="utf-8")
        # The guides say that they omit docstrings.
        original = re.sub(r'^ {4}"""\n.*?^ {4}"""\n', "", original, flags=re.M | re.S)
        assert code in original, f"{path}: {source}"
        checked += 1
    assert checked == {README: 1, READ: 4, ADD: 0}[path]


def test_add_a_contract_names_the_counts_the_index_builder_expects():
    """The guide says which counts to raise, and from what, for its worked example."""
    source = (ROOT / "src/microcosm_core/component_rattle.py").read_text(encoding="utf-8")
    expected = ast.literal_eval(re.search(r"^EXPECTED = (\{.*?\}\})$", source, re.M | re.S)[1])
    total, ends = expected["component_contracts"], expected["kinds"]["outcomes"]
    guide = text(ADD)
    assert f"`component_contracts` from {total} to {total + 1}, and `outcomes` from {ends} to {ends + 1}." in guide
    builder = (ROOT / "src/microcosm_core/projections/component_rattle_index.py").read_text(encoding="utf-8")
    assert all(f'"{message}' in source for message in ("count mismatch for ", 'preconditions")', "ordinary replay split"))
    for message in ("Rattle source differs from the verification record",
                    "retained Rattle evidence differs from its manifest"):
        assert message in guide and message in builder


def test_quoted_questions_are_the_recorded_ones():
    questions = json.loads((ROOT / "core/plain_words.json").read_text(encoding="utf-8"))["contracts"]
    report, dates = questions["flag_unchecked_test_pass"], questions["forecast_split_finding_code"]
    assert f"**{report}**" in text(README) and f"**{dates}**" in text(READ)
    assert report in text("docs/reference/terminology.md") and report in text("docs/reference/component-http-api.md")
    folder = (ROOT / FOLDER).read_text(encoding="utf-8")
    for name in ("fits_recipe_section", "packed_total"):
        assert f'# {questions[name]}\nprint(decide("{name}"' in folder
    example = re.search(r'"saturation_working_run_missing": "([^"]*)"', text(ADD))[1]
    assert len(example) <= 90 and example.endswith("?") and "'" not in example


def test_formal_readme_counts_the_altered_dafny_copies():
    copies = list((ROOT / "formal").glob("**/negative/*.dfy"))
    assert f"all {len(copies)} altered copies" in text("formal/README.md")


def test_worked_example_starts_from_a_line_that_exists():
    owner = "src/microcosm_core/organs/batch11_saturation_engines_capsule.py"
    line = '    if require_working and status != "green":\n'
    assert owner in text(ADD)
    assert line in (ROOT / ADD).read_text(encoding="utf-8")
    assert line in (ROOT / owner).read_text(encoding="utf-8")


def test_quoted_answers_are_the_ones_python_gives():
    from datetime import date

    from plectis.rattle import decide

    day = lambda *d: date(*d).toordinal()  # noqa: E731
    assert day(2025, 2, 1) == 739_283
    assert decide("forecast_split_finding_code", day(2025, 1, 1), day(2025, 2, 1), day(2025, 3, 1)) == 0
    assert decide("forecast_split_finding_code", day(2025, 3, 10), day(2025, 2, 1), day(2025, 3, 1)) == 1
    values = json.loads((ROOT / "formal/rattle/values.json").read_text(encoding="utf-8"))
    cases = values["forecast_split_finding_code"]["cases"]
    rows = re.findall(r"^\| (\d+) \| (\d+) \| (\d+) \| (\d+) \|", (ROOT / READ).read_text(encoding="utf-8"), re.M)
    assert len(rows) == 4 and all([int(x) for x in row] in cases for row in rows)
    assert "nine worked examples" in text(READ) and len(cases) == 9


def test_each_contract_fixes_its_answer():
    """The guides say how many rules there are of each shape; count them in the source."""
    boolean = whole = 0
    for path in sorted((ROOT / "formal/rattle").rglob("*.rt")):
        if path.name == "arithmetic.rt":
            continue
        for result, rules in re.findall(r"^fn \w+\([^)]*\) -> (\w+)\n(.*?)^\{",
                                        path.read_text(encoding="utf-8"), re.M | re.S):
            if result == "bool":
                assert re.fullmatch(r"\s*ensures \{\s*result ≡.*\}\s*", rules, re.S), rules
                assert rules.count("ensures") == 1
                boolean += 1
            else:
                assert rules.count("ensures exact {") == 1 and rules.count("ensures") > 1, rules
                whole += 1
    assert (boolean, whole) == (facts()["boolean"], facts()["whole"])


def test_each_kind_answers_as_the_guides_and_the_site_say():
    """Decisions, predicates and outcome rules answer yes or no; values are whole numbers."""
    answers = {}
    for path in (ROOT / "formal/rattle").rglob("*.rt"):
        answers.update(re.findall(r"^fn (\w+)\([^)]*\)\s*->\s*(\w+)", path.read_text(encoding="utf-8"), re.M))
    index = json.loads((ROOT / "receipts/code_lens/code_lens_join_index_v0.json").read_text(encoding="utf-8"))
    expected = {"decisions": "bool", "predicates": "bool", "outcomes": "bool", "values": "u32"}
    rules = [rule for owner in index["rattle"]["components"].values() for rule in owner["rules"]]
    assert len(rules) == 824
    assert {rule["name"]: answers[rule["name"]] for rule in rules} == {
        rule["name"]: expected[rule["kind"]] for rule in rules}


def test_no_contract_has_a_precondition():
    """The guides say so; the prover would accept a narrower contract that had one."""
    for path in sorted((ROOT / "formal/rattle").rglob("*.rt")):
        assert not re.search(r"^\s*requires\b", path.read_text(encoding="utf-8"), re.M), path


@pytest.mark.parametrize("path", GUIDES)
def test_commands_name_files_that_exist(path):
    page = (ROOT / path).read_text(encoding="utf-8")
    for name in re.findall(r"(?<![\w./-])((?:tests|scripts|frontend|formal)/[\w./*-]+\.(?:py|mjs|js|rt|json|csv))\b", page):
        assert list(ROOT.glob(name)), f"{path}: {name}"
    makefile = (ROOT / "Makefile").read_text(encoding="utf-8")
    targets = {name for line in re.findall(r"^([a-z][\w -]*):", makefile, re.M) for name in line.split()}
    named = {a or b for a, b in re.findall(r"^make ([a-z][\w-]*)|`make ([a-z][\w-]*)", page, re.M)}
    assert named <= targets, f"{path}: {named - targets}"


def test_explorer_readme_names_files_that_exist():
    page = (ROOT / SITE).read_text(encoding="utf-8")
    names = re.findall(r"`((?:src|assets)/[\w./*-]+)`", page)
    assert len(names) > 15
    for name in names:
        assert list((ROOT / "frontend").glob(name)), name
    routes = (ROOT / "frontend/src/main.js").read_text(encoding="utf-8")
    for route in ("guide", "catalogue", "components", "contracts", "proofs", "coverage", "graph"):
        assert f"'{route}'" in routes and f"| `/{route}" in page, route
