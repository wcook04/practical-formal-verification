# Contributing

Contributions and error reports are welcome. You can fix one example or report
one wrong result without understanding the rest of the repository. Useful ones:

- fix a command, add a test case, or repair a broken link or explanation;
- show an input that a validator accepts although it violates the stated rule;
- show a contract that is proved and says the wrong thing;
- add a program with its source history, inputs, expected output and tests.

[Choose a route](README.md#choose-a-route) lists the areas of the repository.
Pick one problem and keep the change to that problem.

## Report a wrong result

Open an [issue](https://github.com/wcook04/practical-formal-verification/issues)
with the commit (`git rev-parse HEAD`), your operating system and Python version,
the exact command, what you expected and what you saw. Attach the input and the
failing output. You can also dispute an expected value, or the claim made for a
result that passes. Report a security problem through [SECURITY.md](SECURITY.md).

## Propose a public infrastructure change

An idea needs no patch. Open an issue with one problem you observed, the change
you suggest, how another reader could tell whether it helped, and how you would
like to be credited. For the Lean proofs or the mathematics, use the
[mathematics repository's form](https://github.com/wcook04/plectis-erdos/issues/new?template=architecture_proposal.yml).

## Set up

You need Git, Python 3.11 or newer and `make`, on macOS, Linux or WSL:

```bash
git clone https://github.com/wcook04/practical-formal-verification && cd practical-formal-verification
./bootstrap.sh
VENV=/tmp/plectis-dev-venv make install
/tmp/plectis-dev-venv/bin/plectis hello .
```

`./bootstrap.sh` runs one prepared example, scans it for secrets and writes the
status to `.microcosm/cold_clone_probe.json`, which is ignored by git.
`./bootstrap.sh --dry-run` prints the command without running it. `make install`
puts Plectis and its test tools in the virtual environment named by `VENV`.
Without `VENV`, it uses a temporary environment with a name made from the
checkout path and the Python version, so two checkouts never share one.

## Check your change

```bash
make check      # run this first: hashes, component registry, Lean source rules; no install
make test       # the public test suite: thousands of tests, hours on a laptop
make ci         # check, test, example commands and a fresh package install
make validate   # make ci, then compare the generated doctrine tables with their source
```

Start with the test file for the code you changed:

```bash
PYTHONPATH=src /tmp/plectis-dev-venv/bin/python -m pytest tests/test_public_entry_docs.py --basetemp=/tmp/plectis-bt
```

- **One `--basetemp` folder per process.** Two pytest runs at the same time need
  a unique `--basetemp` each, or one deletes the other's files.
- **Saved results are read-only under pytest.** Regenerate a file in `receipts/`
  with the program that owns it. Set `MICROCOSM_TRACKED_RECEIPT_WRITES=1` only
  when you mean to replace committed results.

[docs/maintainers/validation.md](docs/maintainers/validation.md) covers the
slower checks: component replays, the standalone export and review packets.

## Change something that is proved

`make check` compares recorded hashes and runs no prover, so a changed proof
needs its own run.

| You are changing | Follow |
|---|---|
| A Rattle contract, or the Python function that calls one | [Add a contract and rerun the proofs](docs/guides/add-a-contract.md) |
| A Dafny computation | [Recheck a component computation](docs/maintainers/validation.md#component-computation-proofs) |

Either way, ask someone who did not write the rule to check that it says what the
component is meant to do. A proof does not show that. The
[review questions](docs/maintainers/validation.md#review-the-specification) help.

## Generated files and documentation

Do not hand-edit `ORGANS.md`, `ARCHITECTURE.md`, `AGENT_ROUTES.md`,
`FIRST_ACTION.md`, `RELEASE_REVIEW.md` or the JSON in `atlas/`. Change the source
and run the builder, for example
`PYTHONPATH=src python3 scripts/build/build_organ_atlas.py --write`.

The [documentation index](docs/README.md) shows where a page belongs. Run every
command you document from a fresh clone, and take every number from a file.

## Pull requests

Fill in `.github/PULL_REQUEST_TEMPLATE.md`: the files changed, the tests run and
the claims made. Run `make ci`, or say why the tests you ran are enough. A filled
template does not authorise publication, and saved results keep
`release_authorized=false` until the maintainer decides to publish.

## Hard boundaries

Do not contribute secrets, credentials, saved sessions, private messages, model
provider requests or responses, private recordings, live account data or working
exploits. A passing result gives nobody permission to publish, to message anyone
or to change someone else's files.
