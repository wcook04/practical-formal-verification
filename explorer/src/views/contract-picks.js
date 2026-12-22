// Five contracts to open first, the first of them large at the top of the page, each with the picture of its rule and plain
// words on the two sides of it. The picture is worked out from the contract's
// own text (thumbs.js). The words on its sides are written here, so
// tests/lists.test.mjs checks them: each names a stretch of an axis and the
// inputs it stands for.

import { h } from '../dom.js';
import { thumbFor } from '../thumbs.js';

const SIZE = 196;

// A side: its title, and stretches [from, to, words] in hundredths of the
// side, counted from the left or from the bottom.
export const PICKS = [
  {
    name: 'flag_unchecked_test_pass', question: 'Should this AI agent’s report be flagged?',
    rule: 'Yes, if it says a test passed but names a different test from the one expected, doesn’t say that anyone looked at the result, or the test isn’t in the project.',
    x: { title: 'Says the test passed', at: [[0, 50, 'no'], [50, 100, 'yes']] }, y: { title: 'Names the expected test', at: [[0, 50, 'no'], [50, 100, 'yes']] },
  },
  {
    name: 'governance_group_blocks_from_dependencies', question: 'Must this group of tasks stop because groups it waits for have failed?',
    rule: 'If its job is to combine or judge their results, only when all of them have. Otherwise, as soon as one has.',
    x: { title: 'Groups it waits for that have failed', at: [[0, 50, 'waits for none'], [50, 75, 'not all'], [75, 100, 'all']] }, y: { title: 'This group', at: [[0, 50, 'any other'], [50, 100, 'combines results']] },
    see: 'Light: it must stop.',
  },
  {
    name: 'bridge_heartbeat_fresh', question: 'Is this sign of life recent enough?',
    rule: 'The other program must report that it is alive, in a message at most 60 seconds old.',
    x: { title: 'What the message says, and its age', at: [[0, 50, 'not alive'], [50, 78, 'up to 60 s'], [78, 100, 'older']] }, y: { title: 'Age', at: [[0, 50, 'not given'], [50, 100, 'given']] },
    see: 'Light: recent enough.',
  },
  {
    name: 'body_public_reveal_walkthrough_walkthrough_budget_minutes_valid', question: 'Is this a time limit the walkthrough accepts?',
    rule: 'A whole or decimal number above 0 and at most 10. The text "5" is refused, and so is the value True.',
    x: { title: 'Type of the value', at: [] }, y: { title: 'Minutes, 0 at the bottom', at: [] },
    see: 'Light: accepted. The two bands are whole and decimal numbers.',
  },
  {
    name: 'write_transition', question: 'What happens next while a result is being saved?',
    rule: 'The new file replaces the old one only after it has been written and closed without an error.',
    x: { title: 'The step just taken', at: [[0, 50, 'it failed'], [50, 100, 'it succeeded']] }, y: { title: 'Notify others', at: [[0, 50, 'no'], [50, 100, 'yes']] },
    see: 'Height of the light part: the number of the next step.',
  },
];
export const PICK_NAMES = PICKS.map((p) => p.name);

const side = (name, { title, at }) => [
  at.map(([a, b, words]) => h('span', { class: `sided__tick sided__tick--${name}`, style: name === 'x' ? `left:${a}%;width:${b - a}%` : `bottom:${a}%;height:${b - a}%` }, h('span', {}, words))),
  h('span', { class: `sided__title sided__title--${name}` }, title),
];

/**
 * The first of them large, with its question, its rule and what light and dark
 * mean. `detail(words)` holds the rest: how the square is laid out and where
 * the picture comes from.
 */
export function specimen({ all, hrefOf, detail }) {
  const p = PICKS[0], c = all.find((x) => x.name === p.name);
  if (!c) return null;
  return h('div', { class: `spec kind--${c.kind}`, 'data-of': c.name },
    h('a', { class: 'spec__go', href: hrefOf(c), 'data-route': '' },
      h('span', { class: 'sided', style: `--size:${SIZE}px`, 'aria-hidden': 'true' }, h('span', { class: 'sided__plane' }, thumbFor(p.name, { size: SIZE, label: false }), side('x', p.x), side('y', p.y))),
      h('span', { class: 'spec__words' }, h('span', { class: 'ctl-kicker' }, 'One of them'), h('span', { class: 'spec__asks' }, p.question),
        h('span', { class: 'spec__rule' }, p.rule),
        h('span', { class: 'spec__see' }, 'Light: the report is flagged. Dark: it isn’t. Each dot is a worked example.'))),
    detail([
      h('p', {}, 'The square has a place for each of the 16 combinations of the four inputs. In each half, the right side is for a test that is in the project, and the top is for a report that says the result was looked at.'),
      h('p', {}, 'The worked examples are stored with each contract. The pictures are worked out on this page from the contract’s text; the proof is Rattle’s, and it covers every input at once.'),
    ]));
}

/** The others, for the contracts in `all`. Null when none of them is there. */
export function contractPicks({ all, hrefOf }) {
  const by = new Map(all.map((c) => [c.name, c]));
  const shown = PICKS.slice(1).map((p) => ({ ...p, c: by.get(p.name) })).filter((p) => p.c);
  if (!shown.length) return null;
  return h('section', { class: 'picks', 'aria-labelledby': 'h-picks' },
    h('h2', { class: 'pg-h', id: 'h-picks' }, `${{ 4: 'Four', 3: 'Three' }[shown.length] || 'Some'} to open first`),
    h('ul', { class: 'picks__list' }, shown.map((p) => h('li', { class: `pick kind--${p.c.kind}` },
      h('a', { class: 'pick__go', href: hrefOf(p.c), 'data-route': '' },
        h('span', { class: 'sided', style: `--size:${SIZE}px`, 'aria-hidden': 'true' }, h('span', { class: 'sided__plane' }, thumbFor(p.name, { size: SIZE, label: false }), side('x', p.x), side('y', p.y))),
        h('span', { class: 'pick__words' },
          h('span', { class: 'pick__question' }, p.c.question || p.question),
          h('span', { class: 'pick__rule' }, p.rule),
          h('span', { class: 'pick__see' }, p.see)))))));
}
