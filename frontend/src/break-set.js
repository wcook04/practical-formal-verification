// The functions /break offers first, from the easiest to read to the
// hardest, and how each is drawn. Every one is a contract of this project
// with a change that passes all its worked examples and breaks its rule.
// tests/break.test.mjs checks each entry against the served contract text.
//
//   question   what the function answers, in plain words
//   says       one sentence: what it does, for whom
//   change     the change shown first: [line of the text, from, to, which one]
//   x, y       the two inputs drawn as sides, with their names in words
//   held       the other inputs, where the picture is one slice
//   home       the part shown at rest: [x, y, width]
//   every      on how many of ALL inputs the change is wrong, with N = 2^32,
//              where the picture is a slice and the page cannot count further

export const CHOSEN = [
  {
    name: 'affinity_clock_distance',
    question: 'How far apart are two times of day?',
    says: 'It takes two times of day, in minutes after midnight, and returns the shorter way round the clock between them.',
    x: 'a', y: 'b', words: { a: 'first time, in minutes', b: 'second time, in minutes' }, home: [0, 0, 2160],
    change: [12, '>=', '>', 0],
  },
  {
    name: 'credits_retrieval_hit',
    question: 'Did the search find enough?',
    says: 'A proof needed some earlier results, and a search found some of them. This says whether the run counts as a hit.',
    x: 'hits', y: 'needed', words: { hits: 'results found', needed: 'results needed' }, held: { proof_passed: true }, home: [0, 0, 12],
    change: [4, 'needed', 'hits', 0],
  },
  {
    name: 'spatial_placeable_actor_growth',
    question: 'How many new pieces may join the board?',
    says: 'A simulation asks for new pieces on a board. At most four may join at once, and never more than there are free cells.',
    x: 'desired', y: 'occupied', words: { desired: 'pieces asked for', occupied: 'cells already taken', capacity: 'cells on the board' }, held: { capacity: 12 }, home: [0, 0, 16],
    change: [15, '4', '5', 0],
    every: (N) => ((N - 5n) * (N - 4n)) / 2n,
  },
  {
    name: 'fits_walkthrough_interval',
    question: 'Does this stretch of time fit?',
    says: 'A walkthrough gives each part a start and an end, in whole minutes. This says whether a part ends after it starts and inside the time allowed.',
    x: 'start', y: 'end', words: { start: 'start, in minutes', end: 'end, in minutes', budget: 'minutes allowed' }, held: { budget: 1 }, home: [0, 0, 7],
    change: [4, 'end', 'budget', 0],
    every: (N) => ((N - 1n) * N * (N + 1n)) / 6n,
  },
  {
    name: 'authority_trace_omitted_chars',
    question: 'How many characters must be cut?',
    says: 'A long text must fit a given width, with 48 characters kept free for a pointer to the rest. This returns how many characters to cut.',
    x: 'length', y: 'width', words: { length: 'characters in the text', width: 'characters that fit' }, home: [0, 0, 240],
    change: [8, 'width', 'length', 0],
  },
  {
    name: 'governance_computed_negative_case_total',
    question: 'What is the new total?',
    says: 'It adds a group of cases to a running total, and stops at the largest number it can hold instead of running over.',
    x: 'total', y: 'observed_cases', words: { total: 'the total so far', observed_cases: 'cases to add', computed: 'was the group worked out' }, held: { computed: true }, home: [0, 0, 8],
    change: [9, 'observed_cases', 'total', 0],
  },
  {
    name: 'worker_utf8_report_prefix',
    question: 'Where can this text be cut without splitting a letter?',
    says: 'A letter can take up to four bytes in UTF-8. Given a place to cut and the bytes round it, this moves the cut back to the start of a letter.',
    x: 'next_byte', y: 'last_byte', words: { cut: 'the place to cut', next_byte: 'the byte after the cut', last_byte: 'the byte before the cut', previous_byte: 'the byte before that' }, held: { cut: 6, previous_byte: 159 }, home: [0, 0, 256],
    change: [10, '>', '>=', 0],
    every: (N) => 64n * (N - 2n) * N,
  },
  {
    name: 'project_float_rank',
    question: 'Where does a decimal number stand among the whole ones?',
    says: 'It gives a decimal number its place in line among the whole numbers, so that later comparisons need only whole numbers.',
    x: 'magnitude', words: { magnitude: 'the whole part of the number', negative: 'below zero', fractional: 'has a fraction', round_up: 'comparing upwards', equality_only: 'testing for equality' }, home: [0, 0, 24],
    change: [15, '>=', '>', 0],
  },
];

export const wishFor = (name) => CHOSEN.find((c) => c.name === name) ?? null;

/** The change an entry names, among the contract's one-symbol changes. */
export function changeOf(entry, changes) {
  const [line, from, to, nth] = entry.change;
  return changes.filter((m) => m.line === line && m.from === from && m.to === to)[nth] ?? null;
}
