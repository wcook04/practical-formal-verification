# What is proved and what is trusted

Use this page to check the claims. Each row of the tables names the file or
command that shows it. Run the commands from the root of a clone with Python 3.11
or newer. Rows that need more say so.

The claims in one paragraph: 877 small functions written in a language called
Rattle each have a **contract**, one or more `ensures` rules that say what the
function must return. A program prover has shown that each function meets its
contract on every input it can take. Python in all 88 components calls these
functions. Sixteen larger computations are proved in a second language, Dafny.
The Python that calls them is tested. No component is proved from end to end.

The tables use these words:

- **Proved**: a prover showed it for every input, all at once.
- **Checked**: a script or search inspected the files.
- **Tested**: a program compared results on the inputs counted in the row.
- **Recorded once**: saved from one earlier run.
- **Trusted**: taken as correct. Tests may cover part of it, and nothing here
  checks all of it.
- **Open**: nobody has done it, or no record says that anybody has.

## The 877 Rattle contracts

| Statement | Standing | Where to check it |
|---|---|---|
| Each of the 877 functions meets its contract on every combination of its inputs. An input is true or false, or a whole number from 0 to 4,294,967,295 (`u32`). | Proved | [`verification.json`](../../formal/rattle/verification.json) is the saved result. `make verify-rattle` proves them again: [Add a contract](add-a-contract.md#rerun-the-proofs) has the setup, which needs a Mac with an Apple chip. |
| The proof is about MIR, the form that Rattle's compiler gives a function before it makes machine code. | Proved at that level | `authority_ceiling` in the same file. |
| No contract has a precondition, so none holds only because its inputs were restricted. | Checked by search | `grep -rnE '^ *requires' formal/rattle --include='*.rt'` prints nothing. |
| Each function returns on every input, and none of its additions or subtractions goes out of range. | Proved | [`rattle_toolchain.py`](../../scripts/check/rattle_toolchain.py) marks the whole program `#![total]`. Rattle turns every `+` and `-` into something to prove. |
| Each contract fixes the answer for every input. The 751 with a true-or-false answer are one equation for the result. The other 126 return a whole number and have an `exact` equation and at least one further rule. 111 of those 126 are called computed values, and they have 428 rules between them. | Checked by script | [`check_rattle.py`](../../scripts/check/check_rattle.py), `DECISION` and `exact_computation`. |
| The proofs add no axioms, which are statements accepted without proof. | Checked in each run | `run` in `rattle_toolchain.py` stops if the prover writes an `.axioms` file. |
| The 4,816 worked examples give the listed answers. | Proved, then run | The examples are proved in the same program as the contracts, and Rattle's interpreter runs them. |

## Do the contracts say anything?

A weak rule is easy to prove. These checks ask whether a wrong function would
still meet the contract.

| Check | Result | Where to check it |
|---|---|---|
| Replace the body of each of the 751 true-or-false functions with `true`, then with `false`. | Rattle refused all 1,502 and gave a counterexample for each. | `rejected_constant_returns` in `verification.json`; repeated by `make verify-rattle`. |
| Replace the body of each of the 111 computed values with `0`. | Rattle refused all 111. | `rejected_value_returns` in the same file. |
| Two deliberate mistakes: a budget test that ignores what is already spent, and a replay result that checks two conditions in the wrong order. | Rattle refused both. | `ignore_spent` and `wrong_priority` in `rattle_toolchain.py`. |
| Change one symbol in a function body, in every way the explorer's own evaluator knows: 14,472 changes across 852 of the 877 functions. The other 25 have no symbol it can change. | 13,791 give a wrong answer on a worked example. Another 574 pass every example and still break the contract. For the last 107 it found no input that breaks the contract. | [`facts.js`](../../frontend/src/facts.js). `node --test frontend/tests/rattle-mutants.test.mjs` works them all out again (Node 20 or newer). Rattle is not involved. |
| Does each rule say what the component is meant to do? | Open | No independent review is recorded. In many true-or-false contracts the rule and the function are the same condition written twice, so a mistake in the condition itself is in both. |

## From the proof to the Python that runs

| Part | Standing | Where to check it |
|---|---|---|
| **The Python version.** By default a component runs Python generated from the proved Rattle source. The generator has no proof. | Tested | [`rattle_codegen.py`](../../scripts/check/rattle_codegen.py). `make check` generates the file again, compares every byte with [`_generated.py`](../../src/plectis/rattle/_generated.py) and runs all 4,816 examples through it. |
| **The compiled library.** On a Mac with an Apple chip, `make build-rattle` builds a library that Python then uses instead. Its machine code has no proof. | Tested | The library and the generated Python gave the same answer on 46,568 rows of inputs (`native_comparisons`). The [loader](../../src/plectis/rattle/__init__.py) refuses a library whose SHA-256 differs from the recorded one. |
| **Rules read from Python.** For 250 contracts, the *compiled predicates*, one translator turns a Python condition into the Rattle function and a second turns it into the rule. Both start from the same Python line. | Tested | [`rattle_bodies.py`](../../scripts/check/rattle_bodies.py) and [`rattle_contracts.py`](../../scripts/check/rattle_contracts.py). The original condition and the version that calls Rattle agreed on 47,124 lists of arguments; 18,969 of those used the original condition because the contract does not cover those arguments (`body_parity`). |
| **Reading the inputs.** Python opens files, reads fields, checks types and counts before it calls a contract. | Trusted, with tests | [`_projection.py`](../../src/plectis/rattle/_projection.py) for compiled predicates, and each caller for the rest. |
| **The callers.** 615 of the 2,978 Python functions listed for the components call at least one contract. | Tested | `make check` confirms that each named call exists, with the right number of arguments. The tests are the `tests/test_rattle*.py` files. |
| **Use in ordinary runs.** 662 of the 824 contracts inside components were reached when the public examples were rerun. Only tests reached the other 162. | Recorded once | [`Rattle-rule-exercise.csv`](../../formal/rattle/evidence/Rattle-rule-exercise.csv), saved from a run at commit `f01812d0b7`. No command here repeats that count. |

## What the Rattle proofs depend on

| Part | Standing | Where to check it |
|---|---|---|
| Rattle's front end, its proof checker and logic, called AnTT, and the logic libraries. | Trusted | Rattle is a research preview. Its [threat model](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md) lists what it trusts and the faults its authors know of. |
| The build of Rattle for Apple chips, made by a third party. | Trusted | `PINS` in `rattle_toolchain.py` holds the SHA-256 of the compiler, the checker library, three scripts and the list of logic libraries. The run stops if one differs. |
| The same theorem on two targets, Linux on x86-64 and macOS on ARM64. | Checked in each run | `linux_theorem` and `macos_theorem` in `verification.json` are equal. The same proof checker produced both, so the second run is not an independent check of the first. |

## The 16 Dafny computations

| Statement | Standing | Where to check it |
|---|---|---|
| Twelve computations inside components and four for the system's own work (replay, repair, views and compatibility) meet their Dafny specifications. Some have preconditions, which their guides state. | Proved | [`formal/README.md`](../../formal/README.md) and [`formal/components/README.md`](../../formal/components/README.md). `make verify-operations verify-components DAFNY=/path/to/dafny` proves them again with Dafny 4.11.0. |
| The Python in this repository is the Python that Dafny generated. | Checked in each run | The same command generates it again and compares every byte. |
| Copies with one deliberate mistake fail to verify. | Tested | The `negative` folders under [`formal/`](../../formal/); the same command runs them. |
| Dafny, Boogie, the Z3 solver and Dafny's Python compiler are sound. | Trusted | The trust paragraph in `formal/README.md`. |

One calculation is proved in both languages: does the next section fit in the space
that is left? When the budget and every section size are `u32` numbers, a Rattle
function and a Dafny function both work it out. Otherwise only Dafny's is used.
[The caller](../../src/microcosm_core/organs/provider_context_recipe_budget_policy.py)
stops with an error if the two answers differ.

## What runs automatically

| | In CI, on every pull request | On your machine |
|---|---|---|
| Dafny proofs | Yes, the *Recheck executable decision cores* job | `make verify-operations verify-components` |
| Rattle proofs | No | `make verify-rattle` |
| Recorded hashes, generated Python, worked examples | Yes, on Python 3.11 to 3.14 | `make check` |
| Tests of the Python callers | Yes, with the generated Python | `make test` |
| The compiled library | No | `make build-rattle`, then the tests with `PLECTIS_RATTLE_BACKEND=native` |

So after an edit to a Rattle file, a passing CI run shows that the saved proof
result matches the files. It does not show that the proof was run again. The jobs
are in [`ci.yml`](../../.github/workflows/ci.yml).

## Where to look for a mistake

If you want to break something, these are the likeliest places, in order:

1. **A rule that says the wrong thing.** Read the contract's plain sentence, its
   rule and the Python around the call. The
   [list of contracts](https://wcook04.github.io/practical-formal-verification/explorer/contracts)
   shows all three.
2. **An input read wrongly.** The proof starts from the numbers and flags Python
   passes in.
3. **The two translators.** A mistake shared by both would pass the proof.
4. **Rattle itself.**

Please [report what you find](../../CONTRIBUTING.md#report-a-wrong-result).

Next: [read one contract line by line](read-a-contract.md), or return to the
[guides](README.md).
