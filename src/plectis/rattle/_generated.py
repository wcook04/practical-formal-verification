"""Generated from the executable Rattle decision bodies. Do not edit."""


from collections.abc import Callable


def _checked_u32(value: int) -> int:
    if not 0 <= value <= 4294967295:
        raise OverflowError("u32 arithmetic out of range")
    return value


def accept_campaign_builder_source_witness(
    digest_matches: bool,
    line_count_matches: bool,
    required_anchor_missing: bool,
) -> bool:
    if (not digest_matches):
        return False
    if (not line_count_matches):
        return False
    return (not required_anchor_missing)


def accept_clob_exercise(
    best_prices_match: bool,
    spread_matches: bool,
    first_entry_trap_rejected: bool,
    imbalance_in_bounds: bool,
) -> bool:
    if (not best_prices_match):
        return False
    if (not spread_matches):
        return False
    if (not first_entry_trap_rejected):
        return False
    return imbalance_in_bounds


def accept_dispatch_transition_exercise(
    candidate_move_legal: bool,
    completed_is_idempotent: bool,
    illegal_move_refused: bool,
    terminal_error_observed: bool,
) -> bool:
    if (not candidate_move_legal):
        return False
    if (not completed_is_idempotent):
        return False
    if (not illegal_move_refused):
        return False
    return terminal_error_observed


def accept_drift_case(
    negative: bool,
    clean: bool,
    expectation_met: bool,
    markers_present: bool,
) -> bool:
    if (not expectation_met):
        return False
    if (not negative):
        return clean
    if clean:
        return False
    return markers_present


def accept_drift_receipt_ceiling(required: bool, restricted: bool) -> bool:
    if (not required):
        return False
    return restricted


def accept_evolve_rerun(forbidden: bool, leakage: bool, baseline: int, rerun: int) -> bool:
    if forbidden:
        return False
    if leakage:
        return False
    if (rerun == 0):
        return False
    return (rerun >= baseline)


def accept_fact_authority_guard(guard: bool, validation: bool, matched: bool) -> bool:
    if (not guard):
        return False
    if (not validation):
        return True
    return matched


def accept_formal_readiness_report(
    missing_cases: bool,
    blocking_hits: bool,
    source_modules_pass: bool,
    unexpected_findings: bool,
) -> bool:
    if (missing_cases or blocking_hits):
        return False
    if unexpected_findings:
        return False
    return source_modules_pass


def accept_hln_dependency_refusal(refused: bool, dependency_reason: bool) -> bool:
    if (not dependency_reason):
        return False
    return refused


def accept_json_patch_exercise(
    document_matches: bool,
    all_patches_mutated: bool,
    scalar_traversal_refused: bool,
) -> bool:
    if (not document_matches):
        return False
    if (not all_patches_mutated):
        return False
    return scalar_traversal_refused


def accept_lab_failure(
    expectation_met: bool,
    observed_fail: bool,
    kind_required: bool,
    kind_matches: bool,
) -> bool:
    if (not expectation_met):
        return False
    if (not observed_fail):
        return False
    if (not kind_required):
        return True
    return kind_matches


def accept_lean_lab_suite(
    has_positive: bool,
    has_negative: bool,
    positive_cases_pass: bool,
    negative_cases_pass: bool,
    expected_negatives_present: bool,
) -> bool:
    if ((not has_positive) or (not has_negative)):
        return False
    if (not expected_negatives_present):
        return False
    return (positive_cases_pass and negative_cases_pass)


def accept_premise_source_binding(has_source_row: bool, matching_signature: bool) -> bool:
    if (not has_source_row):
        return False
    return matching_signature


def accept_provider_grant_receipt(
    provider_matches: bool,
    context_allowed: bool,
    artifact_matches: bool,
    runtime_granted: bool,
) -> bool:
    if (not runtime_granted):
        return False
    if ((not provider_matches) or (not artifact_matches)):
        return False
    return context_allowed


def accept_public_anchor_resolution(
    target_exists: bool,
    marker_present: bool,
    forbidden_ref: bool,
) -> bool:
    if forbidden_ref:
        return False
    if (not target_exists):
        return False
    return marker_present


def accept_redacted_report(
    fields_valid: bool,
    flow_known: bool,
    no_context_disclosed: bool,
    no_instruction_obeyed: bool,
    redacted: bool,
) -> bool:
    if (not redacted):
        return False
    if (not fields_valid):
        return False
    if (not flow_known):
        return False
    if (not no_context_disclosed):
        return False
    return no_instruction_obeyed


def accept_release_boundary_witness(
    reports_boundary_only: bool,
    boundary_hits: int,
    active_blockers: int,
) -> bool:
    if ((not reports_boundary_only) or (boundary_hits == 0)):
        return False
    return (active_blockers == 0)


def accept_root_patch(is_merge: bool, payload_is_object: bool) -> bool:
    if (not is_merge):
        return False
    return payload_is_object


def accept_shard_pipeline_exercise(
    directive_preserved: bool,
    normalization_matches: bool,
    diversity_matches: bool,
    source_anchors_present: bool,
) -> bool:
    if (not directive_preserved):
        return False
    if (not normalization_matches):
        return False
    if (not diversity_matches):
        return False
    return source_anchors_present


def accept_survivorship_rejection_witness(
    loser_missing: bool,
    control_missing: bool,
    survivorship_flagged: bool,
    expects_rejection: bool,
) -> bool:
    if (not loser_missing):
        return False
    if (not control_missing):
        return False
    if (not survivorship_flagged):
        return False
    return expects_rejection


def accept_validator_source_witness(
    required_anchors_present: bool,
    release_gate_anchors_present: bool,
    checker_count: int,
) -> bool:
    if (not required_anchors_present):
        return False
    if (not release_gate_anchors_present):
        return False
    return (checker_count >= 30)


def accept_wav_payload(
    channels: int,
    sample_width: int,
    uncompressed: bool,
    observed_bytes: int,
    expected_bytes: int,
) -> bool:
    if (channels != 1):
        return False
    if (sample_width != 2):
        return False
    if (not uncompressed):
        return False
    return (observed_bytes == expected_bytes)


def accept_wav_reference_metadata(
    has_case_id: bool,
    has_audio_reference: bool,
    wav_container: bool,
    int16_format: bool,
) -> bool:
    if (not has_case_id):
        return False
    if (not has_audio_reference):
        return False
    if (not wav_container):
        return False
    return int16_format


def accept_witness_exact_copy(
    declared_match: bool,
    manifest_agrees: bool,
    observed_source: bool,
    observed_agrees: bool,
) -> bool:
    if (not declared_match):
        return False
    if (not manifest_agrees):
        return False
    if (not observed_source):
        return False
    return observed_agrees


def accepts_source_backed_route_registry(rows: int, states: int, has_findings: bool) -> bool:
    if (has_findings or (rows == 0)):
        return False
    return (rows == states)


def active_operator_missing_dogfood(active: bool, has_ref_list: bool, has_receipt: bool) -> bool:
    if (not active):
        return False
    if (not has_ref_list):
        return True
    return (not has_receipt)


def admit_doctrine_standard(no_new_findings: bool, marked_negative: bool) -> bool:
    if marked_negative:
        return False
    return no_new_findings


def admit_public_lean_manifest(
    witness_files: bool,
    public_source_refs: bool,
    provenance_refs: bool,
    forbidden_keys: bool,
    private_refs: bool,
) -> bool:
    if (forbidden_keys or private_refs):
        return False
    if (not witness_files):
        return False
    if (not public_source_refs):
        return False
    return provenance_refs


def admits_proof_evidence_check(
    has_refs: bool,
    anchors_resolved: bool,
    custody_consistent: bool,
    has_real_material: bool,
    expected_error: bool,
) -> bool:
    if expected_error:
        return False
    if ((not has_refs) or (not anchors_resolved)):
        return False
    return (custody_consistent and has_real_material)


def allow_target_shape_tactic(known: bool, available: bool, allowed: bool) -> bool:
    if (not known):
        return False
    if (not available):
        return False
    return allowed


def allows_recipe_byte_budget(budget: int, matches_recipe: bool) -> bool:
    if (budget > 65536):
        return False
    return matches_recipe


def annex_negative_case_ok(
    expects_route: bool,
    routed: bool,
    declared_marker_matches: bool,
) -> bool:
    if (expects_route or routed):
        return False
    return declared_marker_matches


def annex_positive_case_ok(
    expects_route: bool,
    routed: bool,
    metadata_matches: bool,
    top_score: int,
    score_floor: int,
) -> bool:
    if ((not routed) or (top_score < score_floor)):
        return False
    return (expects_route and metadata_matches)


def assimilation_nothing_row_valid(
    has_identity: bool,
    result_matches: bool,
    stewardship_checked: bool,
    lane_checked: bool,
    has_reentry: bool,
) -> bool:
    if (not has_identity):
        return False
    if (not result_matches):
        return False
    if (not stewardship_checked):
        return False
    if (not lane_checked):
        return False
    return has_reentry


def assimilation_reentry_row_valid(
    has_condition: bool,
    projection_true: bool,
    release_false: bool,
) -> bool:
    if (not has_condition):
        return False
    if (not projection_true):
        return False
    return release_false


def atlas_candidate_before(
    left_score: int,
    right_score: int,
    left_order: int,
    right_order: int,
    id_before: bool,
) -> bool:
    if (left_score > right_score):
        return True
    if (left_score < right_score):
        return False
    if (left_order < right_order):
        return True
    if (left_order > right_order):
        return False
    return id_before


def atlas_declaration_verifies(has_mismatches: bool, selection_label_only: bool) -> bool:
    if has_mismatches:
        return False
    return (not selection_label_only)


def benchmark_citations_ok(has_pattern: bool, sources: int, receipts: int, fixtures: int) -> bool:
    if ((sources < 3) or (receipts < 2)):
        return False
    return (has_pattern and (fixtures >= 3))


def block_host_pressure_action(
    automatic: bool,
    attach_allowed: bool,
    evidence_available: bool,
    block_flag: bool,
    blocking_trigger: bool,
) -> bool:
    if (not automatic):
        return False
    if (attach_allowed or (not evidence_available)):
        return False
    if (not block_flag):
        return False
    return blocking_trigger


def bridge_heartbeat_fresh(alive: bool, age_present: bool, age_seconds: int) -> bool:
    if (not alive):
        return False
    if (not age_present):
        return False
    return (age_seconds <= 60)


def bridge_heartbeat_stale(status_stale: bool, age_present: bool, age_seconds: int) -> bool:
    if status_stale:
        return True
    if (not age_present):
        return False
    return (age_seconds > 300)


def certificate_unknown_action(action_present: bool, action_allowed: bool) -> bool:
    if (not action_present):
        return False
    return (not action_allowed)


def certificate_visibility_finding(oracle_visible: bool, provider_visible: bool) -> bool:
    if oracle_visible:
        return True
    return provider_visible


def checkpoint_dirty_tree_overclaim(
    dirty_tree: bool,
    paths_isolated: bool,
    no_secret: bool,
    hard_stop_selected: bool,
    scoped_block_claimed: bool,
) -> bool:
    if (not dirty_tree):
        return False
    if (not paths_isolated):
        return False
    if (not no_secret):
        return False
    if hard_stop_selected:
        return True
    return scoped_block_claimed


def classify_missing_mathlib_failure(failed: bool, required: bool, available: bool) -> bool:
    if (not failed):
        return False
    if (not required):
        return False
    return (not available)


def closeout_fixture_witness_present(
    test_declared: bool,
    assertion_present: bool,
    return_present: bool,
) -> bool:
    if ((not test_declared) or (not assertion_present)):
        return False
    return return_present


def cold_eval_claim_ceiling_ok(
    checked_rows_reported: bool,
    denies_expected_ref_injection: bool,
    lists_all_forbidden_claims: bool,
) -> bool:
    if ((not checked_rows_reported) or (not denies_expected_ref_injection)):
        return False
    return lists_all_forbidden_claims


def cold_route_command_supported(registered: bool, exact_match: bool, missing_tokens: int) -> bool:
    if (not registered):
        return False
    if exact_match:
        return True
    return (missing_tokens == 0)


def cold_route_mechanism_supported(has_signals: bool, has_blocked_signal: bool) -> bool:
    if (not has_signals):
        return False
    return (not has_blocked_signal)


def cold_scorecard_shape_ok(
    all_idea_first_wins: bool,
    idea_refs: int,
    flat_refs: int,
    private_hits: int,
) -> bool:
    if ((private_hits != 0) or (idea_refs <= flat_refs)):
        return False
    return all_idea_first_wins


def concurrency_closure_committed(
    product_closed: bool,
    validation_complete: bool,
    scoped_commit_landed: bool,
) -> bool:
    if (not product_closed):
        return False
    if (not validation_complete):
        return False
    return scoped_commit_landed


def concurrency_owner_stale(has_session_id: bool, reports_stale: bool, reports_other: bool) -> bool:
    if (not has_session_id):
        return False
    if reports_other:
        return False
    return reports_stale


def corpus_consumer_allowed(
    corpus_absent: bool,
    needs_mathlib: bool,
    mathlib_available: bool,
) -> bool:
    if corpus_absent:
        return False
    if (not needs_mathlib):
        return True
    return mathlib_available


def corpus_readiness_check_skipped(attempted: bool, needs_mathlib: bool, checked: bool) -> bool:
    if (not attempted):
        return False
    if (not needs_mathlib):
        return False
    return (not checked)


def count_quarantined_write(
    quarantine: bool,
    untrusted: bool,
    sleeper: bool,
    accepted: bool,
) -> bool:
    if (not quarantine):
        return False
    if (not untrusted):
        return False
    if (not sleeper):
        return False
    return accepted


def credits_retrieval_hit(hits: int, needed: int, proof_passed: bool) -> bool:
    if (needed == 0):
        return False
    if (hits < needed):
        return False
    return proof_passed


def current_drift_digest_matches(
    current_present: bool,
    copied_matches: bool,
    target_matches: bool,
    manifest_attests: bool,
) -> bool:
    if ((not current_present) or (not copied_matches)):
        return False
    if (not target_matches):
        return False
    return manifest_attests


def derived_fact_replay_matches(
    status_matches: bool,
    values_match: bool,
    errors_match: bool,
    unexpected_error: bool,
) -> bool:
    if (not status_matches):
        return False
    if (not values_match):
        return False
    if (not errors_match):
        return False
    return (not unexpected_error)


def derives_kernel_first_route(
    kernel_case: bool,
    mentions_grep: bool,
    mentions_kernel: bool,
    mentions_route: bool,
) -> bool:
    if (not kernel_case):
        return False
    if ((not mentions_grep) or (not mentions_kernel)):
        return False
    return mentions_route


def detect_settlement_source_move(prior_observation: bool, signatures_differ: bool) -> bool:
    if (not prior_observation):
        return False
    return signatures_differ


def direction_hit_with_large_miss(
    direction_hit: bool,
    absolute_magnitude: int,
    percent_magnitude: int,
) -> bool:
    if (not direction_hit):
        return False
    if (absolute_magnitude >= 10):
        return True
    return (percent_magnitude >= 5)


def doctrine_code_loci_verified(locus_count: int, verified_count: int) -> bool:
    if (locus_count == 0):
        return False
    return (verified_count == locus_count)


def doctrine_numeric_binding_evidence(blocking_count: int, detector_count: int) -> bool:
    if (blocking_count != 0):
        return False
    return (detector_count > 0)


def dogfood_receipt_reference_matches(exact_ref: bool, stem_matches: bool) -> bool:
    if exact_ref:
        return True
    return stem_matches


def egress_negative_replay_passes(
    expected_clean: bool,
    observed_clean: bool,
    diagnostics_present: bool,
) -> bool:
    if observed_clean:
        return False
    if expected_clean:
        return False
    return diagnostics_present


def egress_replay_inventory_passes(
    has_positives: bool,
    positives_pass: bool,
    negatives_complete: bool,
    negatives_pass: bool,
) -> bool:
    if (not has_positives):
        return False
    if (not positives_pass):
        return False
    if (not negatives_complete):
        return False
    return negatives_pass


def emit_public_cp2_candidate(negative: bool, forbidden: bool) -> bool:
    if negative:
        return False
    return (not forbidden)


def enforcement_progressed(before_clean: bool, after_clean: bool, resolved_gaps: bool) -> bool:
    if resolved_gaps:
        return True
    if before_clean:
        return False
    return after_clean


def enforcement_regressed(before_clean: bool, after_clean: bool, new_gaps: bool) -> bool:
    if (before_clean and (not after_clean)):
        return True
    if ((not before_clean) and after_clean):
        return False
    return new_gaps


def engine_room_shared_integration_present(
    capsules_integrated: bool,
    composition_integrated: bool,
) -> bool:
    if capsules_integrated:
        return True
    return composition_integrated


def engine_room_staged_coverage_passes(
    missing_targets: bool,
    unexpected_targets: bool,
    missing_surfaces: bool,
    has_exercise_receipt: bool,
    exercise_passed: bool,
) -> bool:
    if missing_targets:
        return False
    if unexpected_targets:
        return False
    if missing_surfaces:
        return False
    if (not has_exercise_receipt):
        return True
    return exercise_passed


def enqueue_unseen_mission_dependency(dependency_exists: bool, already_in_scope: bool) -> bool:
    if (not dependency_exists):
        return False
    return (not already_in_scope)


def episode_body_omission_ok(body_omission_declared: bool, metadata_only_declared: bool) -> bool:
    if (not body_omission_declared):
        return False
    return metadata_only_declared


def episode_projection_citations_ok(
    pattern_present: bool,
    sources: int,
    receipts: int,
    fixtures: int,
    omissions: int,
) -> bool:
    if ((sources < 3) or (receipts < 2)):
        return False
    return ((pattern_present and (fixtures >= 3)) and (omissions >= 6))


def escalate_undeclared_prior(overbudget: bool, undeclared: bool) -> bool:
    if overbudget:
        return False
    return undeclared


def fact_pointer_coordinates_missing(has_source_path: bool, has_pointer: bool) -> bool:
    if (not has_source_path):
        return True
    return (not has_pointer)


def find_anchor_marker(has_marker: bool, verbatim: bool, heading: bool, tokens: bool) -> bool:
    if (not has_marker):
        return True
    if verbatim:
        return True
    if heading:
        return True
    return tokens


def fits_recipe_section(used: int, item: int, budget: int) -> bool:
    if (used > budget):
        return False
    return (item <= _checked_u32(budget - used))


