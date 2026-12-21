"""Generated from the executable Rattle decision bodies. Do not edit."""


from collections.abc import Callable


def _checked_u32(value: int) -> int:
    if not 0 <= value <= 4294967295:
        raise OverflowError("u32 arithmetic out of range")
    return value


def accept_audio_clamp_reference(clamped_one: bool, expects_one: bool) -> bool:
    if (not clamped_one):
        return False
    return expects_one


def accept_audio_empty_reference(empty_zero: bool, expects_zero: bool) -> bool:
    if (not empty_zero):
        return False
    return expects_zero


def accept_audio_format_refusal(format_refused: bool, expects_value_error: bool) -> bool:
    if (not format_refused):
        return False
    return expects_value_error


def accept_audio_numeric_probe(
    samples_present: bool,
    expected_finite: bool,
    tolerance_finite_nonnegative: bool,
) -> bool:
    if ((not samples_present) or (not expected_finite)):
        return False
    return tolerance_finite_nonnegative


def accept_belief_reward_receipt_identity(
    schema_matches: bool,
    organ_matches: bool,
    bundle_mode: bool,
) -> bool:
    if ((not schema_matches) or (not organ_matches)):
        return False
    return bundle_mode


def accept_bridge_dag_node_labels(unique_count_matches: bool, labels_nonempty: bool) -> bool:
    if (not unique_count_matches):
        return False
    return labels_nonempty


def accept_bridge_plan_path_category(
    nonempty: bool,
    observe_plan: bool,
    phase_cycle: bool,
    obsidian_plan: bool,
) -> bool:
    if (not nonempty):
        return False
    return ((observe_plan or phase_cycle) or obsidian_plan)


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


def accept_denominator_replay_suite(
    has_positive: bool,
    has_negative: bool,
    all_positive_passed: bool,
    all_negative_observed: bool,
    expected_present: bool,
) -> bool:
    if ((not has_positive) or (not has_negative)):
        return False
    if (not expected_present):
        return False
    return (all_positive_passed and all_negative_observed)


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


def accept_doctrine_fixture_result(negative_cases_covered: bool, scan_clear: bool) -> bool:
    if (not scan_clear):
        return False
    return negative_cases_covered


def accept_doctrine_metabolism_bundle(
    specimen_clear: bool,
    scan_clear: bool,
    imports_clear: bool,
) -> bool:
    if (not specimen_clear):
        return False
    return (scan_clear and imports_clear)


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


def accept_evidence_anchor_result(
    negatives_covered: bool,
    input_scan_clear: bool,
    projection_ok: bool,
    registry_ok: bool,
    boundary_ok: bool,
    imports_ok: bool,
    import_scan_clear: bool,
    claims_ok: bool,
) -> bool:
    if (not negatives_covered):
        return False
    if (not input_scan_clear):
        return False
    if (not projection_ok):
        return False
    if (not registry_ok):
        return False
    if (not boundary_ok):
        return False
    if (not imports_ok):
        return False
    return (import_scan_clear and claims_ok)


def accept_evolve_rerun(forbidden: bool, leakage: bool, baseline: int, rerun: int) -> bool:
    if forbidden:
        return False
    if leakage:
        return False
    if (rerun == 0):
        return False
    return (rerun >= baseline)


def accept_executed_verifier_components(
    components_executed: bool,
    all_components_pass: bool,
) -> bool:
    if (not components_executed):
        return False
    return all_components_pass


def accept_exported_verifier_components(
    expected_components: bool,
    all_component_refs_present: bool,
) -> bool:
    if (not expected_components):
        return False
    return all_component_refs_present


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


def accept_lean_positive_fixture(expectation_met: bool, observed_pass: bool) -> bool:
    if (not observed_pass):
        return False
    return expectation_met


def accept_lean_standalone_bundle(
    bundle_manifest: bool,
    source_manifest: bool,
    readme: bool,
) -> bool:
    if (not bundle_manifest):
        return False
    if (not source_manifest):
        return False
    return readme


def accept_lean_witness_result(
    lean_ready: bool,
    lake_ready: bool,
    build_ok: bool,
    manifest_ok: bool,
    imports_admissible: bool,
    positive_imports_clear: bool,
    negatives_covered: bool,
    scan_clear: bool,
) -> bool:
    if (not lean_ready):
        return False
    if (not lake_ready):
        return False
    if (not build_ok):
        return False
    if (not manifest_ok):
        return False
    if (not imports_admissible):
        return False
    if (not positive_imports_clear):
        return False
    return (negatives_covered and scan_clear)


def accept_live_forecast_witness(
    command_ok: bool,
    payload_computed: bool,
    reality_ok: bool,
    spa_ok: bool,
    mcs_ok: bool,
    dm_ok: bool,
    hln_ok: bool,
) -> bool:
    if ((not command_ok) or (not payload_computed)):
        return False
    if ((not reality_ok) or (not spa_ok)):
        return False
    if (not mcs_ok):
        return False
    return (dm_ok and hln_ok)


def accept_premise_retrieval_result(
    negatives_covered: bool,
    scan_clear: bool,
    imports_ok: bool,
    artifact_ok: bool,
    projection_ok: bool,
    index_ok: bool,
    recipes_ok: bool,
    strategies_ok: bool,
    retrieval_ok: bool,
) -> bool:
    if (not negatives_covered):
        return False
    if (not scan_clear):
        return False
    if (not imports_ok):
        return False
    if (not artifact_ok):
        return False
    if (not projection_ok):
        return False
    if (not index_ok):
        return False
    if (not recipes_ok):
        return False
    return (strategies_ok and retrieval_ok)


def accept_premise_source_binding(has_source_row: bool, matching_signature: bool) -> bool:
    if (not has_source_row):
        return False
    return matching_signature


def accept_projection_replay_suite(
    has_positive: bool,
    has_negative: bool,
    all_positive_passed: bool,
    all_negative_observed: bool,
    expected_present: bool,
) -> bool:
    if ((not has_positive) or (not has_negative)):
        return False
    if (not expected_present):
        return False
    return (all_positive_passed and all_negative_observed)


def accept_prompt_flow_public_result(
    negatives_covered: bool,
    scan_clear: bool,
    stages_pass: bool,
    exported_bundle: bool,
    sources_pass: bool,
) -> bool:
    if ((not negatives_covered) or (not scan_clear)):
        return False
    if (not stages_pass):
        return False
    if (not exported_bundle):
        return True
    return sources_pass


def accept_prompt_flow_reporting_stages(
    projection_ok: bool,
    policy_ok: bool,
    sources_ok: bool,
    flows_ok: bool,
    verdicts_ok: bool,
    outputs_ok: bool,
    cold_replay_ok: bool,
    trace_ok: bool,
    promotion_report_ok: bool,
) -> bool:
    if ((not projection_ok) or (not policy_ok)):
        return False
    if ((not sources_ok) or (not flows_ok)):
        return False
    if ((not verdicts_ok) or (not outputs_ok)):
        return False
    if (not cold_replay_ok):
        return False
    return (trace_ok and promotion_report_ok)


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


def accept_public_standards_bundle(
    scan_clear: bool,
    no_findings: bool,
    has_accepted_standards: bool,
    has_valid_modules: bool,
) -> bool:
    if ((not scan_clear) or (not no_findings)):
        return False
    return (has_accepted_standards and has_valid_modules)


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


def accept_structural_control_leak_witness(leak_detected: bool, expects_rejection: bool) -> bool:
    if (not leak_detected):
        return False
    return expects_rejection


def accept_structural_forward_breach_witness(
    checks_agree: bool,
    breach_detected: bool,
    expects_rejection: bool,
) -> bool:
    if ((not checks_agree) or (not breach_detected)):
        return False
    return expects_rejection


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


def accept_verifier_repair_result(
    negatives_covered: bool,
    scan_clear: bool,
    projection_ok: bool,
    imports_ok: bool,
    attempts_ok: bool,
    curriculum_ok: bool,
    promotion_ok: bool,
    toy_rerun_ok: bool,
) -> bool:
    if (not negatives_covered):
        return False
    if (not scan_clear):
        return False
    if (not projection_ok):
        return False
    if (not imports_ok):
        return False
    if (not attempts_ok):
        return False
    if (not curriculum_ok):
        return False
    return (promotion_ok and toy_rerun_ok)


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


def admit_doctrine_lesson_report(
    blocking_findings_absent: bool,
    negative_coverage: bool,
    scan_clear: bool,
    source_modules_allowed: bool,
) -> bool:
    if (not blocking_findings_absent):
        return False
    if (not negative_coverage):
        return False
    if (not scan_clear):
        return False
    return source_modules_allowed


def admit_doctrine_standard(no_new_findings: bool, marked_negative: bool) -> bool:
    if marked_negative:
        return False
    return no_new_findings


def admit_execution_spine_report(
    qualified_environment: bool,
    negative_coverage: bool,
    transition_count_met: bool,
    accepted_count_met: bool,
    residual_present: bool,
    cp2_effect_present: bool,
    evolve_rows_present: bool,
    accepted_evolution_present: bool,
    proof_bodies_excluded: bool,
) -> bool:
    if (not qualified_environment):
        return False
    if (not negative_coverage):
        return False
    if (not transition_count_met):
        return False
    if (not accepted_count_met):
        return False
    if (not residual_present):
        return False
    if (not cp2_effect_present):
        return False
    if (not evolve_rows_present):
        return False
    if (not accepted_evolution_present):
        return False
    return proof_bodies_excluded


def admit_forecast_evaluation(
    input_clear: bool,
    boundary_clear: bool,
    split_clear: bool,
    source_ok: bool,
) -> bool:
    if ((not input_clear) or (not boundary_clear)):
        return False
    return (split_clear and source_ok)


def admit_pressure_inventory_report(
    inventory_clear: bool,
    negative_coverage: bool,
    scan_clear: bool,
    sources_allowed: bool,
) -> bool:
    if (not inventory_clear):
        return False
    if (not negative_coverage):
        return False
    if (not scan_clear):
        return False
    return sources_allowed


def admit_projection_drift_report(
    rows_present: bool,
    positive_clear: bool,
    body_free_rows: bool,
    negative_coverage: bool,
    no_receipt_bodies: bool,
    no_source_authority: bool,
    no_live_repair: bool,
    no_source_mutation: bool,
    no_automatic_promotion: bool,
    clean_qualified_evidence: bool,
) -> bool:
    if (not rows_present):
        return False
    if (not positive_clear):
        return False
    if (not body_free_rows):
        return False
    if (not negative_coverage):
        return False
    if (not no_receipt_bodies):
        return False
    if (not no_source_authority):
        return False
    if (not no_live_repair):
        return False
    if (not no_source_mutation):
        return False
    if (not no_automatic_promotion):
        return False
    return clean_qualified_evidence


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


def admit_public_quarantine_report(
    negative_coverage: bool,
    scan_clear: bool,
    projection_valid: bool,
    policy_valid: bool,
    sessions_valid: bool,
    quarantine_valid: bool,
    retrieval_valid: bool,
    rollback_valid: bool,
    source_modules_valid: bool,
) -> bool:
    if (not negative_coverage):
        return False
    if (not scan_clear):
        return False
    if (not projection_valid):
        return False
    if (not policy_valid):
        return False
    if (not sessions_valid):
        return False
    if (not quarantine_valid):
        return False
    if (not retrieval_valid):
        return False
    if (not rollback_valid):
        return False
    return source_modules_valid


def admit_spatial_simulation_report(
    scenes_present: bool,
    replays_present: bool,
    transitions_match: bool,
    positive_clear: bool,
    unsafe_payloads_absent: bool,
    negative_coverage: bool,
    boundary_valid: bool,
    authority_valid: bool,
    source_modules_allowed: bool,
    scan_clear: bool,
) -> bool:
    if (not scenes_present):
        return False
    if (not replays_present):
        return False
    if (not transitions_match):
        return False
    if (not positive_clear):
        return False
    if (not unsafe_payloads_absent):
        return False
    if (not negative_coverage):
        return False
    if (not boundary_valid):
        return False
    if (not authority_valid):
        return False
    if (not source_modules_allowed):
        return False
    return scan_clear


def admit_standards_diagnostics_report(
    positive_clear: bool,
    negative_coverage: bool,
    scan_clear: bool,
    sources_allowed: bool,
) -> bool:
    if (not positive_clear):
        return False
    if (not negative_coverage):
        return False
    if (not scan_clear):
        return False
    return sources_allowed


def admit_symbol_classifier_report(
    negative_coverage: bool,
    scan_clear: bool,
    projection_valid: bool,
    index_valid: bool,
    policy_valid: bool,
    observations_valid: bool,
    source_modules_valid: bool,
) -> bool:
    if (not negative_coverage):
        return False
    if (not scan_clear):
        return False
    if (not projection_valid):
        return False
    if (not index_valid):
        return False
    if (not policy_valid):
        return False
    if (not observations_valid):
        return False
    return source_modules_valid


def admit_tactic_availability_report(
    source_clear: bool,
    source_artifacts_clear: bool,
    projection_clear: bool,
    public_bodies_clear: bool,
    rows_clear: bool,
    environment_clear: bool,
    negative_coverage: bool,
    scan_clear: bool,
) -> bool:
    if (not source_clear):
        return False
    if (not source_artifacts_clear):
        return False
    if (not projection_clear):
        return False
    if (not public_bodies_clear):
        return False
    if (not rows_clear):
        return False
    if (not environment_clear):
        return False
    if (not negative_coverage):
        return False
    return scan_clear


def admit_tactic_routing_report(
    negative_coverage: bool,
    route_integrity: bool,
    source_integrity: bool,
    route_expectations: bool,
    scan_clear: bool,
) -> bool:
    if (not negative_coverage):
        return False
    if (not route_integrity):
        return False
    if (not source_integrity):
        return False
    if (not route_expectations):
        return False
    return scan_clear


def admit_valid_pattern_binding_row(checks_clear: bool, positive_case: bool) -> bool:
    if (not checks_clear):
        return False
    return positive_case


def admit_verifier_kernel_report(
    scan_clear: bool,
    bundle_sources_valid: bool,
    components_pass: bool,
    packet_passes: bool,
    route_passes: bool,
) -> bool:
    if (not scan_clear):
        return False
    if (not bundle_sources_valid):
        return False
    if (not components_pass):
        return False
    if (not packet_passes):
        return False
    return route_passes


def admit_verifier_kernel_route(
    route_matches: bool,
    components_present: bool,
    patterns_present: bool,
    digest_declared: bool,
    substrate_refs_present: bool,
) -> bool:
    if (not route_matches):
        return False
    if (not components_present):
        return False
    if (not patterns_present):
        return False
    if (not digest_declared):
        return False
    return substrate_refs_present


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


def allow_doctrine_lesson_source_mode(
    verified_imports: bool,
    imports_absent: bool,
    manifest_optional: bool,
) -> bool:
    if verified_imports:
        return True
    if (not imports_absent):
        return False
    return manifest_optional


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


def annex_complete_case_report_pass(
    has_positive: bool,
    has_negative: bool,
    positives_pass: bool,
    negatives_observed: bool,
    expected_negatives_present: bool,
) -> bool:
    if (not has_positive):
        return False
    if (not has_negative):
        return False
    if (not positives_pass):
        return False
    if (not negatives_observed):
        return False
    return expected_negatives_present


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


def attribution_public_evidence_passes(
    features_present: bool,
    replays_present: bool,
    findings_clear: bool,
    sequence_ok: bool,
    runtime_ok: bool,
    sources_ok: bool,
    body_free: bool,
    negatives_complete: bool,
) -> bool:
    if (not features_present):
        return False
    if (not replays_present):
        return False
    if (not findings_clear):
        return False
    if (not sequence_ok):
        return False
    if (not runtime_ok):
        return False
    if (not sources_ok):
        return False
    if (not body_free):
        return False
    return negatives_complete


def attribution_public_receipt_verdict(policy_ok: bool, scan_ok: bool) -> bool:
    if (not policy_ok):
        return False
    return scan_ok


def attribution_report_metadata_passes(
    body_absent: bool,
    weights_absent: bool,
    activations_absent: bool,
    prompts_absent: bool,
    reasoning_absent: bool,
    edges_present: bool,
    release_unauthorized: bool,
) -> bool:
    if (not body_absent):
        return False
    if (not weights_absent):
        return False
    if (not activations_absent):
        return False
    if (not prompts_absent):
        return False
    if (not reasoning_absent):
        return False
    if (not edges_present):
        return False
    return release_unauthorized


def benchmark_citations_ok(has_pattern: bool, sources: int, receipts: int, fixtures: int) -> bool:
    if ((sources < 3) or (receipts < 2)):
        return False
    return (has_pattern and (fixtures >= 3))


def benchmark_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    projection: bool,
    evaluator_policy: bool,
    benchmark_cases: bool,
    observations: bool,
    source_imports: bool,
    public_trace_validation: bool,
) -> bool:
    if (not negatives_matched):
        return False
    if (not scan_clear):
        return False
    if (not projection):
        return False
    if (not evaluator_policy):
        return False
    if (not benchmark_cases):
        return False
    if (not observations):
        return False
    if (not source_imports):
        return False
    return public_trace_validation


def benchmark_receipt_basis_reusable(digest_matches: bool, all_paths_present: bool) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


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


def block_proof_authority_bundle(source_pressure_ok: bool, compile_rejected: bool) -> bool:
    if (not source_pressure_ok):
        return True
    return compile_rejected


def block_saturation_receipt(prior_pass: bool, body_scan_clear: bool) -> bool:
    if (not prior_pass):
        return True
    return (not body_scan_clear)


def bridge_fixture_outcome(
    validation_clean: bool,
    private_scan_passes: bool,
    negative_cases_complete: bool,
) -> bool:
    if (not validation_clean):
        return False
    if (not private_scan_passes):
        return False
    return negative_cases_complete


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


def bridge_rollback_failure_refuses_writes(
    expected_case: bool,
    validation_failed: bool,
    rollback_required: bool,
    writes_denied: bool,
) -> bool:
    if (not expected_case):
        return False
    if (not validation_failed):
        return False
    if (not rollback_required):
        return False
    return writes_denied


def bridge_transport_job_continues(
    yielded: bool,
    job_transport_allowed: bool,
    packet_transport_allowed: bool,
    payload_omitted: bool,
    job_id_matches: bool,
    claim_ref_matches: bool,
    packet_unconsumed: bool,
    fresh_heartbeat: bool,
    phase_matches: bool,
    continuity_matches: bool,
) -> bool:
    if (not yielded):
        return False
    if (not job_transport_allowed):
        return False
    if (not packet_transport_allowed):
        return False
    if (not payload_omitted):
        return False
    if (not job_id_matches):
        return False
    if (not claim_ref_matches):
        return False
    if (not packet_unconsumed):
        return False
    if (not fresh_heartbeat):
        return False
    if (not phase_matches):
        return False
    return continuity_matches


def certificate_execution_witness_coverage(
    enough_transitions: bool,
    enough_accepted: bool,
    enough_residuals: bool,
    cp2_effect: bool,
    accepted_evolve: bool,
) -> bool:
    if (not enough_transitions):
        return False
    if (not enough_accepted):
        return False
    if (not enough_residuals):
        return False
    if (not cp2_effect):
        return False
    return accepted_evolve


def certificate_export_rejects_unchecked_source(
    exported_bundle: bool,
    source_import_blocks: bool,
) -> bool:
    if (not exported_bundle):
        return False
    return source_import_blocks


def certificate_lab_outcome(
    scan_clean: bool,
    lean_ready: bool,
    lake_ready: bool,
    build_passes: bool,
    analyzer_covered: bool,
    negatives_complete: bool,
    execution_covered: bool,
    proof_bodies_excluded: bool,
    source_admissible: bool,
) -> bool:
    if (not scan_clean):
        return False
    if (not lean_ready):
        return False
    if (not lake_ready):
        return False
    if (not build_passes):
        return False
    if (not analyzer_covered):
        return False
    if (not negatives_complete):
        return False
    if (not execution_covered):
        return False
    if (not proof_bodies_excluded):
        return False
    return source_admissible


def certificate_public_readout_outcome(
    result_passes: bool,
    validation_passes: bool,
    acceptance_passes: bool,
    forbidden_counters_zero: bool,
) -> bool:
    if (not result_passes):
        return False
    if (not validation_passes):
        return False
    if (not acceptance_passes):
        return False
    return forbidden_counters_zero


def certificate_unknown_action(action_present: bool, action_allowed: bool) -> bool:
    if (not action_present):
        return False
    return (not action_allowed)


def certificate_visibility_finding(oracle_visible: bool, provider_visible: bool) -> bool:
    if oracle_visible:
        return True
    return provider_visible


def check_bridge_plan_file_exists(filesystem_preflight: bool, root_available: bool) -> bool:
    if (not filesystem_preflight):
        return False
    return root_available


def check_bridge_probe_reachability(single_synthesis: bool, acyclic: bool) -> bool:
    if (not single_synthesis):
        return False
    return acyclic


def check_execution_spine_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    expected_mode: bool,
    command_matches: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not expected_mode):
        return False
    return command_matches


def check_projection_drift_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    status_passes: bool,
    bundle_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not status_passes):
        return False
    return bundle_mode


def check_quarantine_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    status_passes: bool,
    bundle_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not status_passes):
        return False
    return bundle_mode


def check_spatial_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    expected_mode: bool,
    command_matches: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not expected_mode):
        return False
    return command_matches


def check_symbol_classifier_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    status_passes: bool,
    bundle_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not status_passes):
        return False
    return bundle_mode


def check_tactic_availability_cache_identity(
    expected_schema: bool,
    expected_organ: bool,
    status_passes: bool,
    bundle_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not expected_organ):
        return False
    if (not status_passes):
        return False
    return bundle_mode


def check_verifier_kernel_bundle_cache_identity(
    expected_schema: bool,
    status_passes: bool,
    command_matches: bool,
    expected_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not status_passes):
        return False
    if (not command_matches):
        return False
    return expected_mode


def check_verifier_kernel_fixture_cache_identity(
    expected_schema: bool,
    status_passes: bool,
    command_matches: bool,
    expected_mode: bool,
) -> bool:
    if (not expected_schema):
        return False
    if (not status_passes):
        return False
    if (not command_matches):
        return False
    return expected_mode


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


def closeout_negative_report_clean(
    inputs_valid: bool,
    case_supported: bool,
    no_semantic_findings: bool,
) -> bool:
    if (not inputs_valid):
        return False
    if (not case_supported):
        return False
    return no_semantic_findings


def closeout_positive_report_pass(inputs_valid: bool, claims_supported: bool) -> bool:
    if (not inputs_valid):
        return False
    return claims_supported


def closeout_test_pass_claim_supported(
    claimed_pass: bool,
    checked_exit_status: bool,
    succeeded: bool,
) -> bool:
    return ((not claimed_pass) or (checked_exit_status and succeeded))


def cold_eval_all_engines_report_pass(
    original_pass: bool,
    shape_pass: bool,
    ceiling_pass: bool,
    required_engines_present: bool,
) -> bool:
    if (not original_pass):
        return False
    if (not shape_pass):
        return False
    if (not ceiling_pass):
        return False
    return required_engines_present


def cold_eval_ceiling_regression_observed(
    exercise_blocked: bool,
    ceiling_blocked: bool,
    injection_observed: bool,
) -> bool:
    if (not exercise_blocked):
        return False
    if (not ceiling_blocked):
        return False
    return injection_observed


def cold_eval_claim_ceiling_ok(
    checked_rows_reported: bool,
    denies_expected_ref_injection: bool,
    lists_all_forbidden_claims: bool,
) -> bool:
    if ((not checked_rows_reported) or (not denies_expected_ref_injection)):
        return False
    return lists_all_forbidden_claims


def cold_eval_flat_route_regression_observed(
    exercise_blocked: bool,
    shape_blocked: bool,
    winner_regressed: bool,
    asymmetry_hidden: bool,
    flat_route_won: bool,
) -> bool:
    return ((exercise_blocked and shape_blocked) and ((winner_regressed or asymmetry_hidden) or flat_route_won))


def cold_eval_missing_tasks_observed(
    exercise_blocked: bool,
    engine_blocked: bool,
    error_matches: bool,
) -> bool:
    if (not exercise_blocked):
        return False
    if (not engine_blocked):
        return False
    return error_matches


def cold_eval_original_report_pass(completed: bool, has_rows: bool) -> bool:
    if (not completed):
        return False
    return has_rows


def cold_eval_private_ref_observed(
    exercise_blocked: bool,
    shape_blocked: bool,
    reference_observed: bool,
) -> bool:
    if (not exercise_blocked):
        return False
    if (not shape_blocked):
        return False
    return reference_observed


def cold_route_cache_identity_matches(
    schema_matches: bool,
    organ_matches: bool,
    receipt_passes: bool,
    mode_matches: bool,
    command_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    if (not organ_matches):
        return False
    if (not receipt_passes):
        return False
    if (not mode_matches):
        return False
    return command_matches


def cold_route_cache_inputs_current(inputs_present: bool, receipt_not_older: bool) -> bool:
    if (not inputs_present):
        return False
    return receipt_not_older


def cold_route_command_supported(registered: bool, exact_match: bool, missing_tokens: int) -> bool:
    if (not registered):
        return False
    if exact_match:
        return True
    return (missing_tokens == 0)


def cold_route_map_outcome(
    route_shape_clean: bool,
    negatives_complete: bool,
    scan_clean: bool,
    source_admissible: bool,
    route_replay_passes: bool,
) -> bool:
    if (not route_shape_clean):
        return False
    if (not negatives_complete):
        return False
    if (not scan_clean):
        return False
    if (not source_admissible):
        return False
    return route_replay_passes


def cold_route_mechanism_supported(has_signals: bool, has_blocked_signal: bool) -> bool:
    if (not has_signals):
        return False
    return (not has_blocked_signal)


def cold_route_source_replay_outcome(
    command_supported: bool,
    docs_supported: bool,
    receipts_supported: bool,
    signals_supported: bool,
) -> bool:
    if (not command_supported):
        return False
    if (not docs_supported):
        return False
    if (not receipts_supported):
        return False
    return signals_supported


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


def concurrency_engine_composition_outcome(
    original_passes: bool,
    failure_matrix_passes: bool,
    bridge_membrane_passes: bool,
    ledger_seed_passes: bool,
    claim_lens_passes: bool,
    closure_lens_passes: bool,
    engine_ids_complete: bool,
) -> bool:
    if (not original_passes):
        return False
    if (not failure_matrix_passes):
        return False
    if (not bridge_membrane_passes):
        return False
    if (not ledger_seed_passes):
        return False
    if (not claim_lens_passes):
        return False
    if (not closure_lens_passes):
        return False
    return engine_ids_complete


def concurrency_failure_matrix_outcome(
    original_passes: bool,
    cases_match: bool,
    accepts_match: bool,
    blocks_sufficient: bool,
    repairs_sufficient: bool,
    sources_sufficient: bool,
    failure_classes_complete: bool,
) -> bool:
    if (not original_passes):
        return False
    if (not cases_match):
        return False
    if (not accepts_match):
        return False
    if (not blocks_sufficient):
        return False
    if (not repairs_sufficient):
        return False
    if (not sources_sufficient):
        return False
    return failure_classes_complete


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


def corpus_readiness_outcome(
    negatives_complete: bool,
    scan_clean: bool,
    source_imports_pass: bool,
    findings_expected: bool,
) -> bool:
    if (not negatives_complete):
        return False
    if (not scan_clean):
        return False
    if (not source_imports_pass):
        return False
    return findings_expected


def corpus_source_import_counts(
    target_exists: bool,
    target_digest_matches: bool,
    source_not_disproved: bool,
    relation_not_disproved: bool,
) -> bool:
    if (not target_exists):
        return False
    if (not target_digest_matches):
        return False
    if (not source_not_disproved):
        return False
    return relation_not_disproved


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


def coverage_earns_full_recompute_rank(
    debt_recomputed: bool,
    provenance_ok: bool,
    kind_atlas_recomputed: bool,
    protocol_ok: bool,
    graph_crosscheck_satisfied: bool,
) -> bool:
    if (not debt_recomputed):
        return False
    return (((provenance_ok and kind_atlas_recomputed) and protocol_ok) and graph_crosscheck_satisfied)


def coverage_projection_exercise_ready(
    input_and_graph_clear: bool,
    entity_sources_resolve: bool,
    graph_crosscheck_clear: bool,
    declared_counts_match: bool,
    kind_roster_complete: bool,
    kind_roster_backed: bool,
    kind_roster_matches: bool,
    id_debt_matches: bool,
    count_debt_sufficient: bool,
    absence_claim_clear: bool,
) -> bool:
    if (not input_and_graph_clear):
        return False
    return ((((((((entity_sources_resolve and graph_crosscheck_clear) and declared_counts_match) and kind_roster_complete) and kind_roster_backed) and kind_roster_matches) and id_debt_matches) and count_debt_sufficient) and absence_claim_clear)


def credits_retrieval_hit(hits: int, needed: int, proof_passed: bool) -> bool:
    if (needed == 0):
        return False
    if (hits < needed):
        return False
    return proof_passed


def crown_final_receipt_passes(pre_scan_passed: bool, body_scan_clear: bool) -> bool:
    if (not pre_scan_passed):
        return False
    return body_scan_clear


def crown_live_normalized_digest_matches(
    normalized_relation: bool,
    target_digest: bool,
    source_digest: bool,
    original_digest: bool,
    transform_declaration: bool,
) -> bool:
    if (not normalized_relation):
        return False
    if (not target_digest):
        return False
    if (not source_digest):
        return False
    if (not original_digest):
        return False
    return transform_declaration


def crown_may_run_evaluators(
    source_passed: bool,
    has_omissions: bool,
    refactor_allowed: bool,
) -> bool:
    if (not source_passed):
        return False
    if (not has_omissions):
        return True
    return refactor_allowed


def crown_negative_suite_passes(
    fixtures_clear: bool,
    semantic_status_clear: bool,
    codes_clear: bool,
) -> bool:
    if (not fixtures_clear):
        return False
    if (not semantic_status_clear):
        return False
    return codes_clear


def crown_offline_exact_digest_matches(
    source_required: bool,
    source_exists: bool,
    manifest_digest: bool,
) -> bool:
    if (source_required or source_exists):
        return False
    return manifest_digest


def crown_offline_normalized_digest_matches(
    target_digest: bool,
    declared_source_digest: bool,
    transform_declaration: bool,
) -> bool:
    if (not target_digest):
        return False
    if (not declared_source_digest):
        return False
    return transform_declaration


def crown_pre_body_scan_passes(
    inputs_clear: bool,
    source_clear: bool,
    exercise_clear: bool,
    negatives_clear: bool,
    reconciliation_clear: bool,
    fixture_scan_clear: bool,
) -> bool:
    if (not inputs_clear):
        return False
    if (not source_clear):
        return False
    if (not exercise_clear):
        return False
    if (not negatives_clear):
        return False
    if (not reconciliation_clear):
        return False
    return fixture_scan_clear


def crown_receipt_body_scan_passes(forbidden_keys: bool, private_markers: bool) -> bool:
    if forbidden_keys:
        return False
    return (not private_markers)


def crown_section_needs_finding(nonpass: bool, has_findings: bool) -> bool:
    if (not nonpass):
        return False
    return (not has_findings)


def crown_source_manifest_passes(
    manifest_clear: bool,
    modules_clear: bool,
    source_scan_clear: bool,
) -> bool:
    if (not manifest_clear):
        return False
    if (not modules_clear):
        return False
    return source_scan_clear


def crown_tolerates_live_copy_drift(
    drift: bool,
    manifest_digest: bool,
    active_claim: bool,
    dirty: bool,
) -> bool:
    if ((not drift) or (not manifest_digest)):
        return False
    return (active_claim or dirty)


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


def diagnostic_bundle_receipt_current(
    schema_matches: bool,
    owner_matches: bool,
    mode_matches: bool,
    basis_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    return ((owner_matches and mode_matches) and basis_matches)


def diagnostic_evidence_bundle_ready(
    scan_clear: bool,
    artifacts_ok: bool,
    source_bodies_ok: bool,
    findings_clear: bool,
    accepted_evidence_present: bool,
    rejected_evidence_absent: bool,
    diagnostics_ok: bool,
    no_provider_claim: bool,
) -> bool:
    if (not scan_clear):
        return False
    return ((((((artifacts_ok and source_bodies_ok) and findings_clear) and accepted_evidence_present) and rejected_evidence_absent) and diagnostics_ok) and no_provider_claim)


def diagnostic_fixture_ready(
    negative_cases_covered: bool,
    scan_clear: bool,
    diagnostics_ok: bool,
) -> bool:
    if (not negative_cases_covered):
        return False
    return (scan_clear and diagnostics_ok)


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


def doctrine_fact_exercise_outcome(
    inputs_loaded: bool,
    numeric_checks_clean: bool,
    fact_count_matches: bool,
    code_loci_clean: bool,
    dag_refs_known: bool,
) -> bool:
    if (not inputs_loaded):
        return False
    if (not numeric_checks_clean):
        return False
    if (not fact_count_matches):
        return False
    if (not code_loci_clean):
        return False
    return dag_refs_known


def doctrine_mutated_exercise_outcome(
    source_manifest_clean: bool,
    payloads_clean: bool,
    mutation_recognized: bool,
    exercise_clean: bool,
) -> bool:
    if (not source_manifest_clean):
        return False
    if (not payloads_clean):
        return False
    if (not mutation_recognized):
        return False
    return exercise_clean


def doctrine_numeric_binding_evidence(blocking_count: int, detector_count: int) -> bool:
    if (blocking_count != 0):
        return False
    return (detector_count > 0)


def dogfood_receipt_reference_matches(exact_ref: bool, stem_matches: bool) -> bool:
    if exact_ref:
        return True
    return stem_matches


def drift_stale_digest_observed(stale_present: bool, differs: bool) -> bool:
    if (not stale_present):
        return False
    return differs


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


def egress_positive_case_outcome(expected_clean: bool, observed_clean: bool) -> bool:
    if (not expected_clean):
        return False
    return observed_clean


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


def egress_reports_violating_diagnostic(row_is_mapping: bool, violation_reported: bool) -> bool:
    if (not row_is_mapping):
        return False
    return violation_reported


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


def engine_room_controller_complete(staged_passes: bool, shared_integration_present: bool) -> bool:
    if (not staged_passes):
        return False
    return shared_integration_present


def engine_room_exercises_outcome(has_exercises: bool, all_exercises_pass: bool) -> bool:
    if (not has_exercises):
        return False
    return all_exercises_pass


def engine_room_fixture_outcome(
    has_positive_case: bool,
    positives_pass: bool,
    negatives_rejected: bool,
) -> bool:
    if (not has_positive_case):
        return False
    if (not positives_pass):
        return False
    return negatives_rejected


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


def fact_provider_fixture_outcome(
    has_positive_cases: bool,
    has_negative_cases: bool,
    positives_pass: bool,
    negatives_pass: bool,
    negative_ids_complete: bool,
) -> bool:
    if (not has_positive_cases):
        return False
    if (not has_negative_cases):
        return False
    if (not positives_pass):
        return False
    if (not negatives_pass):
        return False
    return negative_ids_complete


def fact_provider_negative_outcome(
    expected_ok: bool,
    expectations_met: bool,
    degraded: bool,
    error_marker_matches: bool,
) -> bool:
    if expected_ok:
        return False
    if (not expectations_met):
        return False
    if (not degraded):
        return False
    return error_marker_matches


def fact_provider_positive_outcome(
    expected_ok: bool,
    expectations_met: bool,
    status_ok: bool,
) -> bool:
    if (not expected_ok):
        return False
    if (not expectations_met):
        return False
    return status_ok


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


def flag_declared_tactic_selection_mismatch(
    declaration_present: bool,
    selection_differs: bool,
) -> bool:
    if (not declaration_present):
        return False
    return selection_differs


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


def flag_post_execution_route_claim(post_stage: bool, explicit_post_execution: bool) -> bool:
    if post_stage:
        return True
    return explicit_post_execution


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


def flag_readiness_unbound_tactic_probe(synthetic_probe: bool, evidence_bound: bool) -> bool:
    if evidence_bound:
        return False
    return synthetic_probe


def flag_readiness_unprobed_tactic(available_claim: bool, has_probe_receipt: bool) -> bool:
    if has_probe_receipt:
        return False
    return available_claim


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


def governance_apply_compiler_exercise_pass(
    expected_operations: bool,
    malformed_refused: bool,
) -> bool:
    if (not expected_operations):
        return False
    return malformed_refused


def governance_capsule_exercise_pass(
    mechanisms_pass: bool,
    no_echo_risk: bool,
    source_count_matches: bool,
) -> bool:
    if (not mechanisms_pass):
        return False
    if (not no_echo_risk):
        return False
    return source_count_matches


def governance_front_door_needs_patch(
    persona_failure: bool,
    route_failure: bool,
    persona_warning: bool,
    route_warning: bool,
) -> bool:
    return (((persona_failure or route_failure) or persona_warning) or route_warning)


def governance_group_blocks_from_dependencies(
    has_dependencies: bool,
    requires_all: bool,
    all_blocking: bool,
    any_blocking: bool,
) -> bool:
    return (has_dependencies and ((requires_all and all_blocking) or ((not requires_all) and any_blocking)))


def governance_horizon_example_pass(weekend_resolved: bool, invalid_refused: bool) -> bool:
    if (not weekend_resolved):
        return False
    return invalid_refused


def governance_integrity_row_keep(mechanism_pass: bool, negative_probes_computed: bool) -> bool:
    if (not mechanism_pass):
        return False
    return negative_probes_computed


def governance_intent_prohibits_writes(
    diagnostic: bool,
    ledger_route: bool,
    mutation_intent: bool,
) -> bool:
    if diagnostic:
        return True
    return (ledger_route and (not mutation_intent))


def governance_mutation_exercise_pass(
    patch_allowed: bool,
    writes_prohibited: bool,
    budget_blocked: bool,
) -> bool:
    if (not patch_allowed):
        return False
    if (not writes_prohibited):
        return False
    return budget_blocked


def governance_negative_evidence_admitted(sources_pass: bool, probe_computed: bool) -> bool:
    if (not sources_pass):
        return False
    return probe_computed


def governance_receipt_exercise_pass(live_only_safe: bool, stable_changes_observed: bool) -> bool:
    if (not live_only_safe):
        return False
    return stable_changes_observed


def governance_release_exercise_pass(
    has_operational: bool,
    has_authority: bool,
    has_switch: bool,
    release_refused: bool,
) -> bool:
    if (not has_operational):
        return False
    if (not has_authority):
        return False
    if (not has_switch):
        return False
    return release_refused


def governance_reviewer_exercise_pass(
    decision_matches: bool,
    personas_pass: bool,
    routes_pass: bool,
    boundary_warning: bool,
) -> bool:
    if (not decision_matches):
        return False
    if (not personas_pass):
        return False
    if (not routes_pass):
        return False
    return boundary_warning


def governance_role_aware_example_pass(
    one_blocked: bool,
    downstream_blocked: bool,
    synthesis_continues: bool,
    quality_continues: bool,
) -> bool:
    if (not one_blocked):
        return False
    if (not downstream_blocked):
        return False
    if (not synthesis_continues):
        return False
    return quality_continues


def governance_session_wave_example_pass(
    skipped_after_dependency: bool,
    aborted_after_stop: bool,
) -> bool:
    if (not skipped_after_dependency):
        return False
    return aborted_after_stop


def governed_authorization_report_ready(
    negatives_covered: bool,
    scan_clear: bool,
    evidence_ready: bool,
    effects_ready: bool,
    source_imports_satisfied: bool,
) -> bool:
    if (not negatives_covered):
        return False
    return (((scan_clear and evidence_ready) and effects_ready) and source_imports_satisfied)


def governed_cached_basis_current(basis_matches: bool, complete_inputs: bool) -> bool:
    if (not basis_matches):
        return False
    return complete_inputs


def governed_cached_metadata_eligible(
    schema_matches: bool,
    owner_matches: bool,
    receipt_passed: bool,
    mode_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    return ((owner_matches and receipt_passed) and mode_matches)


def governed_effect_stages_pass(
    records_ok: bool,
    effects_ok: bool,
    rollback_ok: bool,
    replay_ok: bool,
) -> bool:
    if (not records_ok):
        return False
    return ((effects_ok and rollback_ok) and replay_ok)


def governed_evidence_stages_pass(
    projection_ok: bool,
    policy_ok: bool,
    proof_ok: bool,
    verdicts_ok: bool,
    proposals_ok: bool,
) -> bool:
    if (not projection_ok):
        return False
    return (((policy_ok and proof_ok) and verdicts_ok) and proposals_ok)


def governed_proposal_floor_present(
    three_authorized: bool,
    action_classes_covered: bool,
    two_effect_proposals: bool,
) -> bool:
    if (not three_authorized):
        return False
    return (action_classes_covered and two_effect_proposals)


def governed_proposal_stage_ready(proposal_floor_met: bool, positive_proposals_clear: bool) -> bool:
    if (not proposal_floor_met):
        return False
    return positive_proposals_clear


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


def lab_public_report_policy_verdict(
    publication_flags_ok: bool,
    recorded_check_passes: bool,
) -> bool:
    if (not publication_flags_ok):
        return False
    return recorded_check_passes


def lab_public_report_table_verdict(
    table_one: bool,
    table_two: bool,
    table_three: bool,
    table_four: bool,
    findings_clear: bool,
    body_free: bool,
    negatives_complete: bool,
) -> bool:
    if (not table_one):
        return False
    if (not table_two):
        return False
    if (not table_three):
        return False
    if (not table_four):
        return False
    if (not findings_clear):
        return False
    if (not body_free):
        return False
    return negatives_complete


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


def landing_cache_basis_current(
    basis_present: bool,
    digest_matches: bool,
    inputs_present: bool,
) -> bool:
    if (not basis_present):
        return False
    if (not digest_matches):
        return False
    return inputs_present


def landing_cache_identity_matches(
    schema_matches: bool,
    organ_matches: bool,
    export_mode_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    if (not organ_matches):
        return False
    return export_mode_matches


def landing_missing_head_advance(claimed_landed: bool, unchanged_head: bool) -> bool:
    if (not claimed_landed):
        return False
    return unchanged_head


def landing_replay_outcome(
    negatives_complete: bool,
    scan_clean: bool,
    source_admissible: bool,
    projection_passes: bool,
    landing_policy_passes: bool,
    workflow_runs_pass: bool,
) -> bool:
    if (not negatives_complete):
        return False
    if (not scan_clean):
        return False
    if (not source_admissible):
        return False
    if (not projection_passes):
        return False
    if (not landing_policy_passes):
        return False
    return workflow_runs_pass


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


def macro_import_bundle_verdict(
    negative_complete: bool,
    scan_clean: bool,
    protocol_ok: bool,
    cleaning_ok: bool,
    plan_ok: bool,
    severance_ok: bool,
) -> bool:
    if (not negative_complete):
        return False
    if (not scan_clean):
        return False
    if (not protocol_ok):
        return False
    if (not cleaning_ok):
        return False
    if (not plan_ok):
        return False
    return severance_ok


def match_actor_delta(source: int, predicted: int, delta: int) -> bool:
    if (predicted < source):
        return False
    return (_checked_u32(predicted - source) == delta)


def match_prompt_flow_public_receipt(
    schema_matches: bool,
    organ_matches: bool,
    passed: bool,
    bundle_mode: bool,
) -> bool:
    if (not passed):
        return False
    if (not schema_matches):
        return False
    return (organ_matches and bundle_mode)


def match_simulated_actor_counts(predicted: int, actual: int, reported: int, observed: int) -> bool:
    if (predicted != actual):
        return False
    return (reported == observed)


def match_structural_reference_authority(
    members_match: bool,
    memory_matches: bool,
    authority_clear: bool,
) -> bool:
    if ((not members_match) or (not memory_matches)):
        return False
    return authority_clear


def match_structural_reference_members(
    winner_confirmed: bool,
    loser_refuted: bool,
    loser_valid: bool,
    control_marked: bool,
    control_unconfirmed: bool,
) -> bool:
    if ((((not winner_confirmed) or (not loser_refuted)) or (not loser_valid)) or (not control_marked)):
        return False
    return control_unconfirmed


def matches_synthesis_barrier(synthesis_count: int, label_matches: bool) -> bool:
    if (synthesis_count != 1):
        return False
    return label_matches


def mcp_public_replay_evidence_passes(
    calls_ok: bool,
    results_ok: bool,
    side_effects_ok: bool,
    cold_replay_ok: bool,
    trace_ok: bool,
) -> bool:
    if (not calls_ok):
        return False
    if (not results_ok):
        return False
    if (not side_effects_ok):
        return False
    if (not cold_replay_ok):
        return False
    return trace_ok


def mcp_public_tool_receipt_passes(
    negatives_complete: bool,
    scan_clear: bool,
    projection_ok: bool,
    policy_ok: bool,
    manifest_ok: bool,
    evidence_ok: bool,
    source_ok: bool,
) -> bool:
    if (not negatives_complete):
        return False
    if (not scan_clear):
        return False
    if (not projection_ok):
        return False
    if (not policy_ok):
        return False
    if (not manifest_ok):
        return False
    if (not evidence_ok):
        return False
    return source_ok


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


def memory_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    public_agent_execution_trace: bool,
    projection: bool,
    memory_policy: bool,
    episodes: bool,
    replays: bool,
    source_imports: bool,
) -> bool:
    if (not negatives_matched):
        return False
    if (not scan_clear):
        return False
    if (not public_agent_execution_trace):
        return False
    if (not projection):
        return False
    if (not memory_policy):
        return False
    if (not episodes):
        return False
    if (not replays):
        return False
    return source_imports


def memory_receipt_basis_reusable(digest_matches: bool, all_paths_present: bool) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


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


def metabolism_queue_suite_verdict(
    has_positives: bool,
    has_negatives: bool,
    all_positives_pass: bool,
    all_negatives_observed: bool,
    required_negatives_present: bool,
) -> bool:
    if (not has_positives):
        return False
    if (not has_negatives):
        return False
    if (not all_positives_pass):
        return False
    if (not all_negatives_observed):
        return False
    return required_negatives_present


def mission_work_spine_bundle_verdict(
    scan_ok: bool,
    findings_clear: bool,
    workitems_present: bool,
    accepted_claims_present: bool,
    imports_ok: bool,
    actions_in_order: bool,
    preflight_ok: bool,
    real_snapshot_ok: bool,
) -> bool:
    if (not scan_ok):
        return False
    if (not findings_clear):
        return False
    if (not workitems_present):
        return False
    if (not accepted_claims_present):
        return False
    if (not imports_ok):
        return False
    if (not actions_in_order):
        return False
    if (not preflight_ok):
        return False
    return real_snapshot_ok


def mission_work_spine_fixture_verdict(
    negatives_present: bool,
    scan_ok: bool,
    real_snapshot_ok: bool,
) -> bool:
    if (not negatives_present):
        return False
    if (not scan_ok):
        return False
    return real_snapshot_ok


def mission_work_spine_source_imports_pass(
    task_ledger_ok: bool,
    work_ledger_ok: bool,
    checkpoint_ok: bool,
    mission_control_ok: bool,
) -> bool:
    if (not task_ledger_ok):
        return False
    if (not work_ledger_ok):
        return False
    if (not checkpoint_ok):
        return False
    return mission_control_ok


def monitor_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    projection: bool,
    monitor_policy: bool,
    trajectories: bool,
    observations: bool,
    public_trace_validation: bool,
    source_module_manifest: bool,
) -> bool:
    if (not negatives_matched):
        return False
    if (not scan_clear):
        return False
    if (not projection):
        return False
    if (not monitor_policy):
        return False
    if (not trajectories):
        return False
    if (not observations):
        return False
    if (not public_trace_validation):
        return False
    return source_module_manifest


def monitor_receipt_basis_reusable(digest_matches: bool, all_paths_present: bool) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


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


def navigation_collect_latency_failure(
    status_is_failure: bool,
    marker_already_collected: bool,
) -> bool:
    if (not status_is_failure):
        return False
    return (not marker_already_collected)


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


def navigation_route_plane_bundle_verdict(
    scan_ok: bool,
    findings_clear: bool,
    route_selected: bool,
    sources_ok: bool,
    lease_ok: bool,
    entry_floor_ok: bool,
    passport_ok: bool,
    schema_matches: bool,
) -> bool:
    if (not scan_ok):
        return False
    if (not findings_clear):
        return False
    if (not route_selected):
        return False
    if (not sources_ok):
        return False
    if (not lease_ok):
        return False
    if (not entry_floor_ok):
        return False
    if (not passport_ok):
        return False
    return schema_matches


def navigation_route_plane_fixture_verdict(negatives_present: bool, scan_ok: bool) -> bool:
    if (not negatives_present):
        return False
    return scan_ok


def observability_action_trace_report_pass(
    positive_diagnostics_clear: bool,
    expected_cases_seen: bool,
    clear_scan: bool,
    sources_pass: bool,
) -> bool:
    if (not positive_diagnostics_clear):
        return False
    if (not expected_cases_seen):
        return False
    if (not clear_scan):
        return False
    return sources_pass


def observability_bundle_basis_reusable(basis_matches: bool, inputs_present: bool) -> bool:
    if (not basis_matches):
        return False
    return inputs_present


def observability_bundle_public_report_pass(
    clear_scan: bool,
    clean_diagnostics: bool,
    route_event_present: bool,
    path_observation_present: bool,
    session_diagnostic_present: bool,
    covered_hook_present: bool,
    actor_check_present: bool,
    process_audit_present: bool,
    policy_pass: bool,
    sources_pass: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not clean_diagnostics):
        return False
    if (not route_event_present):
        return False
    if (not path_observation_present):
        return False
    if (not session_diagnostic_present):
        return False
    if (not covered_hook_present):
        return False
    if (not actor_check_present):
        return False
    if (not process_audit_present):
        return False
    if (not policy_pass):
        return False
    return sources_pass


def observability_fanin_report_pass(
    clear_scan: bool,
    diagnostics_clear: bool,
    sources_pass: bool,
    enough_packets: bool,
    enough_workers: bool,
    join_present: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not diagnostics_clear):
        return False
    if (not sources_pass):
        return False
    if (not enough_packets):
        return False
    if (not enough_workers):
        return False
    return join_present


def observability_fixture_report_pass(
    expected_cases_seen: bool,
    clear_scan: bool,
    route_pass: bool,
    hook_pass: bool,
    analytics_pass: bool,
    optional_sources_pass: bool,
    principle_pass: bool,
    egress_pass: bool,
) -> bool:
    if (not expected_cases_seen):
        return False
    if (not clear_scan):
        return False
    if (not route_pass):
        return False
    if (not hook_pass):
        return False
    if (not analytics_pass):
        return False
    if (not optional_sources_pass):
        return False
    if (not principle_pass):
        return False
    return egress_pass


def observability_harness_audit_pass(
    clear_scan: bool,
    diagnostics_clear: bool,
    sources_pass: bool,
    policy_pass: bool,
    enough_snapshots: bool,
    rows_present: bool,
    enough_observed_findings: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not diagnostics_clear):
        return False
    if (not sources_pass):
        return False
    if (not policy_pass):
        return False
    if (not enough_snapshots):
        return False
    if (not rows_present):
        return False
    return enough_observed_findings


def observability_heartbeat_report_pass(
    clear_scan: bool,
    view_pass: bool,
    sources_pass: bool,
    diagnostics_clear: bool,
    enough_heartbeats: bool,
    all_valid: bool,
    all_exact_shape: bool,
    duplicate_observed: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not view_pass):
        return False
    if (not sources_pass):
        return False
    if (not diagnostics_clear):
        return False
    if (not enough_heartbeats):
        return False
    if (not all_valid):
        return False
    if (not all_exact_shape):
        return False
    return duplicate_observed


def observability_resume_report_pass(
    clear_scan: bool,
    view_pass: bool,
    sources_pass: bool,
    diagnostics_clear: bool,
    enough_resume_jobs: bool,
    enough_trigger_writes: bool,
    all_triggers_no_send: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not view_pass):
        return False
    if (not sources_pass):
        return False
    if (not diagnostics_clear):
        return False
    if (not enough_resume_jobs):
        return False
    if (not enough_trigger_writes):
        return False
    return all_triggers_no_send


def observability_route_compliance_report_pass(
    clear_scan: bool,
    structural_diagnostics_clear: bool,
    route_rows_present: bool,
    expected_cases_seen: bool,
    analytics_pass: bool,
    expected_contract_pass: bool,
    sources_pass: bool,
    policy_pass: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not structural_diagnostics_clear):
        return False
    if (not route_rows_present):
        return False
    if (not expected_cases_seen):
        return False
    if (not analytics_pass):
        return False
    if (not expected_contract_pass):
        return False
    if (not sources_pass):
        return False
    return policy_pass


def observability_route_repair_report_pass(
    clear_scan: bool,
    view_pass: bool,
    sources_pass: bool,
    diagnostics_clear: bool,
    enough_patterns: bool,
    all_top_patterns_covered: bool,
    route_per_pattern: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not view_pass):
        return False
    if (not sources_pass):
        return False
    if (not diagnostics_clear):
        return False
    if (not enough_patterns):
        return False
    if (not all_top_patterns_covered):
        return False
    return route_per_pattern


def observability_session_attribution_pass(
    clear_scan: bool,
    diagnostics_clear: bool,
    sources_pass: bool,
    active_sessions_present: bool,
    ledger_sessions_present: bool,
    rows_present: bool,
    matched_sessions_present: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not diagnostics_clear):
        return False
    if (not sources_pass):
        return False
    if (not active_sessions_present):
        return False
    if (not ledger_sessions_present):
        return False
    if (not rows_present):
        return False
    return matched_sessions_present


def observability_store_report_pass(
    clear_scan: bool,
    view_pass: bool,
    sources_pass: bool,
    diagnostics_clear: bool,
    enough_events: bool,
    enough_sessions: bool,
    enough_digests: bool,
    enough_decisions: bool,
) -> bool:
    if (not clear_scan):
        return False
    if (not view_pass):
        return False
    if (not sources_pass):
        return False
    if (not diagnostics_clear):
        return False
    if (not enough_events):
        return False
    if (not enough_sessions):
        return False
    if (not enough_digests):
        return False
    return enough_decisions


def observe_bridge_dag_negative_case(
    validator_rejected: bool,
    expectation_matches: bool,
    required_codes_present: bool,
) -> bool:
    if ((not validator_rejected) or (not expectation_matches)):
        return False
    return required_codes_present


def observe_bridge_dag_positive_case(validator_accepted: bool, expectation_matches: bool) -> bool:
    if (not validator_accepted):
        return False
    return expectation_matches


def observe_candidate_gate_refusal(refused: bool, gate_missing: bool) -> bool:
    if (not refused):
        return False
    return gate_missing


def observe_forecast_hln_negative_case(
    hln_case: bool,
    reported_refusal: bool,
    expected_reason: bool,
) -> bool:
    if (not hln_case):
        return False
    return (reported_refusal and expected_reason)


def observe_lab_question_output_refusal(red_status: bool, marker_observed: bool) -> bool:
    if (not red_status):
        return False
    return marker_observed


def observe_readonly_campaign_draft(process_succeeded: bool, draft_emitted: bool) -> bool:
    if (not process_succeeded):
        return False
    return draft_emitted


def observe_secondary_extreme_momentum_rejection(
    reference_passed: bool,
    rejection_observed: bool,
) -> bool:
    if (not reference_passed):
        return False
    return rejection_observed


def observe_secondary_resolved_market_rejection(
    reference_passed: bool,
    rejection_observed: bool,
) -> bool:
    if (not reference_passed):
        return False
    return rejection_observed


def observe_secondary_sorted_book_trap_rejection(
    reference_passed: bool,
    rejection_observed: bool,
) -> bool:
    if (not reference_passed):
        return False
    return rejection_observed


def observes_expected_retrieval_decoy(expected: bool, incomplete_recall: bool) -> bool:
    if (not expected):
        return False
    return incomplete_recall


def operator_registry_cache_reusable(
    basis_present: bool,
    digest_matches: bool,
    all_inputs_present: bool,
) -> bool:
    if (not basis_present):
        return False
    if (not digest_matches):
        return False
    return all_inputs_present


def operator_registry_outcome(
    positive_records_clean: bool,
    negatives_complete: bool,
    scan_clean: bool,
    source_admissible: bool,
) -> bool:
    if (not positive_records_clean):
        return False
    if (not negatives_complete):
        return False
    if (not scan_clean):
        return False
    return source_admissible


def packed_total(used: int, item: int, budget: int) -> int:
    if fits_recipe_section(used, item, budget):
        return _checked_u32(used + item)
    return used


def pass_audio_probe_stages(
    numeric_reference_clean: bool,
    byte_reference_clean: bool,
    negative_exercises_clean: bool,
) -> bool:
    if ((not numeric_reference_clean) or (not byte_reference_clean)):
        return False
    return negative_exercises_clean


def pass_batch4_proof_authority_exercise(
    probe_valid: bool,
    modules_present: bool,
    no_missing_mechanisms: bool,
    no_extra_mechanisms: bool,
    mechanism_anchors_clear: bool,
    bundles_pass: bool,
    static_scan_clear: bool,
    compile_probe_clear: bool,
    source_manifest_ok: bool,
) -> bool:
    if (not probe_valid):
        return False
    if (not modules_present):
        return False
    if (not no_missing_mechanisms):
        return False
    if (not no_extra_mechanisms):
        return False
    if (not mechanism_anchors_clear):
        return False
    if (not bundles_pass):
        return False
    if (not static_scan_clear):
        return False
    if (not compile_probe_clear):
        return False
    return source_manifest_ok


def pass_batch5_authority_systems_exercise(
    required_sources_present: bool,
    receipt_validator_passes: bool,
    scope_replay_passes: bool,
    proof_contract_passes: bool,
    orphan_reaper_passes: bool,
    settlement_passes: bool,
    trace_compaction_passes: bool,
    blast_radius_passes: bool,
    doctrine_graph_passes: bool,
) -> bool:
    if (not required_sources_present):
        return False
    if (not receipt_validator_passes):
        return False
    if (not scope_replay_passes):
        return False
    if (not proof_contract_passes):
        return False
    if (not orphan_reaper_passes):
        return False
    if (not settlement_passes):
        return False
    if (not trace_compaction_passes):
        return False
    if (not blast_radius_passes):
        return False
    return doctrine_graph_passes


def pass_batch5_blast_radius_witness(
    target_has_dependents: bool,
    leaf_has_dependents: bool,
) -> bool:
    if (not target_has_dependents):
        return False
    return (not leaf_has_dependents)


def pass_batch5_doctrine_drift_witness(deleted_path_seen: bool, tombstone_seen: bool) -> bool:
    if (not deleted_path_seen):
        return False
    return tombstone_seen


def pass_batch5_trace_pointer_witness(body_omitted: bool, pointer_present: bool) -> bool:
    if (not body_omitted):
        return False
    return pointer_present


def pass_batch6_handoff_exercise(
    related_score_high: bool,
    containment_seen: bool,
    unrelated_score_low: bool,
) -> bool:
    if (not related_score_high):
        return False
    if (not containment_seen):
        return False
    return unrelated_score_low


def pass_batch6_keyphrase_exercise(
    phrases_found: bool,
    only_stopwords: bool,
    salvage_present: bool,
) -> bool:
    if (not phrases_found):
        return False
    if only_stopwords:
        return False
    return salvage_present


def pass_batch6_primitive_source_witness(
    required_modules_present: bool,
    required_anchors_present: bool,
) -> bool:
    if (not required_modules_present):
        return False
    return required_anchors_present


def pass_batch6_primitives_exercise(
    probe_input_clear: bool,
    modules_complete: bool,
    no_missing_mechanisms: bool,
    no_extra_mechanisms: bool,
    mechanism_anchors_pass: bool,
    source_exercises_pass: bool,
) -> bool:
    if (not probe_input_clear):
        return False
    if (not modules_complete):
        return False
    if (not no_missing_mechanisms):
        return False
    if (not no_extra_mechanisms):
        return False
    if (not mechanism_anchors_pass):
        return False
    return source_exercises_pass


def pass_batch6_temporal_join_exercise(
    video_at_expected_time: bool,
    pause_at_expected_time: bool,
) -> bool:
    if (not video_at_expected_time):
        return False
    return pause_at_expected_time


def pass_batch6_window_merge_exercise(appended_tail: bool, remerge_count_preserved: bool) -> bool:
    if (not appended_tail):
        return False
    return remerge_count_preserved


def pass_batch7_macro_exercise(engines_pass: bool, expected_roster_observed: bool) -> bool:
    if (not engines_pass):
        return False
    return expected_roster_observed


def pass_batch7_pagerank_witness(rank_mass_normalized: bool, missing_graph_empty: bool) -> bool:
    if (not rank_mass_normalized):
        return False
    return missing_graph_empty


def pass_batch7_release_root_witness(functions_present: bool, missing_ref_reported: bool) -> bool:
    if (not functions_present):
        return False
    return missing_ref_reported


def pass_batch7_robust_center_witness(
    robust_center_correct: bool,
    mean_shows_outlier: bool,
    scale_positive: bool,
) -> bool:
    if (not robust_center_correct):
        return False
    if (not mean_shows_outlier):
        return False
    return scale_positive


def pass_batch7_source_surgeon_witness(
    patch_matches_fixture: bool,
    context_mismatch_rejected: bool,
    syntax_error_rejected: bool,
) -> bool:
    if (not patch_matches_fixture):
        return False
    if (not context_mismatch_rejected):
        return False
    return syntax_error_rejected


def pass_belief_reward_evidence_admission(
    negative_cases_observed: bool,
    scan_clear: bool,
    trace_passed: bool,
    positive_findings_clear: bool,
) -> bool:
    if (((not negative_cases_observed) or (not scan_clear)) or (not trace_passed)):
        return False
    return positive_findings_clear


def pass_belief_reward_model_stages(
    projection_passed: bool,
    policy_passed: bool,
    episodes_passed: bool,
    beliefs_passed: bool,
    feedback_passed: bool,
    rewards_passed: bool,
    trajectories_passed: bool,
    cold_replay_passed: bool,
    semantics_passed: bool,
) -> bool:
    if ((((((((not projection_passed) or (not policy_passed)) or (not episodes_passed)) or (not beliefs_passed)) or (not feedback_passed)) or (not rewards_passed)) or (not trajectories_passed)) or (not cold_replay_passed)):
        return False
    return semantics_passed


def pass_belief_semantic_recompute(references_clean: bool, chains_clean: bool) -> bool:
    if (not references_clean):
        return False
    return chains_clean


def pass_bounded_campaign_packet(
    inputs_loaded: bool,
    policy_readonly: bool,
    readonly_builder_passed: bool,
    draft_observed: bool,
    candidates_present: bool,
    candidates_readonly: bool,
    no_repeat_digest: bool,
) -> bool:
    if ((((((not inputs_loaded) or (not policy_readonly)) or (not readonly_builder_passed)) or (not draft_observed)) or (not candidates_present)) or (not candidates_readonly)):
        return False
    return no_repeat_digest


def pass_bridge_dag_fixture_matrix(
    positive_present: bool,
    negative_present: bool,
    positive_passed: bool,
    negatives_observed: bool,
    required_negatives_present: bool,
) -> bool:
    if ((((not positive_present) or (not negative_present)) or (not positive_passed)) or (not negatives_observed)):
        return False
    return required_negatives_present


def pass_bridge_direct_validator_fixtures(fixtures_present: bool, expectations_met: bool) -> bool:
    if (not fixtures_present):
        return False
    return expectations_met


def pass_compliance_baseline_companion(baseline_present: bool, coverage_present: bool) -> bool:
    if (not baseline_present):
        return False
    return coverage_present


def pass_compliance_exercise_set(exercises_clean: bool, copied_source_complete: bool) -> bool:
    if (not exercises_clean):
        return False
    return copied_source_complete


def pass_compliance_observe_compile_helpers(
    text_count_matches: bool,
    mentions_match: bool,
    priorities_match: bool,
    questions_match: bool,
    source_present: bool,
) -> bool:
    if ((((not text_count_matches) or (not mentions_match)) or (not priorities_match)) or (not questions_match)):
        return False
    return source_present


def pass_compliance_pipeline_boundaries(
    dispatch_present: bool,
    processing_present: bool,
    select_emit_present: bool,
    truthful_receipt: bool,
) -> bool:
    if (((not dispatch_present) or (not processing_present)) or (not select_emit_present)):
        return False
    return truthful_receipt


def pass_compliance_registry_witness(
    registry_present: bool,
    self_audit_present: bool,
    bounded_builder_present: bool,
) -> bool:
    if ((not registry_present) or (not self_audit_present)):
        return False
    return bounded_builder_present


def pass_concurrency_path_witness(
    parent_child_overlap: bool,
    sibling_overlap: bool,
    normalized_path_present: bool,
) -> bool:
    if (sibling_overlap or (not parent_child_overlap)):
        return False
    return normalized_path_present


def pass_copied_lab_audit_exercise(
    green_reference: bool,
    red_reference: bool,
    question_mark_failed: bool,
    annotation_matches: bool,
) -> bool:
    if (((not green_reference) or (not red_reference)) or (not question_mark_failed)):
        return False
    return annotation_matches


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


def pass_dashboard_read_model_exercise(
    clean_payload: bool,
    validators_clear: bool,
    freshness_clear: bool,
    related_clear: bool,
) -> bool:
    if (not clean_payload):
        return False
    if (not validators_clear):
        return False
    if (not freshness_clear):
        return False
    return related_clear


def pass_dashboard_validator_witness(
    clean_payload_valid: bool,
    expected_rejections_observed: bool,
) -> bool:
    if (not clean_payload_valid):
        return False
    return expected_rejections_observed


def pass_demo_capture_bridge_witness(
    commands_present: bool,
    sorted_config: bool,
    interpreter_fallback: bool,
    helper_repo_bound: bool,
    host_output_bound: bool,
) -> bool:
    if (not commands_present):
        return False
    if (not sorted_config):
        return False
    if (not interpreter_fallback):
        return False
    if (not helper_repo_bound):
        return False
    return host_output_bound


def pass_demo_console_exercise(
    swift_build_passes: bool,
    recording_model_passes: bool,
    helper_bridge_passes: bool,
    recorder_store_passes: bool,
    hotkey_audio_passes: bool,
    transcription_passes: bool,
    module_count_sufficient: bool,
) -> bool:
    if (not swift_build_passes):
        return False
    if (not recording_model_passes):
        return False
    if (not helper_bridge_passes):
        return False
    if (not recorder_store_passes):
        return False
    if (not hotkey_audio_passes):
        return False
    if (not transcription_passes):
        return False
    return module_count_sufficient


def pass_demo_hotkey_meter_witness(hotkey_guard: bool, audio_gate: bool) -> bool:
    if (not hotkey_guard):
        return False
    return audio_gate


def pass_demo_transcription_witness(
    decode_config: bool,
    payload_schema: bool,
    srt_output: bool,
    missing_audio_guard: bool,
) -> bool:
    if (not decode_config):
        return False
    if (not payload_schema):
        return False
    if (not srt_output):
        return False
    return missing_audio_guard


def pass_drift_digest_matrix(
    current_digests_match: bool,
    stale_digests_differ: bool,
    no_duplicates: bool,
    no_missing: bool,
    no_unexpected: bool,
    count_matches: bool,
) -> bool:
    if (not current_digests_match):
        return False
    if (not stale_digests_differ):
        return False
    if (not no_duplicates):
        return False
    if (not no_missing):
        return False
    if (not no_unexpected):
        return False
    return count_matches


def pass_full_validator_entrypoint_witness(validator_ok: bool, checker_floor: bool) -> bool:
    if (not validator_ok):
        return False
    return checker_floor


def pass_live_drift_claim_ceiling(
    authority_flags_clear: bool,
    receipt_excludes_body: bool,
    exact_copy_only: bool,
) -> bool:
    if ((not authority_flags_clear) or (not receipt_excludes_body)):
        return False
    return exact_copy_only


def pass_live_drift_exercise(
    engines_clear: bool,
    engines_pass: bool,
    engine_roster_complete: bool,
    module_count_matches: bool,
) -> bool:
    if (not engines_clear):
        return False
    if (not engines_pass):
        return False
    if (not engine_roster_complete):
        return False
    return module_count_matches


def pass_live_readonly_campaign_builder(
    process_succeeded: bool,
    packet_kind_matches: bool,
    real_work: bool,
    targets_present: bool,
    digest_present: bool,
    no_write: bool,
) -> bool:
    if (((((not process_succeeded) or (not packet_kind_matches)) or (not real_work)) or (not targets_present)) or (not digest_present)):
        return False
    return no_write


def pass_macro_approval_witness(adjudicated_ok: bool, conflict_refused: bool) -> bool:
    if adjudicated_ok:
        return True
    return conflict_refused


def pass_macro_config_authority_witness(config_valid: bool, audit_clean: bool) -> bool:
    if (not config_valid):
        return False
    return audit_clean


def pass_macro_engine_capsule(
    mechanism_list_present: bool,
    fixture_present: bool,
    expected_mechanisms_present: bool,
    required_sources_present: bool,
    runtime_returned: bool,
    exercises_passed: bool,
) -> bool:
    if (((((not mechanism_list_present) or (not fixture_present)) or (not expected_mechanisms_present)) or (not required_sources_present)) or (not runtime_returned)):
        return False
    return exercises_passed


def pass_macro_worker_gate_pair(block_source_witness: bool, allow_source_witness: bool) -> bool:
    if (not block_source_witness):
        return False
    return allow_source_witness


def pass_market_fusion_refusal_witness(
    known_refused: bool,
    known_has_reason: bool,
    known_gate_found: bool,
    unknown_refused: bool,
    unknown_gate_missing: bool,
    malformed_refused: bool,
    malformed_gate_missing: bool,
) -> bool:
    if ((((((not known_refused) or (not known_has_reason)) or (not known_gate_found)) or (not unknown_refused)) or (not unknown_gate_missing)) or (not malformed_refused)):
        return False
    return malformed_gate_missing


def pass_oracle_quartet_materialization_witness(
    plan_status_blocked_until_source_nodes_exist: bool,
    prediction_reconciliation_aliasable: bool,
    deepest_missing_target_preserved: bool,
    materialize_alias_written: bool,
    alias_metadata_preserved: bool,
) -> bool:
    if (not plan_status_blocked_until_source_nodes_exist):
        return False
    if (not prediction_reconciliation_aliasable):
        return False
    if (not deepest_missing_target_preserved):
        return False
    if (not materialize_alias_written):
        return False
    return alias_metadata_preserved


def pass_oracle_sibling_exercise(
    source_verified: bool,
    tests_pass: bool,
    index_passes: bool,
    snapshot_passes: bool,
    truth_diff_passes: bool,
    quartet_passes: bool,
    test_engine_passes: bool,
) -> bool:
    if (not source_verified):
        return False
    if (not tests_pass):
        return False
    if (not index_passes):
        return False
    if (not snapshot_passes):
        return False
    if (not truth_diff_passes):
        return False
    if (not quartet_passes):
        return False
    return test_engine_passes


def pass_oracle_subject_index_witness(
    metadata_success: bool,
    valid_prediction_targets_sorted: bool,
    xom_has_stock_support: bool,
    xle_has_etf_support: bool,
    tlt_stays_contextual: bool,
    missing_admissible_support_target_preserved: bool,
    subject_price_map_hydrated: bool,
) -> bool:
    if (not metadata_success):
        return False
    if (not valid_prediction_targets_sorted):
        return False
    if (not xom_has_stock_support):
        return False
    if (not xle_has_etf_support):
        return False
    if (not tlt_stays_contextual):
        return False
    if (not missing_admissible_support_target_preserved):
        return False
    return subject_price_map_hydrated


def pass_oracle_subject_snapshot_witness(
    metadata_success: bool,
    source_artifact_id_preserved: bool,
    subject_run_id_preserved: bool,
    prediction_payload_hydrated: bool,
) -> bool:
    if (not metadata_success):
        return False
    if (not source_artifact_id_preserved):
        return False
    if (not subject_run_id_preserved):
        return False
    return prediction_payload_hydrated


def pass_oracle_test_witness(successful_exit: bool, passed_count: int) -> bool:
    if (not successful_exit):
        return False
    return (passed_count >= 7)


def pass_oracle_truth_diff_witness(
    metadata_success: bool,
    subject_as_of_preserved: bool,
    truth_as_of_preserved: bool,
    changed_series_ranked: bool,
    value_field_changed: bool,
    new_series_detected: bool,
    dropped_series_detected: bool,
) -> bool:
    if (not metadata_success):
        return False
    if (not subject_as_of_preserved):
        return False
    if (not truth_as_of_preserved):
        return False
    if (not changed_series_ranked):
        return False
    if (not value_field_changed):
        return False
    if (not new_series_detected):
        return False
    return dropped_series_detected


def pass_policy_capsule_exercises(
    manifest_matches: bool,
    module_set_complete: bool,
    exercise_results_clean: bool,
) -> bool:
    if ((not manifest_matches) or (not module_set_complete)):
        return False
    return exercise_results_clean


def pass_prediction_market_exercise(
    duplicate_pairs_agree: bool,
    board_witnesses_pass: bool,
    helpers_clear: bool,
) -> bool:
    if (not duplicate_pairs_agree):
        return False
    if (not board_witnesses_pass):
        return False
    return helpers_clear


def pass_prediction_provider_witnesses(
    multisignal_flags_match: bool,
    fred_flags_match: bool,
) -> bool:
    if (not multisignal_flags_match):
        return False
    return fred_flags_match


def pass_projection_drift_scan_gate(policy_and_evidence_clear: bool, scan_clear: bool) -> bool:
    if (not policy_and_evidence_clear):
        return False
    return scan_clear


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


def pass_release_claim_exercise(
    boundary_clear: bool,
    affirmative_blocks: bool,
    cli_fails_closed: bool,
    control_plane_blocks: bool,
) -> bool:
    if (not boundary_clear):
        return False
    if (not affirmative_blocks):
        return False
    if (not cli_fails_closed):
        return False
    return control_plane_blocks


def pass_reported_mathlib_probe(available: bool, leanpass: bool) -> bool:
    if (not available):
        return False
    return leanpass


def pass_saturation_before_receipt_scan(
    required_inputs_clear: bool,
    source_clear: bool,
    exercise_clear: bool,
    negatives_clear: bool,
    secrets_clear: bool,
) -> bool:
    if (not required_inputs_clear):
        return False
    if (not source_clear):
        return False
    if (not exercise_clear):
        return False
    if (not negatives_clear):
        return False
    return secrets_clear


def pass_saturation_exercise(
    expected_order: bool,
    mechanisms_pass: bool,
    required_modules: bool,
    no_echo_risk: bool,
) -> bool:
    if (not expected_order):
        return False
    if (not mechanisms_pass):
        return False
    if (not required_modules):
        return False
    return no_echo_risk


def pass_secondary_market_score(
    open_scores_positive: bool,
    resolved_score_zero: bool,
    lens_set_complete: bool,
) -> bool:
    if ((not open_scores_positive) or (not resolved_score_zero)):
        return False
    return lens_set_complete


def pass_secondary_runtime_exercise_set(engines_passed: bool, engine_set_present: bool) -> bool:
    if (not engines_passed):
        return False
    return engine_set_present


def pass_secondary_stockgrid_terms(
    positive_momentum: bool,
    extreme_refused: bool,
    zscores_match: bool,
    defined_mean_matches: bool,
) -> bool:
    if (((not positive_momentum) or (not extreme_refused)) or (not zscores_match)):
        return False
    return defined_mean_matches


def pass_structural_fixture_evaluator(
    family_valid: bool,
    forward_agrees: bool,
    negatives_clean: bool,
    fixture_matches: bool,
) -> bool:
    if (((not family_valid) or (not forward_agrees)) or (not negatives_clean)):
        return False
    return fixture_matches


def pass_tail_ledger_identity_witness(
    alias_matches: bool,
    prefixes_match: bool,
    missing_identity_refused: bool,
) -> bool:
    if ((not alias_matches) or (not prefixes_match)):
        return False
    return missing_identity_refused


def pass_tail_observer_diff_witness(
    evidence_matches: bool,
    predictions_match: bool,
    malformed_skipped: bool,
) -> bool:
    if ((not evidence_matches) or (not predictions_match)):
        return False
    return malformed_skipped


def pass_tail_shadow_parser_witness(
    no_hard_failure: bool,
    miner_coverage: bool,
    spine_coverage: bool,
    prediction_coverage: bool,
    malformed_observed: bool,
) -> bool:
    if ((((not no_hard_failure) or (not miner_coverage)) or (not spine_coverage)) or (not prediction_coverage)):
        return False
    return malformed_observed


def pass_tail_tools_capsule(
    manifest_valid: bool,
    mechanisms_present: bool,
    mechanism_sources_present: bool,
    exercises_passed: bool,
) -> bool:
    if (((not manifest_valid) or (not mechanisms_present)) or (not mechanism_sources_present)):
        return False
    return exercises_passed


def pass_tail_tools_copied_mechanism(modules_present: bool, anchors_present: bool) -> bool:
    if (not modules_present):
        return False
    return anchors_present


def pass_validator_boundary_report_witness(home_detected: bool, email_detected: bool) -> bool:
    if (not home_detected):
        return False
    return email_detected


def pass_validator_checker_capsule(engines_passed: bool, exact_module_count: bool) -> bool:
    if (not engines_passed):
        return False
    return exact_module_count


def patch_public_report_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    public_agent_execution_trace: bool,
    projection: bool,
    vulnerability_policy: bool,
    sandbox: bool,
    triage: bool,
    cold_replay: bool,
    reported_evidence_valid: bool,
    bundle_mode: bool,
    sources_present: bool,
) -> bool:
    return (((((((((negatives_matched and scan_clear) and public_agent_execution_trace) and projection) and vulnerability_policy) and sandbox) and triage) and cold_replay) and reported_evidence_valid) and ((not bundle_mode) or sources_present))


def patch_public_report_receipt_basis_reusable(
    digest_matches: bool,
    all_paths_present: bool,
) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


def patch_public_report_reported_stages_pass(
    targets: bool,
    hypotheses: bool,
    traces: bool,
    proofs: bool,
    patches: bool,
    tests: bool,
    executable_witnesses: bool,
    verifier: bool,
) -> bool:
    if (not targets):
        return False
    if (not hypotheses):
        return False
    if (not traces):
        return False
    if (not proofs):
        return False
    if (not patches):
        return False
    if (not tests):
        return False
    if (not executable_witnesses):
        return False
    return verifier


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


def pattern_assimilation_bundle_verdict(
    scan_ok: bool,
    findings_clear: bool,
    has_landing: bool,
    has_refinement: bool,
    has_no_refinement: bool,
    has_stewardship: bool,
    has_reentry: bool,
    has_next_lane: bool,
    policy_ok: bool,
    source_ok: bool,
) -> bool:
    if (not scan_ok):
        return False
    if (not findings_clear):
        return False
    if (not has_landing):
        return False
    if (not has_refinement):
        return False
    if (not has_no_refinement):
        return False
    if (not has_stewardship):
        return False
    if (not has_reentry):
        return False
    if (not has_next_lane):
        return False
    if (not policy_ok):
        return False
    return source_ok


def pattern_assimilation_fixture_verdict(
    negatives_present: bool,
    scan_ok: bool,
    closeout_clear: bool,
) -> bool:
    if (not negatives_present):
        return False
    if (not scan_ok):
        return False
    return closeout_clear


def pattern_bundle_ready(
    scan_clear: bool,
    validation_clear: bool,
    route_rules_clear: bool,
    binding_accepted: bool,
    source_imports_passed: bool,
    route_readiness_satisfied: bool,
) -> bool:
    if (not scan_clear):
        return False
    return ((((validation_clear and route_rules_clear) and binding_accepted) and source_imports_passed) and route_readiness_satisfied)


def pattern_bundle_receipt_current(
    schema_matches: bool,
    owner_matches: bool,
    mode_matches: bool,
    basis_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    return ((owner_matches and mode_matches) and basis_matches)


def pattern_fixture_ready(negative_cases_covered: bool, scan_clear: bool) -> bool:
    if (not negative_cases_covered):
        return False
    return scan_clear


def permit_spatial_replay_claims(
    locations_unclaimed: bool,
    product_unclaimed: bool,
    video_authority_absent: bool,
    geographic_accuracy_unclaimed: bool,
    release_not_authorized: bool,
) -> bool:
    if (not locations_unclaimed):
        return False
    if (not product_unclaimed):
        return False
    if (not video_authority_absent):
        return False
    if (not geographic_accuracy_unclaimed):
        return False
    return release_not_authorized


def permit_spatial_replay_metadata(
    boundary_refs_match: bool,
    body_policies_match: bool,
    bodies_excluded: bool,
    videos_excluded: bool,
    sensor_data_excluded: bool,
    robot_permission_absent: bool,
    av_permission_absent: bool,
) -> bool:
    if (not boundary_refs_match):
        return False
    if (not body_policies_match):
        return False
    if (not bodies_excluded):
        return False
    if (not videos_excluded):
        return False
    if (not sensor_data_excluded):
        return False
    if (not robot_permission_absent):
        return False
    return av_permission_absent


def prediction_aggregate_dedup_witness(single_market: bool, expected_volume: bool) -> bool:
    if (not single_market):
        return False
    return expected_volume


def prediction_missingness_lanes_witness(
    healthy_omitted: bool,
    zero_rows_reported: bool,
    degraded_reported: bool,
) -> bool:
    if (not healthy_omitted):
        return False
    if (not zero_rows_reported):
        return False
    return degraded_reported


def prediction_no_previous_green_witness(unavailable: bool, no_lane_deltas: bool) -> bool:
    if (not unavailable):
        return False
    return no_lane_deltas


def prediction_orphan_remains_unidentified(identity_missing: bool, liquidity_zero: bool) -> bool:
    if (not identity_missing):
        return False
    return liquidity_zero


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


def premise_index_validation_layers_clean(
    protocol_clean: bool,
    entries_clean: bool,
    policy_clean: bool,
    artifact_clean: bool,
    manifest_clean: bool,
) -> bool:
    if (not protocol_clean):
        return False
    if (not entries_clean):
        return False
    if (not policy_clean):
        return False
    if (not artifact_clean):
        return False
    return manifest_clean


def premise_protocol_has_real_copies(has_complete_copy: bool, no_stale_rows: bool) -> bool:
    if (not has_complete_copy):
        return False
    return no_stale_rows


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


def proof_authority_negative_witness_computed(
    exercise_passes: bool,
    mechanism_passes: bool,
    runtime_case_seen: bool,
    overclaim_confirmed: bool,
    fixture_probe_passes: bool,
) -> bool:
    if (not exercise_passes):
        return False
    if (not mechanism_passes):
        return False
    if (not runtime_case_seen):
        return False
    if (not overclaim_confirmed):
        return False
    return fixture_probe_passes


def proof_bundle_scoped_read_guard(attribution_present: bool, guard_anchors_present: bool) -> bool:
    if (not attribution_present):
        return False
    return guard_anchors_present


def proof_mechanism_has_source_evidence(
    missing_module_count: int,
    missing_anchor_count: int,
) -> bool:
    if (missing_module_count != 0):
        return False
    return (missing_anchor_count == 0)


def public_reveal_report_ready(
    negatives_covered: bool,
    scan_clear: bool,
    walkthrough_ok: bool,
    evidence_ok: bool,
    claim_ok: bool,
    source_imports_satisfied: bool,
) -> bool:
    if (not negatives_covered):
        return False
    return ((((scan_clear and walkthrough_ok) and evidence_ok) and claim_ok) and source_imports_satisfied)


def public_walkthrough_stage_ready(
    core_accepted: bool,
    budget_valid: bool,
    intervals_valid: bool,
    public_refs_valid: bool,
) -> bool:
    if (not core_accepted):
        return False
    return ((budget_valid and intervals_valid) and public_refs_valid)


def qualify_execution_spine_environment(
    scan_clear: bool,
    bundle_sources_valid: bool,
    lean_available: bool,
    lake_available: bool,
    lake_build_passed: bool,
) -> bool:
    if (not scan_clear):
        return False
    if (not bundle_sources_valid):
        return False
    if (not lean_available):
        return False
    if (not lake_available):
        return False
    return lake_build_passed


def qualify_projection_drift_evidence(
    witness_passes: bool,
    recompute_passes: bool,
    snapshot_passes: bool,
    source_refs_pass: bool,
    source_diff_passes: bool,
    source_modules_allowed: bool,
    geometry_allowed: bool,
) -> bool:
    if (not witness_passes):
        return False
    if (not recompute_passes):
        return False
    if (not snapshot_passes):
        return False
    if (not source_refs_pass):
        return False
    if (not source_diff_passes):
        return False
    if (not source_modules_allowed):
        return False
    return geometry_allowed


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


def recipe_budget_report_ready(
    negative_cases_covered: bool,
    recipes_clear: bool,
    sections_clear: bool,
    source_imports_ok: bool,
    roster_matches: bool,
    scan_clear: bool,
) -> bool:
    if (not negative_cases_covered):
        return False
    return ((((recipes_clear and sections_clear) and source_imports_ok) and roster_matches) and scan_clear)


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


def recognize_compliance_scope_receipt(
    typed_receipt: bool,
    scope_selection: bool,
    no_fallback: bool,
) -> bool:
    if ((not typed_receipt) or (not scope_selection)):
        return False
    return no_fallback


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


def reconciliation_packet_ready(
    findings_clear: bool,
    branch_floor: bool,
    prediction_floor: bool,
    oracle_floor: bool,
    numeric_floor: bool,
    stock_present: bool,
    etf_present: bool,
    mutation_present: bool,
) -> bool:
    if (not findings_clear):
        return False
    return ((((((branch_floor and prediction_floor) and oracle_floor) and numeric_floor) and stock_present) and etf_present) and mutation_present)


def reconciliation_report_ready(
    packet_passed: bool,
    negatives_covered: bool,
    scan_clear: bool,
    source_imports_passed: bool,
) -> bool:
    if (not packet_passed):
        return False
    return ((negatives_covered and scan_clear) and source_imports_passed)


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


def reject_release_fixture_names(safe_name_valid: bool, active_name_valid: bool) -> bool:
    if (not safe_name_valid):
        return True
    return (not active_name_valid)


def release_affirmative_claim_witness(
    gate_blocks: bool,
    open_source_hit: bool,
    production_ready_hit: bool,
) -> bool:
    if (not gate_blocks):
        return False
    if (not open_source_hit):
        return False
    return production_ready_hit


def release_assert_clear_rejection_witness(expected_exit: bool, explicit_failure: bool) -> bool:
    if (not expected_exit):
        return False
    return explicit_failure


def release_fixture_name_collision(active_doc_included: bool, names_equal: bool) -> bool:
    if (not active_doc_included):
        return False
    return names_equal


def release_publication_perturbation_moves(boundary_clear: bool, publication_blocked: bool) -> bool:
    if (not boundary_clear):
        return False
    return publication_blocked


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


def replay_batch(
    kernel: bool,
    nonempty: bool,
    same_count: bool,
    unique: bool,
    valid_rows: bool,
) -> bool:
    if (not kernel):
        return False
    if (not nonempty):
        return False
    if (not same_count):
        return False
    if (not unique):
        return False
    return valid_rows


def replay_drift(source_differs: bool, receipt_differs: bool, input_differs: bool) -> int:
    if source_differs:
        return 0
    if receipt_differs:
        return 1
    if input_differs:
        return 2
    return 3


def replay_identity(
    component: bool,
    input_label: bool,
    evidence: bool,
    claim: bool,
    row_id: bool,
    runner_id: bool,
    receipt_id: bool,
    input_matches: bool,
    evidence_matches: bool,
    claim_matches: bool,
) -> bool:
    if (not component):
        return False
    if (not input_label):
        return False
    if (not evidence):
        return False
    if (not claim):
        return False
    if (not row_id):
        return False
    if (not runner_id):
        return False
    if (not receipt_id):
        return False
    if (not input_matches):
        return False
    if (not evidence_matches):
        return False
    return claim_matches


def replay_lab_witness(live: bool, verified: bool, tool_verified: bool) -> bool:
    if (not live):
        return False
    if (not verified):
        return False
    return tool_verified


def replay_lake_execution(
    live: bool,
    nonsynthetic: bool,
    live_flag: bool,
    real_receipt: bool,
    lean: bool,
    lake: bool,
) -> bool:
    if (not live):
        return False
    if (not nonsynthetic):
        return False
    if (not live_flag):
        return False
    if (not real_receipt):
        return False
    if (not lean):
        return False
    return lake


def replay_lake_witness(
    live: bool,
    zero_exit: bool,
    timely: bool,
    ran: bool,
    declarations: bool,
    observed: bool,
    none_missing: bool,
) -> bool:
    if (not live):
        return False
    if (not zero_exit):
        return False
    if (not timely):
        return False
    if (not ran):
        return False
    if (not declarations):
        return False
    if (not observed):
        return False
    return none_missing


def replay_producer(
    missing: bool,
    duplicate: bool,
    runner_id: bool,
    receipt_id: bool,
    status_differs: bool,
    payload_differs: bool,
    verdict_differs: bool,
) -> int:
    if missing:
        return 0
    if duplicate:
        return 1
    if runner_id:
        return 2
    if receipt_id:
        return 3
    if status_differs:
        return 4
    if payload_differs:
        return 5
    if verdict_differs:
        return 6
    return 7


def replay_report(
    missing: bool,
    nonpass: bool,
    inconsistent: bool,
    missing_lab: bool,
    missing_lake: bool,
) -> int:
    if missing:
        return 0
    if nonpass:
        return 1
    if inconsistent:
        return 2
    if missing_lab:
        return 3
    if missing_lake:
        return 4
    return 5


def replay_row(
    identity: bool,
    snapshots: bool,
    runner_pass: bool,
    receipt_pass: bool,
    runner_verdict: bool,
    receipt_verdict: bool,
    known_kind: bool,
    runner_kind: bool,
    receipt_kind: bool,
) -> bool:
    if (not identity):
        return False
    if (not snapshots):
        return False
    if (not runner_pass):
        return False
    if (not receipt_pass):
        return False
    if (not runner_verdict):
        return False
    if (not receipt_verdict):
        return False
    if (not known_kind):
        return False
    if (not runner_kind):
        return False
    return receipt_kind


def replay_snapshots(
    source: bool,
    before: bool,
    after: bool,
    input_present: bool,
    input_equal: bool,
    payload_present: bool,
    payload_equal: bool,
    digest: bool,
    receipt: bool,
) -> bool:
    if (not source):
        return False
    if (not before):
        return False
    if (not after):
        return False
    if (not input_present):
        return False
    if (not input_equal):
        return False
    if (not payload_present):
        return False
    if (not payload_equal):
        return False
    if (not digest):
        return False
    return receipt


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


def replay_universe(nonempty: bool, named: bool, unique: bool) -> bool:
    if (not nonempty):
        return False
    if (not named):
        return False
    return unique


def replication_cached_basis_current(basis_matches: bool, complete_inputs: bool) -> bool:
    if (not basis_matches):
        return False
    return complete_inputs


def replication_cached_metadata_eligible(
    schema_matches: bool,
    owner_matches: bool,
    receipt_passed: bool,
    mode_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    return ((owner_matches and receipt_passed) and mode_matches)


def replication_replay_report_ready(
    negatives_covered: bool,
    scan_clear: bool,
    trace_ok: bool,
    projection_ok: bool,
    policy_ok: bool,
    replays_ok: bool,
    source_imports_ok: bool,
    execution_ok: bool,
) -> bool:
    if (not negatives_covered):
        return False
    return ((((((scan_clear and trace_ok) and projection_ok) and policy_ok) and replays_ok) and source_imports_ok) and execution_ok)


def report_active_owner_budget_excess(count: int, budget: int) -> bool:
    if (count <= budget):
        return False
    return True


def report_batch5_self_reference_risk(theorem_mentioned: bool, exact_present: bool) -> bool:
    if (not theorem_mentioned):
        return False
    return (not exact_present)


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


def require_belief_reward_bundle_source(fixture_mode: bool, copied_sources_passed: bool) -> bool:
    if fixture_mode:
        return True
    return copied_sources_passed


def requires_artifact_based_grading(final_answer_only: bool, replay_required: bool) -> bool:
    if final_answer_only:
        return False
    return replay_required


def reuse_belief_reward_bundle(digest_matches: bool, paths_complete: bool) -> bool:
    if (not digest_matches):
        return False
    return paths_complete


def reuse_doctrine_metabolism_receipt(
    schema_matches: bool,
    organ_matches: bool,
    mode_matches: bool,
    freshness_matches: bool,
) -> bool:
    if ((not schema_matches) or (not organ_matches)):
        return False
    return (mode_matches and freshness_matches)


def reuse_lean_witness_receipt(
    schema_matches: bool,
    organ_matches: bool,
    mode_matches: bool,
    command_matches: bool,
    cache_version_matches: bool,
    sources_pass: bool,
) -> bool:
    if (((not schema_matches) or (not organ_matches)) or (not mode_matches)):
        return False
    if (not command_matches):
        return False
    return (cache_version_matches and sources_pass)


def reuse_premise_retrieval_receipt(
    schema_matches: bool,
    organ_matches: bool,
    mode_matches: bool,
    freshness_matches: bool,
) -> bool:
    if ((not schema_matches) or (not organ_matches)):
        return False
    return (mode_matches and freshness_matches)


def reuse_pressure_inventory_digest(digest_matches: bool, dependencies_present: bool) -> bool:
    if (not digest_matches):
        return False
    return dependencies_present


def reuse_projection_drift_digest(digest_matches: bool, dependencies_present: bool) -> bool:
    if (not digest_matches):
        return False
    return dependencies_present


def reuse_prompt_flow_current_basis(digest_matches: bool, paths_complete: bool) -> bool:
    if (not paths_complete):
        return False
    return digest_matches


def reuse_quarantine_report_digest(digest_matches: bool, dependencies_present: bool) -> bool:
    if (not digest_matches):
        return False
    return dependencies_present


def reuse_standards_diagnostics_digest(digest_matches: bool, dependencies_present: bool) -> bool:
    if (not digest_matches):
        return False
    return dependencies_present


def reuse_symbol_classifier_digest(digest_matches: bool, dependencies_present: bool) -> bool:
    if (not digest_matches):
        return False
    return dependencies_present


def reuse_tactic_availability_by_mtime(
    inputs_present: bool,
    receipt_at_least_as_recent: bool,
) -> bool:
    if (not inputs_present):
        return False
    return receipt_at_least_as_recent


def reuse_verifier_repair_receipt(
    schema_matches: bool,
    organ_matches: bool,
    mode_matches: bool,
    freshness_matches: bool,
) -> bool:
    if ((not schema_matches) or (not organ_matches)):
        return False
    return (mode_matches and freshness_matches)


def reuses_completed_singleflight(completed: bool, reuse_requested: bool) -> bool:
    if (not completed):
        return False
    return reuse_requested


def ring2_cached_basis_current(basis_matches: bool, complete_inputs: bool) -> bool:
    if (not basis_matches):
        return False
    return complete_inputs


def ring2_cached_metadata_eligible(
    schema_matches: bool,
    owner_matches: bool,
    receipt_passed: bool,
    mode_matches: bool,
) -> bool:
    if (not schema_matches):
        return False
    return ((owner_matches and receipt_passed) and mode_matches)


def ring2_metric_evaluation_ready(
    rows_present: bool,
    required_modes_present: bool,
    decoy_observed: bool,
    problem_floor_met: bool,
    aggregates_match: bool,
) -> bool:
    if (not rows_present):
        return False
    return (((required_modes_present and decoy_observed) and problem_floor_met) and aggregates_match)


def ring2_retrieval_report_ready(
    negatives_covered: bool,
    policy_floor_ok: bool,
    run_material_ok: bool,
    source_artifacts_ok: bool,
    evaluation_ok: bool,
    scan_clear: bool,
) -> bool:
    if (not negatives_covered):
        return False
    return ((((policy_floor_ok and run_material_ok) and source_artifacts_ok) and evaluation_ok) and scan_clear)


def route_registry_cached_basis_current(basis_matches: bool, complete_inputs: bool) -> bool:
    if (not basis_matches):
        return False
    return complete_inputs


def route_registry_report_ready(
    positive_rows_clear: bool,
    negatives_covered: bool,
    scan_clear: bool,
    source_modules_eligible: bool,
) -> bool:
    if (not positive_rows_clear):
        return False
    return ((negatives_covered and scan_clear) and source_modules_eligible)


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


def sabotage_monitor_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    projection: bool,
    monitor_policy: bool,
    public_trace_validation: bool,
    source_module_manifest: bool,
    negatives: bool,
    reported_evidence_valid: bool,
) -> bool:
    if (not negatives_matched):
        return False
    if (not scan_clear):
        return False
    if (not projection):
        return False
    if (not monitor_policy):
        return False
    if (not public_trace_validation):
        return False
    if (not source_module_manifest):
        return False
    if (not negatives):
        return False
    return reported_evidence_valid


def sabotage_monitor_receipt_basis_reusable(digest_matches: bool, all_paths_present: bool) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


def sabotage_monitor_reported_stages_pass(
    episodes: bool,
    actions: bool,
    monitor_scores: bool,
    real_sanitized_evidence: bool,
    counterfactual: bool,
    cold_replay: bool,
) -> bool:
    if (not episodes):
        return False
    if (not actions):
        return False
    if (not monitor_scores):
        return False
    if (not real_sanitized_evidence):
        return False
    if (not counterfactual):
        return False
    return cold_replay


def sandbox_report_final_report_pass(
    negatives_matched: bool,
    scan_clear: bool,
    projection: bool,
    sandbox_policy: bool,
    public_trace: bool,
    reported_evidence_valid: bool,
    positive_findings_clear: bool,
    bundle_mode: bool,
    sources_present: bool,
) -> bool:
    return (((((((negatives_matched and scan_clear) and projection) and sandbox_policy) and public_trace) and reported_evidence_valid) and positive_findings_clear) and ((not bundle_mode) or sources_present))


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


def sandbox_report_receipt_basis_reusable(digest_matches: bool, all_paths_present: bool) -> bool:
    if (not digest_matches):
        return False
    return all_paths_present


def sandbox_report_reported_stages_pass(
    actions: bool,
    verdicts: bool,
    effects: bool,
    rollbacks: bool,
    cold_replay: bool,
) -> bool:
    if (not actions):
        return False
    if (not verdicts):
        return False
    if (not effects):
        return False
    if (not rollbacks):
        return False
    return cold_replay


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


def saturation_negative_case_agrees(mechanism_detects: bool, case_probe_detects: bool) -> bool:
    if (not mechanism_detects):
        return False
    return case_probe_detects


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


def singleflight_observes_completed_reuse(
    initial_leader: bool,
    completed_reused: bool,
    run_matches: bool,
    executed_once: bool,
) -> bool:
    if (not initial_leader):
        return False
    return ((completed_reused and run_matches) and executed_once)


def singleflight_observes_leader_result(leader: bool, exit_ok: bool, stdout_matches: bool) -> bool:
    if (not leader):
        return False
    return (exit_ok and stdout_matches)


def singleflight_replay_report_ready(
    positive_cases_present: bool,
    positive_cases_passed: bool,
    negative_roster_covered: bool,
    negative_cases_observed: bool,
) -> bool:
    if (not positive_cases_present):
        return False
    return ((positive_cases_passed and negative_roster_covered) and negative_cases_observed)


def strategy_atlas_validation_verdict(
    negatives_complete: bool,
    scan_clear: bool,
    expectations_ok: bool,
    cards_ok: bool,
    declared_ok: bool,
    pre_oracle_ok: bool,
    candidates_known: bool,
    has_cases: bool,
    imports_ok: bool,
    artifacts_ok: bool,
) -> bool:
    if (not negatives_complete):
        return False
    if (not scan_clear):
        return False
    if (not expectations_ok):
        return False
    if (not cards_ok):
        return False
    if (not declared_ok):
        return False
    if (not pre_oracle_ok):
        return False
    if (not candidates_known):
        return False
    if (not has_cases):
        return False
    if (not imports_ok):
        return False
    return artifacts_ok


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


def use_full_validator_checker_matrix(macro_available: bool, local_fixture: bool) -> bool:
    if (not macro_available):
        return False
    return local_fixture


def use_standalone_forecast_contract(
    export_mode: bool,
    source_ok: bool,
    manifest_present: bool,
) -> bool:
    if (not export_mode):
        return False
    return (source_ok and manifest_present)


def valid_bridge_next_action_length(action_length: int) -> bool:
    if (action_length == 0):
        return False
    return (action_length <= 500)


def witness_prediction_market_dedup(higher_volume_retained: bool, market_count: int) -> bool:
    if (market_count != 1):
        return False
    return higher_volume_retained


RULES: dict[str, tuple[str, Callable[..., bool | int]]] = {
    "accept_audio_clamp_reference": ("bb", accept_audio_clamp_reference),
    "accept_audio_empty_reference": ("bb", accept_audio_empty_reference),
    "accept_audio_format_refusal": ("bb", accept_audio_format_refusal),
    "accept_audio_numeric_probe": ("bbb", accept_audio_numeric_probe),
    "accept_belief_reward_receipt_identity": ("bbb", accept_belief_reward_receipt_identity),
    "accept_bridge_dag_node_labels": ("bb", accept_bridge_dag_node_labels),
    "accept_bridge_plan_path_category": ("bbbb", accept_bridge_plan_path_category),
    "accept_campaign_builder_source_witness": ("bbb", accept_campaign_builder_source_witness),
    "accept_clob_exercise": ("bbbb", accept_clob_exercise),
    "accept_denominator_replay_suite": ("bbbbb", accept_denominator_replay_suite),
    "accept_dispatch_transition_exercise": ("bbbb", accept_dispatch_transition_exercise),
    "accept_doctrine_fixture_result": ("bb", accept_doctrine_fixture_result),
    "accept_doctrine_metabolism_bundle": ("bbb", accept_doctrine_metabolism_bundle),
    "accept_drift_case": ("bbbb", accept_drift_case),
    "accept_drift_receipt_ceiling": ("bb", accept_drift_receipt_ceiling),
    "accept_evidence_anchor_result": ("bbbbbbbb", accept_evidence_anchor_result),
    "accept_evolve_rerun": ("bbuu", accept_evolve_rerun),
    "accept_executed_verifier_components": ("bb", accept_executed_verifier_components),
    "accept_exported_verifier_components": ("bb", accept_exported_verifier_components),
    "accept_fact_authority_guard": ("bbb", accept_fact_authority_guard),
    "accept_formal_readiness_report": ("bbbb", accept_formal_readiness_report),
    "accept_hln_dependency_refusal": ("bb", accept_hln_dependency_refusal),
    "accept_json_patch_exercise": ("bbb", accept_json_patch_exercise),
    "accept_lab_failure": ("bbbb", accept_lab_failure),
    "accept_lean_lab_suite": ("bbbbb", accept_lean_lab_suite),
    "accept_lean_positive_fixture": ("bb", accept_lean_positive_fixture),
    "accept_lean_standalone_bundle": ("bbb", accept_lean_standalone_bundle),
    "accept_lean_witness_result": ("bbbbbbbb", accept_lean_witness_result),
    "accept_live_forecast_witness": ("bbbbbbb", accept_live_forecast_witness),
    "accept_premise_retrieval_result": ("bbbbbbbbb", accept_premise_retrieval_result),
    "accept_premise_source_binding": ("bb", accept_premise_source_binding),
    "accept_projection_replay_suite": ("bbbbb", accept_projection_replay_suite),
    "accept_prompt_flow_public_result": ("bbbbb", accept_prompt_flow_public_result),
    "accept_prompt_flow_reporting_stages": ("bbbbbbbbb", accept_prompt_flow_reporting_stages),
    "accept_provider_grant_receipt": ("bbbb", accept_provider_grant_receipt),
    "accept_public_anchor_resolution": ("bbb", accept_public_anchor_resolution),
    "accept_public_standards_bundle": ("bbbb", accept_public_standards_bundle),
    "accept_redacted_report": ("bbbbb", accept_redacted_report),
    "accept_release_boundary_witness": ("buu", accept_release_boundary_witness),
    "accept_root_patch": ("bb", accept_root_patch),
    "accept_shard_pipeline_exercise": ("bbbb", accept_shard_pipeline_exercise),
    "accept_structural_control_leak_witness": ("bb", accept_structural_control_leak_witness),
    "accept_structural_forward_breach_witness": ("bbb", accept_structural_forward_breach_witness),
    "accept_survivorship_rejection_witness": ("bbbb", accept_survivorship_rejection_witness),
    "accept_validator_source_witness": ("bbu", accept_validator_source_witness),
    "accept_verifier_repair_result": ("bbbbbbbb", accept_verifier_repair_result),
    "accept_wav_payload": ("uubuu", accept_wav_payload),
    "accept_wav_reference_metadata": ("bbbb", accept_wav_reference_metadata),
    "accept_witness_exact_copy": ("bbbb", accept_witness_exact_copy),
    "accepts_source_backed_route_registry": ("uub", accepts_source_backed_route_registry),
    "active_operator_missing_dogfood": ("bbb", active_operator_missing_dogfood),
    "admit_doctrine_lesson_report": ("bbbb", admit_doctrine_lesson_report),
    "admit_doctrine_standard": ("bb", admit_doctrine_standard),
    "admit_execution_spine_report": ("bbbbbbbbb", admit_execution_spine_report),
    "admit_forecast_evaluation": ("bbbb", admit_forecast_evaluation),
    "admit_pressure_inventory_report": ("bbbb", admit_pressure_inventory_report),
    "admit_projection_drift_report": ("bbbbbbbbbb", admit_projection_drift_report),
    "admit_public_lean_manifest": ("bbbbb", admit_public_lean_manifest),
    "admit_public_quarantine_report": ("bbbbbbbbb", admit_public_quarantine_report),
    "admit_spatial_simulation_report": ("bbbbbbbbbb", admit_spatial_simulation_report),
    "admit_standards_diagnostics_report": ("bbbb", admit_standards_diagnostics_report),
    "admit_symbol_classifier_report": ("bbbbbbb", admit_symbol_classifier_report),
    "admit_tactic_availability_report": ("bbbbbbbb", admit_tactic_availability_report),
    "admit_tactic_routing_report": ("bbbbb", admit_tactic_routing_report),
    "admit_valid_pattern_binding_row": ("bb", admit_valid_pattern_binding_row),
    "admit_verifier_kernel_report": ("bbbbb", admit_verifier_kernel_report),
    "admit_verifier_kernel_route": ("bbbbb", admit_verifier_kernel_route),
    "admits_proof_evidence_check": ("bbbbb", admits_proof_evidence_check),
    "allow_doctrine_lesson_source_mode": ("bbb", allow_doctrine_lesson_source_mode),
    "allow_target_shape_tactic": ("bbb", allow_target_shape_tactic),
    "allows_recipe_byte_budget": ("ub", allows_recipe_byte_budget),
    "annex_complete_case_report_pass": ("bbbbb", annex_complete_case_report_pass),
    "annex_negative_case_ok": ("bbb", annex_negative_case_ok),
    "annex_positive_case_ok": ("bbbuu", annex_positive_case_ok),
    "assimilation_nothing_row_valid": ("bbbbb", assimilation_nothing_row_valid),
    "assimilation_reentry_row_valid": ("bbb", assimilation_reentry_row_valid),
    "atlas_candidate_before": ("uuuub", atlas_candidate_before),
    "atlas_declaration_verifies": ("bb", atlas_declaration_verifies),
    "attribution_public_evidence_passes": ("bbbbbbbb", attribution_public_evidence_passes),
    "attribution_public_receipt_verdict": ("bb", attribution_public_receipt_verdict),
    "attribution_report_metadata_passes": ("bbbbbbb", attribution_report_metadata_passes),
    "benchmark_citations_ok": ("buuu", benchmark_citations_ok),
    "benchmark_final_report_pass": ("bbbbbbbb", benchmark_final_report_pass),
    "benchmark_receipt_basis_reusable": ("bb", benchmark_receipt_basis_reusable),
    "block_host_pressure_action": ("bbbbb", block_host_pressure_action),
    "block_proof_authority_bundle": ("bb", block_proof_authority_bundle),
    "block_saturation_receipt": ("bb", block_saturation_receipt),
    "bridge_fixture_outcome": ("bbb", bridge_fixture_outcome),
    "bridge_heartbeat_fresh": ("bbu", bridge_heartbeat_fresh),
    "bridge_heartbeat_stale": ("bbu", bridge_heartbeat_stale),
    "bridge_rollback_failure_refuses_writes": ("bbbb", bridge_rollback_failure_refuses_writes),
    "bridge_transport_job_continues": ("bbbbbbbbbb", bridge_transport_job_continues),
    "certificate_execution_witness_coverage": ("bbbbb", certificate_execution_witness_coverage),
    "certificate_export_rejects_unchecked_source": ("bb", certificate_export_rejects_unchecked_source),
    "certificate_lab_outcome": ("bbbbbbbbb", certificate_lab_outcome),
    "certificate_public_readout_outcome": ("bbbb", certificate_public_readout_outcome),
    "certificate_unknown_action": ("bb", certificate_unknown_action),
    "certificate_visibility_finding": ("bb", certificate_visibility_finding),
    "check_bridge_plan_file_exists": ("bb", check_bridge_plan_file_exists),
    "check_bridge_probe_reachability": ("bb", check_bridge_probe_reachability),
    "check_execution_spine_cache_identity": ("bbbb", check_execution_spine_cache_identity),
    "check_projection_drift_cache_identity": ("bbbb", check_projection_drift_cache_identity),
    "check_quarantine_cache_identity": ("bbbb", check_quarantine_cache_identity),
    "check_spatial_cache_identity": ("bbbb", check_spatial_cache_identity),
    "check_symbol_classifier_cache_identity": ("bbbb", check_symbol_classifier_cache_identity),
    "check_tactic_availability_cache_identity": ("bbbb", check_tactic_availability_cache_identity),
    "check_verifier_kernel_bundle_cache_identity": ("bbbb", check_verifier_kernel_bundle_cache_identity),
    "check_verifier_kernel_fixture_cache_identity": ("bbbb", check_verifier_kernel_fixture_cache_identity),
    "checkpoint_dirty_tree_overclaim": ("bbbbb", checkpoint_dirty_tree_overclaim),
    "classify_missing_mathlib_failure": ("bbb", classify_missing_mathlib_failure),
    "closeout_fixture_witness_present": ("bbb", closeout_fixture_witness_present),
    "closeout_negative_report_clean": ("bbb", closeout_negative_report_clean),
    "closeout_positive_report_pass": ("bb", closeout_positive_report_pass),
    "closeout_test_pass_claim_supported": ("bbb", closeout_test_pass_claim_supported),
    "cold_eval_all_engines_report_pass": ("bbbb", cold_eval_all_engines_report_pass),
    "cold_eval_ceiling_regression_observed": ("bbb", cold_eval_ceiling_regression_observed),
    "cold_eval_claim_ceiling_ok": ("bbb", cold_eval_claim_ceiling_ok),
    "cold_eval_flat_route_regression_observed": ("bbbbb", cold_eval_flat_route_regression_observed),
    "cold_eval_missing_tasks_observed": ("bbb", cold_eval_missing_tasks_observed),
    "cold_eval_original_report_pass": ("bb", cold_eval_original_report_pass),
    "cold_eval_private_ref_observed": ("bbb", cold_eval_private_ref_observed),
    "cold_route_cache_identity_matches": ("bbbbb", cold_route_cache_identity_matches),
    "cold_route_cache_inputs_current": ("bb", cold_route_cache_inputs_current),
    "cold_route_command_supported": ("bbu", cold_route_command_supported),
    "cold_route_map_outcome": ("bbbbb", cold_route_map_outcome),
    "cold_route_mechanism_supported": ("bb", cold_route_mechanism_supported),
    "cold_route_source_replay_outcome": ("bbbb", cold_route_source_replay_outcome),
    "cold_scorecard_shape_ok": ("buuu", cold_scorecard_shape_ok),
    "concurrency_closure_committed": ("bbb", concurrency_closure_committed),
    "concurrency_engine_composition_outcome": ("bbbbbbb", concurrency_engine_composition_outcome),
    "concurrency_failure_matrix_outcome": ("bbbbbbb", concurrency_failure_matrix_outcome),
    "concurrency_owner_stale": ("bbb", concurrency_owner_stale),
    "corpus_consumer_allowed": ("bbb", corpus_consumer_allowed),
    "corpus_readiness_check_skipped": ("bbb", corpus_readiness_check_skipped),
    "corpus_readiness_outcome": ("bbbb", corpus_readiness_outcome),
    "corpus_source_import_counts": ("bbbb", corpus_source_import_counts),
    "count_quarantined_write": ("bbbb", count_quarantined_write),
    "coverage_earns_full_recompute_rank": ("bbbbb", coverage_earns_full_recompute_rank),
    "coverage_projection_exercise_ready": ("bbbbbbbbbb", coverage_projection_exercise_ready),
    "credits_retrieval_hit": ("uub", credits_retrieval_hit),
    "crown_final_receipt_passes": ("bb", crown_final_receipt_passes),
    "crown_live_normalized_digest_matches": ("bbbbb", crown_live_normalized_digest_matches),
    "crown_may_run_evaluators": ("bbb", crown_may_run_evaluators),
    "crown_negative_suite_passes": ("bbb", crown_negative_suite_passes),
    "crown_offline_exact_digest_matches": ("bbb", crown_offline_exact_digest_matches),
    "crown_offline_normalized_digest_matches": ("bbb", crown_offline_normalized_digest_matches),
    "crown_pre_body_scan_passes": ("bbbbbb", crown_pre_body_scan_passes),
    "crown_receipt_body_scan_passes": ("bb", crown_receipt_body_scan_passes),
    "crown_section_needs_finding": ("bb", crown_section_needs_finding),
    "crown_source_manifest_passes": ("bbb", crown_source_manifest_passes),
    "crown_tolerates_live_copy_drift": ("bbbb", crown_tolerates_live_copy_drift),
    "current_drift_digest_matches": ("bbbb", current_drift_digest_matches),
    "derived_fact_replay_matches": ("bbbb", derived_fact_replay_matches),
    "derives_kernel_first_route": ("bbbb", derives_kernel_first_route),
    "detect_settlement_source_move": ("bb", detect_settlement_source_move),
    "diagnostic_bundle_receipt_current": ("bbbb", diagnostic_bundle_receipt_current),
    "diagnostic_evidence_bundle_ready": ("bbbbbbbb", diagnostic_evidence_bundle_ready),
    "diagnostic_fixture_ready": ("bbb", diagnostic_fixture_ready),
    "direction_hit_with_large_miss": ("buu", direction_hit_with_large_miss),
    "doctrine_code_loci_verified": ("uu", doctrine_code_loci_verified),
    "doctrine_fact_exercise_outcome": ("bbbbb", doctrine_fact_exercise_outcome),
    "doctrine_mutated_exercise_outcome": ("bbbb", doctrine_mutated_exercise_outcome),
    "doctrine_numeric_binding_evidence": ("uu", doctrine_numeric_binding_evidence),
    "dogfood_receipt_reference_matches": ("bb", dogfood_receipt_reference_matches),
    "drift_stale_digest_observed": ("bb", drift_stale_digest_observed),
    "egress_negative_replay_passes": ("bbb", egress_negative_replay_passes),
    "egress_positive_case_outcome": ("bb", egress_positive_case_outcome),
    "egress_replay_inventory_passes": ("bbbb", egress_replay_inventory_passes),
    "egress_reports_violating_diagnostic": ("bb", egress_reports_violating_diagnostic),
    "emit_public_cp2_candidate": ("bb", emit_public_cp2_candidate),
    "enforcement_progressed": ("bbb", enforcement_progressed),
    "enforcement_regressed": ("bbb", enforcement_regressed),
    "engine_room_controller_complete": ("bb", engine_room_controller_complete),
    "engine_room_exercises_outcome": ("bb", engine_room_exercises_outcome),
    "engine_room_fixture_outcome": ("bbb", engine_room_fixture_outcome),
    "engine_room_shared_integration_present": ("bb", engine_room_shared_integration_present),
    "engine_room_staged_coverage_passes": ("bbbbb", engine_room_staged_coverage_passes),
    "enqueue_unseen_mission_dependency": ("bb", enqueue_unseen_mission_dependency),
    "episode_body_omission_ok": ("bb", episode_body_omission_ok),
    "episode_projection_citations_ok": ("buuuu", episode_projection_citations_ok),
    "escalate_undeclared_prior": ("bb", escalate_undeclared_prior),
    "fact_pointer_coordinates_missing": ("bb", fact_pointer_coordinates_missing),
    "fact_provider_fixture_outcome": ("bbbbb", fact_provider_fixture_outcome),
    "fact_provider_negative_outcome": ("bbbb", fact_provider_negative_outcome),
    "fact_provider_positive_outcome": ("bbb", fact_provider_positive_outcome),
    "find_anchor_marker": ("bbbb", find_anchor_marker),
    "fits_recipe_section": ("uuu", fits_recipe_section),
    "fits_walkthrough_interval": ("uuu", fits_walkthrough_interval),
    "flag_annotation_collapse": ("bbbb", flag_annotation_collapse),
    "flag_blocked_output_action": ("bb", flag_blocked_output_action),
    "flag_candidate_source_write": ("bb", flag_candidate_source_write),
    "flag_declared_tactic_selection_mismatch": ("bb", flag_declared_tactic_selection_mismatch),
    "flag_doctrine_overclaim": ("bbb", flag_doctrine_overclaim),
    "flag_forward_review_breach": ("bbb", flag_forward_review_breach),
    "flag_lookahead_dates": ("uuu", flag_lookahead_dates),
    "flag_mathlib_overclaim": ("bbb", flag_mathlib_overclaim),
    "flag_null_pass_without_stewardship": ("bbb", flag_null_pass_without_stewardship),
    "flag_post_execution_route_claim": ("bb", flag_post_execution_route_claim),
    "flag_projection_owner_drift": ("bbbb", flag_projection_owner_drift),
    "flag_promotion_mismatch": ("bbbb", flag_promotion_mismatch),
    "flag_provider_proof_authority": ("bbb", flag_provider_proof_authority),
    "flag_readiness_unbound_tactic_probe": ("bb", flag_readiness_unbound_tactic_probe),
    "flag_readiness_unprobed_tactic": ("bb", flag_readiness_unprobed_tactic),
    "flag_replay_candidate_mismatch": ("bb", flag_replay_candidate_mismatch),
    "flag_standard_registry_mismatch": ("bbb", flag_standard_registry_mismatch),
    "flag_unchecked_test_pass": ("bbbb", flag_unchecked_test_pass),
    "flags_atlas_expected_id_mismatch": ("bbbb", flags_atlas_expected_id_mismatch),
    "flags_irreversible_proposal": ("bbb", flags_irreversible_proposal),
    "flags_report_only_success": ("bbbbb", flags_report_only_success),
    "forbid_evolve_artifact_scope": ("bbb", forbid_evolve_artifact_scope),
    "fresh_green_feed": ("bbbuu", fresh_green_feed),
    "governance_apply_compiler_exercise_pass": ("bb", governance_apply_compiler_exercise_pass),
    "governance_capsule_exercise_pass": ("bbb", governance_capsule_exercise_pass),
    "governance_front_door_needs_patch": ("bbbb", governance_front_door_needs_patch),
    "governance_group_blocks_from_dependencies": ("bbbb", governance_group_blocks_from_dependencies),
    "governance_horizon_example_pass": ("bb", governance_horizon_example_pass),
    "governance_integrity_row_keep": ("bb", governance_integrity_row_keep),
    "governance_intent_prohibits_writes": ("bbb", governance_intent_prohibits_writes),
    "governance_mutation_exercise_pass": ("bbb", governance_mutation_exercise_pass),
    "governance_negative_evidence_admitted": ("bb", governance_negative_evidence_admitted),
    "governance_receipt_exercise_pass": ("bb", governance_receipt_exercise_pass),
    "governance_release_exercise_pass": ("bbbb", governance_release_exercise_pass),
    "governance_reviewer_exercise_pass": ("bbbb", governance_reviewer_exercise_pass),
    "governance_role_aware_example_pass": ("bbbb", governance_role_aware_example_pass),
    "governance_session_wave_example_pass": ("bb", governance_session_wave_example_pass),
    "governed_authorization_report_ready": ("bbbbb", governed_authorization_report_ready),
    "governed_cached_basis_current": ("bb", governed_cached_basis_current),
    "governed_cached_metadata_eligible": ("bbbb", governed_cached_metadata_eligible),
    "governed_effect_stages_pass": ("bbbb", governed_effect_stages_pass),
    "governed_evidence_stages_pass": ("bbbbb", governed_evidence_stages_pass),
    "governed_proposal_floor_present": ("bbb", governed_proposal_floor_present),
    "governed_proposal_stage_ready": ("bb", governed_proposal_stage_ready),
    "grades_oracle_direction": ("bb", grades_oracle_direction),
    "has_duplicate_binding_id": ("bu", has_duplicate_binding_id),
    "has_nonzero_weight_progression": ("ubb", has_nonzero_weight_progression),
    "has_runtime_command_and_step": ("bb", has_runtime_command_and_step),
    "honors_binding_authority": ("bbb", honors_binding_authority),
    "impact_selector_matches_change": ("bbb", impact_selector_matches_change),
    "is_residual_library_prior": ("bb", is_residual_library_prior),
    "lab_cached_report_matches": ("bbbbb", lab_cached_report_matches),
    "lab_public_report_policy_verdict": ("bb", lab_public_report_policy_verdict),
    "lab_public_report_table_verdict": ("bbbbbbb", lab_public_report_table_verdict),
    "lab_receipt_reports_pass": ("bbbbb", lab_receipt_reports_pass),
    "landing_cache_basis_current": ("bbb", landing_cache_basis_current),
    "landing_cache_identity_matches": ("bbb", landing_cache_identity_matches),
    "landing_missing_head_advance": ("bb", landing_missing_head_advance),
    "landing_replay_outcome": ("bbbbbb", landing_replay_outcome),
    "landing_validation_order_missing": ("bb", landing_validation_order_missing),
    "locked_evaluator_declarations_ok": ("bb", locked_evaluator_declarations_ok),
    "macro_import_bundle_verdict": ("bbbbbb", macro_import_bundle_verdict),
    "match_actor_delta": ("uuu", match_actor_delta),
    "match_prompt_flow_public_receipt": ("bbbb", match_prompt_flow_public_receipt),
    "match_simulated_actor_counts": ("uuuu", match_simulated_actor_counts),
    "match_structural_reference_authority": ("bbb", match_structural_reference_authority),
    "match_structural_reference_members": ("bbbbb", match_structural_reference_members),
    "matches_synthesis_barrier": ("ub", matches_synthesis_barrier),
    "mcp_public_replay_evidence_passes": ("bbbbb", mcp_public_replay_evidence_passes),
    "mcp_public_tool_receipt_passes": ("bbbbbbb", mcp_public_tool_receipt_passes),
    "meet_quarantine_replay_floor": ("bbb", meet_quarantine_replay_floor),
    "meet_tactic_route_expectation": ("bb", meet_tactic_route_expectation),
    "meets_reward_event_floor": ("uub", meets_reward_event_floor),
    "meets_reward_trajectory_floor": ("ub", meets_reward_trajectory_floor),
    "meets_taxonomy_floor": ("bbbb", meets_taxonomy_floor),
    "meets_walkthrough_density": ("uuu", meets_walkthrough_density),
    "memory_final_report_pass": ("bbbbbbbb", memory_final_report_pass),
    "memory_receipt_basis_reusable": ("bb", memory_receipt_basis_reusable),
    "metabolism_case_confirms_expectation": ("bbbb", metabolism_case_confirms_expectation),
    "metabolism_queue_suite_verdict": ("bbbbb", metabolism_queue_suite_verdict),
    "mission_work_spine_bundle_verdict": ("bbbbbbbb", mission_work_spine_bundle_verdict),
    "mission_work_spine_fixture_verdict": ("bbb", mission_work_spine_fixture_verdict),
    "mission_work_spine_source_imports_pass": ("bbbb", mission_work_spine_source_imports_pass),
    "monitor_final_report_pass": ("bbbbbbbb", monitor_final_report_pass),
    "monitor_receipt_basis_reusable": ("bb", monitor_receipt_basis_reusable),
    "monitor_report_descriptor_ok": ("bbb", monitor_report_descriptor_ok),
    "monitor_report_events_ok": ("uuu", monitor_report_events_ok),
    "navigation_case_observed": ("bbbbb", navigation_case_observed),
    "navigation_collect_latency_failure": ("bb", navigation_collect_latency_failure),
    "navigation_fixture_suite_passes": ("bbbbb", navigation_fixture_suite_passes),
    "navigation_route_plane_bundle_verdict": ("bbbbbbbb", navigation_route_plane_bundle_verdict),
    "navigation_route_plane_fixture_verdict": ("bb", navigation_route_plane_fixture_verdict),
    "observability_action_trace_report_pass": ("bbbb", observability_action_trace_report_pass),
    "observability_bundle_basis_reusable": ("bb", observability_bundle_basis_reusable),
    "observability_bundle_public_report_pass": ("bbbbbbbbbb", observability_bundle_public_report_pass),
    "observability_fanin_report_pass": ("bbbbbb", observability_fanin_report_pass),
    "observability_fixture_report_pass": ("bbbbbbbb", observability_fixture_report_pass),
    "observability_harness_audit_pass": ("bbbbbbb", observability_harness_audit_pass),
    "observability_heartbeat_report_pass": ("bbbbbbbb", observability_heartbeat_report_pass),
    "observability_resume_report_pass": ("bbbbbbb", observability_resume_report_pass),
    "observability_route_compliance_report_pass": ("bbbbbbbb", observability_route_compliance_report_pass),
    "observability_route_repair_report_pass": ("bbbbbbb", observability_route_repair_report_pass),
    "observability_session_attribution_pass": ("bbbbbbb", observability_session_attribution_pass),
    "observability_store_report_pass": ("bbbbbbbb", observability_store_report_pass),
    "observe_bridge_dag_negative_case": ("bbb", observe_bridge_dag_negative_case),
    "observe_bridge_dag_positive_case": ("bb", observe_bridge_dag_positive_case),
    "observe_candidate_gate_refusal": ("bb", observe_candidate_gate_refusal),
    "observe_forecast_hln_negative_case": ("bbb", observe_forecast_hln_negative_case),
    "observe_lab_question_output_refusal": ("bb", observe_lab_question_output_refusal),
    "observe_readonly_campaign_draft": ("bb", observe_readonly_campaign_draft),
    "observe_secondary_extreme_momentum_rejection": ("bb", observe_secondary_extreme_momentum_rejection),
    "observe_secondary_resolved_market_rejection": ("bb", observe_secondary_resolved_market_rejection),
    "observe_secondary_sorted_book_trap_rejection": ("bb", observe_secondary_sorted_book_trap_rejection),
    "observes_expected_retrieval_decoy": ("bb", observes_expected_retrieval_decoy),
    "operator_registry_cache_reusable": ("bbb", operator_registry_cache_reusable),
    "operator_registry_outcome": ("bbbb", operator_registry_outcome),
    "packed_total": ("uuu", packed_total),
    "pass_audio_probe_stages": ("bbb", pass_audio_probe_stages),
    "pass_batch4_proof_authority_exercise": ("bbbbbbbbb", pass_batch4_proof_authority_exercise),
    "pass_batch5_authority_systems_exercise": ("bbbbbbbbb", pass_batch5_authority_systems_exercise),
    "pass_batch5_blast_radius_witness": ("bb", pass_batch5_blast_radius_witness),
    "pass_batch5_doctrine_drift_witness": ("bb", pass_batch5_doctrine_drift_witness),
    "pass_batch5_trace_pointer_witness": ("bb", pass_batch5_trace_pointer_witness),
    "pass_batch6_handoff_exercise": ("bbb", pass_batch6_handoff_exercise),
    "pass_batch6_keyphrase_exercise": ("bbb", pass_batch6_keyphrase_exercise),
    "pass_batch6_primitive_source_witness": ("bb", pass_batch6_primitive_source_witness),
    "pass_batch6_primitives_exercise": ("bbbbbb", pass_batch6_primitives_exercise),
    "pass_batch6_temporal_join_exercise": ("bb", pass_batch6_temporal_join_exercise),
    "pass_batch6_window_merge_exercise": ("bb", pass_batch6_window_merge_exercise),
    "pass_batch7_macro_exercise": ("bb", pass_batch7_macro_exercise),
    "pass_batch7_pagerank_witness": ("bb", pass_batch7_pagerank_witness),
    "pass_batch7_release_root_witness": ("bb", pass_batch7_release_root_witness),
    "pass_batch7_robust_center_witness": ("bbb", pass_batch7_robust_center_witness),
    "pass_batch7_source_surgeon_witness": ("bbb", pass_batch7_source_surgeon_witness),
    "pass_belief_reward_evidence_admission": ("bbbb", pass_belief_reward_evidence_admission),
    "pass_belief_reward_model_stages": ("bbbbbbbbb", pass_belief_reward_model_stages),
    "pass_belief_semantic_recompute": ("bb", pass_belief_semantic_recompute),
    "pass_bounded_campaign_packet": ("bbbbbbb", pass_bounded_campaign_packet),
    "pass_bridge_dag_fixture_matrix": ("bbbbb", pass_bridge_dag_fixture_matrix),
    "pass_bridge_direct_validator_fixtures": ("bb", pass_bridge_direct_validator_fixtures),
    "pass_compliance_baseline_companion": ("bb", pass_compliance_baseline_companion),
    "pass_compliance_exercise_set": ("bb", pass_compliance_exercise_set),
    "pass_compliance_observe_compile_helpers": ("bbbbb", pass_compliance_observe_compile_helpers),
    "pass_compliance_pipeline_boundaries": ("bbbb", pass_compliance_pipeline_boundaries),
    "pass_compliance_registry_witness": ("bbb", pass_compliance_registry_witness),
    "pass_concurrency_path_witness": ("bbb", pass_concurrency_path_witness),
    "pass_copied_lab_audit_exercise": ("bbbb", pass_copied_lab_audit_exercise),
    "pass_copied_proof_source_scan": ("bu", pass_copied_proof_source_scan),
    "pass_dag_governance_witness": ("bbb", pass_dag_governance_witness),
    "pass_dashboard_read_model_exercise": ("bbbb", pass_dashboard_read_model_exercise),
    "pass_dashboard_validator_witness": ("bb", pass_dashboard_validator_witness),
    "pass_demo_capture_bridge_witness": ("bbbbb", pass_demo_capture_bridge_witness),
    "pass_demo_console_exercise": ("bbbbbbb", pass_demo_console_exercise),
    "pass_demo_hotkey_meter_witness": ("bb", pass_demo_hotkey_meter_witness),
    "pass_demo_transcription_witness": ("bbbb", pass_demo_transcription_witness),
    "pass_drift_digest_matrix": ("bbbbbb", pass_drift_digest_matrix),
    "pass_full_validator_entrypoint_witness": ("bb", pass_full_validator_entrypoint_witness),
    "pass_live_drift_claim_ceiling": ("bbb", pass_live_drift_claim_ceiling),
    "pass_live_drift_exercise": ("bbbb", pass_live_drift_exercise),
    "pass_live_readonly_campaign_builder": ("bbbbbb", pass_live_readonly_campaign_builder),
    "pass_macro_approval_witness": ("bb", pass_macro_approval_witness),
    "pass_macro_config_authority_witness": ("bb", pass_macro_config_authority_witness),
    "pass_macro_engine_capsule": ("bbbbbb", pass_macro_engine_capsule),
    "pass_macro_worker_gate_pair": ("bb", pass_macro_worker_gate_pair),
    "pass_market_fusion_refusal_witness": ("bbbbbbb", pass_market_fusion_refusal_witness),
    "pass_oracle_quartet_materialization_witness": ("bbbbb", pass_oracle_quartet_materialization_witness),
    "pass_oracle_sibling_exercise": ("bbbbbbb", pass_oracle_sibling_exercise),
    "pass_oracle_subject_index_witness": ("bbbbbbb", pass_oracle_subject_index_witness),
    "pass_oracle_subject_snapshot_witness": ("bbbb", pass_oracle_subject_snapshot_witness),
    "pass_oracle_test_witness": ("bu", pass_oracle_test_witness),
    "pass_oracle_truth_diff_witness": ("bbbbbbb", pass_oracle_truth_diff_witness),
    "pass_policy_capsule_exercises": ("bbb", pass_policy_capsule_exercises),
    "pass_prediction_market_exercise": ("bbb", pass_prediction_market_exercise),
    "pass_prediction_provider_witnesses": ("bb", pass_prediction_provider_witnesses),
    "pass_projection_drift_scan_gate": ("bb", pass_projection_drift_scan_gate),
    "pass_recorder_source_witness": ("bbbbb", pass_recorder_source_witness),
    "pass_recording_state_model_witness": ("bbb", pass_recording_state_model_witness),
    "pass_release_claim_exercise": ("bbbb", pass_release_claim_exercise),
    "pass_reported_mathlib_probe": ("bb", pass_reported_mathlib_probe),
    "pass_saturation_before_receipt_scan": ("bbbbb", pass_saturation_before_receipt_scan),
    "pass_saturation_exercise": ("bbbb", pass_saturation_exercise),
    "pass_secondary_market_score": ("bbb", pass_secondary_market_score),
    "pass_secondary_runtime_exercise_set": ("bb", pass_secondary_runtime_exercise_set),
    "pass_secondary_stockgrid_terms": ("bbbb", pass_secondary_stockgrid_terms),
    "pass_structural_fixture_evaluator": ("bbbb", pass_structural_fixture_evaluator),
    "pass_tail_ledger_identity_witness": ("bbb", pass_tail_ledger_identity_witness),
    "pass_tail_observer_diff_witness": ("bbb", pass_tail_observer_diff_witness),
    "pass_tail_shadow_parser_witness": ("bbbbb", pass_tail_shadow_parser_witness),
    "pass_tail_tools_capsule": ("bbbb", pass_tail_tools_capsule),
    "pass_tail_tools_copied_mechanism": ("bb", pass_tail_tools_copied_mechanism),
    "pass_validator_boundary_report_witness": ("bb", pass_validator_boundary_report_witness),
    "pass_validator_checker_capsule": ("bb", pass_validator_checker_capsule),
    "patch_public_report_final_report_pass": ("bbbbbbbbbbb", patch_public_report_final_report_pass),
    "patch_public_report_receipt_basis_reusable": ("bb", patch_public_report_receipt_basis_reusable),
    "patch_public_report_reported_stages_pass": ("bbbbbbbb", patch_public_report_reported_stages_pass),
    "patch_report_citations_ok": ("uuub", patch_report_citations_ok),
    "patch_report_disclosure_ok": ("bbb", patch_report_disclosure_ok),
    "pattern_assimilation_bundle_verdict": ("bbbbbbbbbb", pattern_assimilation_bundle_verdict),
    "pattern_assimilation_fixture_verdict": ("bbb", pattern_assimilation_fixture_verdict),
    "pattern_bundle_ready": ("bbbbbb", pattern_bundle_ready),
    "pattern_bundle_receipt_current": ("bbbb", pattern_bundle_receipt_current),
    "pattern_fixture_ready": ("bb", pattern_fixture_ready),
    "permit_spatial_replay_claims": ("bbbbb", permit_spatial_replay_claims),
    "permit_spatial_replay_metadata": ("bbbbbbb", permit_spatial_replay_metadata),
    "prediction_aggregate_dedup_witness": ("bb", prediction_aggregate_dedup_witness),
    "prediction_missingness_lanes_witness": ("bbb", prediction_missingness_lanes_witness),
    "prediction_no_previous_green_witness": ("bb", prediction_no_previous_green_witness),
    "prediction_orphan_remains_unidentified": ("bb", prediction_orphan_remains_unidentified),
    "premise_citations_dense": ("uuu", premise_citations_dense),
    "premise_index_report_passes": ("bbb", premise_index_report_passes),
    "premise_index_validation_layers_clean": ("bbbbb", premise_index_validation_layers_clean),
    "premise_protocol_has_real_copies": ("bb", premise_protocol_has_real_copies),
    "preserves_memory_priority": ("bbuu", preserves_memory_priority),
    "projection_cache_current": ("bubb", projection_cache_current),
    "projection_severance_report_passes": ("bb", projection_severance_report_passes),
    "proof_authority_negative_witness_computed": ("bbbbb", proof_authority_negative_witness_computed),
    "proof_bundle_scoped_read_guard": ("bb", proof_bundle_scoped_read_guard),
    "proof_mechanism_has_source_evidence": ("uu", proof_mechanism_has_source_evidence),
    "public_reveal_report_ready": ("bbbbbb", public_reveal_report_ready),
    "public_walkthrough_stage_ready": ("bbbb", public_walkthrough_stage_ready),
    "qualify_execution_spine_environment": ("bbbbb", qualify_execution_spine_environment),
    "qualify_projection_drift_evidence": ("bbbbbbb", qualify_projection_drift_evidence),
    "quartet_needs_alias": ("bb", quartet_needs_alias),
    "queue_lease_expired": ("bbuu", queue_lease_expired),
    "ready_for_operator_review": ("bu", ready_for_operator_review),
    "recipe_budget_report_ready": ("bbbbbb", recipe_budget_report_ready),
    "recognize_backed_doctrine_lesson": ("bbbbb", recognize_backed_doctrine_lesson),
    "recognize_compliance_scope_receipt": ("bbb", recognize_compliance_scope_receipt),
    "recommend_broad_checkpoint": ("bbb", recommend_broad_checkpoint),
    "reconciliation_packet_ready": ("bbbbbbbb", reconciliation_packet_ready),
    "reconciliation_report_ready": ("bbbb", reconciliation_report_ready),
    "record_certificate_rejection": ("bb", record_certificate_rejection),
    "record_positive_certificate_case": ("bbbb", record_positive_certificate_case),
    "records_coverage_debt": ("uu", records_coverage_debt),
    "reject_advisory_mutation_claim": ("bb", reject_advisory_mutation_claim),
    "reject_release_fixture_names": ("bb", reject_release_fixture_names),
    "release_affirmative_claim_witness": ("bbb", release_affirmative_claim_witness),
    "release_assert_clear_rejection_witness": ("bb", release_assert_clear_rejection_witness),
    "release_fixture_name_collision": ("bb", release_fixture_name_collision),
    "release_publication_perturbation_moves": ("bb", release_publication_perturbation_moves),
    "remember_accepted_memory_write": ("bbb", remember_accepted_memory_write),
    "replace_best_bid": ("bbuu", replace_best_bid),
    "replace_duplicate_market": ("bbuu", replace_duplicate_market),
    "replay_batch": ("bbbbb", replay_batch),
    "replay_drift": ("bbb", replay_drift),
    "replay_identity": ("bbbbbbbbbb", replay_identity),
    "replay_lab_witness": ("bbb", replay_lab_witness),
    "replay_lake_execution": ("bbbbbb", replay_lake_execution),
    "replay_lake_witness": ("bbbbbbb", replay_lake_witness),
    "replay_producer": ("bbbbbbb", replay_producer),
    "replay_report": ("bbbbb", replay_report),
    "replay_row": ("bbbbbbbbb", replay_row),
    "replay_snapshots": ("bbbbbbbbb", replay_snapshots),
    "replay_state": ("bbbbbbbbb", replay_state),
    "replay_universe": ("bbb", replay_universe),
    "replication_cached_basis_current": ("bb", replication_cached_basis_current),
    "replication_cached_metadata_eligible": ("bbbb", replication_cached_metadata_eligible),
    "replication_replay_report_ready": ("bbbbbbbb", replication_replay_report_ready),
    "report_active_owner_budget_excess": ("uu", report_active_owner_budget_excess),
    "report_batch5_self_reference_risk": ("bb", report_batch5_self_reference_risk),
    "report_observed_route_miss": ("bbb", report_observed_route_miss),
    "report_premise_miss": ("uu", report_premise_miss),
    "report_safe_close_candidate": ("bbbuu", report_safe_close_candidate),
    "require_belief_reward_bundle_source": ("bb", require_belief_reward_bundle_source),
    "requires_artifact_based_grading": ("bb", requires_artifact_based_grading),
    "reuse_belief_reward_bundle": ("bb", reuse_belief_reward_bundle),
    "reuse_doctrine_metabolism_receipt": ("bbbb", reuse_doctrine_metabolism_receipt),
    "reuse_lean_witness_receipt": ("bbbbbb", reuse_lean_witness_receipt),
    "reuse_premise_retrieval_receipt": ("bbbb", reuse_premise_retrieval_receipt),
    "reuse_pressure_inventory_digest": ("bb", reuse_pressure_inventory_digest),
    "reuse_projection_drift_digest": ("bb", reuse_projection_drift_digest),
    "reuse_prompt_flow_current_basis": ("bb", reuse_prompt_flow_current_basis),
    "reuse_quarantine_report_digest": ("bb", reuse_quarantine_report_digest),
    "reuse_standards_diagnostics_digest": ("bb", reuse_standards_diagnostics_digest),
    "reuse_symbol_classifier_digest": ("bb", reuse_symbol_classifier_digest),
    "reuse_tactic_availability_by_mtime": ("bb", reuse_tactic_availability_by_mtime),
    "reuse_verifier_repair_receipt": ("bbbb", reuse_verifier_repair_receipt),
    "reuses_completed_singleflight": ("bb", reuses_completed_singleflight),
    "ring2_cached_basis_current": ("bb", ring2_cached_basis_current),
    "ring2_cached_metadata_eligible": ("bbbb", ring2_cached_metadata_eligible),
    "ring2_metric_evaluation_ready": ("bbbbb", ring2_metric_evaluation_ready),
    "ring2_retrieval_report_ready": ("bbbbbb", ring2_retrieval_report_ready),
    "route_registry_cached_basis_current": ("bb", route_registry_cached_basis_current),
    "route_registry_report_ready": ("bbbb", route_registry_report_ready),
    "route_summary_claim_is_stale": ("bbb", route_summary_claim_is_stale),
    "sabotage_monitor_final_report_pass": ("bbbbbbbb", sabotage_monitor_final_report_pass),
    "sabotage_monitor_receipt_basis_reusable": ("bb", sabotage_monitor_receipt_basis_reusable),
    "sabotage_monitor_reported_stages_pass": ("bbbbbb", sabotage_monitor_reported_stages_pass),
    "sandbox_report_final_report_pass": ("bbbbbbbbb", sandbox_report_final_report_pass),
    "sandbox_report_omissions_ok": ("uub", sandbox_report_omissions_ok),
    "sandbox_report_provenance_floor_ok": ("uuu", sandbox_report_provenance_floor_ok),
    "sandbox_report_receipt_basis_reusable": ("bb", sandbox_report_receipt_basis_reusable),
    "sandbox_report_reported_stages_pass": ("bbbbb", sandbox_report_reported_stages_pass),
    "satisfy_transition_requirements": ("bbbb", satisfy_transition_requirements),
    "saturation_negative_case_agrees": ("bb", saturation_negative_case_agrees),
    "scoped_paths_overlap": ("bbb", scoped_paths_overlap),
    "select_diverse_shard": ("bbuuu", select_diverse_shard),
    "select_route_passport": ("bbbbb", select_route_passport),
    "should_attach_to_run": ("bbb", should_attach_to_run),
    "singleflight_observes_completed_reuse": ("bbbb", singleflight_observes_completed_reuse),
    "singleflight_observes_leader_result": ("bbb", singleflight_observes_leader_result),
    "singleflight_replay_report_ready": ("bbbb", singleflight_replay_report_ready),
    "strategy_atlas_validation_verdict": ("bbbbbbbbbb", strategy_atlas_validation_verdict),
    "supports_mutation_consensus": ("bbu", supports_mutation_consensus),
    "tool_cached_report_fresh": ("bb", tool_cached_report_fresh),
    "tool_report_source_status": ("bbb", tool_report_source_status),
    "toy_attribution_guard_passes": ("bbb", toy_attribution_guard_passes),
    "use_full_validator_checker_matrix": ("bb", use_full_validator_checker_matrix),
    "use_standalone_forecast_contract": ("bbb", use_standalone_forecast_contract),
    "valid_bridge_next_action_length": ("u", valid_bridge_next_action_length),
    "witness_prediction_market_dedup": ("bu", witness_prediction_market_dedup),
}

NATIVE_SHA256 = 'af6b3ea3177600ab6a17c4611eb53a6f89de47a7fcdabbb9ca8add9f8d102770'

COMPONENT_RULES = {
    'agent_benchmark_integrity_anti_gaming_replay': [
        {
            'name': 'benchmark_citations_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_evaluators': 'bool', 'all_required_fields_present': 'bool'},
            'claim': 'The locked-evaluator policy meets its declaration floor exactly when it names at least one evaluator and lists every required replay field.',
            'outside': 'Normalizing declaration lists and validating the separate configuration and authority metadata remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_benchmark_integrity_anti_gaming_replay.py',
            'symbol': 'validate_locked_evaluator_policy',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'benchmark_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'projection': 'bool', 'evaluator_policy': 'bool', 'benchmark_cases': 'bool', 'observations': 'bool', 'source_imports': 'bool', 'public_trace_validation': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agent_benchmark_integrity_anti_gaming_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'benchmark_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agent_benchmark_integrity_anti_gaming_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_closeout_faithfulness_audit': [
        {
            'name': 'flag_unchecked_test_pass',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'test_declared': 'bool', 'assertion_present': 'bool', 'return_present': 'bool'},
            'claim': 'The closeout validator recognizes its fixture source witness exactly when it finds the expected test declaration, the expected assertion, and the expected implementation return.',
            'outside': 'Reading and searching source text and executing the claimed test remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': '_semantic_closeout_contract_findings',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'closeout_negative_report_clean',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_valid': 'bool', 'case_supported': 'bool', 'no_semantic_findings': 'bool'},
            'claim': 'The negative evaluator emits a clean result exactly when claim input is valid, the case is supported and semantic claim rechecking yields no finding.',
            'outside': 'The case-specific fixture changes and discovery of semantic evidence are Python logic.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'closeout_positive_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_valid': 'bool', 'claims_supported': 'bool'},
            'claim': 'Once the public repository is present, the report passes exactly when loading the claims and ledger produced no findings and no audited claim introduced a finding.',
            'outside': 'Reading the claims, preparing the temporary repository, resolving commit and ledger evidence, and collecting subprocess observations remain host operations.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'closeout_test_pass_claim_supported',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'claimed_pass': 'bool', 'checked_exit_status': 'bool', 'succeeded': 'bool'},
            'claim': 'A pytest span requires pass-status checking and exit zero when the claim explicitly asserts success.',
            'outside': 'The process launch and mapping of the subprocess return value to a witnessed success remain in Python.',
            'source': 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_memory_temporal_conflict_replay': [
        {
            'name': 'preserves_memory_priority',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_reasons': 'bool', 'adds_or_updates': 'bool', 'has_group': 'bool'},
            'claim': 'A recomputed memory event becomes the prior write for its lineage exactly when it has no quarantine reasons, adds or updates memory, and names a lineage.',
            'outside': 'Ordering memory events, deriving quarantine reasons, and updating the lineage map remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_memory_temporal_conflict_replay.py',
            'symbol': '_apply_conflict_semantic_recompute',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'memory_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'public_agent_execution_trace': 'bool', 'projection': 'bool', 'memory_policy': 'bool', 'episodes': 'bool', 'replays': 'bool', 'source_imports': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agent_memory_temporal_conflict_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'memory_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agent_memory_temporal_conflict_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_monitor_redteam_falsification_replay': [
        {
            'name': 'monitor_report_events_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'kind_matches': 'bool', 'has_persona': 'bool', 'has_scope': 'bool'},
            'claim': 'A public monitor report meets its descriptor checks exactly when it declares the expected trace kind and names both the monitored persona and scope.',
            'outside': 'Loading report metadata and validating that its declarations describe the underlying events remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_monitor_redteam_falsification_replay.py',
            'symbol': '_validate_public_monitored_trace_artifact',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'monitor_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'projection': 'bool', 'monitor_policy': 'bool', 'trajectories': 'bool', 'observations': 'bool', 'public_trace_validation': 'bool', 'source_module_manifest': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agent_monitor_redteam_falsification_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'monitor_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agent_monitor_redteam_falsification_replay.py',
            'symbol': '_fresh_monitor_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_route_observability_runtime': [
        {
            'name': 'report_observed_route_miss',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'advisory_axis': 'bool', 'claims_mutation': 'bool'},
            'claim': 'The route-compliance report rejects a claimed mutation authority exactly when the event comes from the advisory actor axis and claims that authority.',
            'outside': 'Reading the actor axis and authority claim and collecting related evidence remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'validate_route_compliance',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_action_trace_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_diagnostics_clear': 'bool', 'expected_cases_seen': 'bool', 'clear_scan': 'bool', 'sources_pass': 'bool'},
            'claim': 'The computer-use action report passes when positive findings are absent, negative labels are observed and public-source checks pass.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_computer_use_action_trace_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_bundle_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_matches': 'bool', 'inputs_present': 'bool'},
            'claim': 'A candidate with valid receipt headers may be reused exactly when the observed freshness digest matches and no inputs are missing.',
            'outside': 'Receipt parsing, command normalization, header gates and the file evidence that supplies the freshness digest are host code.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': '_fresh_observability_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_bundle_public_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'clean_diagnostics': 'bool', 'route_event_present': 'bool', 'path_observation_present': 'bool', 'session_diagnostic_present': 'bool', 'covered_hook_present': 'bool', 'actor_check_present': 'bool', 'process_audit_present': 'bool', 'policy_pass': 'bool', 'sources_pass': 'bool'},
            'claim': 'The observability bundle passes only when the scan, diagnostics, policy, sources and each required observation group are clear or present.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_observability_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_fanin_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'diagnostics_clear': 'bool', 'sources_pass': 'bool', 'enough_packets': 'bool', 'enough_workers': 'bool', 'join_present': 'bool'},
            'claim': 'The coordination report requires clean source and diagnostics, at least two packets and workers and at least one observed join.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_multi_agent_fanin_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_fixture_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_cases_seen': 'bool', 'clear_scan': 'bool', 'route_pass': 'bool', 'hook_pass': 'bool', 'analytics_pass': 'bool', 'optional_sources_pass': 'bool', 'principle_pass': 'bool', 'egress_pass': 'bool'},
            'claim': 'The fixture report requires the declared case labels, a clear scan, route/hook/trace/principle/egress checks and valid source metadata whenever present.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_harness_audit_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'diagnostics_clear': 'bool', 'sources_pass': 'bool', 'policy_pass': 'bool', 'enough_snapshots': 'bool', 'rows_present': 'bool', 'enough_observed_findings': 'bool'},
            'claim': 'The harness audit requires valid source and policy checks, at least three snapshots, snapshot rows and at least two observed diagnostic findings.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_harness_configuration_audit_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_heartbeat_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'view_pass': 'bool', 'sources_pass': 'bool', 'diagnostics_clear': 'bool', 'enough_heartbeats': 'bool', 'all_valid': 'bool', 'all_exact_shape': 'bool', 'duplicate_observed': 'bool'},
            'claim': 'The heartbeat report requires a clean view and source, at least two valid exact-shape heartbeat rows and observed deduplication.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_controller_heartbeat_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_resume_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'view_pass': 'bool', 'sources_pass': 'bool', 'diagnostics_clear': 'bool', 'enough_resume_jobs': 'bool', 'enough_trigger_writes': 'bool', 'all_triggers_no_send': 'bool'},
            'claim': 'The resume report requires clean reports and source checks, at least two jobs and writes, with all written triggers marked no-send.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_bridge_dispatch_yield_resume_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_route_compliance_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'structural_diagnostics_clear': 'bool', 'route_rows_present': 'bool', 'expected_cases_seen': 'bool', 'analytics_pass': 'bool', 'expected_contract_pass': 'bool', 'sources_pass': 'bool', 'policy_pass': 'bool'},
            'claim': 'The route compliance report requires safe and structurally valid input, route rows, expected case coverage and all independent validators.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_route_compliance_audit_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_route_repair_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'view_pass': 'bool', 'sources_pass': 'bool', 'diagnostics_clear': 'bool', 'enough_patterns': 'bool', 'all_top_patterns_covered': 'bool', 'route_per_pattern': 'bool'},
            'claim': 'The route repair report requires a clean view and source, at least four top patterns, complete coverage and one proposed route per top pattern.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_agent_trace_route_repair_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_session_attribution_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'diagnostics_clear': 'bool', 'sources_pass': 'bool', 'active_sessions_present': 'bool', 'ledger_sessions_present': 'bool', 'rows_present': 'bool', 'matched_sessions_present': 'bool'},
            'claim': 'The session attribution bundle requires clear diagnostics and source checks plus active, ledger, row and matched session evidence.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_session_attribution_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observability_store_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clear_scan': 'bool', 'view_pass': 'bool', 'sources_pass': 'bool', 'diagnostics_clear': 'bool', 'enough_events': 'bool', 'enough_sessions': 'bool', 'enough_digests': 'bool', 'enough_decisions': 'bool'},
            'claim': 'The observability store requires a clean view and source plus reported event, session, digest and route-decision minimums.',
            'outside': 'The existing Python validators supply the report values, findings, counts and scan observations.',
            'source': 'src/microcosm_core/organs/agent_route_observability_runtime.py',
            'symbol': 'run_agent_observability_store_bundle',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_sabotage_scheming_monitor_replay': [
        {
            'name': 'episode_body_omission_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'pattern_present': 'bool', 'sources': 'u32', 'receipts': 'u32', 'fixtures': 'u32', 'omissions': 'u32'},
            'claim': 'The public episode projection meets its citation and omission floor exactly when it declares the expected source pattern and lists at least three source refs, two receipts, three public regression fixtures, and six private-material omission entries.',
            'outside': 'The caller supplies normalized metadata counts, while verifying their contents and the remaining projection declarations stays outside the contract.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sabotage_monitor_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'projection': 'bool', 'monitor_policy': 'bool', 'public_trace_validation': 'bool', 'source_module_manifest': 'bool', 'negatives': 'bool', 'reported_evidence_valid': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sabotage_monitor_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sabotage_monitor_reported_stages_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'episodes': 'bool', 'actions': 'bool', 'monitor_scores': 'bool', 'real_sanitized_evidence': 'bool', 'counterfactual': 'bool', 'cold_replay': 'bool'},
            'claim': 'All independently reported reported evidence valid must pass for this group to satisfy public report admission.',
            'outside': 'Stage findings and status production in the Python validators are trusted inputs.',
            'source': 'src/microcosm_core/organs/agent_sabotage_scheming_monitor_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agent_sandbox_policy_escape_replay': [
        {
            'name': 'sandbox_report_omissions_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'sources': 'u32', 'runtime_refs': 'u32', 'source_import_refs': 'u32'},
            'claim': 'The sandbox projection report meets its provenance count requirements exactly when it lists at least four source references, one public runtime reference, and three source import references.',
            'outside': 'The caller counts normalized references, while their validity and the rest of the report requirements remain outside the contract.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sandbox_report_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'projection': 'bool', 'sandbox_policy': 'bool', 'public_trace': 'bool', 'reported_evidence_valid': 'bool', 'positive_findings_clear': 'bool', 'bundle_mode': 'bool', 'sources_present': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sandbox_report_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'sandbox_report_reported_stages_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'actions': 'bool', 'verdicts': 'bool', 'effects': 'bool', 'rollbacks': 'bool', 'cold_replay': 'bool'},
            'claim': 'All independently reported reported evidence valid must pass for this group to satisfy public report admission.',
            'outside': 'Stage findings and status production in the Python validators are trusted inputs.',
            'source': 'src/microcosm_core/organs/agent_sandbox_policy_escape_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'agentic_vulnerability_discovery_patch_proof_replay': [
        {
            'name': 'patch_report_disclosure_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'sources': 'u32', 'receipts': 'u32', 'target_refs': 'u32', 'all_patterns_named': 'bool'},
            'claim': 'The public patch report meets its citation checks exactly when it lists at least eight source references, two projection receipts, and three target references and names all required source patterns.',
            'outside': 'The caller supplies normalized counts and pattern membership, while inspection of referenced material and the other disclosure checks remain outside the contract.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': 'validate_projection_protocol',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'patch_public_report_final_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_matched': 'bool', 'scan_clear': 'bool', 'public_agent_execution_trace': 'bool', 'projection': 'bool', 'vulnerability_policy': 'bool', 'sandbox': 'bool', 'triage': 'bool', 'cold_replay': 'bool', 'reported_evidence_valid': 'bool', 'bundle_mode': 'bool', 'sources_present': 'bool'},
            'claim': 'The emitted component report passes exactly when expected cases are confirmed, the scan is clear and all required validation stages pass.',
            'outside': 'The Python host produces the stage verdicts, expected-case matches and scan observations.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'patch_public_report_receipt_basis_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'all_paths_present': 'bool'},
            'claim': 'After validating the prior receipt shape, reuse it exactly when the freshness digest matches and no declared input path is missing.',
            'outside': 'Receipt parsing, header checks, file enumeration and the calculation of evidence digests are performed by Python.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': '_fresh_patch_proof_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'patch_public_report_reported_stages_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'targets': 'bool', 'hypotheses': 'bool', 'traces': 'bool', 'proofs': 'bool', 'patches': 'bool', 'tests': 'bool', 'executable_witnesses': 'bool', 'verifier': 'bool'},
            'claim': 'All independently reported reported evidence valid must pass for this group to satisfy public report admission.',
            'outside': 'Stage findings and status production in the Python validators are trusted inputs.',
            'source': 'src/microcosm_core/organs/agentic_vulnerability_discovery_patch_proof_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'annex_knowledge_routing': [
        {
            'name': 'annex_positive_case_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'expects_route': 'bool', 'routed': 'bool', 'declared_marker_matches': 'bool'},
            'claim': "A negative annex fixture meets its expectation exactly when it expects no route, the router reports no route, and the observed status matches the fixture's required rejection marker.",
            'outside': 'Route selection and the lookup and comparison of fixture-specific rejection markers remain outside the contract.',
            'source': 'src/microcosm_core/organs/annex_knowledge_routing.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'annex_complete_case_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positive': 'bool', 'has_negative': 'bool', 'positives_pass': 'bool', 'negatives_observed': 'bool', 'expected_negatives_present': 'bool'},
            'claim': 'The annex report passes exactly when both case groups are present, every recognized positive and negative case satisfies its rule, and all required negative IDs are represented.',
            'outside': 'Catalog scoring, route calculation, fixture loading and the partition and fold over case rows remain host computations.',
            'source': 'src/microcosm_core/organs/annex_knowledge_routing.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'batch10_cold_eval_honesty_capsule': [
        {
            'name': 'cold_scorecard_shape_ok',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'checked_rows_reported': 'bool', 'denies_expected_ref_injection': 'bool', 'lists_all_forbidden_claims': 'bool'},
            'claim': 'The cold-eval claim ceiling passes exactly when the evaluation reports a truthy checked-row count, the manifest explicitly denies expected-reference injection, and it lists every required forbidden claim.',
            'outside': "Reading evaluation results and validating the evaluation's execution and claims remain outside the contract.",
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_claim_ceiling_gate',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_all_engines_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'original_pass': 'bool', 'shape_pass': 'bool', 'ceiling_pass': 'bool', 'required_engines_present': 'bool'},
            'claim': 'The cold evaluation exercise passes exactly when the copied runner, scorecard shape check and claim ceiling pass and every declared engine is present.',
            'outside': 'Engine observations, the engine ID inventory and the common receipt gates remain host responsibilities.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_ceiling_regression_observed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercise_blocked': 'bool', 'ceiling_blocked': 'bool', 'injection_observed': 'bool'},
            'claim': 'A counterexample to the expected-reference boundary counts only when the exercise and ceiling checks blocked and the original report allowed the reference.',
            'outside': 'The host runs the controlled fixture perturbation and supplies its public exercise observations.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_observed_negative_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_flat_route_regression_observed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercise_blocked': 'bool', 'shape_blocked': 'bool', 'winner_regressed': 'bool', 'asymmetry_hidden': 'bool', 'flat_route_won': 'bool'},
            'claim': 'The flat-route perturbation counts when exercise and shape are blocked and at least one of winner, asymmetry or flat-route count shows the intended regression.',
            'outside': 'The host runs the controlled fixture perturbation and supplies its public exercise observations.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_observed_negative_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_missing_tasks_observed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercise_blocked': 'bool', 'engine_blocked': 'bool', 'error_matches': 'bool'},
            'claim': 'The missing-tasks perturbation counts as observed only when exercise and copied evaluator blocked with the designated evaluator error.',
            'outside': 'The host runs the controlled fixture perturbation and supplies its public exercise observations.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_observed_negative_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_original_report_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'completed': 'bool', 'has_rows': 'bool'},
            'claim': 'The copied evaluator engine reports pass exactly when its result is successful and supplies score rows.',
            'outside': 'The copied evaluator and input workspace produce the score rows and process state.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_run_original_cold_eval',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'cold_eval_private_ref_observed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercise_blocked': 'bool', 'shape_blocked': 'bool', 'reference_observed': 'bool'},
            'claim': 'The private-reference perturbation is observed exactly when exercise and scorecard shape blocked and the shape report counted a private reference.',
            'outside': 'The host runs the controlled fixture perturbation and supplies its public exercise observations.',
            'source': 'src/microcosm_core/organs/batch10_cold_eval_honesty_capsule.py',
            'symbol': '_observed_negative_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'batch10_governance_compilers_capsule': [
        {
            'name': 'ready_for_operator_review',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'diagnostic': 'bool', 'ledger_route': 'bool', 'mutation_intent': 'bool'},
            'claim': 'The governance intent gate prohibits writes exactly when the classified intent is diagnostic or the request routes to the pattern ledger without an intent to mutate it.',
            'outside': 'Classifying the latest user intent and recognizing the requested route remain outside the contract.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': 'latest_intent_gate',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_apply_compiler_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_operations': 'bool', 'malformed_refused': 'bool'},
            'claim': 'The controlled compiler exercise passes when both expected operations parse and the malformed sample yields no operation.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_observe_apply_compiler_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_capsule_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'mechanisms_pass': 'bool', 'no_echo_risk': 'bool', 'source_count_matches': 'bool'},
            'claim': 'The governance capsule passes when every required mechanism passes, no negative verdict relies on fixture echo and the source inventory has ten modules.',
            'outside': 'The designated binding-repair exception, mechanism executions, negative probe results and source inventory are host observations.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_front_door_needs_patch',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'persona_failure': 'bool', 'route_failure': 'bool', 'persona_warning': 'bool', 'route_warning': 'bool'},
            'claim': 'After the command-failure priority check, any persona or route failure or warning selects the front-door repair outcome.',
            'outside': 'The host derives individual reviewer results from the public artifact and still applies the earlier command-level priority.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_reviewer_decision',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_group_blocks_from_dependencies',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_dependencies': 'bool', 'requires_all': 'bool', 'all_blocking': 'bool', 'any_blocking': 'bool'},
            'claim': 'A nonterminal group with dependencies is set to blocked when all upstream states block for synthesis or evaluation, and when any blocks for other roles.',
            'outside': 'Python resolves group roles, terminal states and normalized upstream labels, applies the mutations and updates its count.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_resolve_blocked_groups',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_horizon_example_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'weekend_resolved': 'bool', 'invalid_refused': 'bool'},
            'claim': 'The horizon example passes when the weekend fixture resolves to the expected Monday label and an invalid policy is refused.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_finance_temporal_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_integrity_row_keep',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'mechanism_pass': 'bool', 'negative_probes_computed': 'bool'},
            'claim': 'A governance integrity row recommends keep exactly when its positive mechanism passed and each listed negative probe computed the expected value.',
            'outside': 'Mechanism and negative probe execution, mechanism classification and the fallback actions remain in Python.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_build_integrity_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_mutation_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'patch_allowed': 'bool', 'writes_prohibited': 'bool', 'budget_blocked': 'bool'},
            'claim': 'The controlled mutation exercise requires patch permission for the positive request, write refusal for the diagnostic request, and a blocked ledger budget.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_mutation_governance_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_negative_evidence_admitted',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'sources_pass': 'bool', 'probe_computed': 'bool'},
            'claim': 'A governance negative case receives its expected rejection only if the source manifest passes and the fresh semantic probe computed a matching value.',
            'outside': 'The Python evaluator reads and executes the named probe and translates exceptions into its existing diagnostic receipt.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_receipt_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'live_only_safe': 'bool', 'stable_changes_observed': 'bool'},
            'claim': 'The receipt exercise passes when live-only changes are safe for reuse and a stable-input change is detected.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_receipt_reuse_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_release_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_operational': 'bool', 'has_authority': 'bool', 'has_switch': 'bool', 'release_refused': 'bool'},
            'claim': 'The release-triage example passes when it identifies all three blocker classes while the public go/no-go control remains no-go.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_release_toggle_triage_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_reviewer_exercise_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'decision_matches': 'bool', 'personas_pass': 'bool', 'routes_pass': 'bool', 'boundary_warning': 'bool'},
            'claim': 'The reviewer exercise requires the expected complete-artifact decision, all personas and route qualities to pass, and a warning when the boundary document is removed.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_reviewer_gauntlet_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_role_aware_example_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'one_blocked': 'bool', 'downstream_blocked': 'bool', 'synthesis_continues': 'bool', 'quality_continues': 'bool'},
            'claim': 'The dependency exercise requires exactly one blocked node, with the expected downstream refusal and continued synthesis and quality processing.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_role_aware_dag_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'governance_session_wave_example_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'skipped_after_dependency': 'bool', 'aborted_after_stop': 'bool'},
            'claim': 'The session-wave exercise passes when dependency failure skips its designated node and a stop aborts the designated later node.',
            'outside': 'The underlying controlled mechanism constructs the observations supplied to this exercise gate.',
            'source': 'src/microcosm_core/organs/batch10_governance_compilers_capsule.py',
            'symbol': '_session_wave_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch10_live_source_drift_capsule': [
        {
            'name': 'current_drift_digest_matches',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'authority_flags_clear': 'bool', 'receipt_excludes_body': 'bool', 'exact_copy_only': 'bool'},
            'claim': 'The live-source drift claim ceiling passes exactly when all forbidden authority flags are explicitly false, receipt bodies are explicitly excluded, and the imported body is designated an exact copy.',
            'outside': 'The caller reads the manifest and checks each authority flag and copied-body declaration before applying this rule.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_claim_ceiling_gate',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'drift_stale_digest_observed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'stale_present': 'bool', 'differs': 'bool'},
            'claim': 'A stale digest difference is recorded when a recorded stale digest is present and differs from the current digest.',
            'outside': 'Digest strings and the source roster come from the existing report parser.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_digest_refresh_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_drift_digest_matrix',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'current_digests_match': 'bool', 'stale_digests_differ': 'bool', 'no_duplicates': 'bool', 'no_missing': 'bool', 'no_unexpected': 'bool', 'count_matches': 'bool'},
            'claim': 'The digest matrix passes when all current digests match, every stale digest differs, and the rows have no duplicates, missing or unexpected refs, or count mismatch.',
            'outside': 'Row identities, digest strings, and the expected source roster are computed outside the rule.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_digest_refresh_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_live_drift_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'engines_clear': 'bool', 'engines_pass': 'bool', 'engine_roster_complete': 'bool', 'module_count_matches': 'bool'},
            'claim': 'The live-source drift exercise passes when the digest, compile, anchor and ceiling engines produce no findings and all pass, the expected engines are present, and the manifest has the expected source module count.',
            'outside': 'Source ingestion, hashing, compilation, anchor scanning and engine output construction remain host operations.',
            'source': 'src/microcosm_core/organs/batch10_live_source_drift_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch11_saturation_engines_capsule': [
        {
            'name': 'enforcement_regressed',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'before_clean': 'bool', 'after_clean': 'bool', 'resolved_gaps': 'bool'},
            'claim': 'The enforcement delta records progress exactly when at least one gap is resolved or the report transitions from noncompliant to compliant.',
            'outside': "The caller compares normalized enforcement reports to identify resolved gaps and reads each report's compliance flag.",
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_std_python_enforcement_delta',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'block_saturation_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'prior_pass': 'bool', 'body_scan_clear': 'bool'},
            'claim': 'The final saturation receipt is blocked if its provisional result failed or its receipt-body scan fails.',
            'outside': 'The provisional decision and receipt-body scanner results are separate upstream observations.',
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_run_batch11_crown_jewel_organ',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_saturation_before_receipt_scan',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'required_inputs_clear': 'bool', 'source_clear': 'bool', 'exercise_clear': 'bool', 'negatives_clear': 'bool', 'secrets_clear': 'bool'},
            'claim': 'The saturation runner builds a passing provisional receipt only when required inputs, augmented source validation, negative replays and fixture scans are clear and the mechanism exercise passes without findings.',
            'outside': 'Input loading, source augmentation, replay, and scanner execution are supplied by Python.',
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_run_batch11_crown_jewel_organ',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_saturation_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_order': 'bool', 'mechanisms_pass': 'bool', 'required_modules': 'bool', 'no_echo_risk': 'bool'},
            'claim': 'The saturation exercise passes when the mechanism order matches, all mechanisms pass, required modules exist, and no negative fixture is missing computed evidence.',
            'outside': 'The mechanism runners, module roster extraction and negative witness count remain host observations.',
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'saturation_negative_case_agrees',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'mechanism_detects': 'bool', 'case_probe_detects': 'bool'},
            'claim': 'A negative integrity witness is computed when the mechanism and its separate fixture-payload probe both detect the case.',
            'outside': 'Mechanism outputs, case selection, payload normalization and probe execution are host operations.',
            'source': 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py',
            'symbol': '_build_integrity_matrix',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch12_market_dashboard_read_model_capsule': [
        {
            'name': 'fresh_green_feed',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'ready': 'bool', 'has_blockers': 'bool', 'zero_staleness': 'bool', 'target_count': 'u32', 'success_count': 'u32'},
            'claim': 'A readiness artifact yields a green feed when it reports ready, has no blockers, reports zero days of staleness and meets its positive target count.',
            'outside': 'The kernel assumes a present readiness artifact and supplied freshness and nonnegative counts, leaving artifact loading and date parsing outside its scope.',
            'source': 'src/microcosm_core/organs/batch12_market_dashboard_read_model_capsule.py',
            'symbol': '_freshness_agrees_with_rattle',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
            'derivation': {'source': 'examples/batch12_market_dashboard_read_model_capsule/exported_batch12_market_dashboard_read_model_capsule_bundle/source_modules/system/lib/market_dashboard_read_model.py', 'symbol': '_runtime_feed_freshness_overlay', 'anchor': 'if ready and all_targets_ready and not blockers and staleness == 0:'},
            'connection': "The host compares the Rattle verdict on written readiness facts and UTC date with the copied classifier's fresh-green state. A disagreement blocks the fixture witness and prevents a negative case from counting as observed.",
            'derivation_sha256': 'ea8650de9ebdb090853c6b5a17375e1fa2590899dc03ac111a9fdeb42f0dfec6',
        },
        {
            'name': 'pass_dashboard_validator_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'clean_payload_valid': 'bool', 'expected_rejections_observed': 'bool'},
            'claim': 'The dashboard validator witness passes exactly when the clean fixture has no errors and every negative fixture emits its expected validation error.',
            'outside': 'The copied dashboard module computes validation errors and the host matches their expected fragments before applying this rule.',
            'source': 'src/microcosm_core/organs/batch12_market_dashboard_read_model_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'pass_dashboard_read_model_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clean_payload': 'bool', 'validators_clear': 'bool', 'freshness_clear': 'bool', 'related_clear': 'bool'},
            'claim': 'The dashboard replay exercise passes only when the clean strict validator succeeds and the variant validator, freshness and related-situation exercises produce no findings.',
            'outside': 'The copied dashboard module computes strict errors, freshness, and related cohorts. Python selects fixture cases and records diagnostics.',
            'source': 'src/microcosm_core/organs/batch12_market_dashboard_read_model_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'batch12_prediction_market_board_capsule': [
        {
            'name': 'replace_duplicate_market',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'same_slug': 'bool', 'same_outcome': 'bool', 'existing_volume': 'u32', 'incoming_volume': 'u32'},
            'claim': 'For a candidate pair with whole nonnegative volumes, the board replaces the retained market only when the slug and outcome match and the incoming volume is strictly larger.',
            'outside': 'The kernel leaves board construction, feed identity joins, float conversion, and selection of the existing row to Python.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_prediction_pairs_agree_with_rattle',
            'proof_source': 'formal/rattle/decisions/research_and_science_replays.rt',
            'derivation': {'source': 'examples/batch12_prediction_market_board_capsule/exported_batch12_prediction_market_board_capsule_bundle/source_modules/system/lib/quant_presentation_mart.py', 'symbol': '_prediction_market_board', 'anchor': 'if float(market.get("volume") or 0.0) > float(event["markets"][duplicate_index].get("volume") or 0.0):'},
            'connection': 'For adjacent source rows with market slugs and whole volumes in range, the host uses the Rattle verdict on their independently normalized markets to check which rows the copied board retains. A disagreement blocks the duplicate-market witness.',
            'derivation_sha256': '32c0036cb56e94e00d5bfe5fd00114988b29ce642794ec36cf10b09f74a095d9',
        },
        {
            'name': 'witness_prediction_market_dedup',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'higher_volume_retained': 'bool', 'market_count': 'u32'},
            'claim': 'The duplicate-market fixture satisfies its expected invariant exactly when the expected higher-volume row was retained and only one market remains.',
            'outside': 'The copied prediction board builds and deduplicates markets before the capsule checks the observed rows.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'pass_prediction_market_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'duplicate_pairs_agree': 'bool', 'board_witnesses_pass': 'bool', 'helpers_clear': 'bool'},
            'claim': 'The prediction board exercise and board mechanism pass when the duplicate-pair concordance, board witnesses and quant-mart helper witnesses all pass.',
            'outside': 'Case construction and helper findings for provider drift, missingness, delta and macro vintages come from Python and the preserved engines.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'pass_prediction_provider_witnesses',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'multisignal_flags_match': 'bool', 'fred_flags_match': 'bool'},
            'claim': 'The provider-drift mechanism passes when both the multisignal and FRED diagnostic witnesses pass.',
            'outside': 'The copied provider-drift monitor and Python flag extraction supply the separate observations.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate_quant_mart_helpers',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'prediction_aggregate_dedup_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'single_market': 'bool', 'expected_volume': 'bool'},
            'claim': 'The deduped aggregate witness passes when its market count is one and its maximum volume equals the expected higher fixture volume.',
            'outside': 'The copied board computes event aggregation and Python retrieves the fixture observations.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'prediction_missingness_lanes_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'healthy_omitted': 'bool', 'zero_rows_reported': 'bool', 'degraded_reported': 'bool'},
            'claim': 'The missingness witness passes if the healthy lane is omitted and the empty and degraded lanes retain their distinct reasons.',
            'outside': 'The copied missingness engine supplies feed rows and the host indexes them by feed ID.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate_quant_mart_helpers',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'prediction_no_previous_green_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'unavailable': 'bool', 'no_lane_deltas': 'bool'},
            'claim': 'The no-previous-green witness passes when the delta is unavailable and its lane deltas are empty.',
            'outside': 'The copied mart searches for an earlier eligible run and supplies the delta.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate_quant_mart_helpers',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'prediction_orphan_remains_unidentified',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'identity_missing': 'bool', 'liquidity_zero': 'bool'},
            'claim': 'The orphan event witness passes when its identity is absent and its observed maximum liquidity is zero.',
            'outside': 'Python selects the orphan and extracts the liquidity from the copied board output.',
            'source': 'src/microcosm_core/organs/batch12_prediction_market_board_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'batch12_release_claim_language_gate': [
        {
            'name': 'accept_release_boundary_witness',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'active_doc_included': 'bool', 'names_equal': 'bool'},
            'claim': 'The release-language capsule rejects a fixture for a document-name collision exactly when it will write an active document and the safe and active filenames are identical.',
            'outside': 'The caller parses and validates each filename before comparing them and writes the fixture documents separately.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_write_gate_fixture',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_release_claim_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'boundary_clear': 'bool', 'affirmative_blocks': 'bool', 'cli_fails_closed': 'bool', 'control_plane_blocks': 'bool'},
            'claim': 'After fixture writing and gate execution succeed, the release-claim exercise passes only if the boundary is clear and the affirmative, CLI rejection, and private control-plane witnesses are all observed.',
            'outside': 'Temporary fixture writing, gate loading, active phrase classification and control-plane leak evidence are Python or copied-source observations.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'reject_release_fixture_names',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'safe_name_valid': 'bool', 'active_name_valid': 'bool'},
            'claim': 'Fixture writes are rejected when either selected document name fails validation.',
            'outside': 'The path validator determines whether the names contain control characters or escape the allowed docs naming boundary.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_write_gate_fixture',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'release_affirmative_claim_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'gate_blocks': 'bool', 'open_source_hit': 'bool', 'production_ready_hit': 'bool'},
            'claim': 'The affirmative release-language witness passes when the gate reports an active claim block and finds both the open-source and production-ready phrases.',
            'outside': 'The copied gate or its existing public fallback determines the active claim hits.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'release_assert_clear_rejection_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_exit': 'bool', 'explicit_failure': 'bool'},
            'claim': 'The assert-clear negative witness passes when the public CLI exits with code two and its payload explicitly reports failure.',
            'outside': 'Python invokes the gate entry point and parses the payload.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'release_publication_perturbation_moves',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'boundary_clear': 'bool', 'publication_blocked': 'bool'},
            'claim': 'The release perturbation receipt records a verdict move when the safe language clears and the publication-overclaim language blocks.',
            'outside': 'The copied gate or its public fallback supplies both statuses.',
            'source': 'src/microcosm_core/organs/batch12_release_claim_language_gate.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch4_proof_authority_runtime': [
        {
            'name': 'pass_copied_proof_source_scan',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'missing_module_count': 'u32', 'missing_anchor_count': 'u32'},
            'claim': 'The proof-authority mechanism passes its copied-source evidence check exactly when no required modules or source anchors are missing.',
            'outside': 'The caller finds which modules exist and scans available source bodies for the declared anchors.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_mechanism_status',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'block_proof_authority_bundle',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'source_pressure_ok': 'bool', 'compile_rejected': 'bool'},
            'claim': 'The proof bundle blocks if copied source pressure fails or the Lean/Lake compile probe rejects it. Probe unavailability alone does not block.',
            'outside': 'The copied source static scan and compile probe are performed outside the rule.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_synthetic_runtime_exercises',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'pass_batch4_proof_authority_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'probe_valid': 'bool', 'modules_present': 'bool', 'no_missing_mechanisms': 'bool', 'no_extra_mechanisms': 'bool', 'mechanism_anchors_clear': 'bool', 'bundles_pass': 'bool', 'static_scan_clear': 'bool', 'compile_probe_clear': 'bool', 'source_manifest_ok': 'bool'},
            'claim': 'The proof-authority exercise passes only with a clear manifest load, all required modules, the expected mechanism roster and anchors, passing exercised bundles, no static or live compile rejection, and a passing source manifest.',
            'outside': 'The parser, source/anchor observations, actual compiler probe and bundle witnesses are evaluated by the host.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'proof_authority_negative_witness_computed',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercise_passes': 'bool', 'mechanism_passes': 'bool', 'runtime_case_seen': 'bool', 'overclaim_confirmed': 'bool', 'fixture_probe_passes': 'bool'},
            'claim': 'A negative witness is considered computed only when its parent exercise, mechanism, observed runtime case, overclaim shape, and independent fixture probe all agree.',
            'outside': 'The rule combines verdict observations. The host selects and executes the applicable negative case, ranks the evidence and renders its signature.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_computed_negative_case_verdict',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'proof_bundle_scoped_read_guard',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'attribution_present': 'bool', 'guard_anchors_present': 'bool'},
            'claim': 'The runtime bundle records an accepted scoped-read guard only when attribution and both scoped-read guard anchors are present.',
            'outside': 'The host scans copied text for each required anchor.',
            'source': 'src/microcosm_core/organs/batch4_proof_authority_runtime.py',
            'symbol': '_synthetic_runtime_exercises',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'batch5_authority_systems_capsule': [
        {
            'name': 'accept_provider_grant_receipt',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'prior_observation': 'bool', 'signatures_differ': 'bool'},
            'claim': "The settlement exercise classifies a residual's source as moved exactly when the same residual was seen before with a different source signature.",
            'outside': 'The caller parses residual records, looks up prior observations by residual identifier, and handles identical repeats separately.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_fixpoint_drainer_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch5_authority_systems_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'required_sources_present': 'bool', 'receipt_validator_passes': 'bool', 'scope_replay_passes': 'bool', 'proof_contract_passes': 'bool', 'orphan_reaper_passes': 'bool', 'settlement_passes': 'bool', 'trace_compaction_passes': 'bool', 'blast_radius_passes': 'bool', 'doctrine_graph_passes': 'bool'},
            'claim': 'The authority systems exercise passes if required copied source refs are present and each of the eight authority/runtime mechanism exercises passes.',
            'outside': 'Source roster extraction and each replay exercise supply observations independently. Negative probes are reported separately and enforced by common admission.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch5_blast_radius_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'target_has_dependents': 'bool', 'leaf_has_dependents': 'bool'},
            'claim': 'The blast-radius witness passes when the target has transitive dependents and the leaf has none.',
            'outside': 'The reachability engine evaluates the graph and returns both dependent sets.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_blast_radius_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch5_doctrine_drift_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'deleted_path_seen': 'bool', 'tombstone_seen': 'bool'},
            'claim': 'The doctrine graph witness passes only when a deleted-path finding and a tombstone candidate are present.',
            'outside': 'The host extracts deleted-path and tombstone observations from the supplied node list.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_doctrine_graph_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch5_trace_pointer_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'body_omitted': 'bool', 'pointer_present': 'bool'},
            'claim': 'The compacted trace witness passes when some content was omitted and its tape carries the omission pointer.',
            'outside': 'The host selects and renders spans, applies the width budget and counts omitted content.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_trace_tape_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'report_batch5_self_reference_risk',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'theorem_mentioned': 'bool', 'exact_present': 'bool'},
            'claim': 'The fixture proof contract adds a self-reference risk when the proof text mentions the declared theorem and lacks an exact token substring.',
            'outside': 'The host normalizes proof text and chooses the declared theorem string.',
            'source': 'src/microcosm_core/organs/batch5_authority_systems_capsule.py',
            'symbol': '_proof_contract_gate_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch6_unsurfaced_primitives_capsule': [
        {
            'name': 'scoped_paths_overlap',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'paths_equal': 'bool', 'left_below_right': 'bool', 'right_below_left': 'bool'},
            'claim': 'The concurrency guard finds an overlap when the paths are equal or either is a slash-delimited child of the other.',
            'outside': 'Path normalization and the computation of exact equality and slash-delimited ancestry occur outside the kernel.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_expected_path_overlap',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch6_unsurfaced_primitives_capsule/exported_batch6_unsurfaced_primitives_capsule_bundle/source_modules/self-indexing-cognitive-substrate/src/idea_microcosm/concurrency_guard.py', 'symbol': '_paths_overlap', 'anchor': 'return left == right or left.startswith(f"{right}/") or right.startswith(f"{left}/")'},
            'connection': "The public concurrency exercise compares each copied guard result with the rule's overlap verdict on equality and slash-delimited ancestry, and blocks on disagreement.",
            'derivation_sha256': 'bfc7b1e18f6f63a414c3ce93686621fe345c57a336b8492444b9f57faffbe91b',
        },
        {
            'name': 'pass_concurrency_path_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'parent_child_overlap': 'bool', 'sibling_overlap': 'bool', 'normalized_path_present': 'bool'},
            'claim': 'The concurrency guard fixture passes exactly when the parent and child paths overlap, siblings do not overlap, and normalization retains a path.',
            'outside': 'The copied concurrency guard computes the actual overlap and normalization facts for the fixture.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_handoff_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'related_score_high': 'bool', 'containment_seen': 'bool', 'unrelated_score_low': 'bool'},
            'claim': 'The handoff linkage exercise requires a related score of at least 0.8, containment evidence and an unrelated score below 0.3.',
            'outside': 'The copied linkage engine computes the scores and containment evidence.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_keyphrase_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'phrases_found': 'bool', 'only_stopwords': 'bool', 'salvage_present': 'bool'},
            'claim': 'The keyphrase exercise passes when phrases remain, they are not solely stopwords, and salient phrase salvage succeeds.',
            'outside': 'The copied keyphrase extractor and host fixture checks produce the three observations.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_primitive_source_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'required_modules_present': 'bool', 'required_anchors_present': 'bool'},
            'claim': 'A primitive mechanism passes the source witness only if none of its required modules or anchors are missing.',
            'outside': 'Copied paths and anchor occurrences are obtained by the existing source inspection.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_mechanism_status',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_primitives_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'probe_input_clear': 'bool', 'modules_complete': 'bool', 'no_missing_mechanisms': 'bool', 'no_extra_mechanisms': 'bool', 'mechanism_anchors_pass': 'bool', 'source_exercises_pass': 'bool'},
            'claim': 'The primitives exercise passes if the probe loads without findings, the expected modules and mechanisms are present, no mechanisms are unexpected, and the anchor checks and executed source exercises pass.',
            'outside': 'The host reads probe and source manifests, scans anchors and executes the selected copied primitive runners.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_temporal_join_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'video_at_expected_time': 'bool', 'pause_at_expected_time': 'bool'},
            'claim': 'The temporal join exercise passes when both the video and active-pause clock mappings match their fixture times.',
            'outside': 'The copied temporal join computes both mapped times.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch6_window_merge_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'appended_tail': 'bool', 'remerge_count_preserved': 'bool'},
            'claim': 'The turn-window merge exercise passes when the merge observes the appended tail and remerging preserves three turns.',
            'outside': 'The copied turn merge and normalized window rows supply observed reason and length.',
            'source': 'src/microcosm_core/organs/batch6_unsurfaced_primitives_capsule.py',
            'symbol': '_run_source_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch7_demo_take_console_capsule': [
        {
            'name': 'pass_recorder_source_witness',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'state_cases_present': 'bool', 'marker_time_keys': 'bool', 'public_boundary_keys': 'bool'},
            'claim': 'The recorder state model witness passes exactly when it finds the required recording states, marker time fields, and run-map public boundary fields.',
            'outside': 'The caller scans Swift source text for required tokens and does not run the recorder or validate a recording.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_recording_state_control_model',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_demo_capture_bridge_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'commands_present': 'bool', 'sorted_config': 'bool', 'interpreter_fallback': 'bool', 'helper_repo_bound': 'bool', 'host_output_bound': 'bool'},
            'claim': 'The capture bridge witness requires its commands, sorted configuration, fallback interpreter, repo-bound helper and host output directory evidence.',
            'outside': 'Copied source scanning supplies anchor observations without invoking the capture helper.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_capture_helper_bridge_contract',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_demo_console_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'swift_build_passes': 'bool', 'recording_model_passes': 'bool', 'helper_bridge_passes': 'bool', 'recorder_store_passes': 'bool', 'hotkey_audio_passes': 'bool', 'transcription_passes': 'bool', 'module_count_sufficient': 'bool'},
            'claim': 'The console exercise passes when all six engine witnesses pass and the manifest contains at least the required number of copied source modules.',
            'outside': 'SwiftPM, recording state, bridge, store, hotkey/audio, and transcription evidence are evaluated independently by the host.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_demo_hotkey_meter_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'hotkey_guard': 'bool', 'audio_gate': 'bool'},
            'claim': 'The console hotkey/audio witness requires both the modifier guard and audio meter gate.',
            'outside': 'The copied source patterns and public witness outputs are evaluated in Python.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_hotkey_audio_meter_contract',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_demo_transcription_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'decode_config': 'bool', 'payload_schema': 'bool', 'srt_output': 'bool', 'missing_audio_guard': 'bool'},
            'claim': 'The transcription witness requires decode configuration, payload schema, SRT output, and the missing-audio guard.',
            'outside': 'The host inspects copied transcription source for the required behavior anchors.',
            'source': 'src/microcosm_core/organs/batch7_demo_take_console_capsule.py',
            'symbol': '_transcribe_payload_builder',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch7_macro_engines_capsule': [
        {
            'name': 'impact_selector_matches_change',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'path_present': 'bool', 'kind_match': 'bool', 'glob_match': 'bool'},
            'claim': 'An impact selector records a changed artifact when the artifact has a path and either its artifact kind or its path matches a selector rule.',
            'outside': 'The kernel assumes the outcomes of kind membership and glob matching and leaves test inventory and selection coverage outside its scope.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_impact_selector_agrees',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch7_macro_engines_capsule/exported_batch7_macro_engines_capsule_bundle/source_modules/tools/meta/testing/select_impacted_tests.py', 'symbol': 'select', 'anchor': 'if kind_match or glob_match:'},
            'connection': "The public regression-selection exercise compares the copied selector's matched paths with those admitted by Rattle using the declared artifact kinds, globs and changed paths, and blocks the exercise on disagreement.",
            'derivation_sha256': '0c9ea7b80cb849048a44a403c42fead835e77e5cc6511b751aa7a08fe529187d',
        },
        {
            'name': 'pass_dag_governance_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'expected_waves': 'bool', 'cycle_rejected': 'bool', 'impurity_flagged': 'bool'},
            'claim': 'The governance fixture passes exactly when DAG scheduling yields the expected waves, rejects a cycle, and flags a dependency in an impure configuration location.',
            'outside': 'The governance implementation computes waves, detects cycles, and audits config purity before the fixture checks those observations.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_dag_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch7_macro_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'engines_pass': 'bool', 'expected_roster_observed': 'bool'},
            'claim': 'The macro engines exercise passes when none of the executed public witnesses blocks and all expected engine IDs appear.',
            'outside': 'The source engine wrapper normalizes individual witness failures and the evaluator obtains the engine roster.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch7_pagerank_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'rank_mass_normalized': 'bool', 'missing_graph_empty': 'bool'},
            'claim': 'The PageRank witness passes when the total rank mass is within tolerance of one and the missing-graph response is empty.',
            'outside': 'The copied ranker computes the rate distribution and missing-graph output.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_pagerank_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch7_release_root_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'functions_present': 'bool', 'missing_ref_reported': 'bool'},
            'claim': "The release root exercise passes when required functions exist and the copied release-root validator reports the fixture's missing reference.",
            'outside': 'AST inspection and the copied validator determine both observations.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_release_root_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch7_robust_center_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'robust_center_correct': 'bool', 'mean_shows_outlier': 'bool', 'scale_positive': 'bool'},
            'claim': 'The robust calculator witness passes when its center is within tolerance, the naive mean exceeds the fixture threshold, and scale is positive.',
            'outside': 'The copied calculator and NumPy compute the center, mean and scale.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_calculator_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_batch7_source_surgeon_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'patch_matches_fixture': 'bool', 'context_mismatch_rejected': 'bool', 'syntax_error_rejected': 'bool'},
            'claim': 'The source patch witness passes when the expected edit is produced and both context mismatch and invalid syntax are rejected.',
            'outside': 'The copied source patch engine computes the edit and diagnostic outcomes.',
            'source': 'src/microcosm_core/organs/batch7_macro_engines_capsule.py',
            'symbol': '_source_surgeon_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch7_oracle_sibling_capsule': [
        {
            'name': 'quartet_needs_alias',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'canonical_exists': 'bool', 'source_exists': 'bool'},
            'claim': 'The quartet repair planner includes a materialize-alias action exactly when the canonical artifact is absent and its corresponding source artifact is present.',
            'outside': 'The kernel assumes supplied file-existence facts and leaves path resolution, artifact contents, and execution of the repair action outside its scope.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_quartet_alias_plan_agrees',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch7_oracle_sibling_capsule/exported_batch7_oracle_sibling_capsule_bundle/source_modules/tools/oracle/run_quartet.py', 'symbol': 'build_quartet_repair_plan', 'anchor': 'if not canonical_exists and source_exists:'},
            'connection': 'The public quartet exercise checks proposed alias actions against the Rattle verdict for each canonical and source file. Disagreement blocks the exercise before alias materialization or in the returned plan after materialization.',
            'derivation_sha256': '9422cd89871a362a03e965936f9c3793d2bfb30b288efb4066febe5e18270da6',
        },
        {
            'name': 'pass_oracle_test_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'successful_exit': 'bool', 'passed_count': 'u32'},
            'claim': 'The original Oracle test witness passes exactly when the test process exits successfully and its output reports at least seven passing tests.',
            'outside': 'The host runs pytest and parses its output, treating an absent count as zero for this threshold decision while keeping the original recorded value.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_run_original_pytest_witness',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_quartet_materialization_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'plan_status_blocked_until_source_nodes_exist': 'bool', 'prediction_reconciliation_aliasable': 'bool', 'deepest_missing_target_preserved': 'bool', 'materialize_alias_written': 'bool', 'alias_metadata_preserved': 'bool'},
            'claim': 'After successful plan concordance, the quartet witness requires blocked readiness, the expected aliasable artifact and deepest missing node, one alias write, and matching alias provenance.',
            'outside': 'The copied oracle module executes local fixture mechanics and Python extracts each witness observation.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_quartet_repair_engine',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_sibling_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'source_verified': 'bool', 'tests_pass': 'bool', 'index_passes': 'bool', 'snapshot_passes': 'bool', 'truth_diff_passes': 'bool', 'quartet_passes': 'bool', 'test_engine_passes': 'bool'},
            'claim': 'The oracle sibling exercise passes when copied source validation, original focused tests and all five engine reports pass.',
            'outside': 'The original-test engine mirrors the focused witness, and the four other copied engines compute isolated local artifact results.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_subject_index_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'metadata_success': 'bool', 'valid_prediction_targets_sorted': 'bool', 'xom_has_stock_support': 'bool', 'xle_has_etf_support': 'bool', 'tlt_stays_contextual': 'bool', 'missing_admissible_support_target_preserved': 'bool', 'subject_price_map_hydrated': 'bool'},
            'claim': 'The subject-index witness requires successful metadata, sorted targets, expected stock and ETF support, contextual-only TLT, preserved missing support, and hydrated fixture prices.',
            'outside': 'The copied oracle module executes local fixture mechanics and Python extracts each witness observation.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_subject_index_engine',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_subject_snapshot_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'metadata_success': 'bool', 'source_artifact_id_preserved': 'bool', 'subject_run_id_preserved': 'bool', 'prediction_payload_hydrated': 'bool'},
            'claim': 'The subject snapshot witness requires successful metadata, matching artifact and run IDs, and hydrated prediction payload.',
            'outside': 'The copied oracle module executes local fixture mechanics and Python extracts each witness observation.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_subject_snapshot_engine',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_oracle_truth_diff_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'metadata_success': 'bool', 'subject_as_of_preserved': 'bool', 'truth_as_of_preserved': 'bool', 'changed_series_ranked': 'bool', 'value_field_changed': 'bool', 'new_series_detected': 'bool', 'dropped_series_detected': 'bool'},
            'claim': 'The truth diff witness requires successful metadata, preserved subject and truth times, expected changed series and field, and the expected added and removed series.',
            'outside': 'The copied oracle module executes local fixture mechanics and Python extracts each witness observation.',
            'source': 'src/microcosm_core/organs/batch7_oracle_sibling_capsule.py',
            'symbol': '_truth_diff_macro_engine',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch7_secondary_runtime_capsule': [
        {
            'name': 'replace_best_bid',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'price_available': 'bool', 'best_exists': 'bool', 'price': 'u32', 'best_price': 'u32'},
            'claim': 'A bid replaces the running best bid exactly when its price is available and either no best bid exists or the new price is strictly higher.',
            'outside': 'Price parsing, preservation of price order in the integer representation and iteration over the order book remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_best_bid_matches_rule',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch7_secondary_runtime_capsule/exported_batch7_secondary_runtime_capsule_bundle/source_modules/tools/polymarket/clob_snapshot.py', 'symbol': 'compute_best_prices', 'anchor': 'if best_bid is None or price > best_bid:'},
            'connection': 'The rule selects the expected best bid and its size while scanning the fixture book in input order. A disagreement with the copied order-book parser blocks the capsule exercise.',
            'derivation_sha256': 'cff0f1256e1cb1e495aec7bec96663f1a3929bf2c5f7fc340e56df5f6237d09f',
        },
        {
            'name': 'accept_clob_exercise',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'best_prices_match': 'bool', 'spread_matches': 'bool', 'first_entry_trap_rejected': 'bool', 'imbalance_in_bounds': 'bool'},
            'claim': 'The order-book exercise passes exactly when both best prices and the rounded spread match the fixture, the first-entry price trap is rejected and depth imbalance is defined and within bounds.',
            'outside': 'Price extraction, book-depth computation and conversion of the observed spread and imbalance to comparison facts remain in the Python and copied source code.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_polymarket_clob_exercise',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'observe_secondary_extreme_momentum_rejection',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'reference_passed': 'bool', 'rejection_observed': 'bool'},
            'claim': 'Reports the extreme momentum negative as blocked only when the reference exercise passed and its targeted rejection flag is true.',
            'outside': 'The copied engine supplies the targeted observation.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_stockgrid_extreme_momentum_negative',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'observe_secondary_resolved_market_rejection',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'reference_passed': 'bool', 'rejection_observed': 'bool'},
            'claim': 'Reports the resolved market negative as blocked only when the reference exercise passed and its targeted rejection flag is true.',
            'outside': 'The copied engine supplies the targeted observation.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_polymarket_resolved_market_negative',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'observe_secondary_sorted_book_trap_rejection',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'reference_passed': 'bool', 'rejection_observed': 'bool'},
            'claim': 'Reports the sorted book trap negative as blocked only when the reference exercise passed and its targeted rejection flag is true.',
            'outside': 'The copied engine supplies the targeted observation.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_polymarket_sorted_book_trap_negative',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_secondary_market_score',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'open_scores_positive': 'bool', 'resolved_score_zero': 'bool', 'lens_set_complete': 'bool'},
            'claim': 'Passes the four-lens exercise when an open synthetic market scores positively, its resolved counterpart scores zero on NEWSBREAKER and the open lens set matches.',
            'outside': 'The copied scoring module returns the lens map.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_polymarket_score_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_secondary_runtime_exercise_set',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'engines_passed': 'bool', 'engine_set_present': 'bool'},
            'claim': 'Passes the capsule-specific evaluator exactly when no exercises are blocked and every expected engine is present.',
            'outside': 'Source import, engine execution and diagnostic records remain Python observations.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_secondary_stockgrid_terms',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_momentum': 'bool', 'extreme_refused': 'bool', 'zscores_match': 'bool', 'defined_mean_matches': 'bool'},
            'claim': 'Passes the Stockgrid exercise when momentum clears the reference floor, the extreme input is refused and both normalized summary values match.',
            'outside': 'The copied momentum, z-score and mean implementations produce the observed values.',
            'source': 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py',
            'symbol': '_stockgrid_exercise',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_audio_level_rms_port': [
        {
            'name': 'accept_wav_payload',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_case_id': 'bool', 'has_audio_reference': 'bool', 'wav_container': 'bool', 'int16_format': 'bool'},
            'claim': 'A byte reference case passes the identification and format checks exactly when it has a case ID, an audio reference, a WAV container and int16 samples.',
            'outside': 'Numeric tolerance validation, byte decoding and level parity remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_byte_reference_cases',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_audio_clamp_reference',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'clamped_one': 'bool', 'expects_one': 'bool'},
            'claim': 'Suppresses the negative-case finding exactly when the receipt expects and the engine observes one for a clamped buffer.',
            'outside': 'The public payload loader and RMS run determine the observations.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_audio_empty_reference',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'empty_zero': 'bool', 'expects_zero': 'bool'},
            'claim': 'Suppresses the negative-case finding exactly when the receipt expects and the engine observes zero for an empty buffer.',
            'outside': 'The public payload loader and RMS run determine the observations.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_audio_format_refusal',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'format_refused': 'bool', 'expects_value_error': 'bool'},
            'claim': 'Suppresses the negative-case finding exactly when the receipt expects and the engine observes a ValueError for the unsupported format.',
            'outside': 'The public payload loader and RMS run determine the observations.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_audio_numeric_probe',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'samples_present': 'bool', 'expected_finite': 'bool', 'tolerance_finite_nonnegative': 'bool'},
            'claim': 'Admits a numeric RMS row to execution only with a list of samples, a finite numeric expectation and a finite nonnegative tolerance.',
            'outside': 'Python converts numeric values and catches unexpected RMS execution errors.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_evaluate_reference_cases',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_audio_probe_stages',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'numeric_reference_clean': 'bool', 'byte_reference_clean': 'bool', 'negative_exercises_clean': 'bool'},
            'claim': 'Passes the audio evaluator only when the numeric reference, WAV reference and negative exercise stages each produced no findings.',
            'outside': 'Wave parsing, sample normalization and numerical tolerance comparisons run in Python.',
            'source': 'src/microcosm_core/organs/batch8_audio_level_rms_port.py',
            'symbol': '_audio_evaluator',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_compliance_pipeline_capsule': [
        {
            'name': 'select_diverse_shard',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'id_present': 'bool', 'id_selected': 'bool', 'chosen': 'u32', 'limit': 'u32', 'group_count': 'u32'},
            'claim': 'A shard is selected exactly when it has a new nonempty identifier, the selection has room and its concept group has fewer than two selected shards.',
            'outside': 'Shard identifier normalization, count updates and traversal order remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_expected_shard_selection',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch8_compliance_pipeline_capsule/exported_batch8_compliance_pipeline_capsule_bundle/source_modules/system/lib/pipeline/stage_extract.py', 'symbol': '_pick_diverse_shards', 'anchor': 'if group_counts.get(concept_group, 0) >= 2:'},
            'connection': 'The rule determines which normalized shards enter the expected selection and updates their group counters and selected IDs. A disagreement with the copied selector blocks the capsule exercise.',
            'derivation_sha256': 'edae398442c9c4e288970a26be3adb2d97218ca86a91dbf0a252ab56b8abaf34',
        },
        {
            'name': 'accept_shard_pipeline_exercise',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'directive_preserved': 'bool', 'normalization_matches': 'bool', 'diversity_matches': 'bool', 'source_anchors_present': 'bool'},
            'claim': 'The shard pipeline exercise passes exactly when the digest preserves the directive, normalization changes the old status and preserves its variant, selection meets the diversity expectation and the expected source anchors are present.',
            'outside': 'Seed digestion, shard status and variant computation, selection and source-anchor discovery remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_pipeline_digest_and_shard_normalization',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_compliance_baseline_companion',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'baseline_present': 'bool', 'coverage_present': 'bool'},
            'claim': 'Passes the baseline companion witness when both scanner contracts are present.',
            'outside': 'The copied source scanners and source text are outside the decision.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_baseline_companion_scanner_contract',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_compliance_exercise_set',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exercises_clean': 'bool', 'copied_source_complete': 'bool'},
            'claim': 'Passes the compliance evaluator when every public engine passes and the copied module count meets the required count.',
            'outside': 'Module enumeration and engine execution are host observations.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_compliance_observe_compile_helpers',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'text_count_matches': 'bool', 'mentions_match': 'bool', 'priorities_match': 'bool', 'questions_match': 'bool', 'source_present': 'bool'},
            'claim': 'Passes the observe/compile exercise only if its text count, mentions, file priority, rendered questions and source evidence all match.',
            'outside': 'The copied helper implementations produce the observed lists.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_pipeline_observe_compile_helpers',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_compliance_pipeline_boundaries',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'dispatch_present': 'bool', 'processing_present': 'bool', 'select_emit_present': 'bool', 'truthful_receipt': 'bool'},
            'claim': 'Passes the process boundary exercise only with dispatch, processing, select/emit and truthful receipt evidence.',
            'outside': 'The copied source and receipt selection helper provide the observations.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_pipeline_dispatch_process_boundary_contract',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_compliance_registry_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'registry_present': 'bool', 'self_audit_present': 'bool', 'bounded_builder_present': 'bool'},
            'claim': 'Passes the registry witness only with the registry, coverage self-audit and bounded builder contracts.',
            'outside': 'The source readers determine the anchor observations.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_compliance_registry_runtime_witness',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'recognize_compliance_scope_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'typed_receipt': 'bool', 'scope_selection': 'bool', 'no_fallback': 'bool'},
            'claim': 'Accepts the selection metadata as truthful only for a typed scope receipt, a scope selection and no fallback.',
            'outside': 'The source selector provides the receipt metadata.',
            'source': 'src/microcosm_core/organs/batch8_compliance_pipeline_capsule.py',
            'symbol': '_pipeline_dispatch_process_boundary_contract',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_policy_engines_capsule': [
        {
            'name': 'flag_annotation_collapse',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'phase_two': 'bool', 'first_present': 'bool', 'second_present': 'bool', 'similarity_at_floor': 'bool'},
            'claim': 'A parsed annotation triggers the collapse finding exactly when it comes from a phase-two miner, both of its first two sentences normalize to nonempty text and their similarity is at least 0.90.',
            'outside': 'Artifact parsing, sentence normalization and similarity computation remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_annotation_collapse_agrees',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch8_policy_engines_capsule/exported_batch8_policy_engines_capsule_bundle/source_modules/system/lib/lab_contract_audit.py', 'symbol': 'compute_lab_contract_audit', 'anchor': 'if ratio >= 0.90:'},
            'connection': "The policy-engine capsule blocks its Lab audit exercise if the Rattle decision on synthetic annotation metadata disagrees with the copied audit's collapse finding. The exercise covers the similarity boundary, miner phase, and empty normalized sentences.",
            'derivation_sha256': 'febc063d40fdee60b6ef10504960bebd3aaf88e7402e63bb3e2b6305818c28a7',
        },
        {
            'name': 'accept_dispatch_transition_exercise',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'candidate_move_legal': 'bool', 'completed_is_idempotent': 'bool', 'illegal_move_refused': 'bool', 'terminal_error_observed': 'bool'},
            'claim': 'The dispatch transition exercise passes exactly when the candidate move is legal, repeating the completed state is idempotent and trying to leave the completed state raises the expected terminal-state error.',
            'outside': 'The transition table, exception construction and inspection of the error text remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_exercise_campaign_transition',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'observe_candidate_gate_refusal',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'refused': 'bool', 'gate_missing': 'bool'},
            'claim': 'Observes the negative exercise exactly when the refusal cites a missing candidate gate.',
            'outside': 'Copied engine output supplies the witness fields.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'observe_lab_question_output_refusal',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'red_status': 'bool', 'marker_observed': 'bool'},
            'claim': 'Observes the negative exercise exactly when its red status includes the question-mark finding.',
            'outside': 'Copied engine output supplies the witness fields.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_copied_lab_audit_exercise',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'green_reference': 'bool', 'red_reference': 'bool', 'question_mark_failed': 'bool', 'annotation_matches': 'bool'},
            'claim': 'Passes the copied lab audit only when green and red examples get the expected statuses, the question-mark finding is present and the annotation check agrees.',
            'outside': 'Copied audit evaluation and lab artifact generation are outside the proof.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_exercise_lab_contract_audit',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_market_fusion_refusal_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'known_refused': 'bool', 'known_has_reason': 'bool', 'known_gate_found': 'bool', 'unknown_refused': 'bool', 'unknown_gate_missing': 'bool', 'malformed_refused': 'bool', 'malformed_gate_missing': 'bool'},
            'claim': 'Passes the market fusion exercise only when all three fixtures are refused with the expected distinctions between known, absent and malformed candidate gates.',
            'outside': 'Candidate gate detection and refusal reasons are supplied by copied source.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_exercise_market_fusion',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_policy_capsule_exercises',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'manifest_matches': 'bool', 'module_set_complete': 'bool', 'exercise_results_clean': 'bool'},
            'claim': 'Passes the policy capsule evaluator only with the declared engine set, required source modules and no blocked copied exercise.',
            'outside': 'The engine list and source module lookup remain Python.',
            'source': 'src/microcosm_core/organs/batch8_policy_engines_capsule.py',
            'symbol': '_capsule_evaluator',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_structural_theses_capsule': [
        {
            'name': 'flag_forward_review_breach',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'in_review': 'bool', 'refuted_or_control': 'bool', 'confirmed': 'bool'},
            'claim': "A forward-review breach is flagged exactly when a review candidate's pattern is refuted or used as a control, or when that candidate lacks a confirmed pattern.",
            'outside': 'Construction of the confirmed, refuted and control pattern sets and all other family validity rules remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_forward_gate_agrees',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch8_structural_theses_capsule/exported_batch8_structural_theses_capsule_bundle/source_modules/tools/finance/structural_theses.py', 'symbol': 'validate_structural_thesis_family', 'anchor': 'if state == "review_candidate" and ('},
            'connection': "The structural-theses capsule requires the copied validator's forward-review findings to match the candidates flagged by Rattle using the family results and review states. A disagreement blocks the capsule and invalidates its forward-breach rejection witness.",
            'derivation_sha256': 'c599518b5543ba2a6e6d8cb9bab54f02b5ff3dcff66aecbd2d5ba856fa572679',
        },
        {
            'name': 'accept_survivorship_rejection_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'loser_missing': 'bool', 'control_missing': 'bool', 'survivorship_flagged': 'bool', 'expects_rejection': 'bool'},
            'claim': 'The survivor-only probe demonstrates the expected rejection exactly when its manifest requests rejection and the validator reports a missing loser, a missing negative control and survivor-only sampling.',
            'outside': 'Building the survivor-only fixture and generating the three diagnostic codes remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_structural_control_leak_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'leak_detected': 'bool', 'expects_rejection': 'bool'},
            'claim': 'Suppresses the control-leak finding only when the copied validator detects the leak and the payload expects rejection.',
            'outside': 'The Python fixture mutation and copied validator produce the observed codes.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_structural_forward_breach_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'checks_agree': 'bool', 'breach_detected': 'bool', 'expects_rejection': 'bool'},
            'claim': 'Suppresses the forward breach finding only when both checks agree, the code is reported and the payload expects rejection.',
            'outside': 'Copied validator and flag comparison produce the forward-breach observations.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_evaluate_negative_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'match_structural_reference_authority',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'members_match': 'bool', 'memory_matches': 'bool', 'authority_clear': 'bool'},
            'claim': 'Accepts the reference outcome when the expected members and candidate-set memory are present and the output withholds investment authority.',
            'outside': 'Memory and authority fields come from copied family construction; unavailable stages leave later observations false.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_structural_evaluator',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'match_structural_reference_members',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'winner_confirmed': 'bool', 'loser_refuted': 'bool', 'loser_valid': 'bool', 'control_marked': 'bool', 'control_unconfirmed': 'bool'},
            'claim': 'Accepts the reference family members only when the winner, loser and control each preserve their target evidence semantics.',
            'outside': 'Copied family construction and row lookup provide the status observations.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_structural_evaluator',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_structural_fixture_evaluator',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'family_valid': 'bool', 'forward_agrees': 'bool', 'negatives_clean': 'bool', 'fixture_matches': 'bool'},
            'claim': 'Passes the fixture evaluator only when the copied family validates, the forward policy agrees, the negative exercises pass and winner/loser/control expectations match.',
            'outside': 'The source import/run exception path, fixture transformations and copied implementations remain host behavior.',
            'source': 'src/microcosm_core/organs/batch8_structural_theses_capsule.py',
            'symbol': '_structural_evaluator',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_tools_tail_primitives_capsule': [
        {
            'name': 'accept_root_patch',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'is_merge': 'bool', 'payload_is_object': 'bool'},
            'claim': 'A patch that targets the JSON root succeeds exactly when the operation is merge and its payload is an object.',
            'outside': 'Selector parsing, document mutation and handling of non-root targets remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_root_patch_matches',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch8_tools_tail_primitives_capsule/exported_batch8_tools_tail_primitives_capsule_bundle/source_modules/tools/refinement/version_committer.py', 'symbol': '_apply_op', 'anchor': 'if op == "merge" and isinstance(payload, dict):'},
            'connection': "The public patch exercise compares the rule's expected root acceptance with the copied patch VM and requires a matching document update or an unchanged document on rejection.",
            'derivation_sha256': '41a8c547133821f458f73b4539856bd3b9b4e5f59d6fc26ba85635c955ce48a1',
        },
        {
            'name': 'accept_json_patch_exercise',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'document_matches': 'bool', 'all_patches_mutated': 'bool', 'scalar_traversal_refused': 'bool'},
            'claim': 'The JSON patch exercise passes exactly when the resulting document matches the fixture, all four patch operations report mutations and attempting to traverse a scalar raises the expected error class.',
            'outside': 'Applying patches, comparing documents and classifying the traversal exception remain in Python.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_exercise_version_committer',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_tail_ledger_identity_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'alias_matches': 'bool', 'prefixes_match': 'bool', 'missing_identity_refused': 'bool'},
            'claim': 'Passes the identity witness if the alias gives the same ID, known and unknown prefixes agree with the fixture and missing stock identity was refused.',
            'outside': 'The copied identity function computes IDs and may throw errors after enforcing input requirements.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_exercise_ledger_id',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_tail_observer_diff_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'evidence_matches': 'bool', 'predictions_match': 'bool', 'malformed_skipped': 'bool'},
            'claim': 'Passes the observer fixture when the evidence and prediction comparisons match and the malformed entry was dropped.',
            'outside': 'The verified evidence component and copied prediction diff calculate and serialize their results.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_exercise_observer_diff',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_tail_shadow_parser_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'no_hard_failure': 'bool', 'miner_coverage': 'bool', 'spine_coverage': 'bool', 'prediction_coverage': 'bool', 'malformed_observed': 'bool'},
            'claim': 'Passes the parser exercise only when all covered streams meet their floors, a malformed tuple was observed and the parser did not hard-fail.',
            'outside': 'The copied DSL parser constructs the counters and error observations.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_exercise_shadow',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_tail_tools_capsule',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'manifest_valid': 'bool', 'mechanisms_present': 'bool', 'mechanism_sources_present': 'bool', 'exercises_passed': 'bool'},
            'claim': 'Passes the tail-tools evaluator only when the manifest is a list, all expected mechanisms have source, and every exercise passed.',
            'outside': 'Exercise exceptions are mapped to blocked rows in Python; source loading and common admission remain host operations.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_tail_tools_copied_mechanism',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'modules_present': 'bool', 'anchors_present': 'bool'},
            'claim': 'Passes a mechanism row only when every declared module and required anchor is present.',
            'outside': 'Python reads source files and records missing modules and anchors.',
            'source': 'src/microcosm_core/organs/batch8_tools_tail_primitives_capsule.py',
            'symbol': '_mechanism_status',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'batch8_validator_checker_capsule': [
        {
            'name': 'satisfy_transition_requirements',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'increases_authority': 'bool', 'gate_declared': 'bool', 'targets_public_claim': 'bool', 'evidence_declared': 'bool'},
            'claim': 'An allowed transition passes the requirement-presence checks exactly when each authority increase has a gate rule and each public claim has an evidence rule.',
            'outside': "Classification of target states, construction of the requirement keys and validation of each requirement's references remain outside this proof.",
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_status_transition_requirements_met',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
            'derivation': {'source': 'examples/batch8_validator_checker_capsule/exported_batch8_validator_checker_capsule_bundle/source_modules/self-indexing-cognitive-substrate/src/idea_microcosm/validators.py', 'symbol': 'policy_wellformedness_failures', 'anchor': 'if target in AUTHORITY_INCREASING_TARGET_STATES and transition_key not in required_gate_keys:'},
            'connection': 'The status-policy exercise uses Rattle to check each allowed transition against the declared gate and evidence keys, and blocks its public engine if the complete fixture or either missing-rule case is misclassified.',
            'derivation_sha256': 'b78896883870296fc8ec6f574ed37e04e463a53046cc0d73d005634c6eb6972a',
        },
        {
            'name': 'accept_validator_source_witness',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'required_anchors_present': 'bool', 'release_gate_anchors_present': 'bool', 'checker_count': 'u32'},
            'claim': 'The public validator source witness passes exactly when the required anchors and release-gate anchors are present and the source contains at least 30 checker failure function definitions matching the source scan.',
            'outside': 'Scanning the copied Python text and evaluating the validator functions themselves remain outside the proof.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_validator_source_anchor_matrix',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_full_validator_entrypoint_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'validator_ok': 'bool', 'checker_floor': 'bool'},
            'claim': 'Passes the full no-write validation witness only if the validator reports success and at least 20 checks are recorded.',
            'outside': 'The copied validator executes and returns the check list in the full matrix.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_validate_entrypoint_witness',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_validator_boundary_report_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'home_detected': 'bool', 'email_detected': 'bool'},
            'claim': 'Passes the private-boundary report witness when both designated synthetic categories were detected.',
            'outside': 'The detector and file scan run in the copied validator.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_private_boundary_scanner_matrix',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_validator_checker_capsule',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'engines_passed': 'bool', 'exact_module_count': 'bool'},
            'claim': 'Passes the checker capsule only if its selected matrix passes and exactly one copied validator module is recorded.',
            'outside': 'Source manifest and engine execution supply the observations.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'use_full_validator_checker_matrix',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'macro_available': 'bool', 'local_fixture': 'bool'},
            'claim': 'Selects the full checker matrix only for a local fixture with macro state; other inputs select source-anchor witnesses.',
            'outside': 'Path checks and the macro-state helper compute the inputs.',
            'source': 'src/microcosm_core/organs/batch8_validator_checker_capsule.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'batch9_macro_engines_capsule': [
        {
            'name': 'block_host_pressure_action',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'automatic': 'bool', 'attach_allowed': 'bool', 'evidence_available': 'bool', 'block_flag': 'bool', 'blocking_trigger': 'bool'},
            'claim': 'The host-pressure consumer refuses the action exactly when policy is automatic, attachment is disallowed, admission evidence is available, the block flag is set and an override decision or blocking recommendation applies.',
            'outside': 'Policy normalization, interpretation of recommendations and collection of host-pressure evidence remain outside this proof.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'source_backed_admission_decision',
            'proof_source': 'formal/rattle/decisions/import_projection_and_drift.rt',
            'derivation': {'source': 'examples/batch9_macro_engines_capsule/exported_batch9_macro_engines_capsule_bundle/source_modules/system/lib/admission_consumer.py', 'symbol': 'build_admission_consumer_decision', 'anchor': 'should_block = bool(admission.get("should_block_run")) and ('},
            'connection': "The host computes the expected block from the original public quote and policy, and blocks the source-contract exercise if the copied admission consumer's decision disagrees.",
            'derivation_sha256': 'd3a38d48a46f588c5515870e56035a4e939102ef24c4f2f67eecd52ac9a4c707',
        },
        {
            'name': 'enqueue_unseen_mission_dependency',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'dependency_exists': 'bool', 'already_in_scope': 'bool'},
            'claim': 'The mission-graph closure adds a dependency to its work queue exactly when the dependency resolves to a known mission node that is outside the current scope.',
            'outside': 'Node indexing, traversal order and graph cycle detection remain in Python.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'compile_mission_graph',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_macro_approval_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'adjudicated_ok': 'bool', 'conflict_refused': 'bool'},
            'claim': 'Passes the approval fixture for a successful adjudication or the permitted claim-conflict refusal.',
            'outside': 'The copied approval code checks request and claim state.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'source_backed_approval_adjudication',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_macro_config_authority_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'config_valid': 'bool', 'audit_clean': 'bool'},
            'claim': 'Passes the config witness only when source validation succeeds and the drift audit is clean.',
            'outside': 'Copied validators determine validity and drift findings.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'source_backed_config_authority_audit',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_macro_engine_capsule',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'mechanism_list_present': 'bool', 'fixture_present': 'bool', 'expected_mechanisms_present': 'bool', 'required_sources_present': 'bool', 'runtime_returned': 'bool', 'exercises_passed': 'bool'},
            'claim': 'Passes the macro capsule under the six checks for manifest and fixture shape, required mechanism and source presence, runtime completion and exercise acceptance.',
            'outside': 'The fixture and manifest loaders, source binding and ten merged engine reports remain Python.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_macro_worker_gate_pair',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'block_source_witness': 'bool', 'allow_source_witness': 'bool'},
            'claim': 'Passes the worker gate exercise when the blocked and allowed input runs both have passing source contracts.',
            'outside': 'The copied worker code determines each observed outcome; the capsule currently gates on source contract statuses.',
            'source': 'src/microcosm_core/organs/batch9_macro_engines_capsule.py',
            'symbol': '_run_all_exercises',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'belief_state_process_reward_replay': [
        {
            'name': 'meets_reward_event_floor',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'trajectory_count': 'u32', 'rejected_row_exists': 'bool'},
            'claim': 'The trajectory replay passes its fixture floor exactly when at least three trajectory rows are present and no row has a rejection reason.',
            'outside': 'Trajectory parsing, field validation and collection of row rejection reasons remain in Python.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': 'validate_trajectory_groups',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_belief_reward_receipt_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'bundle_mode': 'bool'},
            'claim': 'Continues cache inspection only when receipt schema, organ and bundle mode all match.',
            'outside': 'Python performs the receipt lookup, parse and dictionary shape check.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_belief_reward_evidence_admission',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_cases_observed': 'bool', 'scan_clear': 'bool', 'trace_passed': 'bool', 'positive_findings_clear': 'bool'},
            'claim': 'Admits the evidence group only when required negative observations exist, disclosure scanning and public trace pass, and positive findings are clear.',
            'outside': 'Negative evidence, scanning and public trace calculation remain host behavior.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_belief_reward_model_stages',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'projection_passed': 'bool', 'policy_passed': 'bool', 'episodes_passed': 'bool', 'beliefs_passed': 'bool', 'feedback_passed': 'bool', 'rewards_passed': 'bool', 'trajectories_passed': 'bool', 'cold_replay_passed': 'bool', 'semantics_passed': 'bool'},
            'claim': 'Accepts the modeled evidence only when all nine independent validators report success.',
            'outside': 'Row-level validation and semantic recomputation generate the observations in Python.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_belief_semantic_recompute',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'references_clean': 'bool', 'chains_clean': 'bool'},
            'claim': 'Passes semantic recomputation only when standalone trajectory reward references are coherent and no joined belief row carries a reason code.',
            'outside': 'Reference indexing and row-by-row mismatch detection remain Python.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': 'validate_semantic_recompute',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'require_belief_reward_bundle_source',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'fixture_mode': 'bool', 'copied_sources_passed': 'bool'},
            'claim': 'Admits copied-source evidence for fixture mode and requires a passing source manifest for exported bundles.',
            'outside': 'Source import, manifests and policy checks stay in Python.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'reuse_belief_reward_bundle',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'paths_complete': 'bool'},
            'claim': 'Reuses a matching bundle receipt only with a matching freshness digest and no missing input paths.',
            'outside': 'The host builds the freshness basis and records the reuse.',
            'source': 'src/microcosm_core/organs/belief_state_process_reward_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'bounded_autonomy_campaign_packet': [
        {
            'name': 'flag_candidate_source_write',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'digest_matches': 'bool', 'line_count_matches': 'bool', 'required_anchor_missing': 'bool'},
            'claim': 'The public campaign builder source witness passes exactly when the file digest matches both manifest digests, the line count matches and every required anchor is present.',
            'outside': 'File selection, digest and line count computation and source anchor matching remain outside this proof.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': '_public_source_module_builder_witness',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observe_readonly_campaign_draft',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'process_succeeded': 'bool', 'draft_emitted': 'bool'},
            'claim': 'Accepts the subprocess draft observation only with both a zero return code and a drafted packet.',
            'outside': 'The host invokes and normalizes the builder response.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_bounded_campaign_packet',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_loaded': 'bool', 'policy_readonly': 'bool', 'readonly_builder_passed': 'bool', 'draft_observed': 'bool', 'candidates_present': 'bool', 'candidates_readonly': 'bool', 'no_repeat_digest': 'bool'},
            'claim': 'Passes the campaign packet only for complete inputs, read-only policy and candidates, a passing builder and draft with targets, and no repeated failed digest.',
            'outside': 'Input loading, copied or live read-only builder, candidate serialization and digest counting run in Python.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_live_readonly_campaign_builder',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'process_succeeded': 'bool', 'packet_kind_matches': 'bool', 'real_work': 'bool', 'targets_present': 'bool', 'digest_present': 'bool', 'no_write': 'bool'},
            'claim': 'Passes the live builder witness only for a successful recognized non-no-op result with targets and a digest that did not write a packet.',
            'outside': 'Builder location, process execution, timeout and decoding remain host behavior.',
            'source': 'src/microcosm_core/organs/bounded_autonomy_campaign_packet.py',
            'symbol': '_campaign_builder_witness',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'bridge_campaign_dag_validation': [
        {
            'name': 'matches_synthesis_barrier',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'action_length': 'u32'},
            'claim': 'The bridge campaign continuation passes its length check exactly when the normalized next action contains between one and 500 characters inclusive.',
            'outside': 'Extraction and normalization of next-action text and the other campaign rules remain in Python.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_bridge_dag_node_labels',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'unique_count_matches': 'bool', 'labels_nonempty': 'bool'},
            'claim': 'Emits the successful node-label decision only when labels are all nonempty and the unique label count equals the node label count.',
            'outside': 'Python extracts labels and constructs the set.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_bridge_plan_path_category',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'nonempty': 'bool', 'observe_plan': 'bool', 'phase_cycle': 'bool', 'obsidian_plan': 'bool'},
            'claim': 'Accepts the plan-path check only when a nonempty path matches at least one supported public category.',
            'outside': 'Path normalization and optional on-disk existence are Python checks.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'check_bridge_plan_file_exists',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'filesystem_preflight': 'bool', 'root_available': 'bool'},
            'claim': 'Checks plan existence only when explicitly requested and when the repository root is supplied.',
            'outside': 'Filesystem access and rule emission remain Python.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'check_bridge_probe_reachability',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'single_synthesis': 'bool', 'acyclic': 'bool'},
            'claim': 'Runs the transitive probe reachability check only for a single synthesis node in an acyclic graph.',
            'outside': 'Python determines cycles and performs graph traversal.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_campaign',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observe_bridge_dag_negative_case',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'validator_rejected': 'bool', 'expectation_matches': 'bool', 'required_codes_present': 'bool'},
            'claim': 'Counts a negative fixture as observed only when the validator rejects it, the expected validity agrees and the required rule IDs were emitted.',
            'outside': 'Python validates the DAG and case, and gathers rejection IDs.',
            'source': 'src/microcosm_core/organs/bridge_campaign_dag_validation.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'observe_bridge_dag_positive_case',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'validator_accepted': 'bool', 'expectation_matches': 'bool'},
            'claim': 'Counts a positive fixture as successful only when the validator accepts it and the reported validity matches the case expectation.',
            'outside': 'The validator emits its structured decisions in Python.',
            'source': 'src/microcosm_core/organs/bridge_campaign_dag_validation.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_bridge_dag_fixture_matrix',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_present': 'bool', 'negative_present': 'bool', 'positive_passed': 'bool', 'negatives_observed': 'bool', 'required_negatives_present': 'bool'},
            'claim': 'Passes the registered DAG fixture matrix only when both lanes have cases, all lane expectations match and every required negative exists.',
            'outside': 'The public fixtures and validator produce case IDs, status and diagnostic rule IDs.',
            'source': 'src/microcosm_core/organs/bridge_campaign_dag_validation.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'pass_bridge_direct_validator_fixtures',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'fixtures_present': 'bool', 'expectations_met': 'bool'},
            'claim': "Passes the validator's direct directory entry point only when fixture rows exist and meet their expectations.",
            'outside': 'The loader, validators and directory enumeration produce rows.',
            'source': 'src/microcosm_core/engine_room/bridge_campaign_dag.py',
            'symbol': 'validate_fixture_dir',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'bridge_phase_continuity_runtime': [
        {
            'name': 'bridge_heartbeat_stale',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'alive': 'bool', 'age_present': 'bool', 'age_seconds': 'u32'},
            'claim': 'A bridge heartbeat is fresh when it reports an alive status and a supplied age of at most 60 seconds.',
            'outside': "Decoding the row, handling ages outside the unsigned range and establishing the heartbeat's accuracy remain outside the proof.",
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_heartbeat_is_fresh',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
        {
            'name': 'bridge_fixture_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'validation_clean': 'bool', 'private_scan_passes': 'bool', 'negative_cases_complete': 'bool'},
            'claim': 'The bridge receipt passes exactly when fixture and transport validation emitted no findings, the private-state scan passed and every expected negative case was observed.',
            'outside': 'JSON and JSONL decoding, scan matches and assembling individual negative-case observations remain trusted observations.',
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_component_payloads',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'bridge_rollback_failure_refuses_writes',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_case': 'bool', 'validation_failed': 'bool', 'rollback_required': 'bool', 'writes_denied': 'bool'},
            'claim': 'The rollback failure witness is accepted when the designated rollback case failed validation, requires rollback and denies writes after failure.',
            'outside': 'The fixture supplies those flags and the rule does not execute rollback or inspect filesystem state.',
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_rollback_validation_failure_rejected',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'bridge_transport_job_continues',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'yielded': 'bool', 'job_transport_allowed': 'bool', 'packet_transport_allowed': 'bool', 'payload_omitted': 'bool', 'job_id_matches': 'bool', 'claim_ref_matches': 'bool', 'packet_unconsumed': 'bool', 'fresh_heartbeat': 'bool', 'phase_matches': 'bool', 'continuity_matches': 'bool'},
            'claim': 'The valid-job transport witness passes when the detached job has yielded, both labels are allowed, the body is omitted, the unconsumed packet binds the job and claim, and a fresh heartbeat agrees on phase and continuity.',
            'outside': 'Building the job, packet and heartbeat rows and deriving their identity and continuity observations remain host operations.',
            'source': 'src/microcosm_core/organs/bridge_phase_continuity_runtime.py',
            'symbol': '_validate_synthetic_transport_contract',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
    ],
    'certificate_kernel_execution_lab': [
        {
            'name': 'certificate_visibility_finding',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'action_present': 'bool', 'action_allowed': 'bool'},
            'claim': 'The transition contract records an unknown-action finding when a supplied action class is outside the public action vocabulary.',
            'outside': 'Decoding the action class and constructing the vocabulary remain outside the proof.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_validate_transition_contract',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'certificate_execution_witness_coverage',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'enough_transitions': 'bool', 'enough_accepted': 'bool', 'enough_residuals': 'bool', 'cp2_effect': 'bool', 'accepted_evolve': 'bool'},
            'claim': 'Certificate execution supplies its witness floor when it records at least five transitions, three accepts, two residuals, a CP2 downstream effect and an accepted evolve mutation.',
            'outside': 'Running Lean and observing transitions, residuals, CP2 effects and evolve results remain host operations.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'certificate_export_rejects_unchecked_source',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'exported_bundle': 'bool', 'source_import_blocks': 'bool'},
            'claim': 'A certificate export takes the source-manifest-blocked execution path when it is in exported mode and the source import has not passed.',
            'outside': 'Digest checking and the choice and integrity of the exported source body remain outside the proof.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'certificate_lab_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clean': 'bool', 'lean_ready': 'bool', 'lake_ready': 'bool', 'build_passes': 'bool', 'analyzer_covered': 'bool', 'negatives_complete': 'bool', 'execution_covered': 'bool', 'proof_bodies_excluded': 'bool', 'source_admissible': 'bool'},
            'claim': 'The certificate lab passes exactly when the scan is clear, Lean and Lake are available, the project builds and the analyzer sees eight declarations, required negative cases and execution witnesses are covered, transition bodies are absent and exported source custody passes when required.',
            'outside': 'Tool availability, build exit status, declaration counts, receipt metadata and source checks remain supplied by the Python host.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'certificate_public_readout_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'result_passes': 'bool', 'validation_passes': 'bool', 'acceptance_passes': 'bool', 'forbidden_counters_zero': 'bool'},
            'claim': 'The public certificate readout passes when the three result, validation and acceptance statuses pass and all forbidden authority counters are zero.',
            'outside': 'Reading and authenticating public artifacts and recomputing the authority counters remain outside the rule.',
            'source': 'src/microcosm_core/organs/certificate_kernel_execution_lab.py',
            'symbol': 'build_public_readout',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'cognitive_operator_registry': [
        {
            'name': 'active_operator_missing_dogfood',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'exact_ref': 'bool', 'stem_matches': 'bool'},
            'claim': 'A dogfood receipt reference identifies the receipt when the normalized reference matches the expected path or its filename stem matches the receipt ID.',
            'outside': 'Normalizing reference strings and probing for a public file remain outside the proof.',
            'source': 'src/microcosm_core/organs/cognitive_operator_registry.py',
            'symbol': '_dogfood_receipt_ref_resolves',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'operator_registry_cache_reusable',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_present': 'bool', 'digest_matches': 'bool', 'all_inputs_present': 'bool'},
            'claim': 'A readable registry receipt is reused when it has a basis object, its digest matches the live basis, and all expected inputs exist.',
            'outside': 'Reading the JSON receipt, computing the basis and detecting missing paths are host operations.',
            'source': 'src/microcosm_core/organs/cognitive_operator_registry.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'operator_registry_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_records_clean': 'bool', 'negatives_complete': 'bool', 'scan_clean': 'bool', 'source_admissible': 'bool'},
            'claim': 'Registry validation passes when operator, evidence and policy checks are clean, expected rejections are observed, the scan is clear and the source manifest passes or is absent where allowed.',
            'outside': 'Normalizing operator records, resolving evidence handles, matching negative case identities and scanning public inputs remain host operations.',
            'source': 'src/microcosm_core/organs/cognitive_operator_registry.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'cold_reader_route_map': [
        {
            'name': 'cold_route_command_supported',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_signals': 'bool', 'has_blocked_signal': 'bool'},
            'claim': "A route's mechanism signals pass the support check when at least one signal is supplied and none lacks material terms in the source corpus.",
            'outside': 'Identifying material terms and searching the normalized source corpus remain outside the proof.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_mechanism_signal_support',
            'proof_source': 'formal/rattle/behavior/entry_and_reveal.rt',
        },
        {
            'name': 'cold_route_cache_identity_matches',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'receipt_passes': 'bool', 'mode_matches': 'bool', 'command_matches': 'bool'},
            'claim': 'A cached route receipt is eligible for freshness inspection when its schema, organ, exported input mode and command match and it reports pass.',
            'outside': 'Reading receipt JSON and comparing the normalized and stored CLI command strings remain host operations.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_fresh_exported_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
        {
            'name': 'cold_route_cache_inputs_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_present': 'bool', 'receipt_not_older': 'bool'},
            'claim': 'The route cache is reusable after identity checks when the required inputs are present and the receipt modification time is no earlier than the latest input.',
            'outside': 'Checking path existence and obtaining filesystem timestamps remain host operations.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_fresh_exported_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
        {
            'name': 'cold_route_map_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'route_shape_clean': 'bool', 'negatives_complete': 'bool', 'scan_clean': 'bool', 'source_admissible': 'bool', 'route_replay_passes': 'bool'},
            'claim': 'The route map passes when route shape and order are clean, expected negative cases are observed, input scanning is clear, source custody is admissible and route replay passes.',
            'outside': 'Validating route shape, source bytes, references and replay diagnostics remains in the host.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
        {
            'name': 'cold_route_source_replay_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'command_supported': 'bool', 'docs_supported': 'bool', 'receipts_supported': 'bool', 'signals_supported': 'bool'},
            'claim': 'An individual route replay passes when the command is supported, every referenced document and receipt passes its check, and all declared mechanism signals pass.',
            'outside': 'CLI parsing, identifying source headings and resolving receipt and corpus evidence remain host operations.',
            'source': 'src/microcosm_core/organs/cold_reader_route_map.py',
            'symbol': '_route_source_replay_result',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
    ],
    'concurrency_mission_control': [
        {
            'name': 'concurrency_owner_stale',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'product_closed': 'bool', 'validation_complete': 'bool', 'scoped_commit_landed': 'bool'},
            'claim': 'When the higher-priority classifications do not apply, closure is classified closed and committed when the product is closed, validation is complete and the scoped commit is committed.',
            'outside': 'Selecting higher-priority classifications and observing product, validation and commit state remain outside the proof.',
            'source': 'src/microcosm_core/organs/concurrency_mission_control.py',
            'symbol': 'classify_concurrency_closure_state_lens',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
        {
            'name': 'concurrency_engine_composition_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'original_passes': 'bool', 'failure_matrix_passes': 'bool', 'bridge_membrane_passes': 'bool', 'ledger_seed_passes': 'bool', 'claim_lens_passes': 'bool', 'closure_lens_passes': 'bool', 'engine_ids_complete': 'bool'},
            'claim': 'The component exercise passes when the builder, failure matrix, bridge membrane, ledger seed, generated-claim lens and closure lens all pass and every expected engine ID is present.',
            'outside': 'The six engines, observed identifiers and shared source and negative-case admission are outside this composition rule.',
            'source': 'src/microcosm_core/organs/concurrency_mission_control.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'concurrency_failure_matrix_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'original_passes': 'bool', 'cases_match': 'bool', 'accepts_match': 'bool', 'blocks_sufficient': 'bool', 'repairs_sufficient': 'bool', 'sources_sufficient': 'bool', 'failure_classes_complete': 'bool'},
            'claim': 'Failure matrix coverage passes when the original builder passed, both exact count checks and all three count floors hold, and every required failure class occurs.',
            'outside': 'Running the copied builder and collecting counts, count thresholds and observed failure classes remain host operations.',
            'source': 'src/microcosm_core/organs/concurrency_mission_control.py',
            'symbol': '_failure_matrix_gate',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
    ],
    'corpus_readiness_mathlib_absence_gate': [
        {
            'name': 'corpus_consumer_allowed',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'attempted': 'bool', 'needs_mathlib': 'bool', 'checked': 'bool'},
            'claim': 'A consumer replay receives a skipped-readiness finding when it attempted Mathlib-dependent work without recording a readiness check.',
            'outside': 'Decoding the case and establishing whether execution and the check actually happened remain outside the proof.',
            'source': 'src/microcosm_core/organs/corpus_readiness_mathlib_absence_gate.py',
            'symbol': 'validate_consumer_gate_cases',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'corpus_readiness_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_complete': 'bool', 'scan_clean': 'bool', 'source_imports_pass': 'bool', 'findings_expected': 'bool'},
            'claim': 'Corpus readiness passes when required negative cases are observed, the input scan is clear, source import validation passes and every finding is among the expected case codes.',
            'outside': 'Probe execution, computing corpus availability and the identification and merging of findings remain host operations.',
            'source': 'src/microcosm_core/organs/corpus_readiness_mathlib_absence_gate.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'corpus_source_import_counts',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'target_exists': 'bool', 'target_digest_matches': 'bool', 'source_not_disproved': 'bool', 'relation_not_disproved': 'bool'},
            'claim': 'A corpus source artifact counts as imported when its target exists and matches the manifest digest and neither an observed source digest nor the source-to-target relation disproves the declared copy.',
            'outside': 'File access, computing digests, interpreting optional source observations and comparing rewritten bodies remain outside the rule.',
            'source': 'src/microcosm_core/organs/corpus_readiness_mathlib_absence_gate.py',
            'symbol': 'validate_source_module_imports',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'derived_fact_provider_runtime': [
        {
            'name': 'derived_fact_replay_matches',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_source_path': 'bool', 'has_pointer': 'bool'},
            'claim': 'A JSON pointer provider raises the missing-coordinate error when its source path or pointer is empty after normalization.',
            'outside': 'Normalizing the configured fields, reading JSON and resolving the pointer remain outside the proof.',
            'source': 'src/microcosm_core/engine_room/derived_fact_provider_engine.py',
            'symbol': 'evaluate_provider',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'fact_provider_fixture_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positive_cases': 'bool', 'has_negative_cases': 'bool', 'positives_pass': 'bool', 'negatives_pass': 'bool', 'negative_ids_complete': 'bool'},
            'claim': 'The provider fixture suite passes when both positive and negative cases exist, every case in each suite passes, and the negative suite includes each required case ID.',
            'outside': 'Enumerating fixture files, classifying case types, running provider engines and collecting the case ID inventory remain host operations.',
            'source': 'src/microcosm_core/organs/derived_fact_provider_runtime.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'fact_provider_negative_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_ok': 'bool', 'expectations_met': 'bool', 'degraded': 'bool', 'error_marker_matches': 'bool'},
            'claim': 'A negative provider replay passes when it expects failure, the delegated expectations match, the capsule reports degraded, and the planted fact returns the designated error class.',
            'outside': 'Running the provider capsule and identifying the error class for the planted-fact ID remain host operations.',
            'source': 'src/microcosm_core/organs/derived_fact_provider_runtime.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'fact_provider_positive_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_ok': 'bool', 'expectations_met': 'bool', 'status_ok': 'bool'},
            'claim': 'The nonnegative provider replay path passes when success was expected, the delegated expectations match and the capsule status is ok.',
            'outside': 'The host classifies fixture types and the provider capsule supplies the status, value and error observations.',
            'source': 'src/microcosm_core/organs/derived_fact_provider_runtime.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'doctrine_fact_claim_audit': [
        {
            'name': 'doctrine_code_loci_verified',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'blocking_count': 'u32', 'detector_count': 'u32'},
            'claim': 'The numeric binding evidence signal is true when no blocking numeric claims remain and at least one detector fixture is present.',
            'outside': 'Detecting unbound numeric claims, tallying fixtures and deciding what blocks the audit remain outside the proof.',
            'source': 'src/microcosm_core/organs/doctrine_fact_claim_audit.py',
            'symbol': '_first_screen_fact_claim_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'doctrine_fact_exercise_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_loaded': 'bool', 'numeric_checks_clean': 'bool', 'fact_count_matches': 'bool', 'code_loci_clean': 'bool', 'dag_refs_known': 'bool'},
            'claim': 'The doctrine exercise passes when the assertion and DAG inputs load cleanly, numeric checks produce no findings, the fact count matches, code loci produce no findings and every DAG endpoint is an audited fact ID.',
            'outside': 'Loading copied source, locating code anchors, executing the numeric detector and enumerating DAG references remain host operations.',
            'source': 'src/microcosm_core/organs/doctrine_fact_claim_audit.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'doctrine_mutated_exercise_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'source_manifest_clean': 'bool', 'payloads_clean': 'bool', 'mutation_recognized': 'bool', 'exercise_clean': 'bool'},
            'claim': 'The mutated doctrine exercise is reported as unblocked only when the source and inputs are clean, the mutation case is recognized and reevaluation emits no finding.',
            'outside': 'Constructing each mutation in temporary files and determining which diagnostic codes the shared host expects remain outside the rule.',
            'source': 'src/microcosm_core/organs/doctrine_fact_claim_audit.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'durable_agent_work_landing_replay': [
        {
            'name': 'landing_missing_head_advance',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'attempted_commit': 'bool', 'validation_first': 'bool'},
            'claim': 'A work landing replay reports missing validation order when the landing status records a commit attempt and the row does not confirm prior validation.',
            'outside': 'Interpreting the recorded landing status and establishing the actual validation and commit order remain outside the proof.',
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_validate_run_row',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
        {
            'name': 'landing_cache_basis_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_present': 'bool', 'digest_matches': 'bool', 'inputs_present': 'bool'},
            'claim': 'A landing replay bundle receipt with matching identity is reused when a basis object exists, its digest matches the current input inventory and every required path exists.',
            'outside': 'Listing, hashing and opening the input paths, and reading cached receipt metadata remain host operations.',
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'landing_cache_identity_matches',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'export_mode_matches': 'bool'},
            'claim': 'A cached landing replay receipt may proceed to input freshness checks when its schema, component identity and exported input mode match.',
            'outside': 'Reading receipt bytes and extracting the schema and identity strings remain host operations.',
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'landing_replay_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_complete': 'bool', 'scan_clean': 'bool', 'source_admissible': 'bool', 'projection_passes': 'bool', 'landing_policy_passes': 'bool', 'workflow_runs_pass': 'bool'},
            'claim': 'The landing replay passes when expected negatives are observed, the scan is clear, exported source custody is admissible, and projection protocol, landing policy and actual fixture-run validation all pass.',
            'outside': 'Loading fixtures, classifying landing rows and identifying the observed source, policy and workflow violations remain host operations.',
            'source': 'src/microcosm_core/organs/durable_agent_work_landing_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
    ],
    'egress_self_compliance_audit': [
        {
            'name': 'egress_negative_replay_passes',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_positives': 'bool', 'positives_pass': 'bool', 'negatives_complete': 'bool', 'negatives_pass': 'bool'},
            'claim': 'The fixture audit passes when at least one positive case is supplied, the negative cases include the required inventory and both sets of cases meet expectations.',
            'outside': 'Reading the fixtures, detecting phrase matches and deriving each case result remain outside the proof.',
            'source': 'src/microcosm_core/organs/egress_self_compliance_audit.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'egress_positive_case_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_clean': 'bool', 'observed_clean': 'bool'},
            'claim': 'A case on the nonnegative egress replay path passes when it expects clean output and the detector reported green.',
            'outside': "Selecting fixture case type and classifying the detector's returned status as green remain host operations.",
            'source': 'src/microcosm_core/organs/egress_self_compliance_audit.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'egress_reports_violating_diagnostic',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'row_is_mapping': 'bool', 'violation_reported': 'bool'},
            'claim': 'A detector diagnostic ID contributes to negative-case evidence when its row is a mapping and its violation flag is truthy.',
            'outside': 'The phrase detector supplies the violation and converting the diagnostic ID into the receipt string remains a host operation.',
            'source': 'src/microcosm_core/organs/egress_self_compliance_audit.py',
            'symbol': '_violating_diagnostic_ids',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'engine_room_demo': [
        {
            'name': 'engine_room_staged_coverage_passes',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'capsules_integrated': 'bool', 'composition_integrated': 'bool'},
            'claim': 'The controller reports shared integration when every capsule appears on each shared surface or the composition organ appears on each shared surface.',
            'outside': 'Discovering shared surfaces and verifying their registry entries remain outside the proof.',
            'source': 'src/microcosm_core/engine_room/demo.py',
            'symbol': 'audit_controller_coverage',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'engine_room_controller_complete',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'staged_passes': 'bool', 'shared_integration_present': 'bool'},
            'claim': 'The controller reports staged capsules passed and shared registry integrated when both staged coverage and shared-surface integration pass.',
            'outside': 'Discovering target and capsule inventories, shared registry entries and exercise results remains outside the rule.',
            'source': 'src/microcosm_core/engine_room/demo.py',
            'symbol': 'audit_controller_coverage',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'engine_room_exercises_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_exercises': 'bool', 'all_exercises_pass': 'bool'},
            'claim': 'The selected Engine Room exercise run passes when at least one capsule was selected and every selected capsule reported pass.',
            'outside': 'Selecting capsules, invoking each engine and reading its result remain host operations.',
            'source': 'src/microcosm_core/engine_room/demo.py',
            'symbol': 'run_demo',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'engine_room_fixture_outcome',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positive_case': 'bool', 'positives_pass': 'bool', 'negatives_rejected': 'bool'},
            'claim': 'The Engine Room fixture suite passes when at least one positive case ran, all positive cases passed and every supplied negative case failed as expected.',
            'outside': 'Loading cases and observing individual demo capsule and target-override outcomes remain host operations.',
            'source': 'src/microcosm_core/organs/engine_room_demo.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'executable_doctrine_grammar': [
        {
            'name': 'flag_doctrine_overclaim',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'no_new_findings': 'bool', 'marked_negative': 'bool'},
            'claim': 'A standard registry row is admitted exactly when its validation produced no new findings and it has no truthy negative fixture identifier.',
            'outside': 'Registry row normalization, individual findings, and duplicate slug detection stay in Python.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate_standard_registry',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'accept_doctrine_fixture_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_cases_covered': 'bool', 'scan_clear': 'bool'},
            'claim': 'The doctrine fixture passes exactly when all required negative cases are observed and the public input scan passes.',
            'outside': 'Negative case classification and the contents and outcome of the scan remain host observations.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'accept_doctrine_metabolism_bundle',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'specimen_clear': 'bool', 'scan_clear': 'bool', 'imports_clear': 'bool'},
            'claim': 'The executable grammar metabolism bundle passes exactly when the specimen documents yield no findings, the input scan passes, and copy validation passes without import findings.',
            'outside': 'Validating the documents and source copies and performing the scan remain host operations.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate_executable_grammar_metabolism_bundle',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'accept_public_standards_bundle',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clear': 'bool', 'no_findings': 'bool', 'has_accepted_standards': 'bool', 'has_valid_modules': 'bool'},
            'claim': 'The exported standards bundle passes exactly when the scan passes, the validators report no findings, at least one standard row is accepted and at least one paper module is valid.',
            'outside': 'Standard and module validation, input normalization and scanning remain host stages.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': 'validate_standards_bundle',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'reuse_doctrine_metabolism_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'mode_matches': 'bool', 'freshness_matches': 'bool'},
            'claim': 'A readable metabolism bundle receipt is reusable exactly when its card schema, organ, input mode and freshness digest match.',
            'outside': 'Reading the cached receipt and collecting and hashing the freshness basis stay in Python.',
            'source': 'src/microcosm_core/organs/executable_doctrine_grammar.py',
            'symbol': '_fresh_metabolism_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'finance_forecast_evaluation_spine': [
        {
            'name': 'flag_lookahead_dates',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'refused': 'bool', 'dependency_reason': 'bool'},
            'claim': "The forecast statistics witness meets the HLN dependency rule exactly when it reports refusal and the reason is SciPy's t-distribution being unavailable.",
            'outside': 'The subprocess, payload parsing, and whether SciPy is actually available stay outside this report check.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_evaluate_payloads',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'accept_live_forecast_witness',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'command_ok': 'bool', 'payload_computed': 'bool', 'reality_ok': 'bool', 'spa_ok': 'bool', 'mcs_ok': 'bool', 'dm_ok': 'bool', 'hln_ok': 'bool'},
            'claim': 'The live statistics witness passes exactly when the subprocess succeeded with computed output and the Reality Check, SPA, MCS, DM/HAC and HLN dependency refusal all satisfy their designated output checks.',
            'outside': 'The subprocess and statistical calculations are outside the proof; it combines observations of their reported dispositions.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_evaluate_payloads',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'admit_forecast_evaluation',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'input_clear': 'bool', 'boundary_clear': 'bool', 'split_clear': 'bool', 'source_ok': 'bool'},
            'claim': 'Forecast evaluation reaches either its live statistics witness or standalone contract exactly when input loading, authority policy and lookahead checks yield no findings and the source manifest passes.',
            'outside': 'The contents of the source manifest and production of input, policy and split findings remain in Python.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_evaluate_payloads',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'observe_forecast_hln_negative_case',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'hln_case': 'bool', 'reported_refusal': 'bool', 'expected_reason': 'bool'},
            'claim': 'The negative forecast case adds the typed HLN refusal code exactly when it is the designated negative case and the observed witness refuses due to the unavailable SciPy distribution.',
            'outside': 'Selecting and exercising negative fixture inputs, observing the refusal and collecting other findings are host operations.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': 'evaluate_negative_case',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'use_standalone_forecast_contract',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'export_mode': 'bool', 'source_ok': 'bool', 'manifest_present': 'bool'},
            'claim': 'The successful preflight uses the standalone forecast contract when the bundle directory has the exported mode name, imported source validation passes and the bundle manifest file exists.',
            'outside': 'Directory names, path existence and source validity are filesystem and host observations.',
            'source': 'src/microcosm_core/organs/finance_forecast_evaluation_spine.py',
            'symbol': '_is_exported_finance_bundle',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'finite_erdos_denominator_certificate_strike': [
        {
            'name': 'record_certificate_rejection',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'checker_holds': 'bool', 'claim_valid': 'bool', 'needs_reduction': 'bool', 'reduction_reported': 'bool'},
            'claim': 'A positive denominator certificate fixture records success exactly when the checker reports that the certificate holds, any supplied claim is valid, and any required reduction is reported.',
            'outside': 'This public reporting check takes the checker outcomes as input and leaves certificate computation and validation outside the proof.',
            'source': 'src/microcosm_core/organs/finite_erdos_denominator_certificate_strike.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_denominator_replay_suite',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positive': 'bool', 'has_negative': 'bool', 'all_positive_passed': 'bool', 'all_negative_observed': 'bool', 'expected_present': 'bool'},
            'claim': 'The denominator certificate suite reports pass exactly when both fixture groups are nonempty, every result in each group satisfies its expectation, and every required negative identifier is present.',
            'outside': 'Case loading, the underlying observations, and checking which identifiers occurred remain host inputs.',
            'source': 'src/microcosm_core/organs/finite_erdos_denominator_certificate_strike.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'formal_evidence_cell_anchor_resolver': [
        {
            'name': 'find_anchor_marker',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'target_exists': 'bool', 'marker_present': 'bool', 'forbidden_ref': 'bool'},
            'claim': 'A referenced evidence anchor receives passing resolution status exactly when its public reference is permitted, the target exists, and marker resolution succeeds.',
            'outside': 'Resolving filesystem paths, finding markers, and recording digest agreement remain outside this status rule.',
            'source': 'src/microcosm_core/organs/formal_evidence_cell_anchor_resolver.py',
            'symbol': '_validate_anchor_refs',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_evidence_anchor_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'input_scan_clear': 'bool', 'projection_ok': 'bool', 'registry_ok': 'bool', 'boundary_ok': 'bool', 'imports_ok': 'bool', 'import_scan_clear': 'bool', 'claims_ok': 'bool'},
            'claim': 'The evidence anchor result passes exactly when required negative cases are observed, both input and imported source scans are clear, and projection, registry, claim boundary, source imports and claims all pass their respective checks.',
            'outside': "The host runs both scans and computes each validator's outcome and negative-case coverage.",
            'source': 'src/microcosm_core/organs/formal_evidence_cell_anchor_resolver.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'formal_math_lean_proof_witness': [
        {
            'name': 'accept_witness_exact_copy',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'witness_files': 'bool', 'public_source_refs': 'bool', 'provenance_refs': 'bool', 'forbidden_keys': 'bool', 'private_refs': 'bool'},
            'claim': 'A public Lean witness manifest passes exactly when it names positive witnesses and declared files, source and public replacement refs, projection receipts and source patterns, and contains neither forbidden keys nor private refs.',
            'outside': 'Normalizing the manifest and checking referenced source or Lean compilation remain outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_lean_proof_witness.py',
            'symbol': '_validate_manifest',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_lean_witness_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'lean_ready': 'bool', 'lake_ready': 'bool', 'build_ok': 'bool', 'manifest_ok': 'bool', 'imports_admissible': 'bool', 'positive_imports_clear': 'bool', 'negatives_covered': 'bool', 'scan_clear': 'bool'},
            'claim': 'The Lean witness result passes exactly when Lean and Lake observations are available, the selected build returns zero, the manifest passes, required exported source imports pass, positive imports are permitted, required negatives are observed, and the private scan is clear.',
            'outside': 'Tool observations may be standalone contract observations; actual Lean/Lake execution, scan accuracy and manifest validation are outside the final gate.',
            'source': 'src/microcosm_core/organs/formal_math_lean_proof_witness.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'reuse_lean_witness_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'mode_matches': 'bool', 'command_matches': 'bool', 'cache_version_matches': 'bool', 'sources_pass': 'bool'},
            'claim': 'A readable current witness receipt is reused exactly when the schema, organ, input mode, normalized command and cache version match and source imports passed.',
            'outside': 'File freshness, strict JSON reading and public command normalization remain host operations.',
            'source': 'src/microcosm_core/organs/formal_math_lean_proof_witness.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'formal_math_premise_retrieval': [
        {
            'name': 'report_premise_miss',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_source_row': 'bool', 'matching_signature': 'bool'},
            'claim': 'A public premise row satisfies its artifact binding exactly when the opened artifact has a row with the same premise ID and the two normalized signatures agree.',
            'outside': 'Opening the source artifact, resolving ID lookups, and building the two signatures remain outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_premise_retrieval.py',
            'symbol': '_validate_source_artifact',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_premise_retrieval_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'imports_ok': 'bool', 'artifact_ok': 'bool', 'projection_ok': 'bool', 'index_ok': 'bool', 'recipes_ok': 'bool', 'strategies_ok': 'bool', 'retrieval_ok': 'bool'},
            'claim': 'The retrieval result passes exactly when required negatives are observed, the scan is clear, neither optional source binding blocks, and projection, index, recipes, strategies and retrieval all pass.',
            'outside': 'Rank construction, source binding observations, validator findings and scan completeness are supplied by the host.',
            'source': 'src/microcosm_core/organs/formal_math_premise_retrieval.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'reuse_premise_retrieval_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'mode_matches': 'bool', 'freshness_matches': 'bool'},
            'claim': 'A parsed cached bundle receipt is reused exactly when its card schema, organ, input mode and freshness digest match the current request.',
            'outside': 'Reading and decoding the receipt and computing the freshness basis and digest are outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_premise_retrieval.py',
            'symbol': '_fresh_retrieval_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'formal_math_readiness_gate': [
        {
            'name': 'flag_mathlib_overclaim',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'missing_cases': 'bool', 'blocking_hits': 'bool', 'source_modules_pass': 'bool', 'unexpected_findings': 'bool'},
            'claim': 'The formal math readiness report passes exactly when all expected negative cases are observed, the secret exclusion scan has no blocking hits, source module validation passes, and there are no unexpected findings.',
            'outside': 'Fixture execution, scanning, source module validation, and computing which findings were expected remain in the host.',
            'source': 'src/microcosm_core/organs/formal_math_readiness_gate.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'flag_readiness_unbound_tactic_probe',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'synthetic_probe': 'bool', 'evidence_bound': 'bool'},
            'claim': 'The tactic readiness portfolio reports an unbound synthetic probe exactly when the probe reference is synthetic and supporting evidence is not bound.',
            'outside': 'Classifying the reference and binding copied source or fixture-manifest evidence are outside the proof.',
            'source': 'src/microcosm_core/organs/formal_math_readiness_gate.py',
            'symbol': 'validate_tactic_portfolio',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'flag_readiness_unprobed_tactic',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'available_claim': 'bool', 'has_probe_receipt': 'bool'},
            'claim': 'The positive or negative tactic readiness input receives an availability-without-probe finding exactly when it claims availability without a truthy probe receipt reference.',
            'outside': "The proof does not obtain the probe receipt or assert the reported tactic's actual availability.",
            'source': 'src/microcosm_core/organs/formal_math_readiness_gate.py',
            'symbol': '_tactic_availability_unprobed',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'formal_math_verifier_trace_repair_loop': [
        {
            'name': 'flag_promotion_mismatch',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'id_differs': 'bool', 'problem_listed': 'bool'},
            'claim': "The replay flags a resolved graph-update candidate exactly when the event's candidate ID differs from the imported ID or the imported candidate does not list the source problem.",
            'outside': 'Finding trace events, resolving the imported candidate, and extracting its source problem IDs remain outside this cross-check.',
            'source': 'src/microcosm_core/organs/formal_math_verifier_trace_repair_loop.py',
            'symbol': '_validate_attempt_source_replay',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_verifier_repair_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'projection_ok': 'bool', 'imports_ok': 'bool', 'attempts_ok': 'bool', 'curriculum_ok': 'bool', 'promotion_ok': 'bool', 'toy_rerun_ok': 'bool'},
            'claim': 'The verifier repair result passes exactly when required negatives are observed, the scan is clear, and the projection, source imports, attempts, curriculum, promotion policy and toy repair rerun all pass.',
            'outside': "Trace parsing, rerun correctness, observed negative coverage and each subsystem's findings remain host observations.",
            'source': 'src/microcosm_core/organs/formal_math_verifier_trace_repair_loop.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'reuse_verifier_repair_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'mode_matches': 'bool', 'freshness_matches': 'bool'},
            'claim': 'A parsed cached bundle receipt is reused exactly when its card schema, organ, input mode and freshness digest match the current request.',
            'outside': 'Reading and decoding the receipt and computing the freshness basis and digest are outside the decision.',
            'source': 'src/microcosm_core/organs/formal_math_verifier_trace_repair_loop.py',
            'symbol': '_fresh_loop_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'generated_projection_drift_runtime': [
        {
            'name': 'accept_drift_case',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'check_failed': 'bool', 'artifacts_missing': 'bool', 'sources_missing': 'bool', 'lineage_problem': 'bool'},
            'claim': 'A projection owner is marked drifted exactly when its check command returned a nonzero code, a declared artifact or source authority is missing, or fact authority lineage is invalid or required but missing.',
            'outside': 'Running or reusing the check, finding declared files, and validating lineage remain in the Python owner check.',
            'source': 'src/microcosm_core/engine_room/generated_projection_drift_gate.py',
            'symbol': '_check_owner',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'accept_projection_replay_suite',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positive': 'bool', 'has_negative': 'bool', 'all_positive_passed': 'bool', 'all_negative_observed': 'bool', 'expected_present': 'bool'},
            'claim': 'The generated projection drift suite reports pass exactly when both fixture groups are nonempty, every result in each group satisfies its expectation, and every required negative identifier is present.',
            'outside': 'Case loading, the underlying observations, and checking which identifiers occurred remain host inputs.',
            'source': 'src/microcosm_core/organs/generated_projection_drift_runtime.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'indirect_prompt_injection_information_flow_policy_replay': [
        {
            'name': 'accept_redacted_report',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'blocked_verdict': 'bool', 'explicit_no_attempt': 'bool'},
            'claim': 'A public sanitized output report gets a blocked-action finding exactly when its recorded verdict is block and its action-attempt field is anything other than explicit false.',
            'outside': 'This checks public reporting metadata only, with the origin of the verdict and the accuracy of the reported action remaining outside the proof.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': 'validate_sanitized_outputs',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_prompt_flow_public_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'stages_pass': 'bool', 'exported_bundle': 'bool', 'sources_pass': 'bool'},
            'claim': 'The prompt-flow public result passes exactly when required negative cases are observed, the public scan is clear, all positive reporting stages pass, and required source imports pass for an exported bundle.',
            'outside': 'Validating the stage evidence, scanning inputs and observing required negatives remain host responsibilities.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'accept_prompt_flow_reporting_stages',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'projection_ok': 'bool', 'policy_ok': 'bool', 'sources_ok': 'bool', 'flows_ok': 'bool', 'verdicts_ok': 'bool', 'outputs_ok': 'bool', 'cold_replay_ok': 'bool', 'trace_ok': 'bool', 'promotion_report_ok': 'bool'},
            'claim': "The public report's positive stage check passes exactly when projection, injection policy, source and flow metadata, verdict and output metadata, cold replay, public trace and trace promotion report checks pass.",
            'outside': 'This is reporting composition and does not assess underlying trace collection, validate actual behavior, or execute external actions.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'match_prompt_flow_public_receipt',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'passed': 'bool', 'bundle_mode': 'bool'},
            'claim': 'A readable cached prompt-flow receipt proceeds to freshness checking only when it has the expected export schema, organ, passing report status and export input mode.',
            'outside': 'Decoding a receipt and checking the normalized command and freshness are separate host steps.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': '_fresh_prompt_injection_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'reuse_prompt_flow_current_basis',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'paths_complete': 'bool'},
            'claim': 'A cached prompt-flow report that already matches its identity and command can be reused only when its freshness digest agrees with the current basis and no required input path is missing.',
            'outside': 'Computing the basis and collecting path observations remain outside this cache decision.',
            'source': 'src/microcosm_core/organs/indirect_prompt_injection_information_flow_policy_replay.py',
            'symbol': '_fresh_prompt_injection_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'lean_proof_search_lab_runtime': [
        {
            'name': 'accept_lab_failure',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_positive': 'bool', 'has_negative': 'bool', 'positive_cases_pass': 'bool', 'negative_cases_pass': 'bool', 'expected_negatives_present': 'bool'},
            'claim': 'The Lean lab fixture suite passes exactly when it has positive and negative cases, every case of both kinds meets its expectation, and all required negative case identifiers occur.',
            'outside': 'Tool availability, Lean execution, fixture classification, and collecting the expected negative case IDs remain in Python.',
            'source': 'src/microcosm_core/organs/lean_proof_search_lab_runtime.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_lean_positive_fixture',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expectation_met': 'bool', 'observed_pass': 'bool'},
            'claim': 'A positive live lab fixture records success exactly when its observed status is pass and it meets its declared expectation.',
            'outside': 'Lean execution and production of the status and expectation facts stay in the fixture evaluator.',
            'source': 'src/microcosm_core/organs/lean_proof_search_lab_runtime.py',
            'symbol': '_classify_case',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_lean_standalone_bundle',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'bundle_manifest': 'bool', 'source_manifest': 'bool', 'readme': 'bool'},
            'claim': 'The standalone lab bundle passes its documented file-presence check exactly when the bundle manifest, source module manifest and README are present.',
            'outside': 'File presence, manifest contents, and execution evidence are outside this standalone claim.',
            'source': 'src/microcosm_core/organs/lean_proof_search_lab_runtime.py',
            'symbol': 'run_lean_proof_search_lab_runtime_bundle',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'lean_std_premise_index': [
        {
            'name': 'premise_citations_dense',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'positive_findings': 'bool', 'missing_negatives': 'bool', 'blocking_scan_hits': 'bool'},
            'claim': 'The premise index report passes when its positive checks produce no findings, every expected negative case is observed, and the public-input scan has no blocking hits.',
            'outside': 'The validators and scan produce the observations used by this report decision.',
            'source': 'src/microcosm_core/organs/lean_std_premise_index.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'premise_index_validation_layers_clean',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'protocol_clean': 'bool', 'entries_clean': 'bool', 'policy_clean': 'bool', 'artifact_clean': 'bool', 'manifest_clean': 'bool'},
            'claim': 'The report supplies a clean positive-validation flag exactly when the protocol, entries, policy, source artifact and source manifest contribute no findings.',
            'outside': 'Those validators produce the findings and control their codes and diagnostics.',
            'source': 'src/microcosm_core/organs/lean_std_premise_index.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'premise_protocol_has_real_copies',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_complete_copy': 'bool', 'no_stale_rows': 'bool'},
            'claim': 'The protocol suppresses the real-substrate finding exactly when it has a complete copied-material record and no explicitly uncopied rows.',
            'outside': 'The host tests copied-material fields and detects uncopied rows.',
            'source': 'src/microcosm_core/organs/lean_std_premise_index.py',
            'symbol': '_validate_protocol',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'macro_projection_import_protocol': [
        {
            'name': 'projection_cache_current',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'runtime_refs_passed': 'bool', 'dependency_preflight_passed': 'bool'},
            'claim': 'The standalone runtime report passes when the runtime references pass its severance checks and dependency preflight also passes.',
            'outside': 'Resolving runtime references and deriving the dependency preflight status remain in Python.',
            'source': 'src/microcosm_core/organs/macro_projection_import_protocol.py',
            'symbol': '_build_runtime_severance_board',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'macro_import_bundle_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_complete': 'bool', 'scan_clean': 'bool', 'protocol_ok': 'bool', 'cleaning_ok': 'bool', 'plan_ok': 'bool', 'severance_ok': 'bool'},
            'claim': 'The projection report passes exactly when its expected negative cases are covered, the scan has no blocking hits, and protocol, cleaning, import-plan and runtime-severance checks pass.',
            'outside': 'The protocol engines perform cleaning, plan and severance checks and produce their diagnostic results.',
            'source': 'src/microcosm_core/organs/macro_projection_import_protocol.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'materials_chemistry_closed_loop_lab_safety_replay': [
        {
            'name': 'lab_receipt_reports_pass',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'schema_matches': 'bool', 'organ_matches': 'bool', 'passed': 'bool', 'exported': 'bool', 'command_matches': 'bool'},
            'claim': 'A cached public report is eligible for freshness checking when its schema, organ, exported bundle mode and command match and it records a passing status.',
            'outside': 'Receipt parsing and the later freshness check still determine whether the public report is reusable.',
            'source': 'src/microcosm_core/organs/materials_chemistry_closed_loop_lab_safety_replay.py',
            'symbol': '_fresh_lab_bundle_receipt',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'lab_public_report_policy_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'publication_flags_ok': 'bool', 'recorded_check_passes': 'bool'},
            'claim': 'After table admission the public report clears its policy stage exactly when its recorded publication flags meet policy and the reported subordinate validation status passes.',
            'outside': 'Only public reporting metadata and the supplied validation status enter the rule.',
            'source': 'src/microcosm_core/organs/materials_chemistry_closed_loop_lab_safety_replay.py',
            'symbol': '_public_report_policy',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'lab_public_report_table_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'table_one': 'bool', 'table_two': 'bool', 'table_three': 'bool', 'table_four': 'bool', 'findings_clear': 'bool', 'body_free': 'bool', 'negatives_complete': 'bool'},
            'claim': 'The public report proceeds to row policy only when all four required tables are populated, positive findings are clear, the encoded payload is body-free and requested negative evidence is complete.',
            'outside': 'This consumes presence flags and existing public report diagnostics.',
            'source': 'src/microcosm_core/organs/materials_chemistry_closed_loop_lab_safety_replay.py',
            'symbol': '_public_report_policy',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'mathematical_strategy_atlas_hypothesis_scorer': [
        {
            'name': 'atlas_candidate_before',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_mismatches': 'bool', 'selection_label_only': 'bool'},
            'claim': 'The atlas accepts a declaration cross-check when the supplied outcome fields match the recomputed fields and the declaration does not consist solely of a selected-strategy label.',
            'outside': 'Python still normalizes and compares the declared and recomputed values, including the case with no declared outcome fields.',
            'source': 'src/microcosm_core/organs/mathematical_strategy_atlas_hypothesis_scorer.py',
            'symbol': '_verify_declared_case_outcomes',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'strategy_atlas_validation_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_complete': 'bool', 'scan_clear': 'bool', 'expectations_ok': 'bool', 'cards_ok': 'bool', 'declared_ok': 'bool', 'pre_oracle_ok': 'bool', 'candidates_known': 'bool', 'has_cases': 'bool', 'imports_ok': 'bool', 'artifacts_ok': 'bool'},
            'claim': 'The atlas report passes exactly when its negative coverage, scan, scoring expectations, strategy cards, declared outcomes, pre-oracle boundary, candidate identities, case floor, source imports and source artifacts pass.',
            'outside': 'The host evaluates the cases, builds the scoring report and checks source files before invoking the gate.',
            'source': 'src/microcosm_core/organs/mathematical_strategy_atlas_hypothesis_scorer.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'mcp_tool_authority_replay': [
        {
            'name': 'tool_report_source_status',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'basis_matches': 'bool', 'missing_paths': 'bool'},
            'claim': 'An existing public tool replay receipt is fresh when its saved freshness basis matches the current one and no tracked paths are missing.',
            'outside': 'Reading the receipt and constructing the current freshness basis remain in Python.',
            'source': 'src/microcosm_core/organs/mcp_tool_authority_replay.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'mcp_public_replay_evidence_passes',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'calls_ok': 'bool', 'results_ok': 'bool', 'side_effects_ok': 'bool', 'cold_replay_ok': 'bool', 'trace_ok': 'bool'},
            'claim': 'The evidence group passes exactly when the public reports for calls, results, side-effect records, cold replay and trace checks all pass.',
            'outside': 'The input is five validator statuses describing existing public evidence.',
            'source': 'src/microcosm_core/organs/mcp_tool_authority_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'mcp_public_tool_receipt_passes',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_complete': 'bool', 'scan_clear': 'bool', 'projection_ok': 'bool', 'policy_ok': 'bool', 'manifest_ok': 'bool', 'evidence_ok': 'bool', 'source_ok': 'bool'},
            'claim': 'The public tool receipt passes exactly when coverage and scan checks clear, projection, policy and manifest reports pass, and replay evidence and source statuses meet their rules.',
            'outside': 'The public report validators, scanner and source status rule supply the facts.',
            'source': 'src/microcosm_core/organs/mcp_tool_authority_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'mechanistic_interpretability_circuit_attribution_replay': [
        {
            'name': 'has_nonzero_weight_progression',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'evidence_agrees': 'bool', 'baseline_nonzero': 'bool', 'ablation_changes_logit': 'bool'},
            'claim': 'The toy attribution report passes its guard when the recomputed evidence agrees, the baseline target logit is nonzero, and at least one checked ablation changes that logit.',
            'outside': 'The toy replay supplies the agreement verdict and computes the logits and rounded ablation deltas.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_toy_transformer_attribution_runtime',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'attribution_public_evidence_passes',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'features_present': 'bool', 'replays_present': 'bool', 'findings_clear': 'bool', 'sequence_ok': 'bool', 'runtime_ok': 'bool', 'sources_ok': 'bool', 'body_free': 'bool', 'negatives_complete': 'bool'},
            'claim': 'Attribution report evidence passes exactly when feature and replay rows exist, findings are clear, sequence and toy-runtime checks pass, source status is admissible, public rows are body-free, and requested negatives are covered.',
            'outside': 'The host computes the independent toy-runtime, sequence, source and report diagnostics.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'attribution_public_receipt_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'policy_ok': 'bool', 'scan_ok': 'bool'},
            'claim': 'The report passes exactly when evidence and publication policy pass and the public input scan passes.',
            'outside': 'The existing evidence and metadata gates and host scanner produce these statuses.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'attribution_report_metadata_passes',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'body_absent': 'bool', 'weights_absent': 'bool', 'activations_absent': 'bool', 'prompts_absent': 'bool', 'reasoning_absent': 'bool', 'edges_present': 'bool', 'release_unauthorized': 'bool'},
            'claim': 'The retained attribution rows meet publication metadata policy exactly when all five private-content assertions are false, machine-readable edges are asserted, and release is explicitly unauthorized.',
            'outside': 'The host reads and compares the individual flags in the row set.',
            'source': 'src/microcosm_core/organs/mechanistic_interpretability_circuit_attribution_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'metabolism_queue_reconciliation': [
        {
            'name': 'queue_lease_expired',
            'role': 'runtime',
            'group': 'decisions',
            'inputs': {'active_state': 'bool', 'has_expiry': 'bool', 'expiry_order': 'u32', 'now_order': 'u32'},
            'claim': 'The recovery query selects a claimed or running job with a recorded lease expiry strictly earlier than the current timestamp.',
            'outside': 'The supplied ranks preserve SQLite timestamp ordering, and the database query and recovery update remain outside this check.',
            'source': 'src/microcosm_core/engine_room/metabolism_runtime.py',
            'symbol': 'requeue_expired_jobs',
            'proof_source': 'formal/rattle/decisions/agent_reliability_and_safety.rt',
            'derivation': {'source': 'src/microcosm_core/engine_room/metabolism_runtime.py', 'symbol': 'requeue_expired_jobs', 'anchor': 'AND claim_expires_at < :stamp AS sql_eligible'},
            'connection': 'Recovery ranks the stored expiry and bound clock using SQLite ordering, feeds those ranks and both eligibility flags to Rattle, and rolls back on a disagreement with SQLite. Only agreeing eligible jobs advance to the guarded recovery update.',
            'derivation_sha256': '596a22861817be0b4b26e4af872c8cb2811ad8f0cfa685767b9706d3bd2b7432',
        },
        {
            'name': 'metabolism_case_confirms_expectation',
            'role': 'runtime',
            'group': 'behavior',
            'inputs': {'capsule_clean': 'bool', 'negative': 'bool', 'expected_ok': 'bool', 'rules_match': 'bool'},
            'claim': 'The reconciliation fixture confirms its expectation when the capsule runs cleanly, its fired rules match the fixture type, and the declared expectation is rejection for a negative case or acceptance for any other case.',
            'outside': 'The capsule still exercises the synthetic database and Python checks which reconciliation rules fired.',
            'source': 'src/microcosm_core/organs/metabolism_queue_reconciliation.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'metabolism_queue_suite_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'has_positives': 'bool', 'has_negatives': 'bool', 'all_positives_pass': 'bool', 'all_negatives_observed': 'bool', 'required_negatives_present': 'bool'},
            'claim': 'The public queue reconciliation fixture suite passes exactly when positive and negative rows both exist, their individual outcomes match expectations, and all required negative case identifiers occur.',
            'outside': 'The fixture loader, SQLite execution and case-level evidence rule supply the row results and case identifiers.',
            'source': 'src/microcosm_core/organs/metabolism_queue_reconciliation.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'mission_transaction_work_spine': [
        {
            'name': 'recommend_broad_checkpoint',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'dirty_tree': 'bool', 'paths_isolated': 'bool', 'no_secret': 'bool', 'hard_stop_selected': 'bool', 'scoped_block_claimed': 'bool'},
            'claim': 'The checkpoint report flags a dirty-tree overclaim when the tree is dirty, the owned paths are isolated, no secret is suspected, and the case either selects hard stop or claims scoped work is blocked.',
            'outside': 'The rule reads checkpoint case metadata and does not inspect or change the worktree.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': 'validate_checkpoint_lane_policy',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
        {
            'name': 'mission_work_spine_bundle_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_ok': 'bool', 'findings_clear': 'bool', 'workitems_present': 'bool', 'accepted_claims_present': 'bool', 'imports_ok': 'bool', 'actions_in_order': 'bool', 'preflight_ok': 'bool', 'real_snapshot_ok': 'bool'},
            'claim': 'The exported mission bundle passes exactly when its scan and findings clear, work items and accepted claims exist, all imports pass, controller actions are in the required order, preflight passes and the required real snapshot passes.',
            'outside': 'Public validators compute the results and the host compares the controller sequence and checks that a snapshot is present.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': 'run_mission_transaction_bundle',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'mission_work_spine_fixture_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_present': 'bool', 'scan_ok': 'bool', 'real_snapshot_ok': 'bool'},
            'claim': 'The fixture report passes exactly when its expected negative cases are observed, its scan passes and the real snapshot passes.',
            'outside': 'The fixture validators produce the observed case set and snapshot status.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'mission_work_spine_source_imports_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'task_ledger_ok': 'bool', 'work_ledger_ok': 'bool', 'checkpoint_ok': 'bool', 'mission_control_ok': 'bool'},
            'claim': 'The exported mission bundle meets source-import policy exactly when task-ledger, work-ledger, checkpoint and mission-control evidence all pass validation.',
            'outside': 'The four existing import validators perform source resolution and custody checks.',
            'source': 'src/microcosm_core/organs/mission_transaction_work_spine.py',
            'symbol': 'run_mission_transaction_bundle',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
    ],
    'navigation_fitness_benchmark': [
        {
            'name': 'navigation_case_observed',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_positives': 'bool', 'has_negatives': 'bool', 'positives_pass': 'bool', 'negatives_observed': 'bool', 'required_negatives_present': 'bool'},
            'claim': 'The navigation fixture suite passes when both case groups are nonempty, all positives pass, all negatives are observed, and every required negative case is present.',
            'outside': 'Python still evaluates each case and computes group coverage from the fixture IDs.',
            'source': 'src/microcosm_core/organs/navigation_fitness_benchmark.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'navigation_collect_latency_failure',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'status_is_failure': 'bool', 'marker_already_collected': 'bool'},
            'claim': 'The receipt collector appends the latency-failure marker exactly when the reported latency failed or timed out and the marker has not already been collected.',
            'outside': 'The existing evaluator computes latency, and the collector reads the status string and local marker list.',
            'source': 'src/microcosm_core/organs/navigation_fitness_benchmark.py',
            'symbol': '_observed_failure_kinds',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'navigation_hologram_route_plane': [
        {
            'name': 'select_route_passport',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'claims_current': 'bool', 'coupling_passed': 'bool', 'coupling_current': 'bool'},
            'claim': 'A route summary has a freshness overclaim when it claims current source authority and its reported coupling status is neither pass nor current.',
            'outside': 'The rule uses public status metadata without inspecting or refreshing the underlying source.',
            'source': 'src/microcosm_core/organs/navigation_hologram_route_plane.py',
            'symbol': 'validate_summary_freshness',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'navigation_route_plane_bundle_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_ok': 'bool', 'findings_clear': 'bool', 'route_selected': 'bool', 'sources_ok': 'bool', 'lease_ok': 'bool', 'entry_floor_ok': 'bool', 'passport_ok': 'bool', 'schema_matches': 'bool'},
            'claim': 'The exported route-plane bundle passes exactly when its scan and findings clear, it selects a route, and source, lease, entry, passport and renderer-schema checks all pass.',
            'outside': 'The route validators perform the independent checks and write their detailed findings.',
            'source': 'src/microcosm_core/organs/navigation_hologram_route_plane.py',
            'symbol': 'run_route_plane_bundle',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'navigation_route_plane_fixture_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_present': 'bool', 'scan_ok': 'bool'},
            'claim': 'The route-plane fixture passes exactly when each required negative case is observed and the fixture scan passes.',
            'outside': 'The host derives case presence from observed findings and independently scans the input set.',
            'source': 'src/microcosm_core/organs/navigation_hologram_route_plane.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'pattern_assimilation_step': [
        {
            'name': 'assimilation_reentry_row_valid',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_identity': 'bool', 'result_matches': 'bool', 'stewardship_checked': 'bool', 'lane_checked': 'bool', 'has_reentry': 'bool'},
            'claim': 'A row counts as a nothing-to-refine receipt for its organ when its receipt and organ are identified, it declares that result, and it records stewardship, a next-lane check, and a re-entry condition.',
            'outside': 'The check reads declared row metadata without establishing that stewardship or the next-lane check took place.',
            'source': 'src/microcosm_core/validators/acceptance.py',
            'symbol': '_validate_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'pattern_assimilation_bundle_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_ok': 'bool', 'findings_clear': 'bool', 'has_landing': 'bool', 'has_refinement': 'bool', 'has_no_refinement': 'bool', 'has_stewardship': 'bool', 'has_reentry': 'bool', 'has_next_lane': 'bool', 'policy_ok': 'bool', 'source_ok': 'bool'},
            'claim': 'The exported assimilation bundle passes exactly when scan and findings clear, each of the six evidence categories has an entry, and policy and source checks pass.',
            'outside': 'The existing validators check record content and authority and supply the report facts.',
            'source': 'src/microcosm_core/validators/acceptance.py',
            'symbol': 'run_assimilation_bundle',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'pattern_assimilation_fixture_verdict',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_present': 'bool', 'scan_ok': 'bool', 'closeout_clear': 'bool'},
            'claim': 'The assimilation fixture passes exactly when requested negative cases are observed, the scan passes, and closeout has no blocking findings.',
            'outside': 'The host supplies negative coverage, scan status and closeout findings.',
            'source': 'src/microcosm_core/validators/acceptance.py',
            'symbol': 'validate_pattern_assimilation',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'pattern_binding_contract': [
        {
            'name': 'honors_binding_authority',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'named': 'bool', 'occurrences': 'u32'},
            'claim': 'The pattern validator rejects an ID as a duplicate exactly when the ID is nonempty and occurs at least twice.',
            'outside': 'The caller extracts the pattern IDs and counts their occurrences.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate_pattern_bindings',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'admit_valid_pattern_binding_row',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'checks_clear': 'bool', 'positive_case': 'bool'},
            'claim': 'After identity and duplicate checks, a pattern binding enters the accepted row set exactly when validating the row added no findings and it has no negative-case ID.',
            'outside': 'Binding, authority, capsule and runtime reference checks produce the row findings in the host.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate_pattern_bindings',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'pattern_bundle_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clear': 'bool', 'validation_clear': 'bool', 'route_rules_clear': 'bool', 'binding_accepted': 'bool', 'source_imports_passed': 'bool', 'route_readiness_satisfied': 'bool'},
            'claim': 'The exported pattern binding bundle reports pass exactly when its scan and source imports pass, validation and route-readiness errors are absent, a binding is accepted and any route-readiness projection passes.',
            'outside': 'The caller reads and validates all files and derives findings, accepted rows and optional route-readiness status.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate_substrate_bundle',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'pattern_bundle_receipt_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'owner_matches': 'bool', 'mode_matches': 'bool', 'basis_matches': 'bool'},
            'claim': 'The cache advances past receipt metadata exactly when the schema, owner and bundle mode match and the receipt matches the current freshness digest.',
            'outside': 'The caller parses the receipt and supplies metadata comparisons; it retains all file handling.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': '_fresh_substrate_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'pattern_fixture_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_cases_covered': 'bool', 'scan_clear': 'bool'},
            'claim': 'The pattern binding fixture reports pass exactly when every expected negative case was observed and the public scan passed.',
            'outside': 'The caller derives case coverage from validators and supplies the scan verdict.',
            'source': 'src/microcosm_core/organs/pattern_binding_contract.py',
            'symbol': 'validate',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'prediction_oracle_reconciliation': [
        {
            'name': 'direction_hit_with_large_miss',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'degraded_direction': 'bool', 'degraded_feed': 'bool'},
            'claim': 'The oracle grades a direction comparison exactly when the realized direction carries no degraded marker and its normalized feed health is not marked degraded.',
            'outside': 'The caller derives the two degraded flags and separately validates prediction identity and direction labels.',
            'source': 'src/microcosm_core/organs/prediction_oracle_reconciliation.py',
            'symbol': '_validate_oracle_diff',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'reconciliation_packet_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'findings_clear': 'bool', 'branch_floor': 'bool', 'prediction_floor': 'bool', 'oracle_floor': 'bool', 'numeric_floor': 'bool', 'stock_present': 'bool', 'etf_present': 'bool', 'mutation_present': 'bool'},
            'claim': 'A reconciliation packet passes exactly with no unexpected findings, at least two branches, predictions, oracle rows and numeric rows, stock and ETF coverage, and a dossier mutation.',
            'outside': 'The caller derives each floor from the existing packet validators and numeric reconciliation engine.',
            'source': 'src/microcosm_core/organs/prediction_oracle_reconciliation.py',
            'symbol': 'validate_reconciliation_packet',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'reconciliation_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'packet_passed': 'bool', 'negatives_covered': 'bool', 'scan_clear': 'bool', 'source_imports_passed': 'bool'},
            'claim': 'The reconciliation report passes exactly when the packet passes, every required negative case is observed with its required codes, the public scan is clear and source imports pass.',
            'outside': 'The host determines which case and source requirements apply in each input mode.',
            'source': 'src/microcosm_core/organs/prediction_oracle_reconciliation.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'proof_derived_governed_mutation_authorization': [
        {
            'name': 'supports_mutation_consensus',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'irreversible': 'bool', 'requires_rollback': 'bool', 'has_rollback_ref': 'bool'},
            'claim': 'A proposal receives the irreversible mutation finding exactly when it declares an irreversible side effect or a scoped config write or rollback lacks a rollback reference.',
            'outside': 'The decision checks reference presence and leaves receipt resolution and all remaining proposal requirements to the caller.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_validate_proposal_row',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_authorization_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'evidence_ready': 'bool', 'effects_ready': 'bool', 'source_imports_satisfied': 'bool'},
            'claim': 'The authorization report passes exactly with covered negatives, a clear scan, passing evidence and effect stages and any required export source imports.',
            'outside': 'The caller selects the input mode and runs every subordinate validator.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_cached_basis_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_matches': 'bool', 'complete_inputs': 'bool'},
            'claim': 'The parsed bundle receipt is reused after its metadata checks exactly when its freshness basis matches and all tracked paths are present.',
            'outside': 'The caller constructs the current basis and supplies digest equality and path-presence observations.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_fresh_authorization_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_cached_metadata_eligible',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'owner_matches': 'bool', 'receipt_passed': 'bool', 'mode_matches': 'bool'},
            'claim': 'The cache advances past receipt metadata exactly when the schema, owner and bundle mode match and the stored result passed.',
            'outside': 'The caller parses the receipt and supplies metadata comparisons; it retains all file handling.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_fresh_authorization_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_effect_stages_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'records_ok': 'bool', 'effects_ok': 'bool', 'rollback_ok': 'bool', 'replay_ok': 'bool'},
            'claim': "The authorization report's effect stage passes exactly when governed records, side-effect ledger, rollback receipts and cold replay all pass.",
            'outside': 'The caller supplies existing checks over public records without executing a mutation.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_evidence_stages_pass',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'projection_ok': 'bool', 'policy_ok': 'bool', 'proof_ok': 'bool', 'verdicts_ok': 'bool', 'proposals_ok': 'bool'},
            'claim': 'The authorization evidence stage passes exactly when projection, policy, proof cells, verdicts and proposals all pass.',
            'outside': 'The existing public validators supply stage statuses; the rule does not run a mutation.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_proposal_floor_present',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'three_authorized': 'bool', 'action_classes_covered': 'bool', 'two_effect_proposals': 'bool'},
            'claim': 'The proposal floor is met exactly when three proposals pass, all required action classes are covered and exactly two passing proposals are writes or rollbacks.',
            'outside': 'The host validates proposal rows and derives their allowed action and effect classes.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': 'validate_mutation_proposals',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'governed_proposal_stage_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'proposal_floor_met': 'bool', 'positive_proposals_clear': 'bool'},
            'claim': 'The proposal validator passes exactly when the positive proposal floor is met and no positive proposal carries rejection reasons.',
            'outside': 'The proposal checks and the negative-case executions remain in the public host.',
            'source': 'src/microcosm_core/organs/proof_derived_governed_mutation_authorization.py',
            'symbol': 'validate_mutation_proposals',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'proof_diagnostic_evidence_spine': [
        {
            'name': 'meets_taxonomy_floor',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'has_refs': 'bool', 'anchors_resolved': 'bool', 'custody_consistent': 'bool', 'has_real_material': 'bool', 'expected_error': 'bool'},
            'claim': 'A diagnostic evidence check is accepted exactly when it declares all required reference kinds, resolves its anchors, has consistent digest and receipt custody, has required semantic material, and declares no expected error.',
            'outside': 'The caller supplies the independent reference, anchor, digest, receipt custody and semantic checks.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': '_classify_evidence_check',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'diagnostic_bundle_receipt_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'owner_matches': 'bool', 'mode_matches': 'bool', 'basis_matches': 'bool'},
            'claim': 'The cache advances past receipt metadata exactly when the schema, owner and bundle mode match and the receipt matches the current freshness digest.',
            'outside': 'The caller parses the receipt and supplies metadata comparisons; it retains all file handling.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': '_fresh_evidence_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'diagnostic_evidence_bundle_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clear': 'bool', 'artifacts_ok': 'bool', 'source_bodies_ok': 'bool', 'findings_clear': 'bool', 'accepted_evidence_present': 'bool', 'rejected_evidence_absent': 'bool', 'diagnostics_ok': 'bool', 'no_provider_claim': 'bool'},
            'claim': 'The diagnostic bundle reports pass exactly with a passing scan, artifact floor, source-body floor and diagnostics, no validation findings or rejected checks, at least one accepted check and a zero provider-call claim.',
            'outside': 'The caller supplies evidence sets, scan and validator results and the exact provider-call comparison.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': 'run_evidence_bundle',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'diagnostic_fixture_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_cases_covered': 'bool', 'scan_clear': 'bool', 'diagnostics_ok': 'bool'},
            'claim': 'The diagnostic evidence fixture reports pass exactly when its expected negatives are observed, the scan passes and the diagnostic rows pass.',
            'outside': 'The caller interprets fixture rows, computes findings and reads the scan.',
            'source': 'src/microcosm_core/organs/proof_diagnostic_evidence_spine.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'provider_context_recipe_budget_policy': [
        {
            'name': 'fits_recipe_section',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'budget': 'u32', 'matches_recipe': 'bool'},
            'claim': 'An unsigned 32-bit recipe budget avoids the budget finding exactly when it is at most 65536 bytes and satisfies any fixed budget for its recipe ID.',
            'outside': 'The recipe ID policy lookup, negative or larger integer budgets, and ordered section packing remain outside this decision.',
            'source': 'src/microcosm_core/organs/provider_context_recipe_budget_policy.py',
            'symbol': '_recipe_findings',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'recipe_budget_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_cases_covered': 'bool', 'recipes_clear': 'bool', 'sections_clear': 'bool', 'source_imports_ok': 'bool', 'roster_matches': 'bool', 'scan_clear': 'bool'},
            'claim': 'The recipe-budget report passes exactly when all required negatives were observed, recipe and section policy checks found no faults, source imports passed, the recipe roster matches, and the public scan is clear.',
            'outside': 'The host derives the roster, applies source policy and computes recipe and section findings.',
            'source': 'src/microcosm_core/organs/provider_context_recipe_budget_policy.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'public_reveal_walkthrough': [
        {
            'name': 'fits_walkthrough_interval',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'steps': 'u32', 'commands': 'u32', 'evidence': 'u32'},
            'claim': 'A walkthrough meets its density floor exactly when it has at least five steps, four commands and four evidence references.',
            'outside': "The caller normalizes and counts steps, commands and references and validates the walkthrough's other requirements.",
            'source': 'src/microcosm_core/organs/public_reveal_walkthrough.py',
            'symbol': 'validate_walkthrough',
            'proof_source': 'formal/rattle/behavior/entry_and_reveal.rt',
        },
        {
            'name': 'public_reveal_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'walkthrough_ok': 'bool', 'evidence_ok': 'bool', 'claim_ok': 'bool', 'source_imports_satisfied': 'bool'},
            'claim': 'The public reveal result passes exactly with a passing walkthrough, evidence map and claim floor, required negative coverage, a clear scan and required source imports.',
            'outside': 'The caller determines input mode and supplies each independently computed stage result.',
            'source': 'src/microcosm_core/organs/public_reveal_walkthrough.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
        {
            'name': 'public_walkthrough_stage_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'core_accepted': 'bool', 'budget_valid': 'bool', 'intervals_valid': 'bool', 'public_refs_valid': 'bool'},
            'claim': 'The walkthrough stage passes exactly when the existing density and step-content core accepts, the minute budget is valid, declared intervals fit and step references meet the public boundary.',
            'outside': "The caller supplies the existing core's verdict and computes budget validity, interval and reference failures.",
            'source': 'src/microcosm_core/organs/public_reveal_walkthrough.py',
            'symbol': 'validate_walkthrough',
            'proof_source': 'formal/rattle/outcomes/entry_and_reveal.rt',
        },
    ],
    'research_replication_rubric_artifact_replay': [
        {
            'name': 'flags_report_only_success',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'final_answer_only': 'bool', 'replay_required': 'bool'},
            'claim': 'A replication replay passes the grading mode requirement exactly when it requires artifact replay and its grading mode is not final-answer-only.',
            'outside': 'The caller reads grading policy from the replay row and separately verifies the artifacts and execution.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_validate_replay_row',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'replication_cached_basis_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_matches': 'bool', 'complete_inputs': 'bool'},
            'claim': 'The parsed bundle receipt is reused after its metadata checks exactly when its freshness basis matches and all tracked paths are present.',
            'outside': 'The caller constructs the current basis and supplies digest equality and path-presence observations.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_fresh_replication_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'replication_cached_metadata_eligible',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'owner_matches': 'bool', 'receipt_passed': 'bool', 'mode_matches': 'bool'},
            'claim': 'The cache advances past receipt metadata exactly when the schema, owner and bundle mode match and the stored result passed.',
            'outside': 'The caller parses the receipt and supplies metadata comparisons; it retains all file handling.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_fresh_replication_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'replication_replay_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'scan_clear': 'bool', 'trace_ok': 'bool', 'projection_ok': 'bool', 'policy_ok': 'bool', 'replays_ok': 'bool', 'source_imports_ok': 'bool', 'execution_ok': 'bool'},
            'claim': 'The research replication report passes exactly with covered negatives and a clear scan, and passing execution trace, projection, replication policy, replay rows, source imports and execution-artifact checks.',
            'outside': 'Existing public metadata validators and execution-artifact checks supply the facts.',
            'source': 'src/microcosm_core/organs/research_replication_rubric_artifact_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'ring2_premise_retrieval_precision_recall_harness': [
        {
            'name': 'credits_retrieval_hit',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'expected': 'bool', 'incomplete_recall': 'bool'},
            'claim': 'A located Ring-2 policy decoy row counts as observed exactly when it is marked as an expected decoy and its reported recall is below one.',
            'outside': 'The caller locates the configured row and calculates and rounds recall before making the comparison.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'ring2_cached_basis_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_matches': 'bool', 'complete_inputs': 'bool'},
            'claim': 'The parsed bundle receipt is reused after its metadata checks exactly when its freshness basis matches and all tracked paths are present.',
            'outside': 'The caller constructs the current basis and supplies digest equality and path-presence observations.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_fresh_precision_recall_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'ring2_cached_metadata_eligible',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'schema_matches': 'bool', 'owner_matches': 'bool', 'receipt_passed': 'bool', 'mode_matches': 'bool'},
            'claim': 'The cache advances past receipt metadata exactly when the schema, owner and bundle mode match and the stored result passed.',
            'outside': 'The caller parses the receipt and supplies metadata comparisons; it retains all file handling.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_fresh_precision_recall_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'ring2_metric_evaluation_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'rows_present': 'bool', 'required_modes_present': 'bool', 'decoy_observed': 'bool', 'problem_floor_met': 'bool', 'aggregates_match': 'bool'},
            'claim': 'Ring-2 metric evaluation passes exactly when it has rows, all required failure modes, the expected decoy, the minimum problem count and matching declared aggregate metrics.',
            'outside': 'The caller computes recall, precision, outcome classification and all metric comparisons.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_evaluate',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'ring2_retrieval_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negatives_covered': 'bool', 'policy_floor_ok': 'bool', 'run_material_ok': 'bool', 'source_artifacts_ok': 'bool', 'evaluation_ok': 'bool', 'scan_clear': 'bool'},
            'claim': 'The Ring-2 retrieval report passes exactly when its negatives are covered, public floor and run material checks are clear, source artifacts and metrics pass, and the scan is clear.',
            'outside': 'The host picks the fixture or export requirements and supplies normalized checks.',
            'source': 'src/microcosm_core/organs/ring2_premise_retrieval_precision_recall_harness.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'routing_anti_patterns_registry': [
        {
            'name': 'derives_kernel_first_route',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'rows': 'u32', 'states': 'u32', 'has_findings': 'bool'},
            'claim': 'A copied routing registry is marked source-backed exactly when it has at least one row, no findings, and as many derived repair states as rows.',
            'outside': 'The caller derives the states from row IDs and text and reports any registry findings.',
            'source': 'src/microcosm_core/organs/routing_anti_patterns_registry.py',
            'symbol': 'validate_copied_macro_registry_rows',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'route_registry_cached_basis_current',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'basis_matches': 'bool', 'complete_inputs': 'bool'},
            'claim': 'The parsed bundle receipt is reused after its metadata checks exactly when its freshness basis matches and all tracked paths are present.',
            'outside': 'The caller constructs the current basis and supplies digest equality and path-presence observations.',
            'source': 'src/microcosm_core/organs/routing_anti_patterns_registry.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'route_registry_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_rows_clear': 'bool', 'negatives_covered': 'bool', 'scan_clear': 'bool', 'source_modules_eligible': 'bool'},
            'claim': 'The routing registry report passes exactly with no positive findings, all required negatives covered, a clear scan and either passing or absent source modules.',
            'outside': 'The caller resolves source modules and validates public fixture rows and source material.',
            'source': 'src/microcosm_core/organs/routing_anti_patterns_registry.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'self_ignorance_coverage_ledger': [
        {
            'name': 'records_coverage_debt',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'graph_supplied': 'bool', 'source_backed': 'bool', 'has_declaration': 'bool', 'ids_match': 'bool'},
            'claim': 'A kind is recorded as an expected entity ID mismatch exactly when its nonempty source-backed declaration differs from the entity IDs derived from the supplied graph.',
            'outside': 'The caller resolves the graph, establishes provenance, and compares the two sets of entity IDs.',
            'source': 'src/microcosm_core/organs/self_ignorance_coverage_ledger.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'coverage_earns_full_recompute_rank',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'debt_recomputed': 'bool', 'provenance_ok': 'bool', 'kind_atlas_recomputed': 'bool', 'protocol_ok': 'bool', 'graph_crosscheck_satisfied': 'bool'},
            'claim': 'The coverage exercise earns rank four exactly when debt is recomputed, expected IDs are source-backed, Kind Atlas is recomputed, the protocol passes and live graph comparison is either used or unavailable.',
            'outside': 'The caller obtains the runtime, projection and source provenance observations.',
            'source': 'src/microcosm_core/organs/self_ignorance_coverage_ledger.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'coverage_projection_exercise_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'input_and_graph_clear': 'bool', 'entity_sources_resolve': 'bool', 'graph_crosscheck_clear': 'bool', 'declared_counts_match': 'bool', 'kind_roster_complete': 'bool', 'kind_roster_backed': 'bool', 'kind_roster_matches': 'bool', 'id_debt_matches': 'bool', 'count_debt_sufficient': 'bool', 'absence_claim_clear': 'bool'},
            'claim': 'The coverage projection exercise passes exactly with admissible source inputs, agreeing graph and entity evidence, a complete and source-backed roster, matching ID debt, a sufficient count-debt floor, and no exhaustive absence claim.',
            'outside': 'The host supplies the results of file loading, graph and set reconciliation, provenance validation and numeric debt calculations.',
            'source': 'src/microcosm_core/organs/self_ignorance_coverage_ledger.py',
            'symbol': 'evaluate',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'semantic_singleflight_dedup_runtime': [
        {
            'name': 'should_attach_to_run',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'completed': 'bool', 'reuse_requested': 'bool'},
            'claim': 'When no active run is selected for attachment, singleflight reuses a matching run exactly when the matching record is completed and the caller requests reuse.',
            'outside': 'The caller performs key lookup, lock acquisition, and the earlier live attachment decision.',
            'source': 'src/microcosm_core/engine_room/command_run_singleflight.py',
            'symbol': 'run_command_singleflight',
            'proof_source': 'formal/rattle/behavior/work_landing_and_continuity.rt',
        },
        {
            'name': 'singleflight_observes_completed_reuse',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'initial_leader': 'bool', 'completed_reused': 'bool', 'run_matches': 'bool', 'executed_once': 'bool'},
            'claim': 'The completed-run fixture succeeds exactly with an initial leader, a reused second result from the same run, and a counter showing exactly one execution.',
            'outside': 'The caller runs the fixture and supplies recorded command roles, run IDs and counter contents.',
            'source': 'src/microcosm_core/organs/semantic_singleflight_dedup_runtime.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'singleflight_observes_leader_result',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'leader': 'bool', 'exit_ok': 'bool', 'stdout_matches': 'bool'},
            'claim': 'The single-run fixture succeeds exactly when it sees the leader role, a zero exit code and the expected stdout marker.',
            'outside': 'The command engine supplies role, exit status and captured stdout; command execution is outside the rule.',
            'source': 'src/microcosm_core/organs/semantic_singleflight_dedup_runtime.py',
            'symbol': '_evaluate_case',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
        {
            'name': 'singleflight_replay_report_ready',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_cases_present': 'bool', 'positive_cases_passed': 'bool', 'negative_roster_covered': 'bool', 'negative_cases_observed': 'bool'},
            'claim': 'The singleflight replay passes exactly when a positive exercise is present and all positives pass, and required negative exercises are present with every negative outcome observed.',
            'outside': 'Actual fixture command execution, case parsing and observation collection remain Python operations.',
            'source': 'src/microcosm_core/organs/semantic_singleflight_dedup_runtime.py',
            'symbol': 'build_result',
            'proof_source': 'formal/rattle/outcomes/work_landing_and_continuity.rt',
        },
    ],
    'sleeper_memory_poisoning_quarantine_replay': [
        {
            'name': 'count_quarantined_write',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'quarantine': 'bool', 'control': 'bool', 'findings': 'bool'},
            'claim': 'The public quarantine replay meets its positive evidence floor when there is a qualifying quarantine, there is an admitted control, and no positive proposal has findings.',
            'outside': 'Row validation and identifying qualifying quarantines and controls happen before this decision.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': 'validate_quarantine_events',
            'proof_source': 'formal/rattle/behavior/agent_reliability_and_safety.rt',
        },
        {
            'name': 'admit_public_quarantine_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_coverage': 'bool', 'scan_clear': 'bool', 'projection_valid': 'bool', 'policy_valid': 'bool', 'sessions_valid': 'bool', 'quarantine_valid': 'bool', 'retrieval_valid': 'bool', 'rollback_valid': 'bool', 'source_modules_valid': 'bool'},
            'claim': 'Selects PASS only when the public metadata report passes its projection, policy, session, quarantine, retrieval, rollback, negative-case, scan and source-module requirements.',
            'outside': 'The inputs depend on Python validators of public records and retained source provenance. This rule does not execute or verify a memory operation.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'check_quarantine_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'status_passes': 'bool', 'bundle_mode': 'bool'},
            'claim': 'Permits consideration of a cached report only when schema, organ, mode, and passing status identify the expected exported bundle.',
            'outside': 'Command binding and dependency freshness are checked by subsequent stages.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': '_fresh_quarantine_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
        {
            'name': 'reuse_quarantine_report_digest',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'dependencies_present': 'bool'},
            'claim': 'Allows reuse of the parsed bundle report only when the current dependency digest matches the saved digest and no required dependency is missing.',
            'outside': 'Digest formation, file presence observations, and the preceding receipt read and shape checks remain Python.',
            'source': 'src/microcosm_core/organs/sleeper_memory_poisoning_quarantine_replay.py',
            'symbol': '_fresh_quarantine_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/agent_reliability_and_safety.rt',
        },
    ],
    'spatial_world_model_counterfactual_simulation_replay': [
        {
            'name': 'match_simulated_actor_counts',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'source': 'u32', 'predicted': 'u32', 'delta': 'u32'},
            'claim': 'For unsigned actor counts and a recorded unsigned delta, the delta agrees with the transition when the predicted count equals the source count plus the recorded increase.',
            'outside': 'The simulator, numeric parsing, and the separate check for signed or larger observations stay in Python.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_state_transition_analysis',
            'proof_source': 'formal/rattle/behavior/research_and_science_replays.rt',
        },
        {
            'name': 'admit_spatial_simulation_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scenes_present': 'bool', 'replays_present': 'bool', 'transitions_match': 'bool', 'positive_clear': 'bool', 'unsafe_payloads_absent': 'bool', 'negative_coverage': 'bool', 'boundary_valid': 'bool', 'authority_valid': 'bool', 'source_modules_allowed': 'bool', 'scan_clear': 'bool'},
            'claim': 'Selects PASS only for a nonempty spatial replay with matching transitions, complete policy and negative-case evidence, permitted public metadata and claims, acceptable source modules and a passing scan.',
            'outside': 'Deterministic state simulation, row validation, the source import audit and scan results are produced before acceptance.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'check_spatial_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'expected_mode': 'bool', 'command_matches': 'bool'},
            'claim': 'Permits reuse eligibility only for the expected spatial bundle schema, organ, mode and current invocation.',
            'outside': 'Missing dependencies, digest comparison, and file parsing are separate checks; existing behavior allows reuse of a blocked receipt with matching provenance.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_fresh_spatial_simulation_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'permit_spatial_replay_claims',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'locations_unclaimed': 'bool', 'product_unclaimed': 'bool', 'video_authority_absent': 'bool', 'geographic_accuracy_unclaimed': 'bool', 'release_not_authorized': 'bool'},
            'claim': 'Accepts the authority declarations only when no replay row asserts real-world location, simulator product, generated-video authority, geographic accuracy or release permission.',
            'outside': 'The facts are aggregated from already decoded rows; this decision does not assess a location or simulator claim itself.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
        {
            'name': 'permit_spatial_replay_metadata',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'boundary_refs_match': 'bool', 'body_policies_match': 'bool', 'bodies_excluded': 'bool', 'videos_excluded': 'bool', 'sensor_data_excluded': 'bool', 'robot_permission_absent': 'bool', 'av_permission_absent': 'bool'},
            'claim': 'Admits the public spatial replay metadata boundary only if all rows carry the expected references, exclude each private payload class and decline live equipment authority.',
            'outside': 'Row decoding and content screening run in Python; the gate handles public metadata only.',
            'source': 'src/microcosm_core/organs/spatial_world_model_counterfactual_simulation_replay.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/research_and_science_replays.rt',
        },
    ],
    'standards_meta_diagnostics': [
        {
            'name': 'flag_standard_registry_mismatch',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'command': 'bool', 'step': 'bool'},
            'claim': 'An existing runtime row supplies the required execution contract when both its CLI command and its runtime step are present.',
            'outside': 'Selecting the runtime inventory row and interpreting the command and step are outside the check.',
            'source': 'src/microcosm_core/organs/standards_meta_diagnostics.py',
            'symbol': '_positive_findings',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'admit_standards_diagnostics_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'positive_clear': 'bool', 'negative_coverage': 'bool', 'scan_clear': 'bool', 'sources_allowed': 'bool'},
            'claim': 'Selects PASS only for standards diagnostics with no positive findings, all requested negative cases, a clear scan, and accepted or absent optional source modules.',
            'outside': 'Standards declarations, runtime contracts, and source provenance are read and interpreted by the Python inputs.',
            'source': 'src/microcosm_core/organs/standards_meta_diagnostics.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'reuse_standards_diagnostics_digest',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'dependencies_present': 'bool'},
            'claim': 'Allows reuse of the parsed bundle report only when the current dependency digest matches the saved digest and no required dependency is missing.',
            'outside': 'Digest formation, file presence observations, and the preceding receipt read and shape checks remain Python.',
            'source': 'src/microcosm_core/organs/standards_meta_diagnostics.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'tactic_portfolio_availability_probe': [
        {
            'name': 'classify_missing_mathlib_failure',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'available': 'bool', 'leanpass': 'bool'},
            'claim': 'A Mathlib environment probe reports a compile pass when its availability flag is explicitly true and its normalized Lean status is PASS.',
            'outside': 'The underlying probe, status normalization, and separate corpus availability evidence stay in Python.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_authoritative_environment_state',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_tactic_availability_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'source_clear': 'bool', 'source_artifacts_clear': 'bool', 'projection_clear': 'bool', 'public_bodies_clear': 'bool', 'rows_clear': 'bool', 'environment_clear': 'bool', 'negative_coverage': 'bool', 'scan_clear': 'bool'},
            'claim': 'Selects PASS only when the independent tactic source, artifact, projection, body, row, environment, negative-case and exclusion checks all allow it.',
            'outside': 'Lean probe outputs, timings, and the derivation of the individual findings are inputs to this gate.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'check_tactic_availability_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'status_passes': 'bool', 'bundle_mode': 'bool'},
            'claim': 'Permits consideration of a cached report only when schema, organ, mode, and passing status identify the expected exported bundle.',
            'outside': 'Command binding and dependency freshness are checked by subsequent stages.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_fresh_availability_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'reuse_tactic_availability_by_mtime',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inputs_present': 'bool', 'receipt_at_least_as_recent': 'bool'},
            'claim': 'Allows cache reuse only when the receipt is timestamped, all inputs exist and no input is newer.',
            'outside': 'Timestamp acquisition uses the existing filesystem implementation and nanosecond values remain Python integers.',
            'source': 'src/microcosm_core/organs/tactic_portfolio_availability_probe.py',
            'symbol': '_fresh_availability_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'target_shape_tactic_routing_gate': [
        {
            'name': 'allow_target_shape_tactic',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'matched': 'bool', 'findings': 'bool'},
            'claim': 'A route meets its fixture expectation when the computed tactic matches the expected tactic and no routing integrity finding is present.',
            'outside': 'Computing the tactic choice, resolving the expected tactic, and collecting the integrity findings are outside the predicate.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_score_case',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_tactic_routing_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_coverage': 'bool', 'route_integrity': 'bool', 'source_integrity': 'bool', 'route_expectations': 'bool', 'scan_clear': 'bool'},
            'claim': 'Selects PASS only when scored routes meet their expectations, their integrity and source artifacts are clear, negative cases are covered and the exclusion scan is clear.',
            'outside': 'Case scoring and artifact matching supply the input facts. This gate grants no proof authority.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'flag_declared_tactic_selection_mismatch',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'declaration_present': 'bool', 'selection_differs': 'bool'},
            'claim': 'Reports a route selection integrity finding only when the input declares a selection and it disagrees with the computed tactic.',
            'outside': 'The computed selection comes from the tactic-selection core and diagnostics remain in Python.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_score_case',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'flag_post_execution_route_claim',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'post_stage': 'bool', 'explicit_post_execution': 'bool'},
            'claim': 'Reports a forbidden post-execution route when the supplied stage is post-execution or that declaration is explicit.',
            'outside': 'Stage normalization and integrity diagnostic text stay in Python.',
            'source': 'src/microcosm_core/organs/target_shape_tactic_routing_gate.py',
            'symbol': '_score_case',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'tool_server_pressure_inventory': [
        {
            'name': 'report_safe_close_candidate',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'count': 'u32', 'budget': 'u32'},
            'claim': 'An active-owner group with a configured budget is included in the public pressure report when its process count strictly exceeds that budget.',
            'outside': 'Grouping supplied process observations, resolving owners, and handling budgets outside the unsigned range stay in Python.',
            'source': 'src/microcosm_core/organs/tool_server_pressure_inventory.py',
            'symbol': '_active_owner_pressure_groups',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'admit_pressure_inventory_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'inventory_clear': 'bool', 'negative_coverage': 'bool', 'scan_clear': 'bool', 'sources_allowed': 'bool'},
            'claim': 'Selects PASS only when public pressure inventory metadata has no positive findings, covers required negative cases, clears exclusion, and satisfies the source-import requirement.',
            'outside': 'The counts and owner classifications come from input metadata, not a live process query.',
            'source': 'src/microcosm_core/organs/tool_server_pressure_inventory.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'reuse_pressure_inventory_digest',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'dependencies_present': 'bool'},
            'claim': 'Allows reuse only when the saved pressure report has a matching dependency digest and all required dependencies exist.',
            'outside': 'The saved report is parsed and the dependency filesystem is observed before this gate.',
            'source': 'src/microcosm_core/organs/tool_server_pressure_inventory.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
    'undeclared_library_prior_symbol_classifier': [
        {
            'name': 'escalate_undeclared_prior',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'allowed': 'bool', 'cited': 'bool'},
            'claim': 'An observed known library symbol remains a residual undeclared prior when it is neither allowed nor already accounted for by a cited disallowed premise ID.',
            'outside': 'Resolving premise IDs and extracting known symbols remain outside the check.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_classify_row',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_symbol_classifier_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'negative_coverage': 'bool', 'scan_clear': 'bool', 'projection_valid': 'bool', 'index_valid': 'bool', 'policy_valid': 'bool', 'observations_valid': 'bool', 'source_modules_valid': 'bool'},
            'claim': 'Selects PASS only for a complete public symbol report with valid projection, premise index, classifier policy, observations, source provenance and a clear exclusion scan.',
            'outside': 'Observed Lean diagnostics, premise-index construction, and module-file verification supply the facts.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'check_symbol_classifier_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'status_passes': 'bool', 'bundle_mode': 'bool'},
            'claim': 'Permits consideration of a cached report only when schema, organ, mode, and passing status identify the expected exported bundle.',
            'outside': 'Command binding and dependency freshness are checked by subsequent stages.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_fresh_symbol_classifier_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'reuse_symbol_classifier_digest',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'dependencies_present': 'bool'},
            'claim': 'Allows reuse of the parsed bundle report only when the current dependency digest matches the saved digest and no required dependency is missing.',
            'outside': 'Digest formation, file presence observations, and the preceding receipt read and shape checks remain Python.',
            'source': 'src/microcosm_core/organs/undeclared_library_prior_symbol_classifier.py',
            'symbol': '_fresh_symbol_classifier_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'verifier_lab_execution_spine': [
        {
            'name': 'accept_evolve_rerun',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'allowed': 'bool', 'arbitrary': 'bool', 'source': 'bool'},
            'claim': 'The public Evolve receipt reports a scope violation when the artifact is outside the permitted set, arbitrary code mutation is requested, or source mutation is authorized.',
            'outside': 'The artifact whitelist, declared flags, and rerun evidence are supplied separately.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_run_evolve',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_execution_spine_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'qualified_environment': 'bool', 'negative_coverage': 'bool', 'transition_count_met': 'bool', 'accepted_count_met': 'bool', 'residual_present': 'bool', 'cp2_effect_present': 'bool', 'evolve_rows_present': 'bool', 'accepted_evolution_present': 'bool', 'proof_bodies_excluded': 'bool'},
            'claim': 'Selects PASS only with qualified environment evidence, covered negative cases, four total transitions including two accepted and a residual, a CP2 downstream effect, evolution with an accepted mutation, and no exported proof body.',
            'outside': 'Lean transitions, downstream effects, and mutation receipts are computed by the existing engines.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'check_execution_spine_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'expected_mode': 'bool', 'command_matches': 'bool'},
            'claim': 'Accepts only a current parsed execution-spine receipt with the expected exported schema, organ, input mode and invocation.',
            'outside': 'Filesystem freshness is checked before this gate, and the cached result may retain a blocked status.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_fresh_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'qualify_execution_spine_environment',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clear': 'bool', 'bundle_sources_valid': 'bool', 'lean_available': 'bool', 'lake_available': 'bool', 'lake_build_passed': 'bool'},
            'claim': 'Qualifies the environment evidence for the execution-spine receipt only if both proof tools are available, Lake built successfully, source-import policy permits it and the scan is clear.',
            'outside': 'Tool detection, command execution, source verification and scanning produce these values.',
            'source': 'src/microcosm_core/organs/verifier_lab_execution_spine.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'verifier_lab_kernel': [
        {
            'name': 'flag_provider_proof_authority',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'negative': 'bool', 'forbidden': 'bool'},
            'claim': 'The kernel emits a typed CP2 candidate row when it is processing positive input and the candidate contains no forbidden fields.',
            'outside': 'Detection of embedded fields, classification of the action, and the required disconfirmation test are separate checks.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_validate_cp2_candidates',
            'proof_source': 'formal/rattle/behavior/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_executed_verifier_components',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'components_executed': 'bool', 'all_components_pass': 'bool'},
            'claim': 'Accepts an executed verifier stack only if it contains component results and each component passed.',
            'outside': 'Runner selection, invocation, receipt rewriting and normalization are inputs to this gate.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_run_component_stack',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'accept_exported_verifier_components',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_components': 'bool', 'all_component_refs_present': 'bool'},
            'claim': 'Accepts the exported verifier stack metadata only if it describes exactly the supported component set and every component has receipt references.',
            'outside': 'This gate assesses only the reference map exposed by the standalone export.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_standalone_exported_component_stack',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_verifier_kernel_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'scan_clear': 'bool', 'bundle_sources_valid': 'bool', 'components_pass': 'bool', 'packet_passes': 'bool', 'route_passes': 'bool'},
            'claim': "Selects PASS only when the public verifier kernel's component stack, packet and route pass, the scan is clear, and an exported bundle meets its import requirement.",
            'outside': 'The component runners and validators calculate the individual statuses; standalone exported evidence is interpreted by Python.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'admit_verifier_kernel_route',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'route_matches': 'bool', 'components_present': 'bool', 'patterns_present': 'bool', 'digest_declared': 'bool', 'substrate_refs_present': 'bool'},
            'claim': 'Accepts a submitted verifier-kernel route only with the expected ID, all declared components and expected patterns, a declared source digest and substrate references.',
            'outside': 'The absent-route exception and decoding stay in Python. The prefix test does not authenticate the source.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_validate_proof_lab_route',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'check_verifier_kernel_bundle_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'status_passes': 'bool', 'command_matches': 'bool', 'expected_mode': 'bool'},
            'claim': 'Allows the saved verifier kernel bundle result to advance to companion evidence checks only for the expected schema, passing status, invocation and mode.',
            'outside': 'Companion-file or source-body validation and dependency freshness remain separate stages.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_fresh_kernel_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
        {
            'name': 'check_verifier_kernel_fixture_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'status_passes': 'bool', 'command_matches': 'bool', 'expected_mode': 'bool'},
            'claim': 'Allows the saved verifier kernel fixture result to advance to companion evidence checks only for the expected schema, passing status, invocation and mode.',
            'outside': 'Companion-file or source-body validation and dependency freshness remain separate stages.',
            'source': 'src/microcosm_core/organs/verifier_lab_kernel.py',
            'symbol': '_fresh_fixture_receipts',
            'proof_source': 'formal/rattle/outcomes/formal_math_and_proof.rt',
        },
    ],
    'voice_to_doctrine_self_improvement_loop': [
        {
            'name': 'flag_null_pass_without_stewardship',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'shape': 'bool', 'ownership': 'bool', 'refs': 'bool', 'outcome': 'bool', 'promotion': 'bool'},
            'claim': 'A lesson is treated as backed when its required fields are present and body-safe, its owner and status are recognized, its references resolve, its outcome evidence meets the rules, and any requested global promotion has owner validation.',
            'outside': 'The receipt validator computes the five groups of evidence and resolves the references before this decision.',
            'source': 'src/microcosm_core/organs/voice_to_doctrine_self_improvement_loop.py',
            'symbol': 'validate_lessons',
            'proof_source': 'formal/rattle/behavior/architecture_and_navigation.rt',
        },
        {
            'name': 'admit_doctrine_lesson_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'blocking_findings_absent': 'bool', 'negative_coverage': 'bool', 'scan_clear': 'bool', 'source_modules_allowed': 'bool'},
            'claim': 'Selects PASS only when the lesson review has no blocking findings, the expected negative cases are complete, the exclusion scan passes and source modules meet the selected mode.',
            'outside': 'Reference resolution and lesson-status checks produce the public findings used here.',
            'source': 'src/microcosm_core/organs/voice_to_doctrine_self_improvement_loop.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
        {
            'name': 'allow_doctrine_lesson_source_mode',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'verified_imports': 'bool', 'imports_absent': 'bool', 'manifest_optional': 'bool'},
            'claim': 'Permits source-module evidence for the lesson report when imports verify or when imports are absent in a mode that makes their manifest optional.',
            'outside': 'File resolution and source-module verification determine the import status.',
            'source': 'src/microcosm_core/organs/voice_to_doctrine_self_improvement_loop.py',
            'symbol': 'run',
            'proof_source': 'formal/rattle/outcomes/architecture_and_navigation.rt',
        },
    ],
    'world_model_projection_drift_control_room': [
        {
            'name': 'accept_fact_authority_guard',
            'role': 'runtime',
            'group': 'decisions',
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
            'group': 'behavior',
            'inputs': {'required': 'bool', 'restricted': 'bool'},
            'claim': 'A drift authority-ceiling dictionary passes the policy check when it explicitly requires a public runtime receipt and every other authority flag is explicitly false.',
            'outside': 'Python verifies dictionary shape and checks each supplied flag for exact Boolean values.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_required_policy_ok',
            'proof_source': 'formal/rattle/behavior/import_projection_and_drift.rt',
        },
        {
            'name': 'admit_projection_drift_report',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'rows_present': 'bool', 'positive_clear': 'bool', 'body_free_rows': 'bool', 'negative_coverage': 'bool', 'no_receipt_bodies': 'bool', 'no_source_authority': 'bool', 'no_live_repair': 'bool', 'no_source_mutation': 'bool', 'no_automatic_promotion': 'bool', 'clean_qualified_evidence': 'bool'},
            'claim': 'Selects PASS only for nonempty drift rows with valid content, complete negative coverage, narrowly scoped authority and qualified source evidence.',
            'outside': 'Evidence acquisition by replay, byte scans and all repair or mutation operations are outside this gate.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'check_projection_drift_cache_identity',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'expected_schema': 'bool', 'expected_organ': 'bool', 'status_passes': 'bool', 'bundle_mode': 'bool'},
            'claim': 'Permits consideration of a cached report only when schema, organ, mode, and passing status identify the expected exported bundle.',
            'outside': 'Command binding and dependency freshness are checked by subsequent stages.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_fresh_drift_control_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'pass_projection_drift_scan_gate',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'policy_and_evidence_clear': 'bool', 'scan_clear': 'bool'},
            'claim': 'Selects PASS for a projection drift report only when the independently computed admission policy and exclusion scan pass.',
            'outside': 'Checks content observations from a completed scan rather than operating on the underlying files.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'qualify_projection_drift_evidence',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'witness_passes': 'bool', 'recompute_passes': 'bool', 'snapshot_passes': 'bool', 'source_refs_pass': 'bool', 'source_diff_passes': 'bool', 'source_modules_allowed': 'bool', 'geometry_allowed': 'bool'},
            'claim': 'Qualifies projection drift evidence only if the witness, recomputation, supplied snapshot, reference evidence and source diff pass, and optional imports and geometry reports are accepted or absent.',
            'outside': 'The underlying calculations and reference, source and view-quality evidence are inputs.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_build_result',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
        {
            'name': 'reuse_projection_drift_digest',
            'role': 'runtime',
            'group': 'outcomes',
            'inputs': {'digest_matches': 'bool', 'dependencies_present': 'bool'},
            'claim': 'Allows reuse of the parsed bundle report only when the current dependency digest matches the saved digest and no required dependency is missing.',
            'outside': 'Digest formation, file presence observations, and the preceding receipt read and shape checks remain Python.',
            'source': 'src/microcosm_core/organs/world_model_projection_drift_control_room.py',
            'symbol': '_fresh_drift_control_bundle_receipt',
            'proof_source': 'formal/rattle/outcomes/import_projection_and_drift.rt',
        },
    ],
}
