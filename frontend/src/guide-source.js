// Lines copied from three files of the repository, for the guide's figure of
// one call. Not typed by hand: tests/guide.test.mjs compares every line and
// line number here with the files, so an edit to them shows up as a failure.
// The Rattle lines come from the API with the contract.

export const PYTHON_FILE = 'src/microcosm_core/organs/batch11_saturation_engines_capsule.py';
export const GENERATED_FILE = 'src/plectis/rattle/_generated.py';

export const EXCERPTS = {
  caller: { file: PYTHON_FILE, start: 453, lines: [
    '    et_minutes = _et_clock_minutes(timestamp)',
    '    close_distance = _circular_distance_minutes(et_minutes, 16 * 60)',
  ] },
  used: { file: PYTHON_FILE, start: 470, lines: [
    '    score += _bounded_window_score(close_distance, 120, 58) * close_bias',
  ] },
  head: { file: PYTHON_FILE, start: 391, lines: [
    'def _circular_distance_minutes(a: int, b: int) -> int:',
  ] },
  body: { file: PYTHON_FILE, start: 398, lines: [
    '    if is_u32(a) and is_u32(b) and a < 1440 and b < 1440:',
    '        return decide("affinity_clock_distance", a, b)',
    '    diff = abs(a - b)',
    '    return min(diff, 1440 - diff)',
  ] },
  generated: { file: GENERATED_FILE, start: 1087, lines: [
    'def affinity_clock_distance(a: int, b: int) -> int:',
    '    if ((a >= 1440) or (b >= 1440)):',
    '        return 0',
    '    if (a <= b):',
    '        if (_checked_u32(b - a) <= 720):',
    '            return _checked_u32(b - a)',
    '        return _checked_u32(1440 - _checked_u32(b - a))',
    '    if (_checked_u32(a - b) <= 720):',
    '        return _checked_u32(a - b)',
    '    return _checked_u32(1440 - _checked_u32(a - b))',
  ] },
};

/** Which generated lines each line of the Rattle function became. */
export const BECAME = {
  45: [1087], 56: [1088, 1089], 57: [1090], 58: [1091, 1092], 59: [1093], 61: [1094, 1095], 62: [1096],
};

/** The generated line that runs for a step of the Rattle function: its test, or its return. */
export const ranAs = (line, kind) => { const to = BECAME[line]; return kind === 'if' ? to[0] : to.at(-1); };
