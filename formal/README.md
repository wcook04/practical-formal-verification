# Proved code

Two provers are used here, on different code.

- **Rattle: 877 small functions, each with a written rule.** 824 are called inside
  the 88 components and 53 in code the components share. Each is proved for every
  value of its inputs. A script translates the functions into the Python that runs;
  that script is tested and has no proof. The proofs take Rattle's front end, its
  proof checker and its logic libraries as correct. The Python that calls the
  functions has tests and no proof. Start with
  [Read a Rattle contract](../docs/guides/read-a-contract.md); the
  [Rattle folder's own guide](rattle/README.md) maps the files.
- **Dafny: 16 larger computations.** Four do the system's own work and are in the
  table below. [Twelve are inside components](components/README.md). Python generated
  by Dafny from the proved source is what the public functions and the components call.

[What is proved and what is trusted](../docs/guides/what-is-proved.md) gives the file
or command behind each statement. The rest of this page is about the Dafny proofs.

| Core | What is established for valid supplied inputs | What is outside the proof |
|---|---|---|
| [Repair](repair/README.md) | The producer terminates; the accepted plan is the unique least propagation of invalid inputs and blocked effects through any finite topologically ordered DAG. | Dependency discovery, callback behavior, persistence and external effects. |
| [Compatibility](compatibility/README.md) | An accepted state relation preserves every finite allowed input sequence and its outputs in the supplied deterministic transition models; the replay checker detects exactly the words with a differing allowed prefix; an accepted difference is the first shortest one, and two accepted verdicts for the same models are equal. | Whether a model faithfully describes a Python program, SQLite or the intended policy. |
| [Public views](views/README.md) | A checked mixed report compiles to a public-only program preserving its exact ordered public trace; the slice reads no private input slot. | Policy correctness, secret-dependent plan construction, row selection, host decoding and side channels. |
| [Replay admission](replay/README.md) | Acceptance is equivalent to complete, unique coverage of a nonempty supplied registry with matching component, input, claim-policy, source, public payload and required witness observations. | Whether a runner executed honestly, whether its public receipt expresses the right domain claim, filesystem/hash observations and policy adequacy. |

These are SMT-backed Dafny proofs. Dafny's verification encoding, Boogie, Z3,
the compiler and support runtime, Python, and the execution platform remain
trusted. They are not Lean/Rocq proof objects checked by an independent kernel.
The generated runtimes retain the upstream MIT licence; Plectis source uses the
repository's Apache-2.0 licence.

## Run and recheck

Python 3.11+ is enough to run the [workflow examples](../examples/operations/README.md).
The replay core is called by the [shared component host](../src/microcosm_core/component_replay.py);
full component replays also need their declared native tools.
To recheck formal obligations, install the pinned official
[Dafny 4.11.0 release](https://github.com/dafny-lang/dafny/releases/tag/v4.11.0):

```sh
make verify-operations DAFNY=/absolute/path/to/dafny
make verify-components DAFNY=/absolute/path/to/dafny
```

The checkers verify the source, regenerate the deployed Python and compare its
bytes, and require all 30 altered copies in the `negative` folders to fail. Each
folder's `metadata.json` records the source hashes; its guide states what is trusted.
For the Dafny code, `make check` compares recorded hashes and runs no prover. CI has
a separate proof job using the official Linux distribution and a pinned checksum.

Workers validate a release-pinned manifest and file inventory, capture the
source bytes, then import a private copy in an isolated Python process. Package
shadows and installation bytecode cannot select an unchecked implementation.
This is tested host code, not a theorem about Python's importer or a sandbox
against control of the host, loader or private temporary directory.

Source changes require reviewing the statement and implementation together;
updating a hash alone does not renew a guarantee. A negative fixture tests a
specific failure, not the soundness of the entire verification toolchain.

The [study](../docs/guides/verification-study.md) connects these cores to the
Python operations and explains the experiments still needed. SQLite publication
is tested engineering and has no formal implementation proof in this repository.
