"""Capture concrete calls to the existing Python implementations for Rattle replay."""
from collections import defaultdict
from itertools import product

MAX = 2**32 - 1
BOOL = (False, True)
PARITY = {
    "bridge_phase_continuity_runtime": "bridge_heartbeat_stale",
    "concurrency_mission_control": "concurrency_owner_stale",
    "mechanistic_interpretability_circuit_attribution_replay": "has_nonzero_weight_progression",
    "mission_transaction_work_spine": "recommend_broad_checkpoint",
    "provider_context_recipe_budget_policy": "fits_recipe_section",
    "public_reveal_walkthrough": "fits_walkthrough_interval",
    "tactic_portfolio_availability_probe": "classify_missing_mathlib_failure",
    "target_shape_tactic_routing_gate": "allow_target_shape_tactic",
    "tool_server_pressure_inventory": "report_safe_close_candidate",
}


def reference_cases():
    from microcosm_core.organs import (
        bridge_phase_continuity_runtime as bridge,
        concurrency_mission_control as ownership,
        mechanistic_interpretability_circuit_attribution_replay as circuit,
        mission_transaction_work_spine as checkpoint,
        provider_context_recipe_budget_policy as recipes,
        public_reveal_walkthrough as walkthrough,
        tactic_portfolio_availability_probe as probe,
        target_shape_tactic_routing_gate as routing,
        tool_server_pressure_inventory as pressure,
    )
    from plectis.components.budget_packing import pack

    checks = defaultdict(list)

    def check(function, args, expected):
        checks[function].append((*args, expected))

    for a, b, c in product(BOOL, repeat=3):
        lane = checkpoint._recommended_checkpoint_lane({
            "suspected_secret": a, "operator_authorized_broad_checkpoint": b,
            "broad_checkpoint_requested": c,
        })
        check("recommend_broad_checkpoint", (a, b, c), lane == "broad_checkpoint")
        state = ownership._protective_freshness(
            "s" if a else "", session_cards_by_id={},
            claim={"claim_state": "stale" if b else "", "freshness": "live" if c else ""})
        check("concurrency_owner_stale", (a, b, c), state == "stale")
        decision = routing._decision_for_tactic(
            "x", known={"x"} if a else set(), available={"x"} if b else set(),
            allowed={"x"} if c else set())
        check("allow_target_shape_tactic", (a, b, c), decision["decision"] == "allow")
        status = probe._derived_public_status_from_source(
            {"compile_status": "FAIL" if a else "PASS"}, requires_mathlib=b, mathlib_available=c)
        check("classify_missing_mathlib_failure", (a, b, c), status == "environment_fail")

    for stale, age in product(BOOL, (None, 0, 299, 300, 301, MAX)):
        result = bridge._heartbeat_is_stale({"status": "stale" if stale else "ok", "age_seconds": age})
        check("bridge_heartbeat_stale", (stale, age is not None, age or 0), result)
    for start, end, limit in product((0, 1, 9, 10, 11, MAX), repeat=3):
        result = walkthrough._minute_range_within_budget(f"{start}-{end}", limit)
        check("fits_walkthrough_interval", (start, end, limit), result)
    for args in product(BOOL, BOOL, BOOL, (0, 99, 100, 101, MAX), (0, 100, MAX)):
        keep, orphan, match, age, minimum = args
        _, action, _ = pressure._inventory_owner_and_decision(
            kind="helper", ppid=1 if orphan else 2, age_s=age, allowlist_matched=match,
            owner_status="unknown", min_age_seconds=minimum, keep_kinds={"helper"} if keep else set(),
            active_owner_status_values=frozenset())
        check("report_safe_close_candidate", args, action == pressure.SAFE_CLOSE_DECISION)
    for weights in ([], [0, 1, 2], [1, 2, 3, 4], [3, 2, 1, 0], [2]*4, [0, 1, 2, 4], [0, .1, .2, .3]):
        steps = [round(y - x, 6) for x, y in zip(weights, weights[1:])]
        args = len(weights), len(set(steps)) == 1, bool(steps and steps[0])
        check("has_nonzero_weight_progression", args, circuit._constant_delta_sequence(weights))

    def step(used, size, budget, fits):
        check("fits_recipe_section", (used, size, budget), fits)
        total = used + size if fits else used
        check("packed_total", (used, size, budget), total)
        return total

    for budget, sizes in [(10, [6, 6, 4, 0]), (0, [0, 1]), (MAX, [MAX-1, 2, 1, MAX]),
                          (129, [1]*130), (10, [11, 8, 3, 2, 1])]:
        reference = pack({"sizes": sizes, "budget": budget})
        used = 0
        for size, fits in zip(sizes, reference["decisions"], strict=True):
            used = step(used, size, budget, fits)
        if used != reference["total"]:
            raise ValueError("running total disagrees with the generated Dafny kernel")
    # Exercise the actual section accounting path too, including multibyte UTF-8.
    for budget in (0, 3, 4, 6, 10):
        projection = recipes._recipe_projection(
            {"byte_budget": budget, "sections": ["a", "b", "c"]},
            sections_by_id={"a": {"text": "ééé"}, "b": {"declared_byte_size": 4}, "c": {}},
            real_section_bodies={})
        used = 0
        for key, size in (("a", 6), ("b", 4), ("c", 0)):
            used = step(used, size, budget, key in projection["included_section_ids"])
        if used != projection["included_byte_count"]:
            raise ValueError("running total disagrees with Python section accounting")
    if checks.keys() != set(PARITY.values()) | {"packed_total"}:
        raise ValueError("incomplete Python comparisons")
    return checks
