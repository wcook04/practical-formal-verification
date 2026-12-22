from collections import defaultdict
import hashlib
import json
from types import SimpleNamespace

import pytest

from microcosm_core.organs import (
    sleeper_memory_poisoning_quarantine_replay as quarantine,
    spatial_world_model_counterfactual_simulation_replay as spatial,
    standards_meta_diagnostics as standards,
    tactic_portfolio_availability_probe as tactic,
    target_shape_tactic_routing_gate as routing,
    tool_server_pressure_inventory as pressure,
    undeclared_library_prior_symbol_classifier as symbols,
    verifier_lab_execution_spine as execution,
    verifier_lab_kernel as kernel,
    voice_to_doctrine_self_improvement_loop as doctrine,
    world_model_projection_drift_control_room as drift,
)

U32_MAX = 2**32 - 1


def test_public_quarantine_copy_tally_excludes_invalid_rows(tmp_path, monkeypatch):
    monkeypatch.setattr(quarantine, "_source_module_source_path", lambda *a, **kw: None)
    files = {"one.txt": b"public record one\n", "two.txt": b"public record two\n"}
    rows = []
    for name, material in files.items():
        (tmp_path / name).write_bytes(material)
        digest = "sha256:" + hashlib.sha256(material).hexdigest()
        rows.append(
            {
                "module_id": name,
                "target_ref": name,
                "source_ref": f"public/{name}",
                "source_import_class": quarantine.SOURCE_IMPORT_CLASS,
                "material_class": "public_macro_receipt_body",
                "body_copied": True,
                "body_in_receipt": False,
                "body_text_in_receipt": False,
                "sha256": digest,
                "source_sha256": digest,
                "target_sha256": digest,
            }
        )

    def report():
        path = tmp_path / quarantine.SOURCE_MODULE_MANIFEST_NAME
        path.write_text(
            json.dumps(
                {
                    "source_import_class": quarantine.SOURCE_IMPORT_CLASS,
                    "body_in_receipt": False,
                    "module_count": len(rows),
                    "modules": rows,
                }
            ),
            encoding="utf-8",
        )
        return quarantine._source_module_manifest_result(
            tmp_path, public_root=tmp_path, require_manifest=True
        )

    assert report()["verified_module_count"] == 2
    rows[0]["body_text_in_receipt"] = True
    blocked = report()
    assert blocked["verified_module_count"] == 1
    assert blocked["status"] == "blocked"
    assert (
        blocked["findings"][0]["error_code"]
        == "SLEEPER_MEMORY_SOURCE_MODULE_BODY_BOUNDARY_REQUIRED"
    )


@pytest.mark.parametrize(
    ("occupied", "packet_count", "expected_growth"),
    [(0, 0, 1), (0, 12, 4), (63, 12, 1), (64, 12, 0)],
)
def test_toy_spatial_step_carries_growth_into_the_spawned_state(
    occupied, packet_count, expected_growth
):
    initial = spatial._gridworld_initial_state({"actor_count": occupied}, replay_id="fixture")
    step = spatial._gridworld_step(
        initial,
        replay={"sensor_packet_refs": [f"packet-{n}" for n in range(packet_count)]},
        event="small_pedestrian_enters_crosswalk",
        replay_id="fixture",
    )

    assert step["next_state"]["actor_count"] == occupied + expected_growth
    assert step["transition_diff"]["actor_count_delta"] == expected_growth
    assert len(step["transition_diff"]["spawn_cells"]) == expected_growth


def test_toy_spatial_delta_retains_arbitrary_precision():
    assert spatial._gridworld_actor_count_delta(
        {"actor_count": 0},
        replay={"sensor_packet_refs": ["public-ref"]},
        action={"actor_count_delta": U32_MAX + 11},
    ) == 4
    assert spatial._gridworld_actor_count_delta(
        {"actor_count": U32_MAX + 11},
        replay={"sensor_packet_refs": ["public-ref"]},
        action={"actor_count_delta": 2},
    ) == 0


def test_standards_receipt_total_uses_list_cardinality_and_preserves_wide_sums():
    class LongRefList(list):
        def __len__(self):
            return U32_MAX

    rows = [
        {"receipt_refs": ["a", "b"]},
        {"receipt_refs": "not-a-list"},
        {},
        {"receipt_refs": ["b", "c", "d"]},
    ]
    assert standards._inventory_receipt_ref_count(rows) == 5
    wide_rows = [*rows, {"receipt_refs": LongRefList()}]
    assert standards._inventory_receipt_ref_count(wide_rows) == U32_MAX + 5


