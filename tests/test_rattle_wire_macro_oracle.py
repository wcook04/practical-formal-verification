"""Check that the capsule witnesses depend on their original Rattle decisions."""

from pathlib import Path

import pytest

from microcosm_core.organs import batch7_macro_engines_capsule as macro
from microcosm_core.organs import batch7_oracle_sibling_capsule as oracle
from microcosm_core.organs._crown_jewel_common import imported_source_modules


PUBLIC_ROOT = Path(__file__).resolve().parents[1]


def _observe_rule(monkeypatch, organ, rule, forced_result):
    decide = organ.decide
    results = set()

    def observed(name, *args):
        result = decide(name, *args)
        if name == rule:
            results.add(result)
            if forced_result is not None:
                return forced_result
        return result

    monkeypatch.setattr(organ, "decide", observed)
    return results


@pytest.mark.parametrize("forced_result", [None, False, True])
def test_macro_selector_requires_agreement_with_copied_selection(monkeypatch, forced_result):
    seen = _observe_rule(monkeypatch, macro, "impact_selector_matches_change", forced_result)
    with imported_source_modules(macro._repo_root(PUBLIC_ROOT)):
        result = macro._regression_selection_exercise(PUBLIC_ROOT)

    assert seen == {False, True}
    assert result["status"] == ("pass" if forced_result is None else "blocked")
    assert result["fallback_used"] is True
    assert result["fallback_test_count"] == 1
    assert result["inventory_freshness_status"] == "missing_source_fingerprint"
    assert result["body_in_receipt"] is False


@pytest.mark.parametrize("forced_result", [None, False, True])
def test_quartet_repair_requires_agreement_with_observed_files(monkeypatch, forced_result):
    seen = _observe_rule(monkeypatch, oracle, "quartet_needs_alias", forced_result)
    result = oracle._quartet_repair_engine(oracle._repo_root(PUBLIC_ROOT))

    assert seen == {False, True}
    assert result["engine_id"] == "oracle_quartet_repair_alias_plan"
    if forced_result is None:
        assert result["status"] == "pass"
        assert result["status_counts"] == {"alias_source_present": 1, "missing_source": 3}
        assert result["alias_metadata_preserved"] is True
        assert result["materialize_alias_written"] is True
    else:
        assert result["status"] == "blocked"
        assert result["error_code"] == "BATCH7_ORACLE_QUARTET_ALIAS_PLAN_MISMATCH"
        assert result["body_in_receipt"] is False
