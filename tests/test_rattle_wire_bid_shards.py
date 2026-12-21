from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest

from conftest import skip_if_withheld_in_export
from microcosm_core.organs import batch7_secondary_runtime_capsule as book
from microcosm_core.organs import batch8_compliance_pipeline_capsule as pipeline
from microcosm_core.organs._crown_jewel_common import imported_source_modules
from plectis.rattle import decide


PUBLIC_ROOT = Path(__file__).resolve().parents[1]
STAGE_EXTRACT = "system/lib/pipeline/stage_extract.py"


@pytest.fixture
def copied_book() -> Iterator[None]:
    pytest.importorskip("requests")
    with imported_source_modules(book._repo_root(PUBLIC_ROOT)):
        yield


@pytest.mark.parametrize(
    "bids",
    [
        [],
        [{"price": "unavailable", "size": "10"}],
        [
            {"price": "-0.2", "size": "13"},
            {"price": "0.123457", "size": "4"},
            {"price": "0.123456", "size": "5"},
            {"price": "0.123457", "size": "6"},
            {"price": "unavailable", "size": "10"},
        ],
        [{"price": "NaN", "size": "1"}, {"price": "1.02", "size": "2"}],
    ],
)
def test_book_rule_agrees_with_copied_parser(bids: list[dict[str, str]], copied_book: None) -> None:
    from tools.polymarket.clob_snapshot import compute_best_prices

    best_bid, _, _, _, best_bid_size, _ = compute_best_prices(bids, [])
    assert book._best_bid_matches_rule(bids, best_bid, best_bid_size)


def test_book_exercise_detects_wrong_bid_update(
    monkeypatch: pytest.MonkeyPatch, copied_book: None
) -> None:
    outcomes = set()

    def track(name, *facts):
        decision = decide(name, *facts)
        if name == "replace_best_bid":
            outcomes.add(decision)
        return decision

    monkeypatch.setattr(book, "decide", track)
    positive = book._polymarket_clob_exercise(PUBLIC_ROOT)
    negative = book._polymarket_sorted_book_trap_negative(PUBLIC_ROOT)
    assert outcomes == {False, True}
    assert positive["status"] == "pass"
    assert positive["best_bid"] == 0.42
    assert positive["best_bid_size"] == 5.0
    assert negative["status"] == "blocked"

    def wrong_rule(name, *facts):
        return True if name == "replace_best_bid" else decide(name, *facts)

    monkeypatch.setattr(book, "decide", wrong_rule)
    observed = book._polymarket_clob_exercise(PUBLIC_ROOT)
    assert observed == {**positive, "status": "blocked"}


@pytest.mark.parametrize("limit", [0, 4, 6, -1, 2**32])
def test_shard_selection_rule_agrees_with_copied_selection(limit: int) -> None:
    pool = [
        {"id": " "},
        {"id": " first ", "concept_group": "alpha"},
        {"id": "first", "concept_group": "other"},
        {"id": "second", "concept_group": "alpha"},
        {"id": "third", "concept_group": "alpha"},
        {"id": "fourth", "concept_group": "beta"},
        {"id": "default-group-first"},
        {"id": "default-group-second", "concept_group": "general"},
    ]
    skip_if_withheld_in_export(pipeline._copied_source(PUBLIC_ROOT, STAGE_EXTRACT))
    with imported_source_modules(pipeline._copied_source(PUBLIC_ROOT, "")):
        stage_extract = pipeline._load_copied_source_module(
            PUBLIC_ROOT, STAGE_EXTRACT
        )
        groups = {}
        ids = set()
        selected = stage_extract._pick_diverse_shards(
            pool, count=limit, group_counts=groups, selected_ids=ids
        )
    assert pipeline._expected_shard_selection(pool, limit) == (selected, groups, ids)


def test_shard_exercise_detects_wrong_selection(monkeypatch: pytest.MonkeyPatch) -> None:
    skip_if_withheld_in_export(pipeline._copied_source(PUBLIC_ROOT, STAGE_EXTRACT))
    outcomes = set()

    def track(name, *facts):
        decision = decide(name, *facts)
        if name == "select_diverse_shard":
            outcomes.add(decision)
        return decision

    monkeypatch.setattr(pipeline, "decide", track)
    positive = pipeline._pipeline_digest_and_shard_normalization(PUBLIC_ROOT)
    assert outcomes == {False, True}
    assert positive["status"] == "pass"
    assert positive["chosen_shard_count"] == 4
    assert positive["group_counts"] == {"alpha": 2, "beta": 2}

    def wrong_rule(name, *facts):
        return True if name == "select_diverse_shard" else decide(name, *facts)

    monkeypatch.setattr(pipeline, "decide", wrong_rule)
    assert pipeline._pipeline_digest_and_shard_normalization(PUBLIC_ROOT) == {
        **positive,
        "status": "blocked",
    }
