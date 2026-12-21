"""Exercise registered host calculations and their wider Python paths."""

import hashlib
import json

import pytest

from microcosm_core.organs import (
    lean_std_premise_index as premise,
    macro_projection_import_protocol as projection,
    materials_chemistry_closed_loop_lab_safety_replay as publication,
    mathematical_strategy_atlas_hypothesis_scorer as atlas,
    mcp_tool_authority_replay as tool_report,
    mechanistic_interpretability_circuit_attribution_replay as attribution,
    metabolism_queue_reconciliation as metabolism,
    mission_transaction_work_spine as mission,
    navigation_fitness_benchmark as fitness,
    navigation_hologram_route_plane as route,
)
from microcosm_core.validators import acceptance as assimilation


MAX = 0xFFFFFFFF


def _watch(monkeypatch, module, rule):
    decide = module.decide
    observed = []

    def record(name, *args):
        if name == rule:
            observed.append(args)
        return decide(name, *args)

    monkeypatch.setattr(module, "decide", record)
    return observed


def test_premise_histograms_count_each_namespace_and_distinct_split(monkeypatch):
    tracked = _watch(monkeypatch, premise, "premise_histogram_add_entry")
    rows = [
        dict(premise_id="a", namespace="Nat", allowed_for_split=["train", "train"]),
        dict(premise_id="b", namespace="Nat", allowed_for_split=["dev", "train"]),
        dict(premise_id="c", namespace="", allowed_for_split=[]),
    ]

    result = premise._validate_entries({"entries": rows}, case_id="test", require_density=False)

    assert result["namespace_counts"] == {"Nat": 2}
    assert result["split_counts"] == {"dev": 1, "train": 2}
    assert sorted(tracked) == [(0,), (0,), (0,), (1,), (1,)]
    assert premise._increment_premise_histogram(MAX) == MAX + 1
    assert len(tracked) == 5


@pytest.mark.parametrize("ready", [False, True])
def test_projection_board_accounts_for_blocked_cells(ready, monkeypatch):
    tracked = _watch(monkeypatch, projection, "projection_cells_without_readiness")
    plan = {
        "proposed_cells": [
            {"cell_id": "candidate", "source_refs": ["s"], "target_refs": ["t"],
             "validation_refs": ["v"] if ready else []},
            {"cell_id": "blocked", "source_refs": ["s"]},
        ],
    }
    report = projection._build_projection_intake_board(
        {"import_plan": plan},
        protocol={"protocol_id": "test"},
        cleaning_policy={"policy_id": "test", "forbidden_material_classes": []},
        import_plan={"plan_id": "test", "next_best_lane": None},
        secret_scan={},
        import_policy={},
        input_mode="fixture",
        expected_negative_cases={},
        observed_negative_cases={},
        missing_negative_cases=[],
    )

    assert report["ready_cell_count"] == int(ready)
    assert report["blocked_cell_count"] == 2 - int(ready)
    assert tracked == [(2, int(ready))]
    assert projection._blocked_projection_cell_count(MAX + 5, MAX) == 5
    assert projection._blocked_projection_cell_count(4, 5) == -1
    assert tracked == [(2, int(ready))]


def test_publication_finding_total_preserves_wide_counts(monkeypatch):
    tracked = _watch(monkeypatch, publication, "public_lab_report_finding_sum")

    assert publication._public_report_finding_count(0, 0) == 0
    assert publication._public_report_finding_count(2, 3) == 5
    assert publication._public_report_finding_count(MAX - 1, 1) == MAX
    assert publication._public_report_finding_count(MAX, 1) == MAX + 1
    assert tracked == [(0, 0), (2, 3), (MAX - 1, 1)]


def test_atlas_applies_the_bonus_cap_and_keeps_signed_scores(monkeypatch):
    bonuses = _watch(monkeypatch, atlas, "atlas_bounded_retrieval_bonus")
    scores = _watch(monkeypatch, atlas, "atlas_offset_weighted_score")
    strategy = {
        "trigger_features": ["good"],
        "negative_triggers": ["bad one", "bad two"],
        "retrieval_expansion_terms": ["alpha", "beta", "gamma"],
    }

    boosted = atlas._score_strategy(
        strategy_id="example",
        strategy=strategy,
        order=0,
        problem_features={"good"},
        retrieval_query_terms=["alpha", "beta", "gamma"],
    )
    penalized = atlas._score_strategy(
        strategy_id="example",
        strategy=strategy,
        order=0,
        problem_features={"bad one", "bad two"},
        retrieval_query_terms=["missing"],
    )

    assert (boosted["retrieval_bonus"], boosted["score"]) == (2, 6)
    assert (penalized["retrieval_bonus"], penalized["score"]) == (0, -6)
    assert bonuses == [(3, 2), (0, 2)]
    assert scores == [(1, 0, 2), (0, 2, 0)]
    assert atlas._weighted_strategy_score(MAX, MAX, 2) == MAX + 2
    assert len(scores) == 2


