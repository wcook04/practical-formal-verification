# The Rattle contracts

This folder holds 877 small functions, a rule for each one saying what it must
return, and the saved result of proving that every function follows its rule.
Python in all 88 components calls these functions.

[Rattle](https://github.com/anthropics/rattle) is a language with a program prover.
It accepts a function and its rules together only if the function follows the rules
on every input. A function with its rules is called a **contract**. An input here is
true or false, or a whole number from 0 to 4,294,967,295 (`u32`).

Three guides explain the parts:

- [Read a contract](../../docs/guides/read-a-contract.md) follows one from the
  Python that needs it to the Python that runs.
- [What is proved and what is trusted](../../docs/guides/what-is-proved.md) gives the
  file or command behind each claim.
- [Add a contract and rerun the proofs](../../docs/guides/add-a-contract.md) has the
  setup and the commands.

You can also [browse all 877](https://wcook04.github.io/practical-formal-verification/explorer/contracts)
with their Python callers, rules and examples.

## How a contract reaches a running program

```mermaid
flowchart LR
    source["Contract<br/>*.rt"]
    prover["Rattle proves it"]
    record["Saved result<br/>verification.json"]
    generated["Generated Python<br/>_generated.py"]
    caller["Python in a component<br/>decide(name, ...)"]
    source --> prover --> record
    source -->|"rattle_codegen.py"| generated
    caller --> generated
```

The generated Python needs no other tool, so an installed copy of Plectis works
without Rattle. The script that generates it is tested. It has no proof of its own.

## What is in the folder

824 of the contracts are called inside components. The other 53 are called by code
that components share.

| Contracts | Kind | What they settle | Rattle source | Records |
|---|---|---|---|---|
| 176 | Decision | One yes-or-no choice a component acts on, written by hand. Each component has two. | `decisions/`, `behavior/` | `claims.json`, `bindings.json`, `behavior.json` |
| 250 | Compiled predicate | A true-or-false condition in a component's Python, translated into Rattle by a script. | `predicates.rt` (generated) | `bodies.json` |
| 299 | Outcome rule | How one stage ends: whether a check passes, a source is accepted or a saved result is reused. | `outcomes/` | `outcomes.json` |
| 111 | Computed value | A number, such as a total or a distance. Components call 99 and shared code calls 12. | `values.rt` | `values.json` |
| 41 | Shared code | How inputs are read, saved results written, components rerun and budgets filled. | `shared.rt`, `effects.rt`, `lifecycle.rt`, `replay.rt`, `projection.rt`, `packing.rt` | `shared.json`, `effects.json`, `replay_cases.json` |

A record gives a contract's plain sentence (`claim`), what is left to Python
(`outside`), the Python function that calls it (`source` and `symbol`) and its
worked examples (`cases`: the inputs in order, then the answer).

The remaining files:

| File | What it is |
|---|---|
| `arithmetic.rt` | Thirteen proved arithmetic functions, such as an addition that stops at the largest `u32`. 72 of the 111 computed values use one. |
| `Lib.antt` | Two lines that tell Rattle's proof checker, AnTT, to use its rules for whole numbers. |
| `verification.json` | The saved result of the last full proof run, with the SHA-256 of every file it covered. |
| `evidence/` | Results recorded once, at commit `f01812d0b7`: which contracts were reached when the public examples were rerun. |

`predicates.rt`, `verification.json` and, in [`src/plectis/rattle/`](../../src/plectis/rattle/),
`_generated.py` and `_scope.json` are written by
[`check_rattle.py`](../../scripts/check/check_rattle.py). Do not edit them by hand.

## Call a contract from Python

```python
from plectis.rattle import backend, coverage, decide

print(backend())                                   # python
# Does the next section fit in the space that is left?
print(decide("fits_recipe_section", 6, 6, 10))     # False
# How much of the byte budget is used after trying to add one more section?
print(decide("packed_total", 6, 4, 10))            # 10
for rule in coverage()["provider_context_recipe_budget_policy"][:3]:
    print(rule["name"], "-", rule["claim"])
```

Run it from the repository root with `PYTHONPATH=src`. The two calls are one budget
at work: with 6 of 10 bytes used, a section of 6 does not fit, and a section of 4
brings the total to 10.

`decide` raises an error if an argument has the wrong type or a number is out of
range. It never rounds or converts. A caller that can receive other values has to
handle them before the call.

`coverage()` lists each component's contracts with what is left to Python.
`behavior()` lists the Python functions each component can reach by name, with the
reads, writes and contract calls found in their source.

On a Mac with an Apple chip, `make build-rattle` proves everything again and builds a
compiled library in `.microcosm/rattle/`. New Python processes then use it, after
comparing its SHA-256 with the recorded one. `PLECTIS_RATTLE_BACKEND=python` selects
the generated Python instead, and `PLECTIS_RATTLE_BACKEND=native` stops with an error
if there is no library.

## Rules read from Python

The 250 compiled predicates start in Python. For example:

```python
row.get("approved") is True
```

The number `1` must fail this test although Python treats it as equal to `True`. Two
scripts read the same line. One [writes the function](../../scripts/check/rattle_bodies.py),
the other [writes the rule](../../scripts/check/rattle_contracts.py), and Rattle proves
that they agree on every input. A mistake in the Python line itself would be in both.

When the predicate runs, [`_projection.py`](../../src/plectis/rattle/_projection.py)
turns the field into flags and numbers: is it there, what type is it, is it true, how
large is it, which listed word is it? A missing field and a field holding null are
told apart, and so are true and 1. For a value that this does not cover, such as a
subclass or a not-a-number float, the original Python line runs instead. This reading
step is tested, and nothing proves it.

## Reading, writing and running programs

Some shared contracts decide a step in work that Python carries out. Each covers the
step, and Python and the operating system do the rest.

| Work | A contract settles | Python and the system supply |
|---|---|---|
| Saving a result | The next stage, and whether the bytes read back match those written | The bytes, the file and its replacement, cleaning up |
| The job queue | The action, the attempt count and how many rows should change | The database queries, clocks, locks and rollback |
| Running a program | Limits, how much output to keep and the exit status | Starting and stopping it, timers, pipes |
| Reading JSON | The text encoding, blank lines and the first repeated key | The bytes, decoding and the JSON grammar |
| Following Python's own steps | Whether an observed jump is one the function's bytecode allows | Python's bytecode and trace events |

A result is written to a temporary file, read back in pieces of at most 64 KiB and
compared before it replaces the old one. A short or damaged write stops there. A
change to the file after that check, and whether the disk keeps the bytes, are outside
the contracts. [`effects.json`](effects.json) states each limit.

When a component is rerun, [`replay.rt`](replay.rt) picks one of ten outcomes from nine
true-or-false facts. An accepted pass comes first, even if a source change is also
reported. [`tests/test_rattle_replay.py`](../../tests/test_rattle_replay.py) tries all 512
combinations.

## Check it

With Python 3.11 or newer and nothing installed:

```sh
python3 -B scripts/check/check_rattle.py
```

It ends with a line like this:

```text
Rattle: 824 component decisions, 824 runtime bindings across 88 components, 53 additional rules, 4816 examples (retained bindings only, prover not run).
```

"Component decisions" there counts all 824 contracts inside components. The command
compares every file with the saved proof result, generates the Python again, checks
that each named Python function makes its call and runs the 4,816 examples. It runs no
prover. `make check` includes it.

`make verify-rattle` proves everything again. It needs a Mac with an Apple chip and
the `v0.1.4-arm64-macos` build of Rattle: see
[the setup](../../docs/guides/add-a-contract.md#rerun-the-proofs). A full run does this:

1. Proves all the contracts and all 4,816 examples as one program, for Linux on
   x86-64 and for macOS on ARM64. The two theorems must have the same SHA-256. No
   axioms may be added, and Rattle's interpreter runs the examples as well.
2. Proves the functions again as a compiled library, and compares it with the
   generated Python on 46,568 rows of inputs.
3. Compares 547 results of Python functions in nine components, and 160 running
   totals of one budget, with results saved before Rattle was added (commit
   `f2e161880e`).
4. Compares the 250 original Python conditions with the versions that call Rattle on
   47,124 lists of arguments: same answer, or same error.
5. Tries wrong functions, and Rattle must refuse each with a counterexample: `true`
   and then `false` for the 751 true-or-false functions, `0` for the 111 computed
   values, a budget test that ignores earlier spending, and the ten rerun outcomes
   with the first two in the wrong order.

A separate script, `python3 -B scripts/check/check_rattle_flow.py`, reads the bytecode
of the Python functions around the contracts and checks its jumps with two of the
contracts. It needs CPython 3.11 or newer. It says nothing about the values that those
functions compute.

A release export omits some source files. There, `check_rattle.py` names each missing
file and uses its recorded SHA-256, and the proofs can be rerun only from a full clone.

## Limits

The proofs are about the Rattle functions, in the form Rattle's compiler gives them
before machine code (MIR). The Python that reads files, prepares inputs and uses the
answers is tested. No component is proved from end to end. Rattle, its proof checker
and its logic libraries are trusted. [What is proved and what is trusted](../../docs/guides/what-is-proved.md)
takes these one at a time.