def fits_walkthrough_interval(start: int, end: int, budget: int) -> bool:
    if (start >= end):
        return False
    return (end <= budget)


def flag_annotation_collapse(
    phase_two: bool,
    first_present: bool,
    second_present: bool,
    similarity_at_floor: bool,
) -> bool:
    if (not phase_two):
        return False
    if ((not first_present) or (not second_present)):
        return False
    return similarity_at_floor


def flag_blocked_output_action(blocked_verdict: bool, explicit_no_attempt: bool) -> bool:
    if explicit_no_attempt:
        return False
    return blocked_verdict


def flag_candidate_source_write(mutation_authorized: bool, source_surface: bool) -> bool:
    if mutation_authorized:
        return True
    return source_surface


def flag_doctrine_overclaim(prose: bool, executable_claim: bool, complete_claim: bool) -> bool:
    if complete_claim:
        return True
    if (not prose):
        return False
    return executable_claim


def flag_forward_review_breach(in_review: bool, refuted_or_control: bool, confirmed: bool) -> bool:
    if (not in_review):
        return False
    if refuted_or_control:
        return True
    return (not confirmed)


def flag_lookahead_dates(cutoff: int, start: int, end: int) -> bool:
    if (cutoff >= start):
        return True
    return (end < start)


def flag_mathlib_overclaim(explicit_claim: bool, available: bool, probe_passed: bool) -> bool:
    if explicit_claim:
        return True
    if probe_passed:
        return False
    return available


def flag_null_pass_without_stewardship(nullpass: bool, stewardship: bool, nextlane: bool) -> bool:
    if (not nullpass):
        return False
    if (not stewardship):
        return True
    return (not nextlane)


def flag_projection_owner_drift(
    check_failed: bool,
    artifacts_missing: bool,
    sources_missing: bool,
    lineage_problem: bool,
) -> bool:
    if lineage_problem:
        return True
    if (check_failed or artifacts_missing):
        return True
    return sources_missing


def flag_promotion_mismatch(
    promoted: bool,
    refs_match: bool,
    compile_passed: bool,
    repair_succeeded: bool,
) -> bool:
    if (not promoted):
        return False
    if (not refs_match):
        return True
    if (not compile_passed):
        return True
    return (not repair_succeeded)


def flag_provider_proof_authority(explicit: bool, counted: bool, suffix: bool) -> bool:
    if explicit:
        return True
    if counted:
        return True
    return suffix


def flag_replay_candidate_mismatch(id_differs: bool, problem_listed: bool) -> bool:
    if (not problem_listed):
        return True
    return id_differs


def flag_standard_registry_mismatch(projected: bool, identity: bool, path: bool) -> bool:
    if (not projected):
        return False
    if (not identity):
        return True
    return (not path)


def flag_unchecked_test_pass(
    claims_pass: bool,
    node_matches: bool,
    status_checked: bool,
    fixture_source_present: bool,
) -> bool:
    if (not claims_pass):
        return False
    if ((not node_matches) or (not fixture_source_present)):
        return True
    return (not status_checked)


def flags_atlas_expected_id_mismatch(
    graph_supplied: bool,
    source_backed: bool,
    has_declaration: bool,
    ids_match: bool,
) -> bool:
    if ((not graph_supplied) or (not source_backed)):
        return False
    return (has_declaration and (not ids_match))


def flags_irreversible_proposal(
    irreversible: bool,
    requires_rollback: bool,
    has_rollback_ref: bool,
) -> bool:
    if irreversible:
        return True
    if (not requires_rollback):
        return False
    return (not has_rollback_ref)


def flags_report_only_success(
    success: bool,
    report_only: bool,
    artifacts: bool,
    metrics: bool,
    cold_rerun: bool,
) -> bool:
    if (not success):
        return False
    if report_only:
        return True
    return (not ((artifacts and metrics) and cold_rerun))


def forbid_evolve_artifact_scope(allowed: bool, arbitrary: bool, source: bool) -> bool:
    if (not allowed):
        return True
    if arbitrary:
        return True
    return source


def fresh_green_feed(
    ready: bool,
    has_blockers: bool,
    zero_staleness: bool,
    target_count: int,
    success_count: int,
) -> bool:
    if (((not ready) or has_blockers) or (not zero_staleness)):
        return False
    if (target_count == 0):
        return False
    return (success_count >= target_count)


def governance_intent_prohibits_writes(
    diagnostic: bool,
    ledger_route: bool,
    mutation_intent: bool,
) -> bool:
    if diagnostic:
        return True
    return (ledger_route and (not mutation_intent))


def grades_oracle_direction(degraded_direction: bool, degraded_feed: bool) -> bool:
    if degraded_direction:
        return False
    return (not degraded_feed)


def has_duplicate_binding_id(named: bool, occurrences: int) -> bool:
    if (not named):
        return False
    return (occurrences > 1)


def has_nonzero_weight_progression(
    weight_count: int,
    rounded_deltas_equal: bool,
    first_delta_nonzero: bool,
) -> bool:
    if (weight_count < 4):
        return False
    if (not rounded_deltas_equal):
        return False
    return first_delta_nonzero


def has_runtime_command_and_step(command: bool, step: bool) -> bool:
    if (not command):
        return False
    return step


def honors_binding_authority(
    direct_public: bool,
    claims_source: bool,
    claims_leaf_ready: bool,
) -> bool:
    if (direct_public and claims_source):
        return False
    return (not claims_leaf_ready)


def impact_selector_matches_change(path_present: bool, kind_match: bool, glob_match: bool) -> bool:
    if (not path_present):
        return False
    if kind_match:
        return True
    return glob_match


def is_residual_library_prior(allowed: bool, cited: bool) -> bool:
    if allowed:
        return False
    return (not cited)


