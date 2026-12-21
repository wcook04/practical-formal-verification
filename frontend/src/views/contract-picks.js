// Five contracts to open first, the first of them large at the top of the page, each with the picture of its rule and plain
// words on the two sides of it. The picture is worked out from the contract's
// own text (thumbs.js). The words on its sides are written here, so
// tests/lists.test.mjs checks them: each names a stretch of an axis and the
// inputs it stands for.

import { contractGlyph, h } from '../dom.js';
import { kindOne } from '../rattle.js';
import { thumbFor } from '../thumbs.js';

const SIZE = 196;

// A side: its title, and stretches [from, to, words] in hundredths of the
// side, counted from the left or from the bottom.
export const PICKS = [
  {
    name: 'affinity_clock_distance', question: 'How far apart are two times on a clock?',
    rule: 'The shorter way round, never more than 12 hours. 23:59 and 00:01 are 2 minutes apart.',
    x: { title: 'One time, in minutes', at: [[0, 66.7, 'up to 1,439'], [66.7, 100, 'too large']] }, y: { title: 'The other time', at: [] },
    see: 'Lightest: 12 hours apart.',
  },
  {
    name: 'governance_group_blocks_from_dependencies', question: 'When is a group of tasks held up by the groups it waits for?',
    rule: 'If it combines their results, when every one of them is blocked. Otherwise, as soon as one is.',
    x: { title: 'Groups it waits for that are blocked', at: [[0, 50, 'waits for none'], [50, 75, 'not all'], [75, 100, 'all']] }, y: { title: 'This group', at: [[0, 50, 'any other'], [50, 100, 'combines results']] },
    see: 'Light: held up.',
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

/** The first of them large, beside its text: how a picture, a rule and a proof belong together. */
export function specimen({ all, hrefOf, code }) {
  const p = PICKS[0], c = all.find((x) => x.name === p.name);
  if (!c) return null;
  return h('a', { class: `spec kind--${c.kind}`, 'data-of': c.name, href: hrefOf(c), 'data-route': '' },
    h('span', { class: 'sided', style: '--size:132px', 'aria-hidden': 'true' }, h('span', { class: 'sided__plane' }, thumbFor(p.name, { size: 132, label: false }), side('x', p.x), side('y', p.y))),
    h('span', { class: 'spec__words' }, h('span', { class: 'spec__asks' }, c.question || p.question), code,
      h('span', { class: 'spec__proved' }, 'Proved in Rattle for every pair of u32 inputs. It has no precondition. ', p.see, ' Each dot is a worked example.')));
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
          h('span', { class: 'pick__see' }, p.see),
          h('span', { class: 'pick__kind' }, contractGlyph(p.c.kind), `${kindOne(p.c.kind)} in ${p.c.owner.type === 'shared' ? `shared code, ${p.c.ownerTitle}` : p.c.ownerTitle}`)))))),
    h('p', { class: 'picks__note' }, 'The ringed dots are worked examples stored with each contract. The pictures are worked out on this page from the contract’s text; the proof is Rattle’s, and it covers every input at once.'));
}
