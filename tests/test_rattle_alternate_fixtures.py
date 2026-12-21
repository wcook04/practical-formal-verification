"""Exercise the Rattle verdicts on direct public fixture entry points."""

import json
from pathlib import Path

import pytest

from microcosm_core.organs import mission_transaction_work_spine as mission
from microcosm_core.organs import navigation_hologram_route_plane as navigation
from microcosm_core.validators import acceptance as assimilation


FIXTURES = Path(__file__).resolve().parents[1] / "fixtures/first_wave"


@pytest.mark.parametrize(
    ("module", "rule"),
    [
        pytest.param(mission, "mission_work_spine_fixture_verdict", id="mission"),
        pytest.param(navigation, "navigation_route_plane_fixture_verdict", id="navigation"),
        pytest.param(assimilation, "pattern_assimilation_fixture_verdict", id="assimilation"),
    ],
)
@pytest.mark.parametrize("scan_ok", [True, False], ids=["clean", "blocked"])
def test_fixture_receipt_uses_rattle_verdict(module, rule, scan_ok, tmp_path, monkeypatch):
    fixture = FIXTURES / module.ORGAN_ID / "input"
    output = tmp_path / "records"
    if module is assimilation:
        runner = module.validate_pattern_assimilation
        target = receipt = output / "acceptance.json"
        writer_name = "write_outputs"
    else:
        runner = module.run
        target = output
        receipt = tmp_path / module.PREFLIGHT_REL
        writer_name = "write_receipts"

    write = getattr(module, writer_name)

    def write_to_scratch(target, result, *, public_root):
        # The fixture readers retain the real public root. The writers place
        # their companion receipts beside the target when it is outside theirs.
        return write(target, result, public_root=tmp_path / "publication-root")

    monkeypatch.setattr(module, writer_name, write_to_scratch)

    scan = module._scan_fixture_inputs
    if not scan_ok:
        def blocked_scan(*args):
            return {**scan(*args), "status": "blocked", "blocking_hit_count": 1}

        monkeypatch.setattr(module, "_scan_fixture_inputs", blocked_scan)

    decide = module.decide
    observed = []

    def observe(name, *facts):
        verdict = decide(name, *facts)
        if name == rule:
            observed.append((facts, verdict))
        return verdict

    monkeypatch.setattr(module, "decide", observe)

    result = runner(fixture, target, command="pytest public fixture")

    facts = (True, scan_ok) if module is navigation else (True, scan_ok, True)
    status = "pass" if scan_ok else "blocked"
    assert observed == [(facts, scan_ok)]
    assert result["status"] == status
    assert json.loads(receipt.read_text(encoding="utf-8"))["status"] == status