def test_public_mcp_source_inventory_counts_only_clean_modules(tmp_path, monkeypatch):
    tracked = _watch(monkeypatch, tool_report, "mcp_count_verified_source_module")
    monkeypatch.setattr(tool_report, "_streamed_copy_identity", lambda *args, **kw: {"status": "pass"})
    body = b"public metadata marker\n"
    digest = "sha256:" + hashlib.sha256(body).hexdigest()
    target = tmp_path / "source_modules" / "metadata.txt"
    target.parent.mkdir()
    target.write_bytes(body)
    row = {
        "module_id": "metadata",
        "target_ref": "source_modules/metadata.txt",
        "source_import_class": tool_report.SOURCE_IMPORT_CLASS,
        "material_class": sorted(tool_report.PUBLIC_SAFE_SOURCE_BODY_CLASSES)[0],
        "body_copied": True,
        "body_in_receipt": False,
        "body_text_in_receipt": False,
        "sha256": digest,
        "source_sha256": digest,
        "target_sha256": digest,
        "required_anchors": ["metadata marker"],
    }
    manifest = {
        "source_import_class": tool_report.SOURCE_IMPORT_CLASS,
        "body_in_receipt": False,
        "module_count": 2,
        "modules": [{**row, "required_anchors": ["absent"]}, row],
    }
    (tmp_path / "source_module_manifest.json").write_text(json.dumps(manifest))

    report = tool_report._source_module_manifest_result(
        tmp_path, public_root=tmp_path, require_manifest=True
    )

    assert report["verified_module_count"] == 1
    assert [item["error_code"] for item in report["findings"]] == ["MCP_TOOL_SOURCE_MODULE_ANCHOR_MISSING"]
    assert tracked == [(0, 0, 1), (0, 1, 1)]


def test_attribution_traversal_reaches_last_node_at_the_depth_limit(monkeypatch):
    tracked = _watch(monkeypatch, attribution, "attribution_depth_after_node")
    row = {
        "sparse_feature_ids": ["start"],
        "graph_nodes": [
            {"node_id": "start"},
            {"node_id": "middle"},
            {"node_id": "target", "node_kind": "public_error_node"},
        ],
        "graph_edges": [
            {"source": "start", "target": "middle", "weight": 0.5},
            {"source": "middle", "target": "start", "weight": 7.0},
            {"source": "middle", "target": "target", "weight": 0.25},
        ],
    }
    result, findings = attribution._graph_analysis_for_replay(row, case_id="graph")

    assert findings == []
    assert result["path_rows"] == [{
        "path": ["start", "middle", "target"],
        "target_node_id": "target",
        "path_weight": 0.125,
        "body_in_receipt": False,
    }]
    assert tracked == [(3,), (2,), (1,)]
    assert attribution._consume_attribution_graph_depth(MAX + 1) == MAX
    assert len(tracked) == 3


@pytest.mark.parametrize(("component", "rule"), [
    (metabolism, "queue_case_observation_tally"),
    (fitness, "navigation_case_observation_tally"),
])
def test_fixture_report_counts_observations_from_both_lanes(component, rule, tmp_path, monkeypatch):
    tracked = _watch(monkeypatch, component, rule)
    rows = [
        {"case_type": "positive", "case_id": "p1", "observed_ok": True},
        {"case_type": "positive", "case_id": "p2", "observed_ok": False},
        {"case_type": "negative", "case_id": "n1", "observed_ok": False},
        {"case_type": "negative", "case_id": "n2", "observed_ok": "observed"},
    ]
    monkeypatch.setattr(component, "_fixture_cases", lambda source: [(source, row) for row in rows])
    monkeypatch.setattr(component, "_evaluate_case", lambda row, **kwargs: row)

    report = component.build_result(tmp_path)

    assert report["passed_positive_case_count"] == 1
    assert report["observed_negative_case_count"] == 1
    assert report["status"] == "fail"
    assert tracked == [(0, True), (1, False), (0, False), (0, True)]