@pytest.mark.parametrize(
    ("values", "expected"),
    [
        ([], None), ([17], 17), ([1, 100, 6, 3], 4.5), ([0, U32_MAX], U32_MAX / 2),
        ([-3, 2], -0.5), ([U32_MAX - 1, U32_MAX], U32_MAX - 0.5),
    ],
)
def test_tactic_median_uses_the_middle_pair_without_truncation(values, expected):
    assert tactic._median_duration(values) == expected


@pytest.mark.parametrize(
    ("shape", "candidates", "available", "selected", "basis"),
    [
        ("equality", ["rfl", "simp"], {"rfl", "simp"}, "rfl", "shape_preferred_available"),
        ("equality", ["rfl", "simp"], {"simp"}, "simp", "preferred_tactic_fallback"),
        ("other_shape", ["rfl"], {"rfl"}, "rfl", "unknown_shape_default_preference"),
        (
            "equality", ["omega"], {"omega"}, "omega",
            "no_preferred_available_candidate_order_fallback",
        ),
        ("equality", ["omega"], set(), "", "no_available_allowed_tactic"),
    ],
)
def test_tactic_selection_keeps_the_explanation_for_each_route(
    shape, candidates, available, selected, basis
):
    result = routing._score_case(
        {
            "target_shape": shape,
            "candidate_tactic_ids": candidates,
            "allowed_tactic_ids": sorted(available),
        },
        known=set(candidates),
        available=available,
        unavailable=set(candidates) - available,
    )

    assert result["selected_tactic_id"] == selected
    assert result["selection_basis"] == basis
    assert bool(result["fallback_reason"]) is (basis != "shape_preferred_available")


@pytest.mark.parametrize(
    ("budget", "expected_excess"),
    [(0, 3), (1, 2), (3, None), (U32_MAX + 1, None), (-2, 5)],
)
def test_pressure_receipt_reports_only_excess_helper_count(budget, expected_excess):
    reports = pressure._active_owner_pressure_groups(
        [{"process_kind": "helper", "owner_status": "active"} for _ in range(3)],
        budget_by_kind={"helper": budget},
        owner_classes={},
        active_owner_status_values=frozenset({"active"}),
    )

    if expected_excess is None:
        assert reports == []
    else:
        assert len(reports) == 1
        assert reports[0]["excess_count"] == expected_excess
        assert reports[0]["safety"]["no_process_signal_sent"] is True


@pytest.mark.parametrize(
    ("declared", "over_budget", "failure_class", "review"),
    [
        (True, False, "NONE", "accept_as_advisory"),
        (False, False, symbols.UNDECLARED_CLASS, symbols.BRIDGE_OUTCOME),
        (False, True, symbols.PREMISE_BUDGET_CLASS, symbols.RETRY_OUTCOME),
    ],
)
def test_symbol_report_pairs_class_with_its_review_lane(
    declared, over_budget, failure_class, review
):
    premise = {"theorem_or_def_name": "Nat.publicFact"}
    observed = symbols._classify_row(
        {
            "proof_symbol_refs": ["Nat.publicFact"],
            "allowed_premise_ids": ["public"] if declared else [],
            "cited_unallowed_premise_ids": ["another"] if over_budget else [],
        },
        premise_by_id={"public": premise, "another": {"theorem_or_def_name": "Nat.other"}},
        premise_by_symbol={"Nat.publicFact": premise},
        findings=[],
        observed=defaultdict(set),
        negative=False,
    )

    assert observed["computed_failure_class"] == failure_class
    assert observed["computed_review_outcome"] == review


def test_execution_report_counts_accepted_reruns_including_repeat_refs():
    mutation = {
        "mutated_artifact": "context_recipe_selection",
        "baseline_transition_ids": ["accepted", "missing", "rejected"],
        "rerun_transition_ids": ["accepted", "accepted", "rejected"],
    }
    transitions = {
        "accepted": SimpleNamespace(accepted=True, contract_rejected=False),
        "rejected": SimpleNamespace(accepted=False, contract_rejected=False),
    }

    def report():
        return execution._run_evolve(
            {"evolve_mutations": [mutation]},
            transition_by_id=transitions,
            findings=[],
            observed=defaultdict(set),
        )[0]

    passed = report()
    assert passed["baseline_accept_count"] == 1
    assert passed["rerun_accept_count"] == 2
    assert passed["decision"] == "accepted"
    mutation["rerun_transition_ids"] = ["missing", "rejected"]
    rejected = report()
    assert rejected["rerun_accept_count"] == 0
    assert rejected["decision"] == "quarantined"


