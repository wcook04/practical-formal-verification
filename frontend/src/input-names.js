// What a contract's inputs stand for, in the words a picture's axes and a
// table of inputs use beside the inputs' own names. One place, read by the
// map, the walk, the contract's page and /break.
//
//   INPUT_NAMES[contract]?.[input]   words, or undefined where none are written

export const INPUT_NAMES = {
  forecast_split_finding_code: { cutoff: 'last day whose news the forecast could use', start: 'day the event starts', end: 'day the event ends' },
  affinity_clock_distance: { a: 'first time, in minutes', b: 'second time, in minutes' },
  credits_retrieval_hit: { hits: 'results found', needed: 'results needed' },
  spatial_placeable_actor_growth: { desired: 'pieces asked for', occupied: 'cells already taken', capacity: 'cells on the board' },
  fits_walkthrough_interval: { start: 'in minutes', end: 'in minutes', budget: 'minutes allowed' },
  authority_trace_omitted_chars: { length: 'characters in the text', width: 'characters that fit' },
  governance_computed_negative_case_total: { total: 'the total so far', observed_cases: 'cases to add', computed: 'was the group worked out' },
  worker_utf8_report_prefix: { cut: 'the place to cut', next_byte: 'the byte after the cut', last_byte: 'the byte before the cut', previous_byte: 'the byte before that' },
  project_float_rank: { magnitude: 'the whole part of the number', negative: 'below zero', fractional: 'has a fraction', round_up: 'comparing upwards', equality_only: 'testing for equality' },
};