def test_mission_scheduler_distinguishes_dangling_waiting_and_ready_items(monkeypatch):
    tracked = _watch(monkeypatch, mission, "mission_dependency_unlock_disposition")
    payload = {
        "workitems": [
            {"work_item_id": "waiting", "state": "shaping"},
            {"work_item_id": "ready", "state": "ready", "depends_on": ["landed"]},
            {"work_item_id": "premature", "state": "ready", "depends_on": ["waiting"]},
            {"work_item_id": "dangling", "state": "ready", "depends_on": ["missing"]},
            {"work_item_id": "waiting-known", "state": "shaping", "depends_on": ["waiting"]},
            {"work_item_id": "waiting-dangling", "state": "shaping", "depends_on": ["missing"]},
        ],
        "dependency_resolution_receipts": [{"dependency_id": "landed", "status": "resolved"}],
    }

    result = mission.validate_dependency_unlock_scheduler(payload)

    assert result["schedulable_workitem_ids"] == ["ready"]
    assert result["blocked_workitem_ids"] == ["dangling", "premature", "waiting-dangling", "waiting-known"]
    assert result["ready_but_unsatisfied_workitem_ids"] == ["dangling", "premature"]
    assert result["dangling_dependency_refs"] == ["missing"]
    assert tracked == [
        (False, False, False), (True, False, False), (True, False, True),
        (True, True, True), (False, False, True), (False, True, True),
    ]


def test_route_clusters_count_rows_without_merging_cluster_ids(monkeypatch):
    tracked = _watch(monkeypatch, route, "route_cluster_add_member")
    rows = {"rows": [
        {"row_id": "first", "cluster_id": "one"},
        {"row_id": "second", "cluster_id": "two"},
        {"row_id": "third", "cluster_id": "one"},
    ]}

    result = route.build_toy_option_surface(rows, {"card_row_id": "third"})

    assert result["cluster_flag"]["row_counts"] == {"one": 2, "two": 1}
    assert result["selected_row_ids"] == ["third"]
    assert tracked == [(0,), (0,), (1,)]
    assert route._increment_route_cluster_count(MAX) == MAX + 1
    assert len(tracked) == 3


@pytest.mark.parametrize("extra_qualified", [False, True])
def test_assimilation_counts_only_qualified_closeout_records(extra_qualified, tmp_path, monkeypatch):
    tracked = _watch(monkeypatch, assimilation, "assimilation_closeout_evidence_tally")
    refinements = [
        {"receipt_id": "ok", "refinement_result": "fixture_manifest_refined", "owner_surface": "surface"},
        {"receipt_id": "duplicate", "refinement_result": "fixture_manifest_refined", "owner_surface": "surface"},
        {"receipt_id": "duplicate", "refinement_result": "fixture_manifest_refined", "owner_surface": "surface"},
    ]
    nothing = [
        {"receipt_id": "good", "refinement_result": "nothing_to_refine",
         "stewardship_checked": True, "next_best_lane_checked": True, "reentry_condition": "condition"},
        {"receipt_id": "missing-follow-up", "refinement_result": "nothing_to_refine",
         "stewardship_checked": True, "reentry_condition": "condition"},
    ]
    if extra_qualified:
        nothing.append({**nothing[0], "receipt_id": "another-good"})

    result = assimilation._validate_rows({
        "landings": [],
        "refinement": {"refinement_receipts": refinements},
        "nothing": {"nothing_to_refine_receipts": nothing},
        "missing": {},
    }, public_root=tmp_path)

    assert result["refinement_count"] == 1
    assert result["typed_nothing_to_refine_count"] == 1 + int(extra_qualified)
    expected = [(0, True), (1, False), (1, False), (0, True), (1, False)]
    if extra_qualified:
        expected.append((1, True))
    assert tracked == expected

def test_attribution_cannot_gain_depth_from_an_unlisted_graph_node():
    row = {
        "sparse_feature_ids": ["start"],
        "graph_nodes": [
            {"node_id": "start"},
            {"node_id": "target", "node_kind": "public_error_node"},
        ],
        "graph_edges": [
            {"source": "start", "target": "unlisted", "weight": 0.5},
            {"source": "unlisted", "target": "target", "weight": 0.5},
        ],
    }

    result, findings = attribution._graph_analysis_for_replay(row, case_id="graph")

    assert result["path_rows"] == []
    assert result["reachable_error_node_count"] == 0
    assert {row["error_code"] for row in findings} == {
        "INTERPRETABILITY_GRAPH_EDGE_ENDPOINT_UNRESOLVED",
        "INTERPRETABILITY_GRAPH_PATH_REQUIRED",
    }