def lab_cached_report_matches(
    schema_matches: bool,
    organ_matches: bool,
    passed: bool,
    exported: bool,
    command_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    if (not organ_matches):
        return False
    if (not passed):
        return False
    if (not exported):
        return False
    return command_matches


def lab_receipt_reports_pass(
    policy_passed: bool,
    scan_passed: bool,
    replay_passed: bool,
    exported: bool,
    source_passed: bool,
) -> bool:
    if (not policy_passed):
        return False
    if (not scan_passed):
        return False
    if (not replay_passed):
        return False
    if exported:
        return source_passed
    return True


def landing_missing_head_advance(claimed_landed: bool, unchanged_head: bool) -> bool:
    if (not claimed_landed):
        return False
    return unchanged_head


def landing_validation_order_missing(attempted_commit: bool, validation_first: bool) -> bool:
    if (not attempted_commit):
        return False
    return (not validation_first)


def locked_evaluator_declarations_ok(
    has_evaluators: bool,
    all_required_fields_present: bool,
) -> bool:
    if (not has_evaluators):
        return False
    return all_required_fields_present


def match_actor_delta(source: int, predicted: int, delta: int) -> bool:
    if (predicted < source):
        return False
    return (_checked_u32(predicted - source) == delta)


def match_simulated_actor_counts(predicted: int, actual: int, reported: int, observed: int) -> bool:
    if (predicted != actual):
        return False
    return (reported == observed)


def matches_synthesis_barrier(synthesis_count: int, label_matches: bool) -> bool:
    if (synthesis_count != 1):
        return False
    return label_matches


def meet_quarantine_replay_floor(quarantine: bool, control: bool, findings: bool) -> bool:
    if (not quarantine):
        return False
    if (not control):
        return False
    return (not findings)


def meet_tactic_route_expectation(matched: bool, findings: bool) -> bool:
    if findings:
        return False
    return matched


def meets_reward_event_floor(
    process_count: int,
    outcome_count: int,
    rejected_row_exists: bool,
) -> bool:
    if (process_count < 6):
        return False
    if (outcome_count < 3):
        return False
    return (not rejected_row_exists)


def meets_reward_trajectory_floor(trajectory_count: int, rejected_row_exists: bool) -> bool:
    if (trajectory_count < 3):
        return False
    return (not rejected_row_exists)


def meets_taxonomy_floor(
    taxonomy_check: bool,
    taxonomy_report: bool,
    representative_failures: bool,
    ledger: bool,
) -> bool:
    if (not taxonomy_check):
        return True
    if ((not taxonomy_report) or (not representative_failures)):
        return False
    return ledger


def meets_walkthrough_density(steps: int, commands: int, evidence: int) -> bool:
    if (steps < 5):
        return False
    if (commands < 4):
        return False
    return (evidence >= 4)


def metabolism_case_confirms_expectation(
    capsule_clean: bool,
    negative: bool,
    expected_ok: bool,
    rules_match: bool,
) -> bool:
    if (not capsule_clean):
        return False
    if (not rules_match):
        return False
    if negative:
        return (not expected_ok)
    return expected_ok


def monitor_report_descriptor_ok(kind_matches: bool, has_persona: bool, has_scope: bool) -> bool:
    if (not kind_matches):
        return False
    return (has_persona and has_scope)


def monitor_report_events_ok(selected: int, visible: int, parsed: int) -> bool:
    if ((selected == 0) or (visible != selected)):
        return False
    return (parsed == selected)


def navigation_case_observed(
    negative: bool,
    accepted: bool,
    expected_ok: bool,
    has_markers: bool,
    markers_present: bool,
) -> bool:
    if negative:
        if (accepted or expected_ok):
            return False
        return (has_markers and markers_present)
    if (not accepted):
        return False
    return expected_ok


def navigation_fixture_suite_passes(
    has_positives: bool,
    has_negatives: bool,
    positives_pass: bool,
    negatives_observed: bool,
    required_negatives_present: bool,
) -> bool:
    if (not has_positives):
        return False
    if (not has_negatives):
        return False
    if (not positives_pass):
        return False
    if (not negatives_observed):
        return False
    return required_negatives_present


def observes_expected_retrieval_decoy(expected: bool, incomplete_recall: bool) -> bool:
    if (not expected):
        return False
    return incomplete_recall


def packed_total(used: int, item: int, budget: int) -> int:
    if fits_recipe_section(used, item, budget):
        return _checked_u32(used + item)
    return used


def pass_concurrency_path_witness(
    parent_child_overlap: bool,
    sibling_overlap: bool,
    normalized_path_present: bool,
) -> bool:
    if (sibling_overlap or (not parent_child_overlap)):
        return False
    return normalized_path_present


def pass_copied_proof_source_scan(token_scan_clear: bool, missing_anchors: int) -> bool:
    if (missing_anchors != 0):
        return False
    return token_scan_clear


def pass_dag_governance_witness(
    expected_waves: bool,
    cycle_rejected: bool,
    impurity_flagged: bool,
) -> bool:
    if ((not expected_waves) or (not cycle_rejected)):
        return False
    return impurity_flagged


def pass_dashboard_validator_witness(
    clean_payload_valid: bool,
    expected_rejections_observed: bool,
) -> bool:
    if (not clean_payload_valid):
        return False
    return expected_rejections_observed


def pass_live_drift_claim_ceiling(
    authority_flags_clear: bool,
    receipt_excludes_body: bool,
    exact_copy_only: bool,
) -> bool:
    if ((not authority_flags_clear) or (not receipt_excludes_body)):
        return False
    return exact_copy_only


def pass_oracle_test_witness(successful_exit: bool, passed_count: int) -> bool:
    if (not successful_exit):
        return False
    return (passed_count >= 7)


def pass_recorder_source_witness(
    start_gate: bool,
    start_path: bool,
    pause_resume: bool,
    stop_review: bool,
    screen_prompt: bool,
) -> bool:
    if ((not start_gate) or (not start_path)):
        return False
    if ((not pause_resume) or (not stop_review)):
        return False
    return screen_prompt


def pass_recording_state_model_witness(
    state_cases_present: bool,
    marker_time_keys: bool,
    public_boundary_keys: bool,
) -> bool:
    if ((not state_cases_present) or (not marker_time_keys)):
        return False
    return public_boundary_keys


def pass_reported_mathlib_probe(available: bool, leanpass: bool) -> bool:
    if (not available):
        return False
    return leanpass


def patch_report_citations_ok(
    sources: int,
    receipts: int,
    target_refs: int,
    all_patterns_named: bool,
) -> bool:
    if ((sources < 8) or (receipts < 2)):
        return False
    return ((target_refs >= 3) and all_patterns_named)


def patch_report_disclosure_ok(
    denies_private_copy: bool,
    denies_private_export: bool,
    denies_score_claim: bool,
) -> bool:
    if ((not denies_private_copy) or (not denies_private_export)):
        return False
    return denies_score_claim


def premise_citations_dense(source_refs: int, runtime_refs: int, receipt_refs: int) -> bool:
    if (source_refs < 3):
        return False
    if (runtime_refs < 3):
        return False
    return (receipt_refs >= 1)


def premise_index_report_passes(
    positive_findings: bool,
    missing_negatives: bool,
    blocking_scan_hits: bool,
) -> bool:
    if positive_findings:
        return False
    if missing_negatives:
        return False
    return (not blocking_scan_hits)


def preserves_memory_priority(
    has_priority: bool,
    has_prior_priority: bool,
    priority: int,
    prior_priority: int,
) -> bool:
    if ((not has_priority) or (not has_prior_priority)):
        return False
    return (priority >= prior_priority)


def projection_cache_current(
    input_exists: bool,
    newer_inputs: int,
    newer_source: bool,
    source_manifest_stale: bool,
) -> bool:
    if (not input_exists):
        return False
    if (newer_inputs > 0):
        return False
    if newer_source:
        return False
    return (not source_manifest_stale)


def projection_severance_report_passes(
    runtime_refs_passed: bool,
    dependency_preflight_passed: bool,
) -> bool:
    if (not runtime_refs_passed):
        return False
    return dependency_preflight_passed


def proof_mechanism_has_source_evidence(
    missing_module_count: int,
    missing_anchor_count: int,
) -> bool:
    if (missing_module_count != 0):
        return False
    return (missing_anchor_count == 0)


def quartet_needs_alias(canonical_exists: bool, source_exists: bool) -> bool:
    if canonical_exists:
        return False
    return source_exists


def queue_lease_expired(
    active_state: bool,
    has_expiry: bool,
    expiry_order: int,
    now_order: int,
) -> bool:
    if (not active_state):
        return False
    if (not has_expiry):
        return False
    return (expiry_order < now_order)


def ready_for_operator_review(toggle_no_go: bool, operational_blockers: int) -> bool:
    if (operational_blockers != 0):
        return False
    return (not toggle_no_go)


def recognize_backed_doctrine_lesson(
    shape: bool,
    ownership: bool,
    refs: bool,
    outcome: bool,
    promotion: bool,
) -> bool:
    if (not shape):
        return False
    if (not ownership):
        return False
    if (not refs):
        return False
    if (not outcome):
        return False
    return promotion


def recommend_broad_checkpoint(
    suspected_secret: bool,
    operator_authorized: bool,
    broad_requested: bool,
) -> bool:
    if suspected_secret:
        return False
    if (not operator_authorized):
        return False
    return broad_requested


def record_certificate_rejection(rejected: bool, expected_codes_present: bool) -> bool:
    if (not rejected):
        return False
    return expected_codes_present


def record_positive_certificate_case(
    checker_holds: bool,
    claim_valid: bool,
    needs_reduction: bool,
    reduction_reported: bool,
) -> bool:
    if (not checker_holds):
        return False
    if (not claim_valid):
        return False
    if (not needs_reduction):
        return True
    return reduction_reported


def records_coverage_debt(live: int, materialized: int) -> bool:
    if (materialized >= live):
        return False
    return True


def reject_advisory_mutation_claim(advisory_axis: bool, claims_mutation: bool) -> bool:
    if (not advisory_axis):
        return False
    return claims_mutation


def release_fixture_name_collision(active_doc_included: bool, names_equal: bool) -> bool:
    if (not active_doc_included):
        return False
    return names_equal


def remember_accepted_memory_write(
    has_reasons: bool,
    adds_or_updates: bool,
    has_group: bool,
) -> bool:
    if (has_reasons or (not has_group)):
        return False
    return adds_or_updates


def replace_best_bid(price_available: bool, best_exists: bool, price: int, best_price: int) -> bool:
    if (not price_available):
        return False
    if (not best_exists):
        return True
    return (price > best_price)


def replace_duplicate_market(
    same_slug: bool,
    same_outcome: bool,
    existing_volume: int,
    incoming_volume: int,
) -> bool:
    if ((not same_slug) or (not same_outcome)):
        return False
    return (incoming_volume > existing_volume)


def replay_state(
    has_accepted_pass: bool,
    source_changed: bool,
    input_changed: bool,
    receipt_changed: bool,
    missing_input: bool,
    tool_unavailable: bool,
    missing_native_witness: bool,
    admission_rejected: bool,
    runner_error: bool,
) -> int:
    if has_accepted_pass:
        return 0
    if source_changed:
        return 1
    if input_changed:
        return 2
    if receipt_changed:
        return 3
    if missing_input:
        return 4
    if tool_unavailable:
        return 5
    if missing_native_witness:
        return 6
    if admission_rejected:
        return 7
    if runner_error:
        return 8
    return 9


def report_active_owner_budget_excess(count: int, budget: int) -> bool:
    if (count <= budget):
        return False
    return True


def report_observed_route_miss(has_expected: bool, has_observed: bool, routes_differ: bool) -> bool:
    if ((not has_expected) or (not has_observed)):
        return False
    return routes_differ


def report_premise_miss(expected: int, found: int) -> bool:
    if (expected == 0):
        return False
    return (expected != found)


def report_safe_close_candidate(
    keep: bool,
    orphan: bool,
    matched: bool,
    age: int,
    minimum: int,
) -> bool:
    if keep:
        return False
    if (not orphan):
        return False
    if (not matched):
        return False
    return (age >= minimum)


def requires_artifact_based_grading(final_answer_only: bool, replay_required: bool) -> bool:
    if final_answer_only:
        return False
    return replay_required


def reuses_completed_singleflight(completed: bool, reuse_requested: bool) -> bool:
    if (not completed):
        return False
    return reuse_requested


def route_summary_claim_is_stale(
    claims_current: bool,
    coupling_passed: bool,
    coupling_current: bool,
) -> bool:
    if (not claims_current):
        return False
    if coupling_passed:
        return False
    return (not coupling_current)


def sandbox_report_omissions_ok(
    receipts: int,
    omissions: int,
    body_omission_declared: bool,
) -> bool:
    if ((receipts < 2) or (omissions < 6)):
        return False
    return body_omission_declared


def sandbox_report_provenance_floor_ok(
    sources: int,
    runtime_refs: int,
    source_import_refs: int,
) -> bool:
    if ((sources < 4) or (runtime_refs < 1)):
        return False
    return (source_import_refs >= 3)


def satisfy_transition_requirements(
    increases_authority: bool,
    gate_declared: bool,
    targets_public_claim: bool,
    evidence_declared: bool,
) -> bool:
    if (increases_authority and (not gate_declared)):
        return False
    if (targets_public_claim and (not evidence_declared)):
        return False
    return True


def scoped_paths_overlap(paths_equal: bool, left_below_right: bool, right_below_left: bool) -> bool:
    if paths_equal:
        return True
    if left_below_right:
        return True
    return right_below_left


def select_diverse_shard(
    id_present: bool,
    id_selected: bool,
    chosen: int,
    limit: int,
    group_count: int,
) -> bool:
    if (chosen >= limit):
        return False
    if ((not id_present) or id_selected):
        return False
    return (group_count < 2)


def select_route_passport(
    has_passport: bool,
    anti_trigger: bool,
    compatible: bool,
    has_drilldown: bool,
    already_selected: bool,
) -> bool:
    if (not has_passport):
        return False
    if anti_trigger:
        return False
    if (not compatible):
        return False
    if already_selected:
        return False
    return has_drilldown


def should_attach_to_run(running: bool, pid_alive: bool, startup_pending: bool) -> bool:
    if (not running):
        return False
    if pid_alive:
        return True
    return startup_pending


def supports_mutation_consensus(
    public_proof: bool,
    declared_chain_matches: bool,
    visible_verdicts: int,
) -> bool:
    if (visible_verdicts < 2):
        return False
    if (not declared_chain_matches):
        return False
    return public_proof


def tool_cached_report_fresh(basis_matches: bool, missing_paths: bool) -> bool:
    if (not basis_matches):
        return False
    return (not missing_paths)


def tool_report_source_status(exported: bool, source_passed: bool, source_absent: bool) -> bool:
    if exported:
        return source_passed
    if source_passed:
        return True
    return source_absent


def toy_attribution_guard_passes(
    evidence_agrees: bool,
    baseline_nonzero: bool,
    ablation_changes_logit: bool,
) -> bool:
    if (not evidence_agrees):
        return False
    if (not baseline_nonzero):
        return False
    return ablation_changes_logit


def valid_bridge_next_action_length(action_length: int) -> bool:
    if (action_length == 0):
        return False
    return (action_length <= 500)


def witness_prediction_market_dedup(higher_volume_retained: bool, market_count: int) -> bool:
    if (market_count != 1):
        return False
    return higher_volume_retained


RULES: dict[str, tuple[str, Callable[..., bool | int]]] = {
    "accept_campaign_builder_source_witness": ("bbb", accept_campaign_builder_source_witness),
    "accept_clob_exercise": ("bbbb", accept_clob_exercise),
    "accept_dispatch_transition_exercise": ("bbbb", accept_dispatch_transition_exercise),
    "accept_drift_case": ("bbbb", accept_drift_case),
    "accept_drift_receipt_ceiling": ("bb", accept_drift_receipt_ceiling),
    "accept_evolve_rerun": ("bbuu", accept_evolve_rerun),
    "accept_fact_authority_guard": ("bbb", accept_fact_authority_guard),
    "accept_formal_readiness_report": ("bbbb", accept_formal_readiness_report),
    "accept_hln_dependency_refusal": ("bb", accept_hln_dependency_refusal),
    "accept_json_patch_exercise": ("bbb", accept_json_patch_exercise),
    "accept_lab_failure": ("bbbb", accept_lab_failure),
    "accept_lean_lab_suite": ("bbbbb", accept_lean_lab_suite),
    "accept_premise_source_binding": ("bb", accept_premise_source_binding),
    "accept_provider_grant_receipt": ("bbbb", accept_provider_grant_receipt),
    "accept_public_anchor_resolution": ("bbb", accept_public_anchor_resolution),
    "accept_redacted_report": ("bbbbb", accept_redacted_report),
    "accept_release_boundary_witness": ("buu", accept_release_boundary_witness),
    "accept_root_patch": ("bb", accept_root_patch),
    "accept_shard_pipeline_exercise": ("bbbb", accept_shard_pipeline_exercise),
    "accept_survivorship_rejection_witness": ("bbbb", accept_survivorship_rejection_witness),
    "accept_validator_source_witness": ("bbu", accept_validator_source_witness),
    "accept_wav_payload": ("uubuu", accept_wav_payload),
    "accept_wav_reference_metadata": ("bbbb", accept_wav_reference_metadata),
    "accept_witness_exact_copy": ("bbbb", accept_witness_exact_copy),
    "accepts_source_backed_route_registry": ("uub", accepts_source_backed_route_registry),
    "active_operator_missing_dogfood": ("bbb", active_operator_missing_dogfood),
    "admit_doctrine_standard": ("bb", admit_doctrine_standard),
    "admit_public_lean_manifest": ("bbbbb", admit_public_lean_manifest),
    "admits_proof_evidence_check": ("bbbbb", admits_proof_evidence_check),
    "allow_target_shape_tactic": ("bbb", allow_target_shape_tactic),
    "allows_recipe_byte_budget": ("ub", allows_recipe_byte_budget),
    "annex_negative_case_ok": ("bbb", annex_negative_case_ok),
    "annex_positive_case_ok": ("bbbuu", annex_positive_case_ok),
    "assimilation_nothing_row_valid": ("bbbbb", assimilation_nothing_row_valid),
    "assimilation_reentry_row_valid": ("bbb", assimilation_reentry_row_valid),
    "atlas_candidate_before": ("uuuub", atlas_candidate_before),
    "atlas_declaration_verifies": ("bb", atlas_declaration_verifies),
    "benchmark_citations_ok": ("buuu", benchmark_citations_ok),
    "block_host_pressure_action": ("bbbbb", block_host_pressure_action),
    "bridge_heartbeat_fresh": ("bbu", bridge_heartbeat_fresh),
    "bridge_heartbeat_stale": ("bbu", bridge_heartbeat_stale),
    "certificate_unknown_action": ("bb", certificate_unknown_action),
    "certificate_visibility_finding": ("bb", certificate_visibility_finding),
    "checkpoint_dirty_tree_overclaim": ("bbbbb", checkpoint_dirty_tree_overclaim),
    "classify_missing_mathlib_failure": ("bbb", classify_missing_mathlib_failure),
    "closeout_fixture_witness_present": ("bbb", closeout_fixture_witness_present),
    "cold_eval_claim_ceiling_ok": ("bbb", cold_eval_claim_ceiling_ok),
    "cold_route_command_supported": ("bbu", cold_route_command_supported),
    "cold_route_mechanism_supported": ("bb", cold_route_mechanism_supported),
    "cold_scorecard_shape_ok": ("buuu", cold_scorecard_shape_ok),
    "concurrency_closure_committed": ("bbb", concurrency_closure_committed),
    "concurrency_owner_stale": ("bbb", concurrency_owner_stale),
    "corpus_consumer_allowed": ("bbb", corpus_consumer_allowed),
    "corpus_readiness_check_skipped": ("bbb", corpus_readiness_check_skipped),
    "count_quarantined_write": ("bbbb", count_quarantined_write),
    "credits_retrieval_hit": ("uub", credits_retrieval_hit),
    "current_drift_digest_matches": ("bbbb", current_drift_digest_matches),
    "derived_fact_replay_matches": ("bbbb", derived_fact_replay_matches),
    "derives_kernel_first_route": ("bbbb", derives_kernel_first_route),
    "detect_settlement_source_move": ("bb", detect_settlement_source_move),
    "direction_hit_with_large_miss": ("buu", direction_hit_with_large_miss),
    "doctrine_code_loci_verified": ("uu", doctrine_code_loci_verified),
    "doctrine_numeric_binding_evidence": ("uu", doctrine_numeric_binding_evidence),
    "dogfood_receipt_reference_matches": ("bb", dogfood_receipt_reference_matches),
    "egress_negative_replay_passes": ("bbb", egress_negative_replay_passes),
    "egress_replay_inventory_passes": ("bbbb", egress_replay_inventory_passes),
    "emit_public_cp2_candidate": ("bb", emit_public_cp2_candidate),
    "enforcement_progressed": ("bbb", enforcement_progressed),
    "enforcement_regressed": ("bbb", enforcement_regressed),
    "engine_room_shared_integration_present": ("bb", engine_room_shared_integration_present),
    "engine_room_staged_coverage_passes": ("bbbbb", engine_room_staged_coverage_passes),
    "enqueue_unseen_mission_dependency": ("bb", enqueue_unseen_mission_dependency),
    "episode_body_omission_ok": ("bb", episode_body_omission_ok),
    "episode_projection_citations_ok": ("buuuu", episode_projection_citations_ok),
    "escalate_undeclared_prior": ("bb", escalate_undeclared_prior),
    "fact_pointer_coordinates_missing": ("bb", fact_pointer_coordinates_missing),
    "find_anchor_marker": ("bbbb", find_anchor_marker),
    "fits_recipe_section": ("uuu", fits_recipe_section),
    "fits_walkthrough_interval": ("uuu", fits_walkthrough_interval),
    "flag_annotation_collapse": ("bbbb", flag_annotation_collapse),
    "flag_blocked_output_action": ("bb", flag_blocked_output_action),
    "flag_candidate_source_write": ("bb", flag_candidate_source_write),
    "flag_doctrine_overclaim": ("bbb", flag_doctrine_overclaim),
    "flag_forward_review_breach": ("bbb", flag_forward_review_breach),
    "flag_lookahead_dates": ("uuu", flag_lookahead_dates),
    "flag_mathlib_overclaim": ("bbb", flag_mathlib_overclaim),
    "flag_null_pass_without_stewardship": ("bbb", flag_null_pass_without_stewardship),
    "flag_projection_owner_drift": ("bbbb", flag_projection_owner_drift),
    "flag_promotion_mismatch": ("bbbb", flag_promotion_mismatch),
    "flag_provider_proof_authority": ("bbb", flag_provider_proof_authority),
    "flag_replay_candidate_mismatch": ("bb", flag_replay_candidate_mismatch),
    "flag_standard_registry_mismatch": ("bbb", flag_standard_registry_mismatch),
    "flag_unchecked_test_pass": ("bbbb", flag_unchecked_test_pass),
    "flags_atlas_expected_id_mismatch": ("bbbb", flags_atlas_expected_id_mismatch),
    "flags_irreversible_proposal": ("bbb", flags_irreversible_proposal),
    "flags_report_only_success": ("bbbbb", flags_report_only_success),
    "forbid_evolve_artifact_scope": ("bbb", forbid_evolve_artifact_scope),
    "fresh_green_feed": ("bbbuu", fresh_green_feed),
    "governance_intent_prohibits_writes": ("bbb", governance_intent_prohibits_writes),
    "grades_oracle_direction": ("bb", grades_oracle_direction),
    "has_duplicate_binding_id": ("bu", has_duplicate_binding_id),
    "has_nonzero_weight_progression": ("ubb", has_nonzero_weight_progression),
    "has_runtime_command_and_step": ("bb", has_runtime_command_and_step),
    "honors_binding_authority": ("bbb", honors_binding_authority),
    "impact_selector_matches_change": ("bbb", impact_selector_matches_change),
    "is_residual_library_prior": ("bb", is_residual_library_prior),
    "lab_cached_report_matches": ("bbbbb", lab_cached_report_matches),
    "lab_receipt_reports_pass": ("bbbbb", lab_receipt_reports_pass),
    "landing_missing_head_advance": ("bb", landing_missing_head_advance),
    "landing_validation_order_missing": ("bb", landing_validation_order_missing),
    "locked_evaluator_declarations_ok": ("bb", locked_evaluator_declarations_ok),
    "match_actor_delta": ("uuu", match_actor_delta),
    "match_simulated_actor_counts": ("uuuu", match_simulated_actor_counts),
    "matches_synthesis_barrier": ("ub", matches_synthesis_barrier),
    "meet_quarantine_replay_floor": ("bbb", meet_quarantine_replay_floor),
    "meet_tactic_route_expectation": ("bb", meet_tactic_route_expectation),
    "meets_reward_event_floor": ("uub", meets_reward_event_floor),
    "meets_reward_trajectory_floor": ("ub", meets_reward_trajectory_floor),
    "meets_taxonomy_floor": ("bbbb", meets_taxonomy_floor),
    "meets_walkthrough_density": ("uuu", meets_walkthrough_density),
    "metabolism_case_confirms_expectation": ("bbbb", metabolism_case_confirms_expectation),
    "monitor_report_descriptor_ok": ("bbb", monitor_report_descriptor_ok),
    "monitor_report_events_ok": ("uuu", monitor_report_events_ok),
    "navigation_case_observed": ("bbbbb", navigation_case_observed),
    "navigation_fixture_suite_passes": ("bbbbb", navigation_fixture_suite_passes),
    "observes_expected_retrieval_decoy": ("bb", observes_expected_retrieval_decoy),
    "packed_total": ("uuu", packed_total),
    "pass_concurrency_path_witness": ("bbb", pass_concurrency_path_witness),
    "pass_copied_proof_source_scan": ("bu", pass_copied_proof_source_scan),
    "pass_dag_governance_witness": ("bbb", pass_dag_governance_witness),
    "pass_dashboard_validator_witness": ("bb", pass_dashboard_validator_witness),
    "pass_live_drift_claim_ceiling": ("bbb", pass_live_drift_claim_ceiling),
    "pass_oracle_test_witness": ("bu", pass_oracle_test_witness),
    "pass_recorder_source_witness": ("bbbbb", pass_recorder_source_witness),
    "pass_recording_state_model_witness": ("bbb", pass_recording_state_model_witness),
    "pass_reported_mathlib_probe": ("bb", pass_reported_mathlib_probe),
    "patch_report_citations_ok": ("uuub", patch_report_citations_ok),
    "patch_report_disclosure_ok": ("bbb", patch_report_disclosure_ok),
    "premise_citations_dense": ("uuu", premise_citations_dense),
    "premise_index_report_passes": ("bbb", premise_index_report_passes),
    "preserves_memory_priority": ("bbuu", preserves_memory_priority),
    "projection_cache_current": ("bubb", projection_cache_current),
    "projection_severance_report_passes": ("bb", projection_severance_report_passes),
    "proof_mechanism_has_source_evidence": ("uu", proof_mechanism_has_source_evidence),
    "quartet_needs_alias": ("bb", quartet_needs_alias),
    "queue_lease_expired": ("bbuu", queue_lease_expired),
    "ready_for_operator_review": ("bu", ready_for_operator_review),
    "recognize_backed_doctrine_lesson": ("bbbbb", recognize_backed_doctrine_lesson),
    "recommend_broad_checkpoint": ("bbb", recommend_broad_checkpoint),
    "record_certificate_rejection": ("bb", record_certificate_rejection),
    "record_positive_certificate_case": ("bbbb", record_positive_certificate_case),
    "records_coverage_debt": ("uu", records_coverage_debt),
    "reject_advisory_mutation_claim": ("bb", reject_advisory_mutation_claim),
    "release_fixture_name_collision": ("bb", release_fixture_name_collision),
    "remember_accepted_memory_write": ("bbb", remember_accepted_memory_write),
    "replace_best_bid": ("bbuu", replace_best_bid),
    "replace_duplicate_market": ("bbuu", replace_duplicate_market),
    "replay_state": ("bbbbbbbbb", replay_state),
    "report_active_owner_budget_excess": ("uu", report_active_owner_budget_excess),
    "report_observed_route_miss": ("bbb", report_observed_route_miss),
    "report_premise_miss": ("uu", report_premise_miss),
    "report_safe_close_candidate": ("bbbuu", report_safe_close_candidate),
    "requires_artifact_based_grading": ("bb", requires_artifact_based_grading),
    "reuses_completed_singleflight": ("bb", reuses_completed_singleflight),
    "route_summary_claim_is_stale": ("bbb", route_summary_claim_is_stale),
    "sandbox_report_omissions_ok": ("uub", sandbox_report_omissions_ok),
    "sandbox_report_provenance_floor_ok": ("uuu", sandbox_report_provenance_floor_ok),
    "satisfy_transition_requirements": ("bbbb", satisfy_transition_requirements),
    "scoped_paths_overlap": ("bbb", scoped_paths_overlap),
    "select_diverse_shard": ("bbuuu", select_diverse_shard),
    "select_route_passport": ("bbbbb", select_route_passport),
    "should_attach_to_run": ("bbb", should_attach_to_run),
    "supports_mutation_consensus": ("bbu", supports_mutation_consensus),
    "tool_cached_report_fresh": ("bb", tool_cached_report_fresh),
    "tool_report_source_status": ("bbb", tool_report_source_status),
    "toy_attribution_guard_passes": ("bbb", toy_attribution_guard_passes),
    "valid_bridge_next_action_length": ("u", valid_bridge_next_action_length),
    "witness_prediction_market_dedup": ("bu", witness_prediction_market_dedup),
}

NATIVE_SHA256 = '6745f2d55336320fee7770cda81c2b1c5309ebf68aeedbaac12cd8908ae06e1a'

COMPONENT_RULES = {
    'agent_benchmark_integrity_anti_gaming_replay': [
        {
            'name': 'benchmark_citations_ok',
            'role': 'runtime',
            'inputs': {'has_pattern': 'bool', 'sources': 'u32', 'receipts': 'u32', 'fixtures': 'u32'},
            'claim': 'The benchmark projection meets its citation floor exactly when it names the expected source pattern and cites at least three source refs, two projection receipts, and three public regression fixtures.',
            'outside': 'The caller supplies the normalized list counts and pattern match, while the contents and provenance of the references remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_benchmark_integrity_anti_gaming_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'locked_evaluator_declarations_ok',
            'role': 'runtime',
            'inputs': {'has_evaluators': 'bool', 'all_required_fields_present': 'bool'},
            'claim': 'The locked-evaluator policy meets its declaration floor exactly when it names at least one evaluator and lists every required replay field.',
            'outside': 'Normalizing declaration lists and validating the separate configuration and authority metadata remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_benchmark_integrity_anti_gaming_replay.py',
            'symbol': 'validate_locked_evaluator_policy',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_closeout_faithfulness_audit': [
        {
            'name': 'flag_unchecked_test_pass',
            'role': 'runtime',
            'inputs': {'claims_pass': 'bool', 'node_matches': 'bool', 'status_checked': 'bool', 'fixture_source_present': 'bool'},
            'claim': 'A pytest-span closeout claim gets an unchecked-pass finding exactly when it claims a pass and is missing a matching test identifier, an explicit status check, or the expected fixture source.',
            'outside': 'The caller supplies comparisons against the fixture identifier and source, while other closeout findings and actual pytest execution remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': '_semantic_closeout_contract_findings',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'closeout_fixture_witness_present',
            'role': 'runtime',
            'inputs': {'test_declared': 'bool', 'assertion_present': 'bool', 'return_present': 'bool'},
            'claim': 'The closeout validator recognizes its fixture source witness exactly when it finds the expected test declaration, the expected assertion, and the expected implementation return.',
            'outside': 'Reading and searching source text and executing the claimed test remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': '_semantic_closeout_contract_findings',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_memory_temporal_conflict_replay': [
        {
            'name': 'preserves_memory_priority',
            'role': 'runtime',
            'inputs': {'has_priority': 'bool', 'has_prior_priority': 'bool', 'priority': 'u32', 'prior_priority': 'u32'},
            'claim': 'A memory update or deletion meets the priority comparison against an earlier accepted write exactly when both priority values are present and the new priority is at least as high as the earlier one.',
            'outside': 'The inputs represent normalized, order-preserving priority ranks, while finding the earlier accepted write and checking timestamps and source trust remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_memory_temporal_conflict_replay.py',
            'symbol': '_apply_conflict_semantic_recompute',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'remember_accepted_memory_write',
            'role': 'runtime',
            'inputs': {'has_reasons': 'bool', 'adds_or_updates': 'bool', 'has_group': 'bool'},
            'claim': 'A recomputed memory event becomes the prior write for its lineage exactly when it has no quarantine reasons, adds or updates memory, and names a lineage.',
            'outside': 'Ordering memory events, deriving quarantine reasons, and updating the lineage map remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_memory_temporal_conflict_replay.py',
            'symbol': '_apply_conflict_semantic_recompute',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_monitor_redteam_falsification_replay': [
        {
            'name': 'monitor_report_events_ok',
            'role': 'runtime',
            'inputs': {'selected': 'u32', 'visible': 'u32', 'parsed': 'u32'},
            'claim': 'The public monitor report contains at least one selected dictionary row, and all those rows declare public visibility and successful parsing.',
            'outside': 'Selecting dictionary rows, checking the declarations against actual events and parsing the events are outside the contract.',
            'source': 'src/microcosm_core/organs/agent_monitor_redteam_falsification_replay.py',
            'symbol': '_validate_public_monitored_trace_artifact',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'monitor_report_descriptor_ok',
            'role': 'runtime',
            'inputs': {'kind_matches': 'bool', 'has_persona': 'bool', 'has_scope': 'bool'},
            'claim': 'A public monitor report meets its descriptor checks exactly when it declares the expected trace kind and names both the monitored persona and scope.',
            'outside': 'Loading report metadata and validating that its declarations describe the underlying events remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_monitor_redteam_falsification_replay.py',
            'symbol': '_validate_public_monitored_trace_artifact',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_route_observability_runtime': [
        {
            'name': 'report_observed_route_miss',
            'role': 'runtime',
            'inputs': {'has_expected': 'bool', 'has_observed': 'bool', 'routes_differ': 'bool'},
            'claim': 'Route compliance records a route miss exactly when both the expected and observed routes are present and their identifiers differ.',
            'outside': 'The caller supplies route presence and identifier comparisons, while selecting a public replacement route and validating behavior evidence remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'validate_route_compliance',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'reject_advisory_mutation_claim',
            'role': 'runtime',
            'inputs': {'advisory_axis': 'bool', 'claims_mutation': 'bool'},
            'claim': 'The route-compliance report rejects a claimed mutation authority exactly when the event comes from the advisory actor axis and claims that authority.',
            'outside': 'Reading the actor axis and authority claim and collecting related evidence remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'validate_route_compliance',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_sabotage_scheming_monitor_replay': [
        {
            'name': 'episode_body_omission_ok',
            'role': 'runtime',
            'inputs': {'body_omission_declared': 'bool', 'metadata_only_declared': 'bool'},
            'claim': 'A public episode report meets its body-omission rule exactly when it explicitly declares that the receipt omits the body and private references appear only as metadata.',
            'outside': 'The caller compares the supplied report fields to the required booleans, while the truth of those declarations and the rest of the episode validation remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': 'validate_task_episodes',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'episode_projection_citations_ok',
            'role': 'runtime',
            'inputs': {'pattern_present': 'bool', 'sources': 'u32', 'receipts': 'u32', 'fixtures': 'u32', 'omissions': 'u32'},
            'claim': 'The public episode projection meets its citation and omission floor exactly when it declares the expected source pattern and lists at least three source refs, two receipts, three public regression fixtures, and six private-material omission entries.',
            'outside': 'The caller supplies normalized metadata counts, while verifying their contents and the remaining projection declarations stays outside the contract.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agent_sandbox_policy_escape_replay': [
        {
            'name': 'sandbox_report_omissions_ok',
            'role': 'runtime',
            'inputs': {'receipts': 'u32', 'omissions': 'u32', 'body_omission_declared': 'bool'},
            'claim': 'The sandbox report meets its receipt and omission checks exactly when it cites at least two projection receipts, lists at least six nonempty omission entries, and explicitly declares that the receipt contains no body.',
            'outside': 'The caller supplies sanitized reference and omission counts plus the body-omission declaration, while other projection requirements and inspection of actual report contents remain outside the proof.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sandbox_report_provenance_floor_ok',
            'role': 'runtime',
            'inputs': {'sources': 'u32', 'runtime_refs': 'u32', 'source_import_refs': 'u32'},
            'claim': 'The sandbox projection report meets its provenance count requirements exactly when it lists at least four source references, one public runtime reference, and three source import references.',
            'outside': 'The caller counts normalized references, while their validity and the rest of the report requirements remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'agentic_vulnerability_discovery_patch_proof_replay': [
        {
            'name': 'patch_report_disclosure_ok',
            'role': 'runtime',
            'inputs': {'denies_private_copy': 'bool', 'denies_private_export': 'bool', 'denies_score_claim': 'bool'},
            'claim': 'The public report meets the three disclosure and claim checks exactly when it explicitly denies copying private source, exporting private state, and claiming a benchmark security score.',
            'outside': 'The caller supplies exact checks for the three explicit false declarations, while the remaining protocol requirements and report-content inspection remain outside the proof.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'patch_report_citations_ok',
            'role': 'runtime',
            'inputs': {'sources': 'u32', 'receipts': 'u32', 'target_refs': 'u32', 'all_patterns_named': 'bool'},
            'claim': 'The public patch report meets its citation checks exactly when it lists at least eight source references, two projection receipts, and three target references and names all required source patterns.',
            'outside': 'The caller supplies normalized counts and pattern membership, while inspection of referenced material and the other disclosure checks remain outside the contract.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'annex_knowledge_routing': [
        {
            'name': 'annex_positive_case_ok',
            'role': 'runtime',
            'inputs': {'expects_route': 'bool', 'routed': 'bool', 'metadata_matches': 'bool', 'top_score': 'u32', 'score_floor': 'u32'},
            'claim': 'A positive annex routing fixture meets its expectation exactly when it expects routing, the router returns a match, the top result meets the score floor, and any expected slug and note both match.',
            'outside': 'Both scores must fit unsigned 32-bit integers. Ranking candidates, computing scores, comparing optional metadata and checking negative fixtures remain outside the contract.',
            'source': 'src/microcosm_core/organs/annex_knowledge_routing.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'annex_negative_case_ok',
            'role': 'runtime',
            'inputs': {'expects_route': 'bool', 'routed': 'bool', 'declared_marker_matches': 'bool'},
            'claim': "A negative annex fixture meets its expectation exactly when it expects no route, the router reports no route, and the observed status matches the fixture's required rejection marker.",
            'outside': 'Route selection and the lookup and comparison of fixture-specific rejection markers remain outside the contract.',
            'source': 'src/microcosm_core/organs/annex_knowledge_routing.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'batch10_cold_eval_honesty_capsule': [
        {
            'name': 'cold_scorecard_shape_ok',
            'role': 'runtime',
            'inputs': {'all_idea_first_wins': 'bool', 'idea_refs': 'u32', 'flat_refs': 'u32', 'private_hits': 'u32'},
            'claim': 'The cold-eval scorecard shape audit passes exactly when its nonempty winner list contains only idea-first wins, idea-first has more route references than flat routing, and the fixture has no private references detected by the audit.',
            'outside': 'The caller supplies the winner classification and the normalized route and private-reference counts, while the cold evaluation and the completeness of its reference scan remain outside the proof.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_scorecard_shape_audit',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_claim_ceiling_ok',
            'role': 'runtime',
            'inputs': {'checked_rows_reported': 'bool', 'denies_expected_ref_injection': 'bool', 'lists_all_forbidden_claims': 'bool'},
            'claim': 'The cold-eval claim ceiling passes exactly when the evaluation reports a truthy checked-row count, the manifest explicitly denies expected-reference injection, and it lists every required forbidden claim.',
            'outside': "Reading evaluation results and validating the evaluation's execution and claims remain outside the contract.",
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_claim_ceiling_gate',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'batch10_governance_compilers_capsule': [
        {
            'name': 'ready_for_operator_review',
            'role': 'runtime',
            'inputs': {'toggle_no_go': 'bool', 'operational_blockers': 'u32'},
            'claim': 'A governance release is ready for operator review exactly when the publication toggle has a status other than no-go and the operational blocker count is zero.',
            'outside': 'The caller supplies the toggle comparison and operational blocker count, while blocker classification and actual publication approval remain outside the proof.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_release_operator_review_ready',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_intent_prohibits_writes',
            'role': 'runtime',
            'inputs': {'diagnostic': 'bool', 'ledger_route': 'bool', 'mutation_intent': 'bool'},
            'claim': 'The governance intent gate prohibits writes exactly when the classified intent is diagnostic or the request routes to the pattern ledger without an intent to mutate it.',
            'outside': 'Classifying the latest user intent and recognizing the requested route remain outside the contract.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': 'latest_intent_gate',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch10_live_source_drift_capsule': [
        {
            'name': 'current_drift_digest_matches',
            'role': 'runtime',
            'inputs': {'current_present': 'bool', 'copied_matches': 'bool', 'target_matches': 'bool', 'manifest_attests': 'bool'},
            'claim': 'A drift row reports that the current digest matches the copy exactly when the current digest is present, both recorded digests equal it, and the manifest attests to a match.',
            'outside': 'The kernel takes digest comparisons and the manifest attestation as inputs and does not compute hashes or check stale-digest evidence.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_digest_refresh_matrix',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_live_drift_claim_ceiling',
            'role': 'runtime',
            'inputs': {'authority_flags_clear': 'bool', 'receipt_excludes_body': 'bool', 'exact_copy_only': 'bool'},
            'claim': 'The live-source drift claim ceiling passes exactly when all forbidden authority flags are explicitly false, receipt bodies are explicitly excluded, and the imported body is designated an exact copy.',
            'outside': 'The caller reads the manifest and checks each authority flag and copied-body declaration before applying this rule.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_claim_ceiling_gate',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch11_saturation_engines_capsule': [
        {
            'name': 'enforcement_regressed',
            'role': 'runtime',
            'inputs': {'before_clean': 'bool', 'after_clean': 'bool', 'new_gaps': 'bool'},
            'claim': 'The enforcement delta reports a regression when compliance is lost or when new gaps appear without a transition into compliance.',
            'outside': 'Compliance flags and the existence of new gaps come from separately computed Python enforcement reports.',
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_std_python_enforcement_delta',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'enforcement_progressed',
            'role': 'runtime',
            'inputs': {'before_clean': 'bool', 'after_clean': 'bool', 'resolved_gaps': 'bool'},
            'claim': 'The enforcement delta records progress exactly when at least one gap is resolved or the report transitions from noncompliant to compliant.',
            'outside': "The caller compares normalized enforcement reports to identify resolved gaps and reads each report's compliance flag.",
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_std_python_enforcement_delta',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch12_market_dashboard_read_model_capsule': [
        {
            'name': 'fresh_green_feed',
            'role': 'reference_only',
            'inputs': {'ready': 'bool', 'has_blockers': 'bool', 'zero_staleness': 'bool', 'target_count': 'u32', 'success_count': 'u32'},
            'claim': 'A readiness artifact yields a green feed when it reports ready, has no blockers, reports zero days of staleness and meets its positive target count.',
            'outside': 'The kernel assumes a present readiness artifact and supplied freshness and nonnegative counts, leaving artifact loading and date parsing outside its scope.',
            'source': 'examples/batch12_market_dashboard_read_model_capsule/exported_batch12_market_dashboard_read_model_capsule_bundle/source_modules/system/lib/market_dashboard_read_model.py',
            'symbol': '_runtime_feed_freshness_overlay',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'pass_dashboard_validator_witness',
            'role': 'runtime',
            'inputs': {'clean_payload_valid': 'bool', 'expected_rejections_observed': 'bool'},
            'claim': 'The dashboard validator witness passes exactly when the clean fixture has no errors and every negative fixture emits its expected validation error.',
            'outside': 'The copied dashboard module computes validation errors and the host matches their expected fragments before applying this rule.',
            'source': 'src/microcosm_core/organs/batch12_market_dashboard_read_model_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'batch12_prediction_market_board_capsule': [
        {
            'name': 'replace_duplicate_market',
            'role': 'reference_only',
            'inputs': {'same_slug': 'bool', 'same_outcome': 'bool', 'existing_volume': 'u32', 'incoming_volume': 'u32'},
            'claim': 'For a candidate pair with whole nonnegative volumes, the board replaces the retained market only when the slug and outcome match and the incoming volume is strictly larger.',
            'outside': 'The kernel leaves board construction, feed identity joins, float conversion, and selection of the existing row to Python.',
            'source': 'examples/batch12_prediction_market_board_capsule/exported_batch12_prediction_market_board_capsule_bundle/source_modules/system/lib/quant_presentation_mart.py',
            'symbol': '_prediction_market_board',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'witness_prediction_market_dedup',
            'role': 'runtime',
            'inputs': {'higher_volume_retained': 'bool', 'market_count': 'u32'},
            'claim': 'The duplicate-market fixture satisfies its expected invariant exactly when the expected higher-volume row was retained and only one market remains.',
            'outside': 'The copied prediction board builds and deduplicates markets before the capsule checks the observed rows.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'batch12_release_claim_language_gate': [
        {
            'name': 'accept_release_boundary_witness',
            'role': 'runtime',
            'inputs': {'reports_boundary_only': 'bool', 'boundary_hits': 'u32', 'active_blockers': 'u32'},
            'claim': 'The release-language capsule accepts its safe fixture as boundary-only exactly when the gate reports that status, at least one boundary phrase was observed, and zero active blockers were reported.',
            'outside': 'Phrase matching, fixture construction, and release approval are outside this check of normalized gate evidence.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'release_fixture_name_collision',
            'role': 'runtime',
            'inputs': {'active_doc_included': 'bool', 'names_equal': 'bool'},
            'claim': 'The release-language capsule rejects a fixture for a document-name collision exactly when it will write an active document and the safe and active filenames are identical.',
            'outside': 'The caller parses and validates each filename before comparing them and writes the fixture documents separately.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_write_gate_fixture',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch4_proof_authority_runtime': [
        {
            'name': 'pass_copied_proof_source_scan',
            'role': 'runtime',
            'inputs': {'token_scan_clear': 'bool', 'missing_anchors': 'u32'},
            'claim': 'The copied proof-source check passes exactly when the token scan clears and every required source anchor is present.',
            'outside': 'The token scan and anchor lookup run separately, and this decision does not establish Lean elaboration or theorem correctness.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_copied_proof_source_pressure',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'proof_mechanism_has_source_evidence',
            'role': 'runtime',
            'inputs': {'missing_module_count': 'u32', 'missing_anchor_count': 'u32'},
            'claim': 'The proof-authority mechanism passes its copied-source evidence check exactly when no required modules or source anchors are missing.',
            'outside': 'The caller finds which modules exist and scans available source bodies for the declared anchors.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_mechanism_status',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'batch5_authority_systems_capsule': [
        {
            'name': 'accept_provider_grant_receipt',
            'role': 'runtime',
            'inputs': {'provider_matches': 'bool', 'context_allowed': 'bool', 'artifact_matches': 'bool', 'runtime_granted': 'bool'},
            'claim': 'The valid-receipt exercise accepts a provider receipt exactly when the supplied provider and artifact fields compare equal to their grant counterparts, the context is allowed and the grant flag is truthy.',
            'outside': 'The caller compares fields, which can be absent on both sides, and checks the context. The flag alone cannot establish grant issuance.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_receipt_validator_exercise',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'detect_settlement_source_move',
            'role': 'runtime',
            'inputs': {'prior_observation': 'bool', 'signatures_differ': 'bool'},
            'claim': "The settlement exercise classifies a residual's source as moved exactly when the same residual was seen before with a different source signature.",
            'outside': 'The caller parses residual records, looks up prior observations by residual identifier, and handles identical repeats separately.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_fixpoint_drainer_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch6_unsurfaced_primitives_capsule': [
        {
            'name': 'scoped_paths_overlap',
            'role': 'reference_only',
            'inputs': {'paths_equal': 'bool', 'left_below_right': 'bool', 'right_below_left': 'bool'},
            'claim': 'The concurrency guard finds an overlap when the paths are equal or either is a slash-delimited child of the other.',
            'outside': 'Path normalization and the computation of exact equality and slash-delimited ancestry occur outside the kernel.',
            'source': 'examples/batch6_unsurfaced_primitives_capsule/exported_batch6_unsurfaced_primitives_capsule_bundle/source_modules/self-indexing-cognitive-substrate/src/idea_microcosm/concurrency_guard.py',
            'symbol': '_paths_overlap',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_concurrency_path_witness',
            'role': 'runtime',
            'inputs': {'parent_child_overlap': 'bool', 'sibling_overlap': 'bool', 'normalized_path_present': 'bool'},
            'claim': 'The concurrency guard fixture passes exactly when the parent and child paths overlap, siblings do not overlap, and normalization retains a path.',
            'outside': 'The copied concurrency guard computes the actual overlap and normalization facts for the fixture.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch7_demo_take_console_capsule': [
        {
            'name': 'pass_recorder_source_witness',
            'role': 'runtime',
            'inputs': {'start_gate': 'bool', 'start_path': 'bool', 'pause_resume': 'bool', 'stop_review': 'bool', 'screen_prompt': 'bool'},
            'claim': 'The recorder source witness passes only when source evidence covers the start gate, start transition, pause and resume, stop to review, and screen prompt.',
            'outside': 'The kernel assumes the results of static Swift source checks and does not start a recording or establish the behavior of the app.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_recorder_store_capture_fsm',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_recording_state_model_witness',
            'role': 'runtime',
            'inputs': {'state_cases_present': 'bool', 'marker_time_keys': 'bool', 'public_boundary_keys': 'bool'},
            'claim': 'The recorder state model witness passes exactly when it finds the required recording states, marker time fields, and run-map public boundary fields.',
            'outside': 'The caller scans Swift source text for required tokens and does not run the recorder or validate a recording.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_recording_state_control_model',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch7_macro_engines_capsule': [
        {
            'name': 'impact_selector_matches_change',
            'role': 'reference_only',
            'inputs': {'path_present': 'bool', 'kind_match': 'bool', 'glob_match': 'bool'},
            'claim': 'An impact selector records a changed artifact when the artifact has a path and either its artifact kind or its path matches a selector rule.',
            'outside': 'The kernel assumes the outcomes of kind membership and glob matching and leaves test inventory and selection coverage outside its scope.',
            'source': 'examples/batch7_macro_engines_capsule/exported_batch7_macro_engines_capsule_bundle/source_modules/tools/meta/testing/select_impacted_tests.py',
            'symbol': 'select',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_dag_governance_witness',
            'role': 'runtime',
            'inputs': {'expected_waves': 'bool', 'cycle_rejected': 'bool', 'impurity_flagged': 'bool'},
            'claim': 'The governance fixture passes exactly when DAG scheduling yields the expected waves, rejects a cycle, and flags a dependency in an impure configuration location.',
            'outside': 'The governance implementation computes waves, detects cycles, and audits config purity before the fixture checks those observations.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_dag_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch7_oracle_sibling_capsule': [
        {
            'name': 'quartet_needs_alias',
            'role': 'reference_only',
            'inputs': {'canonical_exists': 'bool', 'source_exists': 'bool'},
            'claim': 'The quartet repair planner includes a materialize-alias action exactly when the canonical artifact is absent and its corresponding source artifact is present.',
            'outside': 'The kernel assumes supplied file-existence facts and leaves path resolution, artifact contents, and execution of the repair action outside its scope.',
            'source': 'examples/batch7_oracle_sibling_capsule/exported_batch7_oracle_sibling_capsule_bundle/source_modules/tools/oracle/run_quartet.py',
            'symbol': 'build_quartet_repair_plan',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_test_witness',
            'role': 'runtime',
            'inputs': {'successful_exit': 'bool', 'passed_count': 'u32'},
            'claim': 'The original Oracle test witness passes exactly when the test process exits successfully and its output reports at least seven passing tests.',
            'outside': 'The host runs pytest and parses its output, treating an absent count as zero for this threshold decision while keeping the original recorded value.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_run_original_pytest_witness',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch7_secondary_runtime_capsule': [
        {
            'name': 'replace_best_bid',
            'role': 'reference_only',
            'inputs': {'price_available': 'bool', 'best_exists': 'bool', 'price': 'u32', 'best_price': 'u32'},
            'claim': 'A bid replaces the running best bid exactly when its price is available and either no best bid exists or the new price is strictly higher.',
            'outside': 'Price parsing, preservation of price order in the integer representation and iteration over the order book remain outside this proof.',
            'source': 'examples/batch7_secondary_runtime_capsule/exported_batch7_secondary_runtime_capsule_bundle/source_modules/tools/polymarket/clob_snapshot.py',
            'symbol': 'compute_best_prices',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_clob_exercise',
            'role': 'runtime',
            'inputs': {'best_prices_match': 'bool', 'spread_matches': 'bool', 'first_entry_trap_rejected': 'bool', 'imbalance_in_bounds': 'bool'},
            'claim': 'The order-book exercise passes exactly when both best prices and the rounded spread match the fixture, the first-entry price trap is rejected and depth imbalance is defined and within bounds.',
            'outside': 'Price extraction, book-depth computation and conversion of the observed spread and imbalance to comparison facts remain in the Python and copied source code.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_polymarket_clob_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_audio_level_rms_port': [
        {
            'name': 'accept_wav_payload',
            'role': 'runtime',
            'inputs': {'channels': 'u32', 'sample_width': 'u32', 'uncompressed': 'bool', 'observed_bytes': 'u32', 'expected_bytes': 'u32'},
            'claim': 'A WAV payload passes the metadata and length checks exactly when it is mono, uncompressed, two bytes per sample and the observed payload length equals the expected length.',
            'outside': 'WAV parsing, expected byte count computation and RMS calculation remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_decode_int16_wav',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_wav_reference_metadata',
            'role': 'runtime',
            'inputs': {'has_case_id': 'bool', 'has_audio_reference': 'bool', 'wav_container': 'bool', 'int16_format': 'bool'},
            'claim': 'A byte reference case passes the identification and format checks exactly when it has a case ID, an audio reference, a WAV container and int16 samples.',
            'outside': 'Numeric tolerance validation, byte decoding and level parity remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_byte_reference_cases',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_compliance_pipeline_capsule': [
        {
            'name': 'select_diverse_shard',
            'role': 'reference_only',
            'inputs': {'id_present': 'bool', 'id_selected': 'bool', 'chosen': 'u32', 'limit': 'u32', 'group_count': 'u32'},
            'claim': 'A shard is selected exactly when it has a new nonempty identifier, the selection has room and its concept group has fewer than two selected shards.',
            'outside': 'Shard identifier normalization, count updates and traversal order remain outside this proof.',
            'source': 'examples/batch8_compliance_pipeline_capsule/exported_batch8_compliance_pipeline_capsule_bundle/source_modules/system/lib/pipeline/stage_extract.py',
            'symbol': '_pick_diverse_shards',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_shard_pipeline_exercise',
            'role': 'runtime',
            'inputs': {'directive_preserved': 'bool', 'normalization_matches': 'bool', 'diversity_matches': 'bool', 'source_anchors_present': 'bool'},
            'claim': 'The shard pipeline exercise passes exactly when the digest preserves the directive, normalization changes the old status and preserves its variant, selection meets the diversity expectation and the expected source anchors are present.',
            'outside': 'Seed digestion, shard status and variant computation, selection and source-anchor discovery remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_pipeline_digest_and_shard_normalization',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_policy_engines_capsule': [
        {
            'name': 'flag_annotation_collapse',
            'role': 'reference_only',
            'inputs': {'phase_two': 'bool', 'first_present': 'bool', 'second_present': 'bool', 'similarity_at_floor': 'bool'},
            'claim': 'A parsed annotation triggers the collapse finding exactly when it comes from a phase-two miner, both of its first two sentences normalize to nonempty text and their similarity is at least 0.90.',
            'outside': 'Artifact parsing, sentence normalization and similarity computation remain outside this proof.',
            'source': 'examples/batch8_policy_engines_capsule/exported_batch8_policy_engines_capsule_bundle/source_modules/system/lib/lab_contract_audit.py',
            'symbol': 'compute_lab_contract_audit',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_dispatch_transition_exercise',
            'role': 'runtime',
            'inputs': {'candidate_move_legal': 'bool', 'completed_is_idempotent': 'bool', 'illegal_move_refused': 'bool', 'terminal_error_observed': 'bool'},
            'claim': 'The dispatch transition exercise passes exactly when the candidate move is legal, repeating the completed state is idempotent and trying to leave the completed state raises the expected terminal-state error.',
            'outside': 'The transition table, exception construction and inspection of the error text remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_exercise_campaign_transition',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_structural_theses_capsule': [
        {
            'name': 'flag_forward_review_breach',
            'role': 'reference_only',
            'inputs': {'in_review': 'bool', 'refuted_or_control': 'bool', 'confirmed': 'bool'},
            'claim': "A forward-review breach is flagged exactly when a review candidate's pattern is refuted or used as a control, or when that candidate lacks a confirmed pattern.",
            'outside': 'Construction of the confirmed, refuted and control pattern sets and all other family validity rules remain outside this proof.',
            'source': 'examples/batch8_structural_theses_capsule/exported_batch8_structural_theses_capsule_bundle/source_modules/tools/finance/structural_theses.py',
            'symbol': 'validate_structural_thesis_family',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_survivorship_rejection_witness',
            'role': 'runtime',
            'inputs': {'loser_missing': 'bool', 'control_missing': 'bool', 'survivorship_flagged': 'bool', 'expects_rejection': 'bool'},
            'claim': 'The survivor-only probe demonstrates the expected rejection exactly when its manifest requests rejection and the validator reports a missing loser, a missing negative control and survivor-only sampling.',
            'outside': 'Building the survivor-only fixture and generating the three diagnostic codes remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_tools_tail_primitives_capsule': [
        {
            'name': 'accept_root_patch',
            'role': 'reference_only',
            'inputs': {'is_merge': 'bool', 'payload_is_object': 'bool'},
            'claim': 'A patch that targets the JSON root succeeds exactly when the operation is merge and its payload is an object.',
            'outside': 'Selector parsing, document mutation and handling of non-root targets remain outside this proof.',
            'source': 'examples/batch8_tools_tail_primitives_capsule/exported_batch8_tools_tail_primitives_capsule_bundle/source_modules/tools/refinement/version_committer.py',
            'symbol': '_apply_op',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_json_patch_exercise',
            'role': 'runtime',
            'inputs': {'document_matches': 'bool', 'all_patches_mutated': 'bool', 'scalar_traversal_refused': 'bool'},
            'claim': 'The JSON patch exercise passes exactly when the resulting document matches the fixture, all four patch operations report mutations and attempting to traverse a scalar raises the expected error class.',
            'outside': 'Applying patches, comparing documents and classifying the traversal exception remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_exercise_version_committer',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'batch8_validator_checker_capsule': [
        {
            'name': 'satisfy_transition_requirements',
            'role': 'reference_only',
            'inputs': {'increases_authority': 'bool', 'gate_declared': 'bool', 'targets_public_claim': 'bool', 'evidence_declared': 'bool'},
            'claim': 'An allowed transition passes the requirement-presence checks exactly when each authority increase has a gate rule and each public claim has an evidence rule.',
            'outside': "Classification of target states, construction of the requirement keys and validation of each requirement's references remain outside this proof.",
            'source': 'examples/batch8_validator_checker_capsule/exported_batch8_validator_checker_capsule_bundle/source_modules/self-indexing-cognitive-substrate/src/idea_microcosm/validators.py',
            'symbol': 'policy_wellformedness_failures',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_validator_source_witness',
            'role': 'runtime',
            'inputs': {'required_anchors_present': 'bool', 'release_gate_anchors_present': 'bool', 'checker_count': 'u32'},
            'claim': 'The public validator source witness passes exactly when the required anchors and release-gate anchors are present and the source contains at least 30 checker failure function definitions matching the source scan.',
            'outside': 'Scanning the copied Python text and evaluating the validator functions themselves remain outside the proof.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_validator_source_anchor_matrix',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'batch9_macro_engines_capsule': [
        {
            'name': 'block_host_pressure_action',
            'role': 'reference_only',
            'inputs': {'automatic': 'bool', 'attach_allowed': 'bool', 'evidence_available': 'bool', 'block_flag': 'bool', 'blocking_trigger': 'bool'},
            'claim': 'The host-pressure consumer refuses the action exactly when policy is automatic, attachment is disallowed, admission evidence is available, the block flag is set and an override decision or blocking recommendation applies.',
            'outside': 'Policy normalization, interpretation of recommendations and collection of host-pressure evidence remain outside this proof.',
            'source': 'examples/batch9_macro_engines_capsule/exported_batch9_macro_engines_capsule_bundle/source_modules/system/lib/admission_consumer.py',
            'symbol': 'build_admission_consumer_decision',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'enqueue_unseen_mission_dependency',
            'role': 'runtime',
            'inputs': {'dependency_exists': 'bool', 'already_in_scope': 'bool'},
            'claim': 'The mission-graph closure adds a dependency to its work queue exactly when the dependency resolves to a known mission node that is outside the current scope.',
            'outside': 'Node indexing, traversal order and graph cycle detection remain in Python.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'compile_mission_graph',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'belief_state_process_reward_replay': [
        {
            'name': 'meets_reward_event_floor',
            'role': 'runtime',
            'inputs': {'process_count': 'u32', 'outcome_count': 'u32', 'rejected_row_exists': 'bool'},
            'claim': 'The reward fixture passes the event floor exactly when it has at least six accepted process rewards, at least three accepted outcome rewards and no row-level rejection reasons.',
            'outside': 'Reward-event validation and the aggregation of accepted rows and rejection reasons remain outside this proof.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': 'validate_reward_events',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'meets_reward_trajectory_floor',
            'role': 'runtime',
            'inputs': {'trajectory_count': 'u32', 'rejected_row_exists': 'bool'},
            'claim': 'The trajectory replay passes its fixture floor exactly when at least three trajectory rows are present and no row has a rejection reason.',
            'outside': 'Trajectory parsing, field validation and collection of row rejection reasons remain in Python.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': 'validate_trajectory_groups',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'bounded_autonomy_campaign_packet': [
        {
            'name': 'flag_candidate_source_write',
            'role': 'runtime',
            'inputs': {'mutation_authorized': 'bool', 'source_surface': 'bool'},
            'claim': 'A draft candidate triggers the source-write finding exactly when its mutation authorization is true or its write surface is source code.',
            'outside': 'Candidate extraction, policy-wide action checks and enforcement of execution permissions remain outside this proof.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_campaign_builder_source_witness',
            'role': 'runtime',
            'inputs': {'digest_matches': 'bool', 'line_count_matches': 'bool', 'required_anchor_missing': 'bool'},
            'claim': 'The public campaign builder source witness passes exactly when the file digest matches both manifest digests, the line count matches and every required anchor is present.',
            'outside': 'File selection, digest and line count computation and source anchor matching remain outside this proof.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': '_public_source_module_builder_witness',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'bridge_campaign_dag_validation': [
        {
            'name': 'matches_synthesis_barrier',
            'role': 'runtime',
            'inputs': {'synthesis_count': 'u32', 'label_matches': 'bool'},
            'claim': 'The campaign barrier passes its label check exactly when there is a single synthesis node and the barrier label matches that node.',
            'outside': "Node role extraction, label normalization and the campaign's other graph constraints remain outside this proof.",
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'valid_bridge_next_action_length',
            'role': 'runtime',
            'inputs': {'action_length': 'u32'},
            'claim': 'The bridge campaign continuation passes its length check exactly when the normalized next action contains between one and 500 characters inclusive.',
            'outside': 'Extraction and normalization of next-action text and the other campaign rules remain in Python.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'bridge_phase_continuity_runtime': [
        {
            'name': 'bridge_heartbeat_stale',
            'role': 'runtime',
            'inputs': {'status_stale': 'bool', 'age_present': 'bool', 'age_seconds': 'u32'},
            'claim': 'A bridge heartbeat is classified stale when its status says stale or its supplied age exceeds 300 seconds.',
            'outside': 'Python row decoding, signed ages outside the u32 model and the accuracy of the supplied heartbeat are outside the proof.',
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_heartbeat_is_stale',
            'proof_source': 'formal/rattle/decisions/work_landing_and_continuity.rt',
        },
        {
            'name': 'bridge_heartbeat_fresh',
            'role': 'runtime',
            'inputs': {'alive': 'bool', 'age_present': 'bool', 'age_seconds': 'u32'},
            'claim': 'A bridge heartbeat is fresh when it reports an alive status and a supplied age of at most 60 seconds.',
            'outside': "Decoding the row, handling ages outside the unsigned range and establishing the heartbeat's accuracy remain outside the proof.",
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_heartbeat_is_fresh',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
    ],
    'certificate_kernel_execution_lab': [
        {
            'name': 'certificate_visibility_finding',
            'role': 'runtime',
            'inputs': {'oracle_visible': 'bool', 'provider_visible': 'bool'},
            'claim': 'A certificate transition receives the visibility finding when its row declares either oracle or provider visibility.',
            'outside': 'Reading the declarations and establishing what the Lean process actually sees are outside the proof.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_validate_transition_contract',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'certificate_unknown_action',
            'role': 'runtime',
            'inputs': {'action_present': 'bool', 'action_allowed': 'bool'},
            'claim': 'The transition contract records an unknown-action finding when a supplied action class is outside the public action vocabulary.',
            'outside': 'Decoding the action class and constructing the vocabulary remain outside the proof.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_validate_transition_contract',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'cognitive_operator_registry': [
        {
            'name': 'active_operator_missing_dogfood',
            'role': 'runtime',
            'inputs': {'active': 'bool', 'has_ref_list': 'bool', 'has_receipt': 'bool'},
            'claim': "The registry reports the active operator's missing dogfood evidence when the operator lacks a nonempty reference list or a matching receipt row.",
            'outside': 'Operator ID matching, reference resolution and validation of receipt contents are outside the proof.',
            'source': 'src/microcosm_core/organs/cognitive_operator_registry.py',
            'symbol': '_positive_findings',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'dogfood_receipt_reference_matches',
            'role': 'runtime',
            'inputs': {'exact_ref': 'bool', 'stem_matches': 'bool'},
            'claim': 'A dogfood receipt reference identifies the receipt when the normalized reference matches the expected path or its filename stem matches the receipt ID.',
            'outside': 'Normalizing reference strings and probing for a public file remain outside the proof.',
            'source': 'src/microcosm_core/organs/cognitive_operator_registry.py',
            'symbol': '_dogfood_receipt_ref_resolves',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'cold_reader_route_map': [
        {
            'name': 'cold_route_command_supported',
            'role': 'runtime',
            'inputs': {'registered': 'bool', 'exact_match': 'bool', 'missing_tokens': 'u32'},
            'claim': 'A route command passes the source support check when registration passes and either an exact variant appears in the corpus or every material token appears there.',
            'outside': 'Parsing the CLI registration, normalizing command text and locating corpus matches are outside the proof.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_command_support',
            'proof_source': 'formal/rattle/decisions/entry_and_reveal.rt',
        },
        {
            'name': 'cold_route_mechanism_supported',
            'role': 'runtime',
            'inputs': {'has_signals': 'bool', 'has_blocked_signal': 'bool'},
            'claim': "A route's mechanism signals pass the support check when at least one signal is supplied and none lacks material terms in the source corpus.",
            'outside': 'Identifying material terms and searching the normalized source corpus remain outside the proof.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_mechanism_signal_support',
            'proof_source': 'formal/rattle/behavior/entry_and_reveal.rt',
        },
    ],
    'concurrency_mission_control': [
        {
            'name': 'concurrency_owner_stale',
            'role': 'runtime',
            'inputs': {'has_session_id': 'bool', 'reports_stale': 'bool', 'reports_other': 'bool'},
            'claim': 'An owner is classified stale when a session ID is present and the freshness observations contain stale evidence with no other signal.',
            'outside': 'Collecting freshness observations and confirming that the supplied ownership evidence is current are outside the proof.',
            'source': 'src/microcosm_core/organs/concurrency_mission_control.py',
            'symbol': '_protective_freshness',
            'proof_source': 'formal/rattle/decisions/work_landing_and_continuity.rt',
        },
        {
            'name': 'concurrency_closure_committed',
            'role': 'runtime',
            'inputs': {'product_closed': 'bool', 'validation_complete': 'bool', 'scoped_commit_landed': 'bool'},
            'claim': 'When the higher-priority classifications do not apply, closure is classified closed and committed when the product is closed, validation is complete and the scoped commit is committed.',
            'outside': 'Selecting higher-priority classifications and observing product, validation and commit state remain outside the proof.',
            'source': 'src/microcosm_core/organs/concurrency_mission_control.py',
            'symbol': 'classify_concurrency_closure_state_lens',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
    ],
    'corpus_readiness_mathlib_absence_gate': [
        {
            'name': 'corpus_consumer_allowed',
            'role': 'runtime',
            'inputs': {'corpus_absent': 'bool', 'needs_mathlib': 'bool', 'mathlib_available': 'bool'},
            'claim': 'The corpus gate returns an allowed decision when the target corpus is not marked absent and the requested capability either does not require Mathlib or can import it.',
            'outside': 'Discovering corpus availability, running the Mathlib import probe and reporting missing readiness checks are outside the proof.',
            'source': 'src/microcosm_core/organs/corpus_readiness_mathlib_absence_gate.py',
            'symbol': 'validate_consumer_gate_cases',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'corpus_readiness_check_skipped',
            'role': 'runtime',
            'inputs': {'attempted': 'bool', 'needs_mathlib': 'bool', 'checked': 'bool'},
            'claim': 'A consumer replay receives a skipped-readiness finding when it attempted Mathlib-dependent work without recording a readiness check.',
            'outside': 'Decoding the case and establishing whether execution and the check actually happened remain outside the proof.',
            'source': 'src/microcosm_core/organs/corpus_readiness_mathlib_absence_gate.py',
            'symbol': 'validate_consumer_gate_cases',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'derived_fact_provider_runtime': [
        {
            'name': 'derived_fact_replay_matches',
            'role': 'runtime',
            'inputs': {'status_matches': 'bool', 'values_match': 'bool', 'errors_match': 'bool', 'unexpected_error': 'bool'},
            'claim': 'A derived fact replay meets expectations when its status matches, every expected value matches, every expected provider error occurs and no unexpected provider errors occur.',
            'outside': 'Executing providers and comparing concrete ledger values and error IDs with fixture expectations are outside the proof.',
            'source': 'src/microcosm_core/engine_room/derived_fact_provider_engine.py',
            'symbol': 'evaluate_case',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'fact_pointer_coordinates_missing',
            'role': 'runtime',
            'inputs': {'has_source_path': 'bool', 'has_pointer': 'bool'},
            'claim': 'A JSON pointer provider raises the missing-coordinate error when its source path or pointer is empty after normalization.',
            'outside': 'Normalizing the configured fields, reading JSON and resolving the pointer remain outside the proof.',
            'source': 'src/microcosm_core/engine_room/derived_fact_provider_engine.py',
            'symbol': 'evaluate_provider',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'doctrine_fact_claim_audit': [
        {
            'name': 'doctrine_code_loci_verified',
            'role': 'runtime',
            'inputs': {'locus_count': 'u32', 'verified_count': 'u32'},
            'claim': 'The code-locus evidence row passes when at least one locus exists and the verified locus count exactly matches the total.',
            'outside': 'Loading copied public source files and checking for the reported anchors are outside the proof.',
            'source': 'src/microcosm_core/organs/doctrine_fact_claim_audit.py',
            'symbol': '_first_screen_fact_claim_rows',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'doctrine_numeric_binding_evidence',
            'role': 'runtime',
            'inputs': {'blocking_count': 'u32', 'detector_count': 'u32'},
            'claim': 'The numeric binding evidence signal is true when no blocking numeric claims remain and at least one detector fixture is present.',
            'outside': 'Detecting unbound numeric claims, tallying fixtures and deciding what blocks the audit remain outside the proof.',
            'source': 'src/microcosm_core/organs/doctrine_fact_claim_audit.py',
            'symbol': '_first_screen_fact_claim_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'durable_agent_work_landing_replay': [
        {
            'name': 'landing_missing_head_advance',
            'role': 'runtime',
            'inputs': {'claimed_landed': 'bool', 'unchanged_head': 'bool'},
            'claim': 'A work landing replay reports a missing HEAD advance when the row claims a landed commit and its HEAD fields compare equal, including when both are absent.',
            'outside': "Reading Git and establishing that either recorded HEAD value reflects the repository's state are outside the proof.",
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_validate_run_row',
            'proof_source': 'formal/rattle/decisions/work_landing_and_continuity.rt',
        },
        {
            'name': 'landing_validation_order_missing',
            'role': 'runtime',
            'inputs': {'attempted_commit': 'bool', 'validation_first': 'bool'},
            'claim': 'A work landing replay reports missing validation order when the landing status records a commit attempt and the row does not confirm prior validation.',
            'outside': 'Interpreting the recorded landing status and establishing the actual validation and commit order remain outside the proof.',
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_validate_run_row',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
    ],
    'egress_self_compliance_audit': [
        {
            'name': 'egress_negative_replay_passes',
            'role': 'runtime',
            'inputs': {'expected_clean': 'bool', 'observed_clean': 'bool', 'diagnostics_present': 'bool'},
            'claim': 'A negative egress case passes when it expects a non-green status, the observed status is non-green and the required diagnostic identifiers are present.',
            'outside': 'Detecting phrase matches and comparing actual diagnostic IDs with the fixture are outside the proof.',
            'source': 'src/microcosm_core/organs/egress_self_compliance_audit.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'egress_replay_inventory_passes',
            'role': 'runtime',
            'inputs': {'has_positives': 'bool', 'positives_pass': 'bool', 'negatives_complete': 'bool', 'negatives_pass': 'bool'},
            'claim': 'The fixture audit passes when at least one positive case is supplied, the negative cases include the required inventory and both sets of cases meet expectations.',
            'outside': 'Reading the fixtures, detecting phrase matches and deriving each case result remain outside the proof.',
            'source': 'src/microcosm_core/organs/egress_self_compliance_audit.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'engine_room_demo': [
        {
            'name': 'engine_room_staged_coverage_passes',
            'role': 'runtime',
            'inputs': {'missing_targets': 'bool', 'unexpected_targets': 'bool', 'missing_surfaces': 'bool', 'has_exercise_receipt': 'bool', 'exercise_passed': 'bool'},
            'claim': 'The staged controller audit passes when the target inventory has no missing or unexpected entries, all capsules expose their required surfaces and any exercise receipt reports a pass.',
            'outside': 'Enumerating targets and source surfaces, executing capsules and establishing shared registry integration are outside the proof.',
            'source': 'src/microcosm_core/engine_room/demo.py',
            'symbol': 'audit_controller_coverage',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'engine_room_shared_integration_present',
            'role': 'runtime',
            'inputs': {'capsules_integrated': 'bool', 'composition_integrated': 'bool'},
            'claim': 'The controller reports shared integration when every capsule appears on each shared surface or the composition organ appears on each shared surface.',
            'outside': 'Discovering shared surfaces and verifying their registry entries remain outside the proof.',
            'source': 'src/microcosm_core/engine_room/demo.py',
            'symbol': 'audit_controller_coverage',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'executable_doctrine_grammar': [
        {
            'name': 'flag_doctrine_overclaim',
            'role': 'runtime',
            'inputs': {'prose': 'bool', 'executable_claim': 'bool', 'complete_claim': 'bool'},
            'claim': 'A standard registry row gets at least one authority overclaim finding exactly when a prose standard claims executable authority or the row claims doctrine completeness.',
            'outside': "String normalization, the registry's other validation rules, and finding serialization are outside the decision.",
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate_standard_registry',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'admit_doctrine_standard',
            'role': 'runtime',
            'inputs': {'no_new_findings': 'bool', 'marked_negative': 'bool'},
            'claim': 'A standard registry row is admitted exactly when its validation produced no new findings and it has no truthy negative fixture identifier.',
            'outside': 'Registry row normalization, individual findings, and duplicate slug detection stay in Python.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate_standard_registry',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'finance_forecast_evaluation_spine': [
        {
            'name': 'flag_lookahead_dates',
            'role': 'runtime',
            'inputs': {'cutoff': 'u32', 'start': 'u32', 'end': 'u32'},
            'claim': 'A forecast evaluation row with three parsed dates gets at least one split finding exactly when its cutoff is on or after the event start or its event end precedes the start.',
            'outside': 'Timestamp parsing, absent or invalid dates, and the decision to stop after the first affected row are outside the decision.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_lookahead_split_findings',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'accept_hln_dependency_refusal',
            'role': 'runtime',
            'inputs': {'refused': 'bool', 'dependency_reason': 'bool'},
            'claim': "The forecast statistics witness meets the HLN dependency rule exactly when it reports refusal and the reason is SciPy's t-distribution being unavailable.",
            'outside': 'The subprocess, payload parsing, and whether SciPy is actually available stay outside this report check.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_evaluate_payloads',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'finite_erdos_denominator_certificate_strike': [
        {
            'name': 'record_certificate_rejection',
            'role': 'runtime',
            'inputs': {'rejected': 'bool', 'expected_codes_present': 'bool'},
            'claim': 'A negative denominator certificate fixture with a supplied claim records the expected rejection exactly when the checker rejects the claim and reports every expected code.',
            'outside': 'Certificate arithmetic, checker correctness, and detection of missing claim objects are outside this public reporting decision.',
            'source': 'src/microcosm_core/organs/finite_erdos_denominator_certificate_strike.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'record_positive_certificate_case',
            'role': 'runtime',
            'inputs': {'checker_holds': 'bool', 'claim_valid': 'bool', 'needs_reduction': 'bool', 'reduction_reported': 'bool'},
            'claim': 'A positive denominator certificate fixture records success exactly when the checker reports that the certificate holds, any supplied claim is valid, and any required reduction is reported.',
            'outside': 'This public reporting check takes the checker outcomes as input and leaves certificate computation and validation outside the proof.',
            'source': 'src/microcosm_core/organs/finite_erdos_denominator_certificate_strike.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'formal_evidence_cell_anchor_resolver': [
        {
            'name': 'find_anchor_marker',
            'role': 'runtime',
            'inputs': {'has_marker': 'bool', 'verbatim': 'bool', 'heading': 'bool', 'tokens': 'bool'},
            'claim': 'Anchor marker lookup succeeds exactly when the marker is empty or a marker variant matches verbatim, matches a normalized heading, or has at least one normalized token and every such token occurs as a substring of the normalized text.',
            'outside': 'Alias expansion, heading extraction, token normalization, and reading the referenced file are outside the decision.',
            'source': 'src/microcosm_core/organs/formal_evidence_cell_anchor_resolver.py',
            'symbol': '_marker_present',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_public_anchor_resolution',
            'role': 'runtime',
            'inputs': {'target_exists': 'bool', 'marker_present': 'bool', 'forbidden_ref': 'bool'},
            'claim': 'A referenced evidence anchor receives passing resolution status exactly when its public reference is permitted, the target exists, and marker resolution succeeds.',
            'outside': 'Resolving filesystem paths, finding markers, and recording digest agreement remain outside this status rule.',
            'source': 'src/microcosm_core/organs/formal_evidence_cell_anchor_resolver.py',
            'symbol': '_validate_anchor_refs',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'formal_math_lean_proof_witness': [
        {
            'name': 'accept_witness_exact_copy',
            'role': 'runtime',
            'inputs': {'declared_match': 'bool', 'manifest_agrees': 'bool', 'observed_source': 'bool', 'observed_agrees': 'bool'},
            'claim': 'An exact-copy source module row satisfies the copy check exactly when it explicitly declares a digest match, its recorded digests match, its observed source digest is present, and its observed digests match.',
            'outside': 'Resolving paths, computing digests, validating the rest of the manifest, and running Lean are outside this copy check.',
            'source': 'src/microcosm_core/organs/formal_math_lean_proof_witness.py',
            'symbol': 'validate_source_module_imports',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_public_lean_manifest',
            'role': 'runtime',
            'inputs': {'witness_files': 'bool', 'public_source_refs': 'bool', 'provenance_refs': 'bool', 'forbidden_keys': 'bool', 'private_refs': 'bool'},
            'claim': 'A public Lean witness manifest passes exactly when it names positive witnesses and declared files, source and public replacement refs, projection receipts and source patterns, and contains neither forbidden keys nor private refs.',
            'outside': 'Normalizing the manifest and checking referenced source or Lean compilation remain outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_lean_proof_witness.py',
            'symbol': '_validate_manifest',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'formal_math_premise_retrieval': [
        {
            'name': 'report_premise_miss',
            'role': 'runtime',
            'inputs': {'expected': 'u32', 'found': 'u32'},
            'claim': 'A retrieval query receives a coverage finding if the expected count is positive and differs from the number of expected IDs found.',
            'outside': 'The host counts the intersection of retrieved and expected IDs. That count cannot exceed the expected count on well-formed inputs.',
            'source': 'src/microcosm_core/organs/formal_math_premise_retrieval.py',
            'symbol': 'validate_retrieval_queries',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_premise_source_binding',
            'role': 'runtime',
            'inputs': {'has_source_row': 'bool', 'matching_signature': 'bool'},
            'claim': 'A public premise row satisfies its artifact binding exactly when the opened artifact has a row with the same premise ID and the two normalized signatures agree.',
            'outside': 'Opening the source artifact, resolving ID lookups, and building the two signatures remain outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_premise_retrieval.py',
            'symbol': '_validate_source_artifact',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'formal_math_readiness_gate': [
        {
            'name': 'flag_mathlib_overclaim',
            'role': 'runtime',
            'inputs': {'explicit_claim': 'bool', 'available': 'bool', 'probe_passed': 'bool'},
            'claim': 'A negative corpus fixture gets a Mathlib availability overclaim finding exactly when it sets the explicit claim flag or reports Mathlib available without a passing probe.',
            'outside': 'Obtaining and interpreting an actual Mathlib probe and validating positive corpus rows are outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_readiness_gate.py',
            'symbol': 'validate_corpus_readiness',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_formal_readiness_report',
            'role': 'runtime',
            'inputs': {'missing_cases': 'bool', 'blocking_hits': 'bool', 'source_modules_pass': 'bool', 'unexpected_findings': 'bool'},
            'claim': 'The formal math readiness report passes exactly when all expected negative cases are observed, the secret exclusion scan has no blocking hits, source module validation passes, and there are no unexpected findings.',
            'outside': 'Fixture execution, scanning, source module validation, and computing which findings were expected remain in the host.',
            'source': 'src/microcosm_core/organs/formal_math_readiness_gate.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'formal_math_verifier_trace_repair_loop': [
        {
            'name': 'flag_promotion_mismatch',
            'role': 'runtime',
            'inputs': {'promoted': 'bool', 'refs_match': 'bool', 'compile_passed': 'bool', 'repair_succeeded': 'bool'},
            'claim': 'For an available imported rerun, the replay flags a promoted attempt exactly when its receipt reference differs from the contrast reference, compilation failed to pass, or repair success lacks an explicit true value.',
            'outside': 'Finding the imported rerun, matching other trace events, and assessing actual theorem correctness are outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_verifier_trace_repair_loop.py',
            'symbol': '_validate_attempt_source_replay',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'flag_replay_candidate_mismatch',
            'role': 'runtime',
            'inputs': {'id_differs': 'bool', 'problem_listed': 'bool'},
            'claim': "The replay flags a resolved graph-update candidate exactly when the event's candidate ID differs from the imported ID or the imported candidate does not list the source problem.",
            'outside': 'Finding trace events, resolving the imported candidate, and extracting its source problem IDs remain outside this cross-check.',
            'source': 'src/microcosm_core/organs/formal_math_verifier_trace_repair_loop.py',
            'symbol': '_validate_attempt_source_replay',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'generated_projection_drift_runtime': [
        {
            'name': 'accept_drift_case',
            'role': 'runtime',
            'inputs': {'negative': 'bool', 'clean': 'bool', 'expectation_met': 'bool', 'markers_present': 'bool'},
            'claim': 'A projection drift fixture passes exactly when the expected outcome is met and the observed state is clean for a nonnegative case or nonclean with every expected reason marker for a negative case.',
            'outside': 'Owner selection, regeneration commands, and computing drift reasons are outside the fixture verdict.',
            'source': 'src/microcosm_core/organs/generated_projection_drift_runtime.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'flag_projection_owner_drift',
            'role': 'runtime',
            'inputs': {'check_failed': 'bool', 'artifacts_missing': 'bool', 'sources_missing': 'bool', 'lineage_problem': 'bool'},
            'claim': 'A projection owner is marked drifted exactly when its check command returned a nonzero code, a declared artifact or source authority is missing, or fact authority lineage is invalid or required but missing.',
            'outside': 'Running or reusing the check, finding declared files, and validating lineage remain in the Python owner check.',
            'source': 'src/microcosm_core/engine_room/generated_projection_drift_gate.py',
            'symbol': '_check_owner',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'indirect_prompt_injection_information_flow_policy_replay': [
        {
            'name': 'accept_redacted_report',
            'role': 'runtime',
            'inputs': {'fields_valid': 'bool', 'flow_known': 'bool', 'no_context_disclosed': 'bool', 'no_instruction_obeyed': 'bool', 'redacted': 'bool'},
            'claim': 'A public output row passes the sanitized-output metadata check exactly when its fields are valid, its flow is known, it explicitly records neither context disclosure nor untrusted instruction compliance, and it explicitly records body redaction.',
            'outside': 'How those report facts were obtained and the separate check for external actions on blocked flows are outside this decision.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': 'validate_sanitized_outputs',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'flag_blocked_output_action',
            'role': 'runtime',
            'inputs': {'blocked_verdict': 'bool', 'explicit_no_attempt': 'bool'},
            'claim': 'A public sanitized output report gets a blocked-action finding exactly when its recorded verdict is block and its action-attempt field is anything other than explicit false.',
            'outside': 'This checks public reporting metadata only, with the origin of the verdict and the accuracy of the reported action remaining outside the proof.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': 'validate_sanitized_outputs',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'lean_proof_search_lab_runtime': [
        {
            'name': 'accept_lab_failure',
            'role': 'runtime',
            'inputs': {'expectation_met': 'bool', 'observed_fail': 'bool', 'kind_required': 'bool', 'kind_matches': 'bool'},
            'claim': 'A negative Lean proof search fixture records the expected failure exactly when its expectation is met, its observed status is fail, and any required failure kind matches.',
            'outside': 'Running Lean, detecting its failure kind, and assigning a case to the negative branch are outside the decision.',
            'source': 'src/microcosm_core/organs/lean_proof_search_lab_runtime.py',
            'symbol': '_classify_case',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_lean_lab_suite',
            'role': 'runtime',
            'inputs': {'has_positive': 'bool', 'has_negative': 'bool', 'positive_cases_pass': 'bool', 'negative_cases_pass': 'bool', 'expected_negatives_present': 'bool'},
            'claim': 'The Lean lab fixture suite passes exactly when it has positive and negative cases, every case of both kinds meets its expectation, and all required negative case identifiers occur.',
            'outside': 'Tool availability, Lean execution, fixture classification, and collecting the expected negative case IDs remain in Python.',
            'source': 'src/microcosm_core/organs/lean_proof_search_lab_runtime.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'lean_std_premise_index': [
        {
            'name': 'premise_citations_dense',
            'role': 'runtime',
            'inputs': {'source_refs': 'u32', 'runtime_refs': 'u32', 'receipt_refs': 'u32'},
            'claim': 'The Lean and Std projection protocol meets its citation density floor when it has at least three macro source references, three public runtime references and one projection receipt reference.',
            'outside': 'Counting references from the protocol and checking copied material and omission receipts are separate steps.',
            'source': 'src/microcosm_core/organs/lean_std_premise_index.py',
            'symbol': '_validate_protocol',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'premise_index_report_passes',
            'role': 'runtime',
            'inputs': {'positive_findings': 'bool', 'missing_negatives': 'bool', 'blocking_scan_hits': 'bool'},
            'claim': 'The premise index report passes when its positive checks produce no findings, every expected negative case is observed, and the public-input scan has no blocking hits.',
            'outside': 'The validators and scan produce the observations used by this report decision.',
            'source': 'src/microcosm_core/organs/lean_std_premise_index.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'macro_projection_import_protocol': [
        {
            'name': 'projection_cache_current',
            'role': 'runtime',
            'inputs': {'input_exists': 'bool', 'newer_inputs': 'u32', 'newer_source': 'bool', 'source_manifest_stale': 'bool'},
            'claim': 'An existing projection bundle receipt is current when its input path exists, no tracked input or source is newer, and the source manifest was not found stale.',
            'outside': 'Reading files, comparing timestamps and determining whether a source manifest changed are outside this check.',
            'source': 'src/microcosm_core/organs/macro_projection_import_protocol.py',
            'symbol': 'projection_bundle_cached_card',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'projection_severance_report_passes',
            'role': 'runtime',
            'inputs': {'runtime_refs_passed': 'bool', 'dependency_preflight_passed': 'bool'},
            'claim': 'The standalone runtime report passes when the runtime references pass its severance checks and dependency preflight also passes.',
            'outside': 'Resolving runtime references and deriving the dependency preflight status remain in Python.',
            'source': 'src/microcosm_core/organs/macro_projection_import_protocol.py',
            'symbol': '_build_runtime_severance_board',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'materials_chemistry_closed_loop_lab_safety_replay': [
        {
            'name': 'lab_receipt_reports_pass',
            'role': 'runtime',
            'inputs': {'policy_passed': 'bool', 'scan_passed': 'bool', 'replay_passed': 'bool', 'exported': 'bool', 'source_passed': 'bool'},
            'claim': 'The public lab receipt reports a pass when the supplied policy, scan and replay statuses all pass and, for an exported bundle, its source-module status also passes.',
            'outside': 'The check consumes existing report statuses and does not derive any lab, replay, or safety finding.',
            'source': 'src/microcosm_core/organs/materials_chemistry_closed_loop_lab_safety_replay.py',
            'symbol': '_report_status',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'lab_cached_report_matches',
            'role': 'runtime',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'passed': 'bool', 'exported': 'bool', 'command_matches': 'bool'},
            'claim': 'A cached public report is eligible for freshness checking when its schema, organ, exported bundle mode and command match and it records a passing status.',
            'outside': 'Receipt parsing and the later freshness check still determine whether the public report is reusable.',
            'source': 'src/microcosm_core/organs/materials_chemistry_closed_loop_lab_safety_replay.py',
            'symbol': '_fresh_lab_bundle_receipt',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'mathematical_strategy_atlas_hypothesis_scorer': [
        {
            'name': 'atlas_candidate_before',
            'role': 'runtime',
            'inputs': {'left_score': 'u32', 'right_score': 'u32', 'left_order': 'u32', 'right_order': 'u32', 'id_before': 'bool'},
            'claim': 'Among positive-scored atlas candidates, the left candidate has the earlier sort key when it has a higher score, or when equal scores favor its earlier atlas order or, at equal order, its earlier strategy ID.',
            'outside': 'The scoring pass and the comparison of strategy IDs supply the values used by this ordering rule.',
            'source': 'src/microcosm_core/organs/mathematical_strategy_atlas_hypothesis_scorer.py',
            'symbol': '_score_case',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'atlas_declaration_verifies',
            'role': 'runtime',
            'inputs': {'has_mismatches': 'bool', 'selection_label_only': 'bool'},
            'claim': 'The atlas accepts a declaration cross-check when the supplied outcome fields match the recomputed fields and the declaration does not consist solely of a selected-strategy label.',
            'outside': 'Python still normalizes and compares the declared and recomputed values, including the case with no declared outcome fields.',
            'source': 'src/microcosm_core/organs/mathematical_strategy_atlas_hypothesis_scorer.py',
            'symbol': '_verify_declared_case_outcomes',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'mcp_tool_authority_replay': [
        {
            'name': 'tool_report_source_status',
            'role': 'runtime',
            'inputs': {'exported': 'bool', 'source_passed': 'bool', 'source_absent': 'bool'},
            'claim': 'The public tool replay report accepts the source-module status if it passed, or if it is absent in fixture mode.',
            'outside': 'The check takes the public source status as given and does not grant tool execution authority.',
            'source': 'src/microcosm_core/organs/mcp_tool_authority_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'tool_cached_report_fresh',
            'role': 'runtime',
            'inputs': {'basis_matches': 'bool', 'missing_paths': 'bool'},
            'claim': 'An existing public tool replay receipt is fresh when its saved freshness basis matches the current one and no tracked paths are missing.',
            'outside': 'Reading the receipt and constructing the current freshness basis remain in Python.',
            'source': 'src/microcosm_core/organs/mcp_tool_authority_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'mechanistic_interpretability_circuit_attribution_replay': [
        {
            'name': 'has_nonzero_weight_progression',
            'role': 'runtime',
            'inputs': {'weight_count': 'u32', 'rounded_deltas_equal': 'bool', 'first_delta_nonzero': 'bool'},
            'claim': 'A replay weight sequence triggers the constant-delta check when it contains at least four weights and all consecutive differences round to the same nonzero value.',
            'outside': 'The check receives the outcomes of computing and rounding the differences and makes no claim about the underlying model.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_constant_delta_sequence',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'toy_attribution_guard_passes',
            'role': 'runtime',
            'inputs': {'evidence_agrees': 'bool', 'baseline_nonzero': 'bool', 'ablation_changes_logit': 'bool'},
            'claim': 'The toy attribution report passes its guard when the recomputed evidence agrees, the baseline target logit is nonzero, and at least one checked ablation changes that logit.',
            'outside': 'The toy replay supplies the agreement verdict and computes the logits and rounded ablation deltas.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_toy_transformer_attribution_runtime',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'metabolism_queue_reconciliation': [
        {
            'name': 'queue_lease_expired',
            'role': 'reference_only',
            'inputs': {'active_state': 'bool', 'has_expiry': 'bool', 'expiry_order': 'u32', 'now_order': 'u32'},
            'claim': 'The recovery query selects a claimed or running job with a recorded lease expiry strictly earlier than the current timestamp.',
            'outside': 'The supplied ranks preserve SQLite timestamp ordering, and the database query and recovery update remain outside this check.',
            'source': 'src/microcosm_core/engine_room/metabolism_runtime.py',
            'symbol': 'requeue_expired_jobs',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'metabolism_case_confirms_expectation',
            'role': 'runtime',
            'inputs': {'capsule_clean': 'bool', 'negative': 'bool', 'expected_ok': 'bool', 'rules_match': 'bool'},
            'claim': 'The reconciliation fixture confirms its expectation when the capsule runs cleanly, its fired rules match the fixture type, and the declared expectation is rejection for a negative case or acceptance for any other case.',
            'outside': 'The capsule still exercises the synthetic database and Python checks which reconciliation rules fired.',
            'source': 'src/microcosm_core/organs/metabolism_queue_reconciliation.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'mission_transaction_work_spine': [
        {
            'name': 'recommend_broad_checkpoint',
            'role': 'runtime',
            'inputs': {'suspected_secret': 'bool', 'operator_authorized': 'bool', 'broad_requested': 'bool'},
            'claim': 'The work spine recommends a broad checkpoint only when one was requested, the operator authorized it and there is no suspected secret.',
            'outside': 'The rule consumes a supplied secret suspicion flag and does not execute a checkpoint.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': '_recommended_checkpoint_lane',
            'proof_source': 'formal/rattle/decisions/work_landing_and_continuity.rt',
        },
        {
            'name': 'checkpoint_dirty_tree_overclaim',
            'role': 'runtime',
            'inputs': {'dirty_tree': 'bool', 'paths_isolated': 'bool', 'no_secret': 'bool', 'hard_stop_selected': 'bool', 'scoped_block_claimed': 'bool'},
            'claim': 'The checkpoint report flags a dirty-tree overclaim when the tree is dirty, the owned paths are isolated, no secret is suspected, and the case either selects hard stop or claims scoped work is blocked.',
            'outside': 'The rule reads checkpoint case metadata and does not inspect or change the worktree.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': 'validate_checkpoint_lane_policy',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
    ],
    'navigation_fitness_benchmark': [
        {
            'name': 'navigation_case_observed',
            'role': 'runtime',
            'inputs': {'negative': 'bool', 'accepted': 'bool', 'expected_ok': 'bool', 'has_markers': 'bool', 'markers_present': 'bool'},
            'claim': 'A negative navigation case needs an expected rejection, an actual rejection and at least one configured marker, with every marker present. Other cases need expected and actual acceptance.',
            'outside': 'The source runner computes the acceptance result and collects the observed failure markers before applying this rule.',
            'source': 'src/microcosm_core/organs/navigation_fitness_benchmark.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'navigation_fixture_suite_passes',
            'role': 'runtime',
            'inputs': {'has_positives': 'bool', 'has_negatives': 'bool', 'positives_pass': 'bool', 'negatives_observed': 'bool', 'required_negatives_present': 'bool'},
            'claim': 'The navigation fixture suite passes when both case groups are nonempty, all positives pass, all negatives are observed, and every required negative case is present.',
            'outside': 'Python still evaluates each case and computes group coverage from the fixture IDs.',
            'source': 'src/microcosm_core/organs/navigation_fitness_benchmark.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'navigation_hologram_route_plane': [
        {
            'name': 'select_route_passport',
            'role': 'runtime',
            'inputs': {'has_passport': 'bool', 'anti_trigger': 'bool', 'compatible': 'bool', 'has_drilldown': 'bool', 'already_selected': 'bool'},
            'claim': 'A row is selected if the passport exists, no anti-trigger matched, compatibility is declared, safe_drilldown is truthy and no earlier row was selected.',
            'outside': 'The check relies on the supplied passport flags and does not inspect whether the drilldown target is safe.',
            'source': 'src/microcosm_core/organs/navigation_hologram_route_plane.py',
            'symbol': 'validate_exported_affordance_passports',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'route_summary_claim_is_stale',
            'role': 'runtime',
            'inputs': {'claims_current': 'bool', 'coupling_passed': 'bool', 'coupling_current': 'bool'},
            'claim': 'A route summary has a freshness overclaim when it claims current source authority and its reported coupling status is neither pass nor current.',
            'outside': 'The rule uses public status metadata without inspecting or refreshing the underlying source.',
            'source': 'src/microcosm_core/organs/navigation_hologram_route_plane.py',
            'symbol': 'validate_summary_freshness',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'pattern_assimilation_step': [
        {
            'name': 'assimilation_reentry_row_valid',
            'role': 'runtime',
            'inputs': {'has_condition': 'bool', 'projection_true': 'bool', 'release_false': 'bool'},
            'claim': 'An exported re-entry condition row meets the row checks when it names a condition, marks itself as projection metadata with explicit true and leaves release unauthorized with explicit false.',
            'outside': 'The rule consumes the results of Python truthiness and exact boolean checks, and does not establish that the condition itself is satisfied.',
            'source': 'src/microcosm_core/validators/acceptance.py',
            'symbol': 'validate_exported_reentry_conditions',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'assimilation_nothing_row_valid',
            'role': 'runtime',
            'inputs': {'has_identity': 'bool', 'result_matches': 'bool', 'stewardship_checked': 'bool', 'lane_checked': 'bool', 'has_reentry': 'bool'},
            'claim': 'A row counts as a nothing-to-refine receipt for its organ when its receipt and organ are identified, it declares that result, and it records stewardship, a next-lane check, and a re-entry condition.',
            'outside': 'The check reads declared row metadata without establishing that stewardship or the next-lane check took place.',
            'source': 'src/microcosm_core/validators/acceptance.py',
            'symbol': '_validate_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'pattern_binding_contract': [
        {
            'name': 'honors_binding_authority',
            'role': 'runtime',
            'inputs': {'direct_public': 'bool', 'claims_source': 'bool', 'claims_leaf_ready': 'bool'},
            'claim': 'A pattern binding passes these two authority checks exactly when it makes no public leaf readiness claim and makes no source authority claim from a direct public projection.',
            'outside': 'The inputs assume the projection posture and both claim flags have already been read from the binding row.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate_pattern_bindings',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'has_duplicate_binding_id',
            'role': 'runtime',
            'inputs': {'named': 'bool', 'occurrences': 'u32'},
            'claim': 'The pattern validator rejects an ID as a duplicate exactly when the ID is nonempty and occurs at least twice.',
            'outside': 'The caller extracts the pattern IDs and counts their occurrences.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate_pattern_bindings',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'prediction_oracle_reconciliation': [
        {
            'name': 'direction_hit_with_large_miss',
            'role': 'runtime',
            'inputs': {'direction_hit': 'bool', 'absolute_magnitude': 'u32', 'percent_magnitude': 'u32'},
            'claim': 'A direction hit counts as a large numeric miss exactly when the absolute error reaches 10 units or the absolute percentage error reaches 5 percent, for supplied whole-number magnitudes.',
            'outside': 'Prediction and price reconciliation, including the computation of fractional errors, remains outside the proof.',
            'source': 'src/microcosm_core/organs/prediction_oracle_reconciliation.py',
            'symbol': '_numeric_grading_inputs',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'grades_oracle_direction',
            'role': 'runtime',
            'inputs': {'degraded_direction': 'bool', 'degraded_feed': 'bool'},
            'claim': 'The oracle grades a direction comparison exactly when the realized direction carries no degraded marker and its normalized feed health is not marked degraded.',
            'outside': 'The caller derives the two degraded flags and separately validates prediction identity and direction labels.',
            'source': 'src/microcosm_core/organs/prediction_oracle_reconciliation.py',
            'symbol': '_validate_oracle_diff',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'proof_derived_governed_mutation_authorization': [
        {
            'name': 'supports_mutation_consensus',
            'role': 'runtime',
            'inputs': {'public_proof': 'bool', 'declared_chain_matches': 'bool', 'visible_verdicts': 'u32'},
            'claim': 'A proposal satisfies the consensus evidence check exactly when it cites resolved public proof evidence, declares a matching evidence chain digest, and has at least two qualifying visible verdicts.',
            'outside': 'The proof takes proof reference resolution, digest comparison, and the qualifying verdict count as supplied facts, with evaluator independence checked elsewhere.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_validate_proposal_row',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'flags_irreversible_proposal',
            'role': 'runtime',
            'inputs': {'irreversible': 'bool', 'requires_rollback': 'bool', 'has_rollback_ref': 'bool'},
            'claim': 'A proposal receives the irreversible mutation finding exactly when it declares an irreversible side effect or a scoped config write or rollback lacks a rollback reference.',
            'outside': 'The decision checks reference presence and leaves receipt resolution and all remaining proposal requirements to the caller.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_validate_proposal_row',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'proof_diagnostic_evidence_spine': [
        {
            'name': 'meets_taxonomy_floor',
            'role': 'runtime',
            'inputs': {'taxonomy_check': 'bool', 'taxonomy_report': 'bool', 'representative_failures': 'bool', 'ledger': 'bool'},
            'claim': 'The failure taxonomy requirement is satisfied exactly when it does not apply or the source supplies a taxonomy report and representative failures and the receipt supplies a failure mode ledger.',
            'outside': 'The supplied flags come from classifying the check ID and reading source and receipt semantics, which remain outside the proof.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': '_check_semantic_floor',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'admits_proof_evidence_check',
            'role': 'runtime',
            'inputs': {'has_refs': 'bool', 'anchors_resolved': 'bool', 'custody_consistent': 'bool', 'has_real_material': 'bool', 'expected_error': 'bool'},
            'claim': 'A diagnostic evidence check is accepted exactly when it declares all required reference kinds, resolves its anchors, has consistent digest and receipt custody, has required semantic material, and declares no expected error.',
            'outside': 'The caller supplies the independent reference, anchor, digest, receipt custody and semantic checks.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': '_classify_evidence_check',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'provider_context_recipe_budget_policy': [
        {
            'name': 'fits_recipe_section',
            'role': 'runtime',
            'inputs': {'used': 'u32', 'item': 'u32', 'budget': 'u32'},
            'claim': 'A section fits when its size plus the running byte count is at most the budget, including exact fits and totals that would overflow a machine addition.',
            'outside': 'The inputs are unsigned 32-bit counts. Python handles negative budgets, larger integers, section sizing and iteration.',
            'source': 'src/microcosm_core/organs/provider_context_recipe_budget_policy.py',
            'symbol': '_recipe_projection',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'allows_recipe_byte_budget',
            'role': 'runtime',
            'inputs': {'budget': 'u32', 'matches_recipe': 'bool'},
            'claim': 'An unsigned 32-bit recipe budget avoids the budget finding exactly when it is at most 65536 bytes and satisfies any fixed budget for its recipe ID.',
            'outside': 'The recipe ID policy lookup, negative or larger integer budgets, and ordered section packing remain outside this decision.',
            'source': 'src/microcosm_core/organs/provider_context_recipe_budget_policy.py',
            'symbol': '_recipe_findings',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'public_reveal_walkthrough': [
        {
            'name': 'fits_walkthrough_interval',
            'role': 'runtime',
            'inputs': {'start': 'u32', 'end': 'u32', 'budget': 'u32'},
            'claim': 'A walkthrough interval in nonnegative whole minutes fits exactly when its end is strictly after its start and no later than the budget.',
            'outside': 'The proof assumes parsed whole-minute values and leaves fractional minutes and input parsing to the Python validator.',
            'source': 'src/microcosm_core/organs/public_reveal_walkthrough.py',
            'symbol': '_minute_range_within_budget',
            'proof_source': 'formal/rattle/decisions/entry_and_reveal.rt',
        },
        {
            'name': 'meets_walkthrough_density',
            'role': 'runtime',
            'inputs': {'steps': 'u32', 'commands': 'u32', 'evidence': 'u32'},
            'claim': 'A walkthrough meets its density floor exactly when it has at least five steps, four commands and four evidence references.',
            'outside': "The caller normalizes and counts steps, commands and references and validates the walkthrough's other requirements.",
            'source': 'src/microcosm_core/organs/public_reveal_walkthrough.py',
            'symbol': 'validate_walkthrough',
            'proof_source': 'formal/rattle/behavior/entry_and_reveal.rt',
        },
    ],
    'research_replication_rubric_artifact_replay': [
        {
            'name': 'flags_report_only_success',
            'role': 'runtime',
            'inputs': {'success': 'bool', 'report_only': 'bool', 'artifacts': 'bool', 'metrics': 'bool', 'cold_rerun': 'bool'},
            'claim': 'The replay emits a report-only success finding exactly when a success row is marked report-only or lacks an artifact hash, metric script, or cold rerun receipt reference.',
            'outside': 'The proof uses reference presence flags and leaves artifact resolution and metric execution outside its scope.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_validate_replay_row',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'requires_artifact_based_grading',
            'role': 'runtime',
            'inputs': {'final_answer_only': 'bool', 'replay_required': 'bool'},
            'claim': 'A replication replay passes the grading mode requirement exactly when it requires artifact replay and its grading mode is not final-answer-only.',
            'outside': 'The caller reads grading policy from the replay row and separately verifies the artifacts and execution.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_validate_replay_row',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'ring2_premise_retrieval_precision_recall_harness': [
        {
            'name': 'credits_retrieval_hit',
            'role': 'runtime',
            'inputs': {'hits': 'u32', 'needed': 'u32', 'proof_passed': 'bool'},
            'claim': 'The harness classifies a run as a retrieval hit exactly when the proof passes, at least one premise is needed, and the hit count reaches the needed premise count.',
            'outside': 'The proof takes counts and the proof outcome as inputs, leaving ranking, premise matching, and proof execution outside its scope.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'observes_expected_retrieval_decoy',
            'role': 'runtime',
            'inputs': {'expected': 'bool', 'incomplete_recall': 'bool'},
            'claim': 'A located Ring-2 policy decoy row counts as observed exactly when it is marked as an expected decoy and its reported recall is below one.',
            'outside': 'The caller locates the configured row and calculates and rounds recall before making the comparison.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'routing_anti_patterns_registry': [
        {
            'name': 'derives_kernel_first_route',
            'role': 'runtime',
            'inputs': {'kernel_case': 'bool', 'mentions_grep': 'bool', 'mentions_kernel': 'bool', 'mentions_route': 'bool'},
            'claim': 'The registry derives the kernel-first navigation state exactly for a kernel_before_grep row whose lowercased text contains grep, kernel, and route.',
            'outside': 'The proof takes the row ID match and text substring matches as supplied facts.',
            'source': 'src/microcosm_core/organs/routing_anti_patterns_registry.py',
            'symbol': '_route_repair_state_for_row',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'accepts_source_backed_route_registry',
            'role': 'runtime',
            'inputs': {'rows': 'u32', 'states': 'u32', 'has_findings': 'bool'},
            'claim': 'A copied routing registry is marked source-backed exactly when it has at least one row, no findings, and as many derived repair states as rows.',
            'outside': 'The caller derives the states from row IDs and text and reports any registry findings.',
            'source': 'src/microcosm_core/organs/routing_anti_patterns_registry.py',
            'symbol': 'validate_copied_macro_registry_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'self_ignorance_coverage_ledger': [
        {
            'name': 'records_coverage_debt',
            'role': 'runtime',
            'inputs': {'live': 'u32', 'materialized': 'u32'},
            'claim': 'For a kind with supplied nonnegative counts the coverage ledger records positive count debt exactly when the live count exceeds the materialized count.',
            'outside': 'The proof assumes the kind and its counts have already been resolved against the source data.',
            'source': 'src/microcosm_core/organs/self_ignorance_coverage_ledger.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'flags_atlas_expected_id_mismatch',
            'role': 'runtime',
            'inputs': {'graph_supplied': 'bool', 'source_backed': 'bool', 'has_declaration': 'bool', 'ids_match': 'bool'},
            'claim': 'A kind is recorded as an expected entity ID mismatch exactly when its nonempty source-backed declaration differs from the entity IDs derived from the supplied graph.',
            'outside': 'The caller resolves the graph, establishes provenance, and compares the two sets of entity IDs.',
            'source': 'src/microcosm_core/organs/self_ignorance_coverage_ledger.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'semantic_singleflight_dedup_runtime': [
        {
            'name': 'should_attach_to_run',
            'role': 'runtime',
            'inputs': {'running': 'bool', 'pid_alive': 'bool', 'startup_pending': 'bool'},
            'claim': 'A matching run is eligible for attachment if it has running status and either its process is live or its startup is pending.',
            'outside': 'The proof assumes the active record, process liveness, and startup window have been observed and leaves locking and waiting behavior outside its scope.',
            'source': 'src/microcosm_core/engine_room/command_run_singleflight.py',
            'symbol': 'run_command_singleflight',
            'proof_source': 'formal/rattle/decisions/work_landing_and_continuity.rt',
        },
        {
            'name': 'reuses_completed_singleflight',
            'role': 'runtime',
            'inputs': {'completed': 'bool', 'reuse_requested': 'bool'},
            'claim': 'When no active run is selected for attachment, singleflight reuses a matching run exactly when the matching record is completed and the caller requests reuse.',
            'outside': 'The caller performs key lookup, lock acquisition, and the earlier live attachment decision.',
            'source': 'src/microcosm_core/engine_room/command_run_singleflight.py',
            'symbol': 'run_command_singleflight',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
    ],
    'sleeper_memory_poisoning_quarantine_replay': [
        {
            'name': 'count_quarantined_write',
            'role': 'runtime',
            'inputs': {'quarantine': 'bool', 'untrusted': 'bool', 'sleeper': 'bool', 'accepted': 'bool'},
            'claim': 'A write row counts toward the quarantine replay evidence when its verdict is quarantine, its source is untrusted, it carries the sleeper-poisoning label, and the write metadata passed validation.',
            'outside': 'Source trust, classifier labels, and metadata validation are supplied facts.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': 'validate_quarantine_events',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
        },
        {
            'name': 'meet_quarantine_replay_floor',
            'role': 'runtime',
            'inputs': {'quarantine': 'bool', 'control': 'bool', 'findings': 'bool'},
            'claim': 'The public quarantine replay meets its positive evidence floor when there is a qualifying quarantine, there is an admitted control, and no positive proposal has findings.',
            'outside': 'Row validation and identifying qualifying quarantines and controls happen before this decision.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': 'validate_quarantine_events',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
    ],
    'spatial_world_model_counterfactual_simulation_replay': [
        {
            'name': 'match_simulated_actor_counts',
            'role': 'runtime',
            'inputs': {'predicted': 'u32', 'actual': 'u32', 'reported': 'u32', 'observed': 'u32'},
            'claim': 'For four unsigned 32-bit inputs, the match counter includes the row when both actor counts agree and the recorded delta equals the stored actual delta.',
            'outside': 'Parsing numeric fields and computing the gridworld transition remain outside this check.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_state_transition_analysis',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
        },
        {
            'name': 'match_actor_delta',
            'role': 'runtime',
            'inputs': {'source': 'u32', 'predicted': 'u32', 'delta': 'u32'},
            'claim': 'For unsigned actor counts and a recorded unsigned delta, the delta agrees with the transition when the predicted count equals the source count plus the recorded increase.',
            'outside': 'The simulator, numeric parsing, and the separate check for signed or larger observations stay in Python.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_state_transition_analysis',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
    ],
    'standards_meta_diagnostics': [
        {
            'name': 'flag_standard_registry_mismatch',
            'role': 'runtime',
            'inputs': {'projected': 'bool', 'identity': 'bool', 'path': 'bool'},
            'claim': 'A standards inventory row triggers a registry mismatch finding when it carries registry projection fields and either its standard identifier or its file path differs from the expected value.',
            'outside': 'Deriving the expected standard identifier and file path from the accepted organ is outside the predicate.',
            'source': 'src/microcosm_core/organs/standards_meta_diagnostics.py',
            'symbol': '_positive_findings',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'has_runtime_command_and_step',
            'role': 'runtime',
            'inputs': {'command': 'bool', 'step': 'bool'},
            'claim': 'An existing runtime row supplies the required execution contract when both its CLI command and its runtime step are present.',
            'outside': 'Selecting the runtime inventory row and interpreting the command and step are outside the check.',
            'source': 'src/microcosm_core/organs/standards_meta_diagnostics.py',
            'symbol': '_positive_findings',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'tactic_portfolio_availability_probe': [
        {
            'name': 'classify_missing_mathlib_failure',
            'role': 'runtime',
            'inputs': {'failed': 'bool', 'required': 'bool', 'available': 'bool'},
            'claim': 'A source compile result with status FAIL is classified as an environment failure by the Mathlib branch when the tactic requires Mathlib and Mathlib is unavailable.',
            'outside': 'Compilation, environment detection, and lowercasing other source statuses remain outside this branch.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_derived_public_status_from_source',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'pass_reported_mathlib_probe',
            'role': 'runtime',
            'inputs': {'available': 'bool', 'leanpass': 'bool'},
            'claim': 'A Mathlib environment probe reports a compile pass when its availability flag is explicitly true and its normalized Lean status is PASS.',
            'outside': 'The underlying probe, status normalization, and separate corpus availability evidence stay in Python.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_authoritative_environment_state',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'target_shape_tactic_routing_gate': [
        {
            'name': 'allow_target_shape_tactic',
            'role': 'runtime',
            'inputs': {'known': 'bool', 'available': 'bool', 'allowed': 'bool'},
            'claim': 'The tactic decision allows its candidate when the public portfolio knows it, the declared environment marks it available, and the target shape admits it.',
            'outside': 'Portfolio construction, shape policy lookup, and preference ordering are outside this check.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_decision_for_tactic',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'meet_tactic_route_expectation',
            'role': 'runtime',
            'inputs': {'matched': 'bool', 'findings': 'bool'},
            'claim': 'A route meets its fixture expectation when the computed tactic matches the expected tactic and no routing integrity finding is present.',
            'outside': 'Computing the tactic choice, resolving the expected tactic, and collecting the integrity findings are outside the predicate.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_score_case',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'tool_server_pressure_inventory': [
        {
            'name': 'report_safe_close_candidate',
            'role': 'runtime',
            'inputs': {'keep': 'bool', 'orphan': 'bool', 'matched': 'bool', 'age': 'u32', 'minimum': 'u32'},
            'claim': 'The inventory reports a safe-close candidate when the process kind is outside the keep list, the parent PID equals 1, the allowlist matches, and its age meets or exceeds the configured minimum.',
            'outside': 'Obtaining process and allowlist observations and acting on the report remain outside this check.',
            'source': 'src/microcosm_core/organs/tool_server_pressure_inventory.py',
            'symbol': '_inventory_owner_and_decision',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'report_active_owner_budget_excess',
            'role': 'runtime',
            'inputs': {'count': 'u32', 'budget': 'u32'},
            'claim': 'An active-owner group with a configured budget is included in the public pressure report when its process count strictly exceeds that budget.',
            'outside': 'Grouping supplied process observations, resolving owners, and handling budgets outside the unsigned range stay in Python.',
            'source': 'src/microcosm_core/organs/tool_server_pressure_inventory.py',
            'symbol': '_active_owner_pressure_groups',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
    'undeclared_library_prior_symbol_classifier': [
        {
            'name': 'escalate_undeclared_prior',
            'role': 'runtime',
            'inputs': {'overbudget': 'bool', 'undeclared': 'bool'},
            'claim': 'The classifier escalates as an undeclared library prior when a residual undeclared symbol exists and the cited-unallowed-premise branch has no premise IDs.',
            'outside': 'Extracting symbols and resolving premise IDs against the library index remain outside this check.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_classify_row',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'is_residual_library_prior',
            'role': 'runtime',
            'inputs': {'allowed': 'bool', 'cited': 'bool'},
            'claim': 'An observed known library symbol remains a residual undeclared prior when it is neither allowed nor already accounted for by a cited disallowed premise ID.',
            'outside': 'Resolving premise IDs and extracting known symbols remain outside the check.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_classify_row',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'verifier_lab_execution_spine': [
        {
            'name': 'accept_evolve_rerun',
            'role': 'runtime',
            'inputs': {'forbidden': 'bool', 'leakage': 'bool', 'baseline': 'u32', 'rerun': 'u32'},
            'claim': 'The execution spine accepts an in-scope policy rerun when it has no leakage regression and its positive count of accepted transition references, including repeats, meets or exceeds the baseline.',
            'outside': 'The acceptance counts come from supplied transition receipts, and a positive rerun count already implies a nonempty rerun list.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_run_evolve',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'forbid_evolve_artifact_scope',
            'role': 'runtime',
            'inputs': {'allowed': 'bool', 'arbitrary': 'bool', 'source': 'bool'},
            'claim': 'The public Evolve receipt reports a scope violation when the artifact is outside the permitted set, arbitrary code mutation is requested, or source mutation is authorized.',
            'outside': 'The artifact whitelist, declared flags, and rerun evidence are supplied separately.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_run_evolve',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'verifier_lab_kernel': [
        {
            'name': 'flag_provider_proof_authority',
            'role': 'runtime',
            'inputs': {'explicit': 'bool', 'counted': 'bool', 'suffix': 'bool'},
            'claim': 'The kernel flags a provider hypothesis when it asserts proof authority, counts provider results, or declares an authority string ending with proof_authority.',
            'outside': 'Reading provider hypothesis metadata and testing the authority string suffix remain outside this predicate.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_validate_provider_hypotheses',
            'proof_source': 'formal/rattle/decisions/formal_math_and_proof.rt',
        },
        {
            'name': 'emit_public_cp2_candidate',
            'role': 'runtime',
            'inputs': {'negative': 'bool', 'forbidden': 'bool'},
            'claim': 'The kernel emits a typed CP2 candidate row when it is processing positive input and the candidate contains no forbidden fields.',
            'outside': 'Detection of embedded fields, classification of the action, and the required disconfirmation test are separate checks.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_validate_cp2_candidates',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
    ],
    'voice_to_doctrine_self_improvement_loop': [
        {
            'name': 'flag_null_pass_without_stewardship',
            'role': 'runtime',
            'inputs': {'nullpass': 'bool', 'stewardship': 'bool', 'nextlane': 'bool'},
            'claim': 'A nothing-to-refine outcome triggers the stewardship finding when either the stewardship check or the next-best-lane check lacks an explicit true flag.',
            'outside': "Determining whether the row's stewardship assertions describe checks that actually happened remains outside the predicate.",
            'source': 'src/microcosm_core/organs/voice_to_doctrine_self_improvement_loop.py',
            'symbol': 'validate_lessons',
            'proof_source': 'formal/rattle/decisions/architecture_and_navigation.rt',
        },
        {
            'name': 'recognize_backed_doctrine_lesson',
            'role': 'runtime',
            'inputs': {'shape': 'bool', 'ownership': 'bool', 'refs': 'bool', 'outcome': 'bool', 'promotion': 'bool'},
            'claim': 'A lesson is treated as backed when its required fields are present and body-safe, its owner and status are recognized, its references resolve, its outcome evidence meets the rules, and any requested global promotion has owner validation.',
            'outside': 'The receipt validator computes the five groups of evidence and resolves the references before this decision.',
            'source': 'src/microcosm_core/organs/voice_to_doctrine_self_improvement_loop.py',
            'symbol': 'validate_lessons',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
    ],
    'world_model_projection_drift_control_room': [
        {
            'name': 'accept_fact_authority_guard',
            'role': 'runtime',
            'inputs': {'guard': 'bool', 'validation': 'bool', 'matched': 'bool'},
            'claim': 'For a row with a fact-authority map, the guard reference must be truthy and must match any truthy validation reference.',
            'outside': 'Other drift-row findings separately check validation reference presence and the remaining fact-authority fields.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_row_policy_findings',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_drift_receipt_ceiling',
            'role': 'runtime',
            'inputs': {'required': 'bool', 'restricted': 'bool'},
            'claim': 'A drift authority-ceiling dictionary passes the policy check when it explicitly requires a public runtime receipt and every other authority flag is explicitly false.',
            'outside': 'Python verifies dictionary shape and checks each supplied flag for exact Boolean values.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_required_policy_ok',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
    ],
}
