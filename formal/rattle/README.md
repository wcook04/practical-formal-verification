# Rattle in the component backend

All 88 registered components call Rattle. The [verification record](verification.json)
binds 824 component rules to backend callers. The [original rules](decisions/)
and [second group](behavior/) cover specific decisions. The 299
[outcome rules](outcomes/) cover stages such as source admission, cache reuse,
witness requirements, state transitions and final report acceptance.
Another 250 rules compile Boolean helper bodies and 99 compute values in
component callers. The 53 shared contracts cover input projections, replay,
budgets, effect protocols and 12 additional calculations.
The number and scope of those stages vary by component.
The public explorer lists every contract, what it checks, its Python function
and its component on its [contracts page](https://wcook04.github.io/practical-formal-verification/explorer/contracts).

The [original claims](claims.json) preserve the derivation of each predicate.
[Bindings](bindings.json) connect the 12 preserved source predicates and the
SQLite lease predicate to their runtime checks. A capsule can compare an
observed result with a proved expectation and block on disagreement. The
original engine still runs. The lease host uses SQLite ordering for its input
ranks and rechecks eligibility inside the update. The proof covers the
strict comparison. It does not prove SQL execution or concurrency.

[Additional claims](behavior.json) and the [outcome inventory](outcomes.json)
describe the stages, trusted observations, examples and remaining obligations.
A runtime binding identifies a source call. Some calls run only on a cache
hit, an alternate entry point or a negative fixture.

## Inspect an installed backend

```python
from plectis.rattle import backend, behavior, coverage, decide

print(backend())
flow = behavior()["components"]["provider_context_recipe_budget_policy"]
print(flow["entry"], flow["flow"], flow["open"])
print(flow["functions"]["_recipe_projection"])
for rule in coverage()["provider_context_recipe_budget_policy"]:
    print(rule["name"], rule["role"], rule["claim"], rule["outside"])
assert decide("fits_recipe_section", 6, 6, 10) is False
assert decide("packed_total", 6, 4, 10) == 10
```

Use `PYTHONPATH=src` from a source checkout. The [dispatcher](../../src/plectis/rattle/__init__.py)
accepts exact booleans and unsigned integers from 0 through 4,294,967,295.
Callers preserve wider Python domains where required. The installed portable
implementation is [generated](../../scripts/check/rattle_codegen.py) from
the Rattle function bodies using a small typed expression and branch parser.
It needs no external tools.

On Apple Silicon, `make build-rattle` runs the full verifier and installs
its native library under `.microcosm/rattle/` in this checkout. New Python
processes use it automatically. The loader checks the digest pinned in the
generated package and loads a private copy of the checked bytes. A mismatched
library raises an error. Set `PLECTIS_RATTLE_BACKEND=python` to select the
portable implementation or `PLECTIS_RATTLE_BACKEND=native` to require the
local library. Set this before the first decision in a process.

## Computed values

The [value contracts](values.rt) describe 111 numerical results. Each has an
exact equation and additional properties about its use. The [catalog](values.json)
records its Python owner, example arguments, expected outputs and limits.
Each of the 259 arguments has a pair of examples where only that argument
changes and the result changes. Of the 111 callers, 72 use one of 13
[shared arithmetic implementations](arithmetic.rt). Each caller proves its
own contract using the implementation's guarantees. The helpers are private.

For example, a recipe uses a token estimate of one group per four bytes,
rounded up. Adding three before division can overflow. The executable rule
uses quotient and remainder. The proof establishes that the estimate covers
all bytes and that one fewer group would be insufficient for a nonempty
recipe. The host still measures encoded strings and handles wider totals.

```python
from plectis.rattle import behavior, decide

assert decide("recipe_round_up_token_groups", 2**32 - 1) == 2**30
assert decide("receipt_verified_chunk_size", 4, 4, False) == 0
for rule in behavior()["values"]["receipt"]:
    print(rule["symbol"], rule["arguments"], rule["postconditions"])
```

The checker records the argument expressions, rejects a shadowed dispatcher
or an obviously discarded result and binds the caller's source to the record.
These checks cannot prove general data flow. Caller tests exercise arithmetic,
overflow fallbacks, malformed observations and failed effect attempts.

## From a raw field to a predicate

The [catalog](bodies.json) names each `@verified` function and supplies raw
case arguments followed by expected results. Cases testing an overclaim
of authority select a field from an existing negative fixture. The checker
validates the case ID and binds the selected input to the proof record.
The [binding check](../../scripts/check/rattle_bindings.py)
rejects shadowing of the decorator, helper and supported built-ins at module
scope. One [translator](../../scripts/check/rattle_bodies.py) compiles a single
Boolean return into executable branches. A [separate translator](../../scripts/check/rattle_contracts.py)
reads the source expression and checks the field plan before writing its
AnTT postcondition. Rattle checks the [resulting program](predicates.rt)
on every assignment of its typed inputs. Both translators start from the
same source. A wrong policy in that source can still satisfy the theorem.

For example, `row.get("approved") is True` must reject the integer `1`.
The [adapter](../../src/plectis/rattle/_projection.py) observes the key,
type, extent and membership among the expression's string literals.
[Projection rules](projection.rt) distinguish a missing field from a
present value before mapping missing and null to the same result for
`get`. They preserve the difference between boolean true and nonzero
integers. Integer comparisons reserve the lowest rank for negatives and
the highest for values above all supported literals. Python supplies
the sign and a magnitude capped to fit an unsigned 32-bit word. For ordered
comparisons against supported integer literals, Python also decomposes floats
into sign, magnitude and a fractional flag. Rattle chooses the floor, ceiling
or equality rank and proves the comparison for every supported cutoff. NaN
takes the original Python path. Archived source copies imported under separate
module names retain their original helper when outside the package namespace.

Only passive built-in observations may be taken ahead of a branch.
Subclasses, custom dictionary keys, missing lengths and other unsupported
inputs use the original Python implementation with its original short
circuiting and exceptions. Projection, concurrent mutation, runtime
rebinding and equivalence of the two translations to Python are trusted
or tested. The [differential tests](../../scripts/check/rattle_exercise.py)
count compiled calls and fallback calls separately.

## Effect boundaries

The [protocol contracts](effects.rt) and [host descriptions](effects.json)
record exactly which transitions the backend controls.

| Host | Rattle decides | Python and the environment supply |
|---|---|---|
| Receipt writer | Next phase and how far to advance after staged write and readback | Bytes, file ownership, actual replacement, cleanup and observer actions |
| Queue | Action, attempt increment and expected number of directly affected rows | SQL selection, clocks, locks, legacy states, actual writes and rollback |
| Worker | Launch limits, capture counts with carry, UTF-8 prefix cut, exit and summary disposition | Process creation and cleanup, timers, pipes, observed bytes and files |
| JSON reader | Encoding, JSONL whitespace and first repeated pair index | Byte extraction, codecs, syntax, key equality and earlier occurrences. The ordinary path reader already supplies UTF-8 text |
| Control flow | Whether an observed program offset matches a declared transfer or exit | CPython instruction layout, trace delivery, exception tables and which edge executes |

The receipt writer serializes once and reads back chunks of at most 64 KiB
from the staging file. The proved chunk size is positive exactly when the
intended size is positive and both the write count and bytes agree. The host
checks the final size and file identity before replacement. Short or corrupt
writes block replacement. A change after observation and storage durability
remain outside the proof.

The queue host checks direct row counts and reads the target fields back
within a savepoint. A discrepancy rolls the operation back. The check
does not cover unrelated rows changed by a trigger. A conflicting snapshot
can abort the operation. A missing run returns an empty result without opening
a lasting implicit transaction. A failed observer leaves the replaced
receipt installed. A failed pipe reader prevents acceptance of the worker
result.

## Shared execution paths

The [shared contracts](shared.rt) and [claims](shared.json) cover the
common capsule harness and replay. Capsule checks cover manifest disposition,
whether to invoke the evaluator, negative case evidence, section findings
and the final scan of the receipt body. Only routes using that harness
inherit those checks.

[Replay precedence](lifecycle.rt) orders the report verdict, primary
receipt errors and simultaneous source, receipt and input changes. For
example, a changed receipt overrides a changed input in the same final
snapshot. The replay host also checks lab and Lake witness requirements,
identity, snapshots, verdicts and batch membership. The independent
[Dafny worker](../replay/README.md) must accept the observations before a
batch can pass. The Rattle batch contract requires a nonempty one-to-one
ordered match with unique component IDs, on the facts supplied by the host.
The host constructs the pairs and performs the traversal. The value rules
advance an accepted prefix by at most one per observation and compare pairs
of digest words. Python supplies the file reads, digest and ordering.

The [replay classifier](replay.rt) selects exactly one of ten outcomes from
nine flags. For example, an accepted pass takes precedence over a reported
source change. [Tests](../../tests/test_rattle_replay.py) cover all 512 flag
vectors and the host's status translation.

## Budget update

Suppose a recipe has ten bytes and sections of six, six and four bytes.
After the first section only four bytes remain. The next six must be skipped
and the final four must fit. `fits_recipe_section` tests the sum against the
budget by subtracting only after checking the running total. The mathematical
sum in its contract cannot overflow. [The update](packing.rt) proves the exact
new total, monotonicity and preservation of a valid budget. For unsigned
32-bit recipes the [host](../../src/microcosm_core/organs/provider_context_recipe_budget_policy.py)
uses both Rattle decisions and requires agreement with the independent
[Dafny loop](../components/budget_packing/BudgetPacking.dfy) on each inclusion
and the final byte count. Other sizes and signed budgets continue through
the arbitrary-precision Dafny path.

Rattle proves the stated properties at the intermediate representation (MIR)
for every value of the typed inputs. A host must still obtain and normalize
those inputs, for example by measuring UTF-8 bytes or observing files.
Parsing, external programs, side effects, the Python translation and caller
equivalence remain outside the proofs. No whole component is certified.

## Reading the behavior inventory

`behavior()` returns a fresh copy of the installed inventory. The
[scope checker](../../scripts/check/rattle_scope.py) reads each registered
runner and follows references to named functions within that module.
`functions` records conditionals, loops, exception sites and direct Rattle
calls. `unresolved_hooks` identifies calls outside this static traversal.
Callbacks in other modules, alternate fixture entry points and dynamic
dispatch require separate inspection. Counts of syntax sites cannot measure
execution paths or coverage. Each body lists recognized input and effect
sites and unresolved calls. `shared` describes the common rules, `effects`
the protocol boundaries, `values` the shared calculations and `priority`
the ordered replay inputs. Component calculations appear under `coverage()`.

On CPython 3.11 or newer, `python3 -B scripts/check/check_rattle_flow.py --json`
compiles and disassembles all named bodies without importing the runners.
It checks decoded candidate edges, exits and invalid destinations through
the Rattle classifiers. A possible edge can be unreachable. The check
does not prove stack contents, termination, data semantics or I/O.

Use a short, explicit audit to check observed transfers in the current
thread. A pre-existing trace blocks installation. The audit collects
offsets and counts and never records argument values.

```python
from microcosm_core.schemas import loads_json_strict
from plectis.rattle.trace import audit_control_flow

with audit_control_flow({"microcosm_core.schemas"}) as report:
    assert loads_json_strict(b'{"enabled": true}') == {"enabled": True}
assert report.passed, report.summary()
```

## Recheck the backend

`make check` checks the recorded input hashes, component and family coverage,
Python function anchors, call names and arities, parameter examples and
byte-for-byte regeneration of the portable module, compiled predicates
and scope inventory. It runs the examples and the static flow checker
without invoking the prover. The hashes identify the reviewed files and cannot
authenticate the person who produced the record.

A standalone export withholds some derivation sources. There the check uses
the digest retained in the generated backend, names each withheld file in its
output and refuses `--verify`, so the prover can only be rerun from a full
checkout.

For a fresh run on Apple Silicon, use the
[community port](https://github.com/xymoxy/rattle/tree/23e1d86d50aeb44bf79bbd6028bfda08609e6bea)
and its [v0.1.4 release](https://github.com/xymoxy/rattle/releases/tag/v0.1.4-arm64-macos).
The source revision is recorded for provenance. The checker pins the compiler,
AnTT library, three driver scripts and the manifest the driver computes from
the 42 logic libraries. Use a clean trusted source tree. The release binaries
are third-party builds.

In a new directory alongside this checkout, prepare the toolchain once.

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
make verify-rattle
```

Use `make verify-rattle RATTLE_ROOT=/path/to/rattle` for a different location.
The run needs Python 3.11 or newer and no model API. The
[driver](../../scripts/check/rattle_toolchain.py) uses a temporary directory
with a fresh logic cache. A full run performs these checks.

1. Assemble a total program including the examples and prove that every
   trial returns the expected answer. The [AnTT tactic](Lib.antt) must close
   the proof obligations without extra axioms.
2. Run the theorem and verdict checks for x86-64 Linux and ARM64 macOS.
   Require equal theorem digests, reproduce the executable hashes and run
   the same source through the MIR interpreter.
3. Prove and build the C exports as a separate macOS library. Compare the
   native and portable functions on Boolean combinations, declared examples
   and numeric boundaries. The [host comparisons](../../scripts/check/rattle_parity.py)
   also bind 547 Python results across nine components and 160 running totals
   to outputs captured before integration at commit `f2e161880e`.
4. Exercise the source expressions against both adapters on raw cases and
   systematic variations. Compare results, exceptions and argument mutation.
5. Replace each Boolean rule with true and false in separate attempts.
   Require a failed return obligation and counterexample for every named
   mutant. Replace each of the 111 value bodies with zero and require a
   counterexample to its exact equation. Also reject a budget test that ignores earlier spending and a
   replay classifier with the top two priorities reversed. A crash or syntax
   error cannot satisfy these checks.

The library is exercised through the native ABI. Verification compares the
standalone executables by hash. The [port's ARM64 backend](https://github.com/xymoxy/rattle/blob/23e1d86d50aeb44bf79bbd6028bfda08609e6bea/rattle/bootstrap/macos/README.md)
has no machine-code proof. The Rattle front end, checker, imported logic and
host remain trusted. See the [upstream threat model](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md)
for limitations. Use only trusted toolchains and inputs.

## Change a rule

Edit the family file, Python caller and matching claim together. Keep the
component ID comment above each function. A runtime anchor is the quoted
function name in the call to `decide`. Cases list arguments in signature
order followed by the expected answer. For every parameter include a pair
that changes only that argument and changes the result. For a numerical
calculation, edit `values.rt` and `values.json` together. Supply a single
`ensures exact` equation for the returned value. Add caller tests,
including examples at the limits of the normalized input domain.

For a compiled predicate edit the Python helper and its `bodies.json` record.
Include a positive and negative example in the compiled domain. Keep
`predicates.rt`, `_generated.py`, `_scope.json` and `verification.json`
under the control of the checker.

After reviewing the change, regenerate the portable code and evidence through
the full proof run. Recheck both paths independently.

```sh
python3 -B scripts/check/check_rattle.py --verify ../rattle --record --build
make verify-rattle
make check
PLECTIS_RATTLE_BACKEND=python PYTHONPATH=src python3 -m pytest tests/test_rattle*.py
PLECTIS_RATTLE_BACKEND=native PYTHONPATH=src python3 -m pytest tests/test_rattle*.py
```
