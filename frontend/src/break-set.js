// The functions /break offers first, from the easiest to read to the
// hardest, and how each is drawn. Every one is a contract of this project
// with a change that passes all its worked examples and breaks its rule.
// tests/break.test.mjs checks each entry against the served contract text.
//
//   question   what the function answers, in plain words
//   says       one sentence: what it does, for whom
//   change     the change shown first: [line of the text, from, to, which one]
//   x, y       the two inputs drawn as sides, with their names in words (input-names.js)
//   held       the other inputs, where the picture is one slice
//   home       the part shown at rest: [x, y, width]
//   every      on how many of ALL inputs the change is wrong, with N = 2^32,
//              where the picture is a slice and the page cannot count further

import { INPUT_NAMES } from './input-names.js';

export const CHOSEN = [
  {
    name: 'forecast_split_finding_code',
    question: 'Are this forecast’s dates right?',
    says: 'This function takes three dates, each as a number: the cutoff, which is the last day whose news the forecaster could use, and the first and last day of an event. It returns 1 if the cutoff is not before the event starts, 2 if the event ends before it starts, 3 for both and 0 for neither. A missing date is 0, and is left out of the comparisons.',
    x: 'cutoff', y: 'end', words: INPUT_NAMES.forecast_split_finding_code, held: { start: 10 }, home: [0, 0, 16],
    change: [9, 'start', 'cutoff', 0],
    every: (N) => (N * (N - 1n) * (N - 2n)) / 6n,
  },
  {
    name: 'credits_retrieval_hit',
    question: 'Did the search find enough?',
    says: 'A proof needed some earlier results, and a search found some of them. This says whether the run counts as a hit.',
    x: 'hits', y: 'needed', words: INPUT_NAMES.credits_retrieval_hit, held: { proof_passed: true }, home: [0, 0, 12],
    change: [4, 'needed', 'hits', 0],
  },
  {
    name: 'spatial_placeable_actor_growth',
    question: 'How many new pieces may join the board?',
    says: 'A simulation asks for new pieces on a board. At most four may join at once, and never more than there are free cells.',
    x: 'desired', y: 'occupied', words: INPUT_NAMES.spatial_placeable_actor_growth, held: { capacity: 12 }, home: [0, 0, 16],
    change: [15, '4', '5', 0],
    every: (N) => ((N - 5n) * (N - 4n)) / 2n,
  },
  {
    name: 'fits_walkthrough_interval',
    question: 'Does this stretch of time fit?',
    says: 'A walkthrough gives each part a start and an end, in whole minutes. This says whether a part ends after it starts and inside the time allowed.',
    x: 'start', y: 'end', words: INPUT_NAMES.fits_walkthrough_interval, held: { budget: 1 }, home: [0, 0, 7],
    change: [4, 'end', 'budget', 0],
    every: (N) => ((N - 1n) * N * (N + 1n)) / 6n,
  },
  {
    name: 'authority_trace_omitted_chars',
    question: 'How many characters must be cut?',
    says: 'A long text must fit a given width, with 48 characters kept free for a pointer to the rest. This returns how many characters to cut.',
    x: 'length', y: 'width', words: INPUT_NAMES.authority_trace_omitted_chars, home: [0, 0, 240],
    change: [8, 'width', 'length', 0],
  },
  {
    name: 'worker_utf8_report_prefix',
    question: 'Where can this text be cut without splitting a letter?',
    says: 'A letter can take up to four bytes in UTF-8. Given a place to cut and the bytes round it, this moves the cut back to the start of a letter.',
    x: 'next_byte', y: 'last_byte', words: INPUT_NAMES.worker_utf8_report_prefix, held: { cut: 6, previous_byte: 159 }, home: [0, 0, 256],
    change: [10, '>', '>=', 0],
    every: (N) => 64n * (N - 2n) * N,
  },
  {
    name: 'project_float_rank',
    question: 'Where does a decimal number stand among the whole ones?',
    says: 'It gives a decimal number its place in line among the whole numbers, so that later comparisons need only whole numbers.',
    x: 'magnitude', words: INPUT_NAMES.project_float_rank, home: [0, 0, 24],
    change: [15, '>=', '>', 0],
  },
  {
    name: 'affinity_clock_distance',
    question: 'How far apart are two times of day?',
    says: 'It takes two times of day, in minutes after midnight, and returns the shorter way round the clock between them.',
    x: 'a', y: 'b', words: INPUT_NAMES.affinity_clock_distance, home: [0, 0, 2160],
    change: [12, '>=', '>', 0],
  },
];

export const wishFor = (name) => CHOSEN.find((c) => c.name === name) ?? null;

/** The change an entry names, among the contract's one-symbol changes. */
export function changeOf(entry, changes) {
  const [line, from, to, nth] = entry.change;
  return changes.filter((m) => m.line === line && m.from === from && m.to === to)[nth] ?? null;
}
