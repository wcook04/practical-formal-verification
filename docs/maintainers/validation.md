# Validation runbook (maintainers and reviewers)

This guide explains the commands linked from [CONTRIBUTING.md](../../CONTRIBUTING.md)
and the [README](../../README.md). `make ci` runs the public test suite, example
commands and package-installation test. The commands below let you inspect
individual outputs, compare saved records, or repeat the installation tests
in an exported copy.

Run them from the repository root. The Make targets need `make` and Python.
For the shorter `plectis` command, first follow the virtual-environment
installation in [Quickstart](../../QUICKSTART.md#2-install). Without installing,
replace `plectis` with `PYTHONPATH=src python3 -m plectis` in this guide's
commands. `python3 -m microcosm_core` remains the compatibility spelling.

## Rattle contract proofs

The 877 contracts in [`formal/rattle/`](../../formal/rattle/README.md) have two checks:

```sh
python3 -B scripts/check/check_rattle.py
make verify-rattle RATTLE_ROOT=../rattle
```

The first runs no prover. It compares every source file with the saved proof result,
generates the Python again and runs the 4,816 worked examples; `make check` and CI
include it. The second proves everything again. It needs a Mac with an Apple chip and
a prepared copy of Rattle. **CI never runs it**, so anyone who changes a contract runs
it and says so in the pull request.
[Add a contract and rerun the proofs](../guides/add-a-contract.md) has the setup, the
output to expect and the commands for the explorer's records.

## Component computation proofs

Twelve component paths call generated computations with their own Dafny
specifications. The [component proof index](../../formal/components/README.md)
links each theorem, the Python that calls it and its limits. `make check` compares
the saved SHA-256 of the source, the generated code and the broken copies without
running Dafny. To prove and generate them again with the pinned Dafny 4.11.0 release:

```sh
make verify-components DAFNY=/absolute/path/to/dafny
```

Each broken copy must fail to verify, and the generated Python must equal the
shipped files byte for byte. The CI proof job runs this with
`make verify-operations`. The package test runs all the registered component
wrappers from an installed copy, which tests them and proves nothing.

### Add or change a Dafny computation

1. **Find what the component computes.** Its code is under `src/microcosm_core/`,
   its input in `fixtures/first_wave/` or `examples/`, its tests in `tests/`. Its
   guide in `paper_modules/` and its entry in `core/organ_registry.json` state the
   claim. Send a new run's output to an ignored path, so that it does not replace a
   committed result.
2. **State the requirement first.** Take it from the component's source contract or
   standard. Name the inputs, the result, the assumptions, one useful input that
   satisfies them and one case that must be rejected. Keep every case the component
   is meant to handle, even if the proof gets harder.
3. **Write the algorithm and its specification** in `formal/components/<slug>/`, with
   the specification stated independently of the code. Do not use `assume`, axioms,
   external implementations, contradictory assumptions or options that turn
   verification off.
4. **Connect the generated Python** to the component's real path through its adapter
   and worker. A copy that the component never calls says nothing about the component.
   Keep the old behaviour, or explain and test the correction.
5. **Record a broken copy.** Change the executable logic and keep the specification.
   Dafny must refuse it. A timeout or a syntax error does not count.
   `metadata.json` holds the change and the expected result.
6. **Check it.** The first command compares saved hashes. The second runs Dafny:

   ```sh
   python3 scripts/check/check_component_kernels.py --component ownership_classification
   python3 scripts/check/check_component_kernels.py --component ownership_classification --dafny /absolute/path/to/dafny
   ```

   Replace the name with your component's. Then run its tests, including malformed
   inputs and one that goes through the real call.
7. **Write down what is covered**: the theorem, its assumptions, the test paths, the
   commands and their results, and each part of the claim that has no proof. Call the
   coverage partial when only part of the claim is proved.

[The formal guide](../../formal/README.md) lists what the proofs trust.

### Review the specification

A passing proof says that code satisfies its formal statement. It does not say
that the statement is what the component is meant to do. Before accepting a proof
in either language, ask a reviewer who did not write it to check the following:

1. **Requirement and scope.** Trace the intended claim to the component source,
   fixture contract or governing standard. Identify the inputs, output and
   consumer before comparing them with the theorem and production hook.
2. **Assumptions and examples.** Show a useful input satisfying every
   precondition and a concrete input or output the requirement should reject.
   Check that assumptions are consistent and do not exclude supported cases.
   A Rattle contract has no preconditions, so check instead what the calling
   Python does with values outside the contract's range.
3. **A mistake that must fail.** Change the executable logic and keep the
   specification; the proof must fail. A syntax error or timeout does not count. Try a separate
   counterexample that the formal statement might allow but the intended claim
   would not.
4. **Actual use and coverage.** Run a regression through the component's real
   consumer and check that it calls the generated computation. Map each claimed
   behavior to its proof or named test, including trusted normalization and
   receipt handling. Mark the component's proof coverage partial when checks or
   behavior remain outside the theorem; a shared admission proof does not fill
   those gaps.

For example, the [budget-packing proof](../../formal/components/budget_packing/README.md)
rejects including both six-byte sections under a ten-byte budget. It bounds the
*supplied* sizes; a wrong declared fallback size can still misstate the bytes in
the underlying material. A reviewer must preserve that distinction in the
claim. Record the source and theorem versions, examples, remaining assumptions,
review outcome and validation commands. Neither the hash checker nor Dafny
independently decides whether the requirement is the right one.

## Fresh component replays

`make component-replays` runs every implemented component with its registered
public input. For the Lean components, the gate selects the live fixture
runner so a saved compatibility bundle cannot stand in for a new proof run.
It installs `.[test]`
in the Makefile's virtual environment. The native witnesses also require Git,
Swift 6+ on macOS, and Lean/Lake; CI uses Lean `leanprover/lean4:v4.29.1` and the
macOS 15 runner. Set `ELAN_TOOLCHAIN=leanprover/lean4:v4.29.1` when reproducing
that lane locally. A missing tool or blocked component fails the gate.

Each run writes a fresh directory under `.microcosm/component-replays/`.
`component-replays.json` records the source revision and working-tree state,
runtime source hash, each input hash and the hash of its actual parsed receipt.
The shared host captures every selected input before any runner starts and
rechecks all inputs and source identities after the run. It parses and hashes
one captured receipt buffer, requires matching component identities and native
evidence, and compares the saved payload with the public payload captured at the
shared writer. Missing or ambiguous writes and linked or pre-existing output
paths are rejected. The raw API result's digest is retained separately; the
producer's choice of public fields remains outside the admission proof.
It continues after failures so the summary covers the complete registry.
The generated [replay admission core](../../formal/replay/README.md) decides the
aggregate verdict from those observations: every declared component must occur
exactly once and satisfy its identity, claim-policy, stability and witness checks.
The theorem applies to any finite nonempty supplied registry; component count
comes from the current registry, not a constant in the proof. The dedicated CI job retains these files as an artifact,
including failed runs. The Python-version matrix continues to run `make ci`;
the more expensive native component replay runs once in its own job.

These results establish the named checks on the supplied public inputs.
The admission proof checks the consistency and coverage of observed evidence;
it does not authenticate a runner or prove the semantics of all components.
They do not prove arbitrary application behavior. `make verify-operations`
separately rechecks the formal decision kernels and their deliberately broken
variants. The governed-mutation example's portable Git-object witness
checks a public source-change identity and changed paths without private Git
history; it does not establish execution of the example's symbolic proposals.
The cognitive-operator replay checks the current public snapshot and retains
the original private cognition statements as historical evidence.

The [governed-mutation module](../../src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py)
owns `build_public_commit_witness` and `refresh_public_record_identity`.
The latter takes an input directory, a public Git checkout and a concrete
source-change commit. It preserves the earlier upstream identity as history.
The [exporter](../../src/microcosm_core/release_export.py) owns
`record_reviewed_source_publication`: after an explicit publication review,
it records the selected manifests' exact targets and digests under
`reviewed_publication` in the existing source-module policy. Refresh grants
retain their separate operation scope. Secret, host-path and build-output
checks still apply to reviewed copies.

## The full smoke card set

`make smoke` runs selected CLI commands and saves their output under
`.microcosm/smoke/`, which Git ignores. A *card* is a JSON summary of a
command's result. The Makefile then runs `scripts/check/check_smoke_outputs.py`,
which reads those files and tests their required fields, statuses and
references. It prints a summary instead of every JSON file.

Expected summary lines include `Plectis smoke check: pass`, `authority: pass`,
`workingness: clear` and `served status: pass`. These report the particular
conditions tested by the script. They do not establish that every component
works with every input.

To inspect individual commands, using an installed `plectis`:

```bash
plectis hello .
plectis hello --reader cold_cloner .
plectis hello --reader reviewer .
plectis hello --reader skeptical_reviewer .
plectis hello --reader agent .
plectis hello --reader domain_specialist .
plectis first-screen --card .
plectis tour --card .
plectis status --card .
plectis authority --card
plectis workingness --card
plectis legibility-scorecard
```

The `hello --reader` options select different introductions:

| Option and accepted aliases | Introduction printed |
|---|---|
| `cold_cloner`, `cold-cloner` | First commands for someone who just cloned the repository. |
| `reviewer`, `skeptical_reviewer`, `skeptical-reviewer` | Agent-safety and evaluation examples. |
| `agent`, `type-a-agent` | Instructions for a coding agent working with the repository. |
| `domain_specialist`, `domain-specialist` | The generated organ specialty index: components grouped by subject. |

The complete `make smoke` command list is in [Makefile](../../Makefile). It
also includes the proof-lab example, local HTTP response tests, a first-action
query, the package version and a scan for forbidden private strings. The Makefile keeps
output even when an individual command exits with an error; the final script
determines whether the saved files satisfy the smoke-test conditions.

<a id="browser-drilldowns"></a>

## Inspect the local HTTP responses

Start the local server with:

```bash
plectis serve . --host 127.0.0.1 --port 8765 --max-requests 7
```

Open `http://127.0.0.1:8765` with one of the paths below appended. The browser
shows the JSON data in a formatted HTML page; clients requesting
`Accept: application/json` receive raw JSON. The server stops after seven
requests; a browser may make additional requests for page assets. Omit `--max-requests 7` for a longer session and press Ctrl-C to stop it.

| Path | Data returned |
|---|---|
| `/project/status` | Project status. |
| `/project/first-screen` | First commands, introductions for different readers and links to project summaries. |
| `/project/first-screen-full` | The longer introduction, with component classifications, result references and scope limits. |
| `/project/observatory-card` | Compact list of project-state summaries and links. |
| `/project/observatory` | The longer project-state response. |
| `/workingness-card` | Summary of the component definitions and recorded failure conditions. |
| `/workingness` | The full per-component records used for that summary. |

<a id="receipt-drilldowns"></a>

## Open saved result files

List up to 25 saved results, then print a summary of one by its path:

```bash
plectis evidence list . --limit 25
plectis evidence inspect . .microcosm/evidence/routes.json
```

The `inspect` command also accepts `--project .` instead of the positional
project directory. `--limit 0` prints the complete list. `inspect` prints
metadata and a summary, including the command for opening the full JSON file.
For this example, that command is:

```bash
python3 -m json.tool .microcosm/evidence/routes.json
```

Run `plectis tour --card .` first if the result file does not exist. Reading
a saved result does not rerun the command that produced it.

For the bundled demonstration, `plectis run --card examples/runtime_shell/demo_project`
reads the stored result. An existing cache is current only when its selected
components, public input files, runtime code, Python version and evidence files
match the recorded binding. Older unbound results remain readable as stale.
Run `plectis run examples/runtime_shell/demo_project` explicitly to refresh it;
that command executes the full demonstration and can take several minutes.

A copied source file can match the published export while its upstream
currentness remains unassessed. A component whose private dependency was
omitted reports that execution as unavailable. Neither case establishes a
successful execution; inspect the result's failure codes and input scope.

## Pytest isolation detail

If `make` is unavailable, install the test dependencies in a virtual environment:

```bash
python3 -m venv /tmp/plectis-dev-venv
/tmp/plectis-dev-venv/bin/python -m pip install -e '.[test]'
```

You can then invoke pytest through `/tmp/plectis-dev-venv/bin/python -m pytest`.
The public test-file list is `PUBLIC_TESTS` in [Makefile](../../Makefile).

`make test` creates a temporary virtual environment whose name is made from the
checkout path and the Python version. It gives each run separate directories for pytest inputs,
Python bytecode and temporary files. The directories are outside the checkout,
so tests that inspect Git history do not count their own temporary files.
The pytest cache is disabled in `pyproject.toml`.

Each run removes its temporary files unless `PYTEST_KEEP_TMP=1` is set.
`make clean` can remove files left by an interrupted run; wait for other test
processes to finish before removing their shared temporary parent directory.
Two pytest commands running at the same time must not share a `--basetemp`
directory: one can delete the other's files.

<a id="the-drift-detection-lane"></a>

## Run every test

`make test-all` runs every test in the repository. Some of them compare files here
with originals in a private repository that only the maintainer has, so they cannot
pass in a public clone. Use `make ci` there; it runs every test meant for a public
clone.

Pytest refuses to write tracked `receipts/**` files by default. To refresh
committed results, use their documented producer program. Set
`MICROCOSM_TRACKED_RECEIPT_WRITES=1` only for an intentional refresh; do not
change saved outputs merely to make an assertion pass.

## Reviewer proof packets

A *packet* here is a directory containing command outputs, JSON summaries and
file hashes. There are two separate procedures.

### Record commands and compare their saved outputs

```bash
make flight-recorder FLIGHT_RECORDER_OUT=/tmp/microcosm-flight-recorder
make flight-recorder-verify FLIGHT_RECORDER_VERIFY_DIR=/tmp/microcosm-flight-recorder
```

`flight-recorder` runs the commands listed in
[`command_plan`](../../src/microcosm_core/skeptic_flight_recorder.py), records
their exit statuses and output, and writes `flight-recorder-packet.json`.
It retains failed commands. It also records file hashes before and after the
run and scans output for forbidden private paths or strings.

`flight-recorder-verify` reads the packet, recomputes hashes and summaries
from its saved files, and writes `flight-recorder-verification.json`. It does
not run the recorded commands again. Agreement between a packet and its
files establishes internal consistency; it is not independent confirmation
that the described experiment occurred. Run the first command again if you
want new observations.

### Compare a checkout, installed package and exported copy

```bash
make release-candidate-proof
make release-candidate-proof-verify
make release-review
```

`release-candidate-proof` runs the same first-action query in three contexts:
the source checkout, a fresh package installation and a standalone export.
It compares the selected component IDs exactly. For the suggested command
and validator, it removes recognised invocation prefixes and normalises
whitespace before comparing the strings. It compares these results with each
other and with `receipts/code_lens/first_action_demo.json`; it does not execute
the suggested finance command or validator. It also runs the predefined
`comprehension-assay --first-action` scenarios in each context. The output
files are `release-candidate-proof.json` and `release-candidate-proof-card.md`.

`release-candidate-proof-verify` recomputes the comparisons from the recorded
files without rerunning the commands in those three environments. `release-review` performs
both steps, then prints the Markdown summary. You can run `make release-review`
on its own; the first two commands are available when you want each step
separately. [RELEASE_REVIEW.md](../../RELEASE_REVIEW.md) names the exact query,
fields compared and failure codes.

These commands do not evaluate forecasting accuracy, prove a mathematical
theorem or establish whole-system correctness. Do not treat a successful
result as permission to publish a release or use private material.

## Standalone export

```bash
make standalone-export EXPORT_OUT=/tmp/plectis-export
```

This writes an exported `plectis` directory and
`receipts/release/release_export_receipt.json` inside it. The exporter runs
additional programs in the exported directory; it is not part of `make ci`.
The receipt records `release_authorized=false`: this command does not grant
permission to publish. Publication requires a separate operator decision.

Before distributing the directory, run its own installation, tests and examples:

```bash
cd /tmp/plectis-export/plectis
make ci
```

A successful run establishes that those commands worked in that exported
copy. It does not authorize release.

The **Standalone export and installation** CI job runs this same sequence in
one fresh hosted checkout and retains the export receipt and smoke outputs.
This is separate from the Python-version matrix: `make ci` itself does not
recursively export another copy. Inspect the job and its artifact for the
candidate commit before treating an older local export as current evidence.

## Test the first steps as a new reader

A useful report needs no patch. From a fresh clone with Python 3.11 or newer:

```bash
git rev-parse HEAD
python3 --version
PYTHONPATH=src python3 -m plectis comprehend --first-action "find and run a first example in a fresh clone" --format text
```

Read the suggested first step, its reason and its limits. It should be the project
tour in [Quickstart](../../QUICKSTART.md#1-first-result), which writes only to the
ignored `.microcosm/` folder. If it is, run it once:

```bash
PYTHONPATH=src python3 -m plectis tour --format text .
```

Stop at the first mismatch: an unrelated suggestion, a missing command or input, or
an unclear next step. [Report](../../CONTRIBUTING.md#report-a-wrong-result) the
commit, operating system, Python version, exact request and output, and what you
expected. A small fix can add a test for the same request.

## Isolate checks of build defaults

This section is for people changing the Makefile's own tests. A nested `make` inherits command-line overrides through `MAKEFLAGS`. Tests of
its default interpreter or environment selection must clear those inherited
flags and the specific override they are measuring. An explicit outer
`make test VENV=...` is valid usage and must not silently choose the nested
probe's answer. Keep this isolation local to the probe rather than disabling
resource or environment guards for the whole suite.
