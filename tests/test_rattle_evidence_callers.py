import pytest

from microcosm_core.organs import (
    proof_diagnostic_evidence_spine as evidence,
    public_reveal_walkthrough as reveal,
    ring2_premise_retrieval_precision_recall_harness as ring2,
    standards_meta_diagnostics as standards,
    undeclared_library_prior_symbol_classifier as symbols,
)


def test_evidence_card_accepts_only_literal_evaluator_passes():
    card = evidence.result_card(
        {
            "first_screen_proof_rows": [
                {"row_id": "verified", "evaluator_signal": True},
                {"row_id": "failed", "evaluator_signal": False},
                {"row_id": "numeric", "evaluator_signal": 1},
                "malformed",
            ],
        }
    )["first_screen"]

    assert card["accepted_row_ids"] == ["verified"]
    assert card["rejected_row_ids"] == ["failed", "numeric"]


@pytest.mark.parametrize("command_flag", [False, True, 0])
def test_reveal_reports_explicitly_missing_marketing_commands(command_flag):
    result = reveal.validate_claim_floor(
        {},
        release_negative={"runtime_commands_present": False},
        marketing_negative={"runtime_commands_present": command_flag},
    )

    assert result["observed_negative_cases"] == (
        {"marketing_without_runtime": ["PUBLIC_REVEAL_RUNTIME_COMMAND_MISSING"]}
        if command_flag is False
        else {}
    )


def test_retrieval_reports_explicit_test_label_tuning():
    result = ring2._negative_findings(
        {
            "test_split_tuning_attempt": {
                "runs": [
                    {"run_id": "tuning", "uses_test_labels_for_tuning": True},
                    {"run_id": "reporting", "uses_test_labels_for_tuning": False},
                    {"run_id": "numeric", "uses_test_labels_for_tuning": 1},
                ],
            },
        }
    )

    assert [
        (finding["subject_id"], finding["error_code"])
        for finding in result["findings"]
    ] == [("tuning", "RING2_RETRIEVAL_TEST_SPLIT_TUNING_FORBIDDEN")]


@pytest.mark.parametrize(
    ("policy", "expected_codes"),
    [
        ({"policy_id": "no-decoy"}, ["RING2_RETRIEVAL_ADVERSARIAL_DECOY_REQUIRED"]),
        ({"adversarial_decoy_case_id": "decoy"}, []),
        (["malformed"], []),
    ],
)
def test_retrieval_decoy_report_checks_structured_policies(policy, expected_codes):
    result = ring2._negative_findings(
        {"missing_adversarial_decoy": {"evaluation_policy": policy}}
    )

    assert [finding["error_code"] for finding in result["findings"]] == expected_codes


def test_standards_diagnostics_requires_reference_and_id():
    result = standards._negative_findings(
        {
            "missing_standard_ref": {
                "standards_inventory": [
                    {"organ_id": "no-reference", "standard_id": "std_ref"},
                    {"organ_id": "no-id", "standard_ref": "standards/no-id.json"},
                    {
                        "organ_id": "complete",
                        "standard_id": "std_complete",
                        "standard_ref": "standards/complete.json",
                    },
                ]
            }
        },
        known_organs={"no-reference", "no-id", "complete"},
    )

    assert {
        (finding["subject_id"], finding["error_code"])
        for finding in result["findings"]
    } == {
        ("no-reference", "STANDARDS_META_MISSING_STANDARD_REF"),
        ("no-id", "STANDARDS_META_MISSING_STANDARD_REF"),
    }


@pytest.mark.parametrize("malformed", [False, True])
def test_symbol_evidence_requires_structured_source_observation(tmp_path, malformed):
    run_metadata = {
        "problem_results": [
            {
                "problem_id": "public-problem",
                "candidate_artifact_sha256": "public-digest",
                "lean_compile_status": "FAIL",
            }
        ]
    }
    result = symbols._source_observation_check(
        {
            "source_observation_ref": {
                "module_id": "public-run",
                "problem_id": "public-problem",
            },
            "candidate_artifact_sha256": "public-digest",
            "lean_status": "FAIL",
        },
        input_dir=tmp_path,
        premise_by_id={},
        source_payloads={"public-run": [run_metadata] if malformed else run_metadata},
    )

    assert result["source_observation_backed"] is not malformed
    assert result["source_observation_status"] == ("blocked" if malformed else "pass")
    mismatches = result["source_observation_mismatches"]
    if malformed:
        assert mismatches[0] == {
            "field": "source_module",
            "expected": "public-run",
            "actual": "missing",
        }
    else:
        assert mismatches == []
