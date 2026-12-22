from __future__ import annotations

from pathlib import Path


MICROCOSM_ROOT = Path(__file__).resolve().parents[1]


def test_contributing_is_a_concise_community_contract() -> None:
    text = (MICROCOSM_ROOT / "CONTRIBUTING.md").read_text(encoding="utf-8")
    normalized = " ".join(text.split())

    # Concise by contract: the deep review lanes belong to the maintainer
    # runbook, not the community front door.
    assert len(text.splitlines()) <= 110

    # Routing: contributors enter through the README route table, then the
    # validation lanes.
    assert "[Choose a route](README.md#choose-a-route)" in text
    assert text.index("## Set up") < text.index("## Check your change")

    # A change to a proved rule needs its own prover run; the page says so and
    # links the two procedures.
    assert "`make check` compares recorded hashes and runs no prover" in normalized
    assert "](docs/guides/add-a-contract.md)" in text
    assert "](docs/maintainers/validation.md#review-the-specification)" in text

    # Development setup says where the default environment lives, why two
    # checkouts do not share it, and gives a stable override path.
    assert "a name made from the checkout path and the Python version" in normalized
    assert "two checkouts never share one" in normalized
    assert "VENV=/tmp/plectis-dev-venv make install" in text
    assert "/tmp/plectis-dev-venv/bin/plectis hello ." in text

    # The command floor.
    for command in ("make check", "make test", "make ci", "make validate"):
        assert command in text

    # The two direct-pytest safety rules survive the shortening.
    assert "**One `--basetemp` folder per process.**" in text
    assert "a unique `--basetemp` each" in normalized
    assert "**Saved results are read-only under pytest.**" in text
    assert "MICROCOSM_TRACKED_RECEIPT_WRITES=1" in text

    # Generated files are builder-owned.
    assert "Do not hand-edit" in text
    assert "scripts/build/build_organ_atlas.py --write" in text

    # PR expectations still route through the template guardrail.
    assert ".github/PULL_REQUEST_TEMPLATE.md" in text
    assert "template does not authorise publication" in normalized
    assert "`release_authorized=false`" in text

    # Hard boundaries are stated, not linked away.
    assert "Do not contribute secrets, credentials" in text
    assert "gives nobody permission to publish" in normalized

    # The deep lane is owned and linked.
    assert "[docs/maintainers/validation.md](docs/maintainers/validation.md)" in text


def test_maintainer_validation_runbook_conserves_review_lane_truth() -> None:
    runbook = " ".join(
        (MICROCOSM_ROOT / "docs/maintainers/validation.md")
        .read_text(encoding="utf-8")
        .split()
    )

    # The truths that used to live in CONTRIBUTING.md must survive in the
    # runbook: full smoke card set, isolation detail, drift lane, proof
    # packets, and the standalone export validation loop.
    for phrase in (
        "Plectis smoke check: pass",
        "authority: pass",
        "workingness: clear",
        "served status: pass",
        "plectis first-screen --card .",
        "name is made from the checkout path and the Python version",
        "must not share a `--basetemp`",
        "PYTEST_KEEP_TMP=1",
        "disabled in `pyproject.toml`",
        "make test-all",
        "originals in a private repository that only the maintainer has",
        "Use `make ci` there",
        "MICROCOSM_TRACKED_RECEIPT_WRITES=1",
        "make flight-recorder FLIGHT_RECORDER_OUT=/tmp/microcosm-flight-recorder",
        "make flight-recorder-verify FLIGHT_RECORDER_VERIFY_DIR=/tmp/microcosm-flight-recorder",
        "It retains failed commands.",
        "make release-candidate-proof",
        "make release-review",
        "make standalone-export EXPORT_OUT=/tmp/plectis-export",
        "receipts/release/release_export_receipt.json",
        "release_authorized=false",
        "it is not part of `make ci`",
        "cd /tmp/plectis-export/plectis",
        "those commands worked in that exported copy",
        # The two kinds of proof: how to run each, and where neither runs.
        "make verify-rattle RATTLE_ROOT=../rattle",
        "**CI never runs it**",
        "make verify-components DAFNY=/absolute/path/to/dafny",
        "It does not authorize release",
    ):
        assert phrase in runbook, phrase

    # The source-only spelling routes through the plectis module facade.
    assert "python3 -m plectis" in runbook


def test_pull_request_template_keeps_public_boundary_inline() -> None:
    template = (
        MICROCOSM_ROOT / ".github/PULL_REQUEST_TEMPLATE.md"
    ).read_text(encoding="utf-8")
    contributing = " ".join(
        (MICROCOSM_ROOT / "CONTRIBUTING.md").read_text(encoding="utf-8").split()
    )

    assert ".github/PULL_REQUEST_TEMPLATE.md" in contributing
    assert "template does not authorise publication" in contributing

    for phrase in (
        "What public runtime, fixture, receipt, standard, doc, or test surface changed?",
        "Ran the focused tests for the touched surface.",
        "Ran `make ci` or explained why a narrower validation lane is sufficient.",
        "not a host interpreter by accident",
        "No secrets, credentials, sessions, provider payload bodies",
        "No source-mutation, provider-call, hosted-release, recipient-send",
        "Synthetic fixtures are used only as regression wrappers",
        "runnable behavior, a validator, a receipt, or an explicit omission boundary",
        "release_authorized=false",
        "New GitHub/source surfaces are included in `MANIFEST.in`, package data, or release export",
    ):
        assert phrase in template
