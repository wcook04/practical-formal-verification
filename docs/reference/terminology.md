# Terminology and file map

Use this reference while following a [worked guide](../guides/README.md)
or reading the source. The [documentation index](../README.md) lists the
other explanations and maintenance guides.

## The terms used for the proofs

| Term | Meaning here |
|---|---|
| Contract | A small function written in Rattle, with the rules its answer must follow. There are 877. |
| Plain question | What a contract's function answers, in everyday words, such as "Does the report say a test passed without showing that it did?" For a true-or-false function, "yes" means it returns true. It is written for readers and is no part of the proof. The API calls it `question`. Each component has a plain sentence too, `does` in the API. |
| Rule / `ensures` / postcondition | One statement about the result that must be true whatever the inputs are. |
| Precondition | A statement about what the inputs must be before a function is called. No Rattle contract has one. Some Dafny computations do. |
| `u32` | A whole number from 0 to 4,294,967,295. |
| Decision | A contract for one yes-or-no choice, written by hand. |
| Compiled predicate | A contract for a true-or-false condition in a component's Python, which scripts translated into Rattle. |
| Outcome rule | A contract that returns whether a step passes, such as whether a source is accepted. |
| Computed value | A contract for a number, such as a total. |
| Shared code | Code that belongs to no single component. It calls 53 of the contracts. |
| Host | The Python that calls a contract, prepares its inputs and uses its answer. |
| Core / kernel | One of the sixteen computations proved in Dafny. Twelve, called kernels, are inside components. Four cores serve the whole system. |
| Mutant / broken copy | Code with one deliberate mistake, kept to show that the prover refuses it. |
| MIR | The form that Rattle's compiler gives a function before machine code. The proofs are about this form. |
| Native library / portable module | The two versions Python can call: a library compiled by Rattle on a Mac with an Apple chip, and Python generated from the same source. |

[Read a Rattle contract](../guides/read-a-contract.md) shows these in one example.

## The terms used in the repository

The source keeps some names from the system in which this work developed.
These are the ones you need to follow a component:

| Term in the files | Meaning here |
|---|---|
| Component / organ | An individually named program or group of functions, with input files, output files and pass/fail conditions. `organs/` is the source directory name. |
| Fixture | A prepared input file used in a test. Some fixtures deliberately omit a required field or contain values the program must reject. |
| Replay | Running a program over saved event records. The records may be synthetic; replaying them does not repeat the original actions in a live account. |
| Receipt | A saved result, usually JSON, with the program's status, input/source references and reasons for rejection. In the [prompt-injection walkthrough](../guides/prompt-injection.md) it is `exported_prompt_injection_flow_bundle_validation_result.json`. |
| Evidence class | A registry label identifying how a result was obtained, for example by testing prepared inputs or executing an external tool. |
| Authority ceiling | The limit on what may be concluded or done from that result. In the [prompt-injection walkthrough](../guides/prompt-injection.md), a fixture pass cannot become a claim of general prompt-injection resistance. |
| Route | A stored description of a proposed job. The tour's `readme_onboarding_route`, for example, names README files and the proposed `inspect` action. |
| Projection / drift | A view generated from source data, and a disagreement between that view and the source it should represent. |

You will also see `microcosm` in Python package names and `.microcosm/` in
local output paths. These are retained compatibility names; the command and
public project are Plectis. The README explains the
[name and history](../../README.md#name-and-history).

## Where the files fit

| Location | What it contains | When to open it |
|---|---|---|
| [`src/plectis/`](../../src/plectis/) | The public Python module entry. | To see how `python -m plectis` starts. |
| [`src/microcosm_core/`](../../src/microcosm_core/) | The CLI, shared project runtime, component runners, validators and document builders. | To follow an actual command into implementation. |
| [`core/`](../../core/) | JSON lists of component identifiers, program/input paths, result classifications and permitted operations. | To inspect the data used to generate the architecture and component tables. |
| [`examples/`](../../examples/) and [`fixtures/`](../../fixtures/) | Worked uses and prepared inputs. | To reproduce a component run or understand its test cases. |
| [`tests/`](../../tests/) | Python test functions that run programs with specified inputs and compare their results with expected values. | To inspect the tested inputs, assertions and expected failures. |
| [`receipts/`](../../receipts/) | Committed example results. | To compare a saved output with the input files and Python function named in it. Write your own outputs to the example's stated local output path. |
| [`standards/`](../../standards/) and [`paper_modules/`](../../paper_modules/) | Detailed contracts and component explanations. | After a component links you to the contract it uses. |
| [`atlas/`](../../atlas/) | Generated navigation data. | To trace a route or a displayed relationship back to its registry. |
| [`formal/`](../../formal/) | Rattle contracts, Dafny proofs and their saved results. | To read a rule, or to run a proof again. |
| [`frontend/`](../../frontend/) | The component explorer: a website over the same records. | To browse components and contracts, or to change the site. |
| [`paper/`](../../paper/) and [`docs/papers/`](../papers/) | Manuscript source, reading guides and searchable paper text. | To read the argument or rebuild a paper. |

For the shared runtime, the next source files are
[`cli.py`](../../src/microcosm_core/cli.py) and
[`project_substrate.py`](../../src/microcosm_core/project_substrate.py).
The [generated architecture](../../ARCHITECTURE.md) lists how the command handlers,
project-state functions and registries are connected; the
[component map](../../ORGANS.md) lists each component's program and saved results.
The repository's build scripts produce these pages from registry data. To
change an entry, edit that data and run its documented build script.

To try the project, continue with [Quickstart](../../QUICKSTART.md). To change it,
start with [Contributing](../../CONTRIBUTING.md). The
[documentation index](../README.md) lists the other explanations and maintenance
guides.
