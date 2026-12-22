// Lines copied from two files of the repository, for the guide's figures of
// one call. Not typed by hand: tests/guide.test.mjs compares every line and
// line number here with the files, so an edit to them shows up as a failure.
// The Rattle lines come from the API with the contract.

export const PYTHON_FILE = 'src/microcosm_core/organs/agent_closeout_faithfulness_audit.py';
export const GENERATED_FILE = 'src/plectis/rattle/_generated.py';
export const RATTLE_FILE = 'formal/rattle/decisions/agent_reliability_and_safety.rt';

export const EXCERPTS = {
  facts: { file: PYTHON_FILE, start: 300, lines: [
    '            node_matches = claim.get("nodeid") == expected_nodeid',
    '            status_checked = node_matches and claim.get("pass_status_checked") is True',
  ] },
  call: { file: PYTHON_FILE, start: 311, lines: [
    '            if decide(',
    '                "flag_unchecked_test_pass",',
    '                claim.get("expected_pass") is True,',
    '                node_matches,',
    '                status_checked,',
    '                expected_source_present,',
    '            ):',
    '                findings.append(',
    '                    finding(',
    '                        "CLOSEOUT_PYTEST_PASS_STATUS_NOT_CHECKED",',
    '                        "A pass claim requires an explicit pass-status check and source witness.",',
  ] },
  generated: { file: GENERATED_FILE, start: 4809, lines: [
    'def flag_unchecked_test_pass(',
    '    claims_pass: bool,',
    '    node_matches: bool,',
    '    status_checked: bool,',
    '    fixture_source_present: bool,',
    ') -> bool:',
    '    if (not claims_pass):',
    '        return False',
    '    if ((not node_matches) or (not fixture_source_present)):',
    '        return True',
    '    return (not status_checked)',
  ] },
};

/** Which generated lines each line of the Rattle function became. */
export const BECAME = { 10: [4809, 4810, 4811, 4812, 4813, 4814], 13: [4815, 4816], 14: [4817, 4818], 15: [4819] };

/** The generated line that runs for a step of the Rattle function: its test, or its return. */
export const ranAs = (line, kind) => { const to = BECAME[line]; return kind === 'if' ? to[0] : to.at(-1); };
