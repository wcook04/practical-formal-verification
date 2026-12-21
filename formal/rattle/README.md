# One decision from each Plectis component

The [registry](../../core/organ_registry.json) contains 88 components. For each
one, [claims.json](claims.json) names a decision, the Python function it came
from, an anchor in that function, examples and what still needs checking.
The [Rattle implementations](decisions/) are grouped by the seven families
in the [component atlas](../../core/organ_atlas.json). The Python components
continue to run their existing code.

## What a proof covers

Suppose a recipe has a ten-byte budget and sections of six, six and four
bytes. After the first section only four bytes remain. The second section
must be skipped, so the third fits. Comparing each size to ten would accept
all three.

The Rattle function `fits_recipe_section` checks whether the next section fits.
Its contract says that the sum of the running total and the new size is at
most the budget exactly when the function returns true. The sum in the
contract uses mathematical natural numbers. The implementation subtracts
only after checking the running total, so it also works when adding two
machine integers would overflow. [The next step](packing.rt) proves the
exact new total, that it never decreases and that a total within budget stays
within budget. Compare the [Dafny loop](../components/budget_packing/BudgetPacking.dfy)
and the [Python caller](../../src/microcosm_core/organs/provider_context_recipe_budget_policy.py).

Rattle proves each function against its stated contract for all values of
its typed inputs. The inputs here are booleans and integers from 0 through
4,294,967,295. When a rule takes a flag such as `metadata_matches`, the caller
still has to establish that flag. This matters for reported events, source
digests, forecasts, parsed dates and data supplied by external programs.
Rattle does not establish equivalence to the Python component or prove that
the chosen decision covers its whole claim.

## Recheck the study

From the repository root, `make check` checks the retained
[verification record](verification.json). It matches the component IDs, family
assignments, claims, named Python functions, decision sources, examples and
checking scripts to the recorded run. A change to a bound input requires review.
It does not invoke Rattle. The hashes identify the reviewed files and cannot
authenticate the person who produced the record.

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
The run needs Python 3.11 or newer and no model API. Its temporary directory
holds the generated programs, proof terms and a fresh logic cache. The
[driver](../../scripts/check/rattle_toolchain.py) checks the following.

1. Assemble one total program from the component rules, the packing step
   and all example calls. The [AnTT tactic](Lib.antt) must close the proof
   obligations, including the expected result of every trial.
2. Run the theorem and verdict checks for x86-64 Linux and ARM64 macOS.
   Require matching theorem digests and reject any declared extra axioms.
   Reproduce both executable hashes from the retained run.
3. Execute the same source with Rattle's intermediate representation (MIR)
   interpreter. The 524 examples include a pair for every argument where
   changing just that argument changes the result. Another 547 comparisons
   use [actual Python calls](../../scripts/check/rattle_parity.py) across nine
   components, with 160 additional checks of the running byte total. The
   remaining components have no direct Python comparison in this study.
4. Replace every decision body with true, then with false. Each pass must
   produce a failed return obligation for each named function. Also make
   the budget function ignore bytes already used and require its proof to
   fail. A failed process or a syntax error alone cannot satisfy these checks.

The stored claim stops at MIR. The interpreter uses its own lowering of the
same source. The two generated executables are compared by hash, and the
standard command does not run them. The [port's ARM64 backend](https://github.com/xymoxy/rattle/blob/23e1d86d50aeb44bf79bbd6028bfda08609e6bea/rattle/bootstrap/macos/README.md)
has no machine-code proof. The Rattle front end, checker, imported logic and
the host remain trusted. See the [upstream threat model](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md)
for known limitations. This is a research tool for trusted inputs.

## Change a rule

Review the source decision and its inputs. Edit the rule in its family file
and the corresponding claim and cases together. Each case lists arguments in
signature order followed by the expected boolean. Keep the component ID comment
above the function. The checker uses that ID to join the rule to both the atlas
and registry. Add a direct Python comparison when the caller is runnable.

After reviewing the new contract, run the full checker to replace the saved
record, then independently replay it.

```sh
python3 -B scripts/check/check_rattle.py --verify ../rattle --record
make verify-rattle
make check
```
