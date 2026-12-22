# Add a contract and rerun the proofs

This guide adds one contract to a component, proves it with the other 877 and updates
the explorer. Read [Read a Rattle contract](read-a-contract.md) first if the notation
is new.

| Step | Needs |
|---|---|
| [Write the contract](#1-write-the-contract) and call it from Python | Python 3.11 or newer |
| [Prove it](#2-prove-it) | A Mac with an Apple chip, and the [Rattle setup](#rerun-the-proofs) |
| [Test it and update the explorer](#3-test-the-callers) | `make install`, and Node 20 or newer |
| [Publish the explorer](#publish-the-explorer) | Permission to push to this repository |

If you have no such Mac, open a pull request with the files of step 1 and say that the
proof has not been run.

## Rerun the proofs

Do this once. It puts a copy of Rattle beside your clone, in `../rattle`. The build
comes from the [community port of Rattle to Apple chips](https://github.com/xymoxy/rattle/tree/23e1d86d50aeb44bf79bbd6028bfda08609e6bea),
made by a third party. The commands check its commit and its SHA-256.

```sh
git clone --depth 1 --branch v0.1.4-arm64-macos https://github.com/xymoxy/rattle.git ../rattle
(
  set -eu
  cd ../rattle
  test "$(git rev-parse HEAD)" = 23e1d86d50aeb44bf79bbd6028bfda08609e6bea
  curl -fL -o port.tar.gz https://github.com/xymoxy/rattle/releases/download/v0.1.4-arm64-macos/rattle-v0.1.4-arm64-macos.tar.gz
  echo '9a5509aff0d32562e3c45ddf3293a9a030670eb198faaffacbdf5c41589b61a4  port.tar.gz' | shasum -a 256 -c -
  mkdir -p build
  tar -xzf port.tar.gz -C build
  python3 -B rattle/bootstrap/macos/generate_mounts.py
)
```

Then, from the root of your clone:

```sh
make verify-rattle
```

Use `make verify-rattle RATTLE_ROOT=/path/to/rattle` if Rattle is somewhere else. The
run names each part as it starts: `Rattle: linux`, `Rattle: macos`, `Rattle: library`,
and then the wrong functions that Rattle must refuse, in groups. A successful run ends
with:

```text
Rattle: 824 component decisions, 824 runtime bindings across 88 components, 53 additional rules, 4816 examples (fresh theorem and verdict checks).
```

"Fresh theorem and verdict checks" means that the proofs were run now. Without a
prover the same line ends "retained bindings only, prover not run".

The run uses six threads, and the script stops any single part that takes more than
ten minutes. Close other heavy programs first: on a busy machine the first part alone
can pass that limit, which ends in `TimeoutExpired` and says nothing about the proof.

## 1. Write the contract

The example is real code. When a component picks an earlier run of a data feed, it can
be asked for a run that worked. Every other run then loses 32 points. The condition is
an ordinary Python line in
`src/microcosm_core/organs/batch11_saturation_engines_capsule.py`, in the function
`_score_run_candidate`:

```python
    if require_working and status != "green":
```

**Say the rule in a sentence** before writing any code: *a run loses the points exactly
when a working run is required and this run's status is not green.* Check that sentence
against what the component is meant to do. The proof cannot.

**Write the function and its rule.** This is a rule about whether one stage passed, so it
goes in `formal/rattle/outcomes/`, in the file for the component's family,
`import_projection_and_drift.rt`. Contracts are separated by blank lines, and the
comment above each names its component:

```text
// batch11_saturation_engines_capsule
fn saturation_working_run_missing(require_working: bool, is_green: bool) -> bool
    ensures { result ≡ (require_working && (not is_green)) }
{
    if !require_working { return false; }
    !is_green
}
```

**Call it from Python.** Name the function in quotes, once, inside the function that
uses it. `bool(...)` is there because `decide` accepts only `True` or `False` for a
`bool`:

```python
    if decide("saturation_working_run_missing", bool(require_working), status == "green"):
```

**Add its record** to `formal/rattle/outcomes.json`, in the component's `rules`:

```json
"saturation_working_run_missing": {
  "claim": "A run loses 32 points exactly when a working run is required and the status of this run is not green.",
  "outside": "Python reads the run's status and whether a working run is required, and subtracts the points.",
  "source": "src/microcosm_core/organs/batch11_saturation_engines_capsule.py",
  "symbol": "_score_run_candidate",
  "anchor": "\"saturation_working_run_missing\"",
  "cases": [
    [true, false, true],
    [true, true, false],
    [false, false, false]
  ]
}
```

Each case lists the inputs in order, then the answer. For every input there must be two
cases in which only that input changes and the answer changes too. Without the last
case above, the script stops with `no witness for require_working`.

**Write its question** in `core/plain_words.json`, under `contracts`. It is the first
thing a reader of the explorer sees:

```json
"saturation_working_run_missing": "Was a working run required, and is this run’s status not green?"
```

Use everyday words, at most 90 characters, and end with a question mark. Type curly
quotation marks and apostrophes (’); the straight ones are refused. For a
true-or-false function, "yes" must be the answer exactly when the function returns
true. For a number, the number is the answer. No script can check that, so compare the
question with the rule and the examples yourself. The program that builds the
explorer's index refuses a contract without a question. The question is
[no part of the proof](read-a-contract.md#the-plain-question).

### Other kinds of contract

| To prove | Write the contract in | Write the record in | Also |
|---|---|---|---|
| How a stage ends (the example) | `outcomes/<family>.rt` | `outcomes.json` | |
| A number | `values.rt` | `values.json` | Name one rule `exact`: it gives the whole answer. Add a row to `evidence/Rattle-calculations.csv`, which the explorer's builder reads, and update that file's `sha256` and `rows` in `evidence/manifest.json`. |
| A condition that already stands alone in a Python function with one `return` | None: put `@verified` on the function | `bodies.json` | Give one example that is true and one that is false. The scripts write the contract in `predicates.rt`. |

Test the caller as well, with values at the edges and with the values that Python keeps
to itself: negative numbers, fractions, missing fields. The proof covers none of those.

## 2. Prove it

Until the proof has run, `python3 -B scripts/check/check_rattle.py` stops with
`ValueError: stale Rattle scope`, because the saved result does not cover your change.
Read the change once more, then prove everything and save the new result:

```sh
python3 -B scripts/check/check_rattle.py --verify ../rattle --record --build
```

Nothing is written unless every part passes. Then these files change, and you commit
them with your own:

- `formal/rattle/verification.json`, the saved result;
- `src/plectis/rattle/_generated.py`, the Python generated from the contracts;
- `src/plectis/rattle/_scope.json`, the list of which functions call them;
- `formal/rattle/predicates.rt`, if you changed a compiled predicate.

`--build` also puts the compiled library in `.microcosm/rattle/`, which Git ignores.

### If Rattle refuses

Rattle prints a counterexample: inputs for which the function breaks the rule. Suppose
the last line of the example said `is_green` in place of `!is_green`. The message,
shortened here, is:

```text
error: `saturation_working_run_missing` has goals that its tactic doesn't prove
    goal returns, line 7 : ⟦result ≡ (require_working && (not is_green))⟧
      -- The hypotheses hold, and the goal fails
      -- `known.args.is_green` = `std.Bool.false`, `known.args.require_working` = `std.Bool.true`
```

Read the last line first. With a working run required and a status that is not green,
the function returned false, and the rule says true. Either of the two may be the one
that is wrong.

## 3. Test the callers

Run the tests with the generated Python and again with the compiled library:

```sh
VENV=/tmp/plectis-dev-venv make install
PLECTIS_RATTLE_BACKEND=python PYTHONPATH=src /tmp/plectis-dev-venv/bin/python -m pytest tests/test_rattle*.py
PLECTIS_RATTLE_BACKEND=native PYTHONPATH=src /tmp/plectis-dev-venv/bin/python -m pytest tests/test_rattle*.py
```

## 4. Update the explorer

The explorer and the API read one file, the component index. Change two things before
you rebuild it.

**Say how the contract is reached.** Add a row to
`formal/rattle/evidence/Rattle-rule-exercise.csv` with the component, the contract and
one of two words: `Replay` if the component's public example calls the contract,
`Caller test` if only tests do. For the example:

```text
batch11_saturation_engines_capsule,saturation_working_run_missing,Replay
```

Then update that file's `sha256` and `rows` in `evidence/manifest.json`. This command
prints the hash:

```sh
shasum -a 256 formal/rattle/evidence/Rattle-rule-exercise.csv
```

**Raise the counts.** The program that builds the index states how many contracts to
expect, in `EXPECTED` near the top of `src/microcosm_core/component_rattle.py`. For the
example, raise two: `component_contracts` from 824 to 825, and `outcomes` from 299 to
300. A contract for a number raises `component_contracts` and both counts called
`values`.

A contract in shared code has no row in that file. It raises `shared_contracts`, and
also `values` in the first line if it is a number.

Then rebuild the index. The first command rebuilds all of it, which is needed because
the Python that calls the contract has changed. The second rebuilds the Rattle part
again, checks the whole index and prints the total:

```sh
PYTHONPATH=src python3 scripts/build/build_code_lens_join_index.py --claim-assurance --registered-runners
PYTHONPATH=src python3 scripts/build/build_code_lens_join_index.py --refresh-rattle
```

With the new contract they print:

```text
wrote receipts/code_lens/code_lens_join_index_v0.json: 88 component claims with explicit v3 assurance
refreshed Rattle section: 878 contracts across 88 components
```

If it stops, the message says what to put right:

| Message | What to do |
|---|---|
| `count mismatch for component_contracts`, or another count | Raise that count in `EXPECTED`. |
| `invalid Rattle section: preconditions` or `Rattle source differs from the verification record` | The saved result does not cover your change. Go back to step 2. |
| `core/plain_words.json: contracts missing`, `unknown` or `not one line of at most 90 characters` | Add or correct the question of the contract it names. |
| `invalid Rattle section: ordinary replay split` | Add the contract's row to `Rattle-rule-exercise.csv`. |
| `invalid program files: hash differs from the artifact record` | Run the first command before the second. |
| `retained Rattle evidence differs from its manifest` | Update `sha256` and `rows` in `evidence/manifest.json`. |

Later, if you change only a question, the second command is enough. The examples are
proved too, so if you change one, repeat step 2 first. The
[script guide](../../scripts/README.md#component-explorer-snapshot) says more about the
first command.

The totals are pinned on purpose, so a new contract makes some tests fail until you
update them. These hold totals:

```sh
PYTHONPATH=src /tmp/plectis-dev-venv/bin/python -m pytest tests/test_component_rattle.py tests/test_component_programs.py tests/test_component_plain_words.py tests/test_rattle_docs.py
node --test frontend/tests/*.test.mjs
```

Update the number in the test and in the page or guide it names. The one-symbol totals
are in `frontend/src/facts.js`, and the browser checks in
`frontend/tests/acceptance.py` hold a few more.

Look at the result with `make explorer`, at
`http://127.0.0.1:8767/contracts/<your contract's name>`. Then run `make check` and
`make test`, and open a [pull request](../../CONTRIBUTING.md#pull-requests). Say that you
ran the proofs, because CI does not.

## Publish the explorer

This part is for maintainers. The public copy is plain files in the `explorer/` folder
of the `gh-pages` branch, and no CI job updates it. Commit your change first, so that
the export can record its commit:

```sh
python3 frontend/export_static.py --out /tmp/explorer
git fetch origin gh-pages
git worktree add --detach ../pfv-pages FETCH_HEAD
rsync -a --delete /tmp/explorer/ ../pfv-pages/explorer/
git -C ../pfv-pages add explorer
git -C ../pfv-pages commit -m "Update the component explorer"
git -C ../pfv-pages push origin HEAD:gh-pages
git worktree remove ../pfv-pages
```

The export needs Node 20 or newer. It compares every saved answer with the server's and
stops if one differs. Its last line begins `explorer export:` and gives the number of
pages and files.

Next: [what is proved and what is trusted](what-is-proved.md), or the
[file map of the Rattle folder](../../formal/rattle/README.md).