@pytest.mark.parametrize(
    "missing_group",
    [
        None, "forward_problems", "oracle_sidecars", "provider_hypotheses",
        "residual_diagnoses", "cp2_action_candidates", "evolve_candidates", "verifier_attempts",
        "all",
    ],
)
def test_verifier_packet_floor_counts_missing_items(missing_group, monkeypatch):
    packet = {
        "forward_problems": [{"problem_id": f"problem-{n}"} for n in range(3)],
        "oracle_sidecars": [{"sidecar_id": "public-oracle-summary"}],
        "provider_hypotheses": [{"hypothesis_id": "public-advisory-summary"}],
        "residual_diagnoses": [{"residual_id": "public-residual"}],
        "cp2_action_candidates": [
            {"candidate_id": f"candidate-{n}", "disconfirmation_test": "public-check"}
            for n in range(2)
        ],
        "evolve_candidates": [
            {
                "mutated_artifact": "target_shape_routing_table",
                "baseline_receipt_ref": "public-baseline",
            }
        ],
        "verifier_attempts": [{"attempt_id": f"attempt-{n}"} for n in range(3)],
    }
    if missing_group == "all":
        packet.clear()
    elif missing_group:
        packet[missing_group].pop()
    group_deficits = []
    decide = kernel.decide

    def observe(name, *facts):
        result = decide(name, *facts)
        if name == "verifier_packet_floor_deficit":
            group_deficits.append(result)
        return result

    monkeypatch.setattr(kernel, "decide", observe)
    result = kernel._validate_packet(packet, {}, require_negative_cases=False)

    deficit = 12 if missing_group == "all" else int(missing_group is not None)
    assert len(group_deficits) == 7
    assert sum(group_deficits) == deficit
    floor_codes = [row["error_code"] for row in result["positive_findings"]]
    assert floor_codes == (["VERIFIER_LAB_PACKET_FLOOR_MISSING"] if missing_group else [])
    assert result["status"] == ("blocked" if missing_group else kernel.PASS)


def test_doctrine_receipt_sums_only_verified_body_bytes(tmp_path, monkeypatch):
    (tmp_path / doctrine.SOURCE_MODULE_MANIFEST_NAME).write_text("{}", encoding="utf-8")
    monkeypatch.setattr(doctrine, "exported_copy_matches", lambda *args: True)
    rows = []
    measured_bytes = []
    for name, public_text in (
        ("one.txt", "public documentation\n"), ("two.txt", "café public evidence\n")
    ):
        body = public_text.encode("utf-8")
        (tmp_path / name).write_bytes(body)
        measured_bytes.append(len(body))
        rows.append(
            {
                "module_id": name,
                "material_class": "public_macro_standard_body",
                "target_ref": name,
                "source_ref": f"public/{name}",
                "target_sha256": hashlib.sha256(body).hexdigest(),
                "byte_count": len(body),
                "line_count": 1,
            }
        )

    def report():
        return doctrine._source_module_result(
            {"modules": rows}, input_dir=tmp_path, public_root=tmp_path, require_manifest=True
        )["source_open_body_imports"]

    assert report()["body_material_byte_count"] == sum(measured_bytes)
    rows[1]["byte_count"] -= 1
    partial = report()
    assert partial["body_material_count"] == 1
    assert partial["body_material_byte_count"] == measured_bytes[0]


def test_projection_drift_residual_counts_rows_without_authority():
    valid = {"fact_authority": {"treatment": "guarded_public_projection"}}
    complete = drift._fact_authority_mesh_summary([valid, valid])
    partial = drift._fact_authority_mesh_summary([valid, {}, {"fact_authority": []}])

    assert complete["unguarded_duplicate_count"] == 0
    assert complete["status"] == drift.PASS
    assert partial["fact_authority_row_count"] == 1
    assert partial["unguarded_duplicate_count"] == 2
    assert partial["status"] == "blocked"
