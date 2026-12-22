// The key under the drawing, two lines to an entry: how many there are and,
// in a few plain words, what each is. Pressing an entry lights every one of
// its kind. The drawing's own tools are made here too and stand in the head.

import { h, put, svg } from '../../dom.js';
import { plaitSign } from '../../map/cloth-sign.js';
import { kindPlain } from '../../rattle.js';
import { nf } from '../readout.js';

const icon = (d) => svg('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const ICONS = {
  out: 'M3.5 8h9', in: 'M3.5 8h9M8 3.5v9', 
  full: 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10', leave: 'M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5',
  };

// Each gloss is the served description of the kind in a few words.
const ENTRIES = {
  decisions: ['decisions', 'a yes-or-no choice'], predicates: ['predicates', 'a true-or-false test'], outcomes: ['outcomes', 'does a step pass?'],
  values: ['values', 'a number from a formula'], shared: ['in shared code', 'counted separately'], dafny: ['larger computations', 'proved in Dafny'],
};
const SHORT = { decisions: 'decisions', predicates: 'predicates', outcomes: 'outcomes', values: 'values', shared: 'shared', dafny: 'in Dafny' };
const SHORT_ONE = { decisions: 'decision', predicates: 'predicate', outcomes: 'outcome', values: 'value' };

const ONE = { decisions: 'decision', predicates: 'predicate', outcomes: 'outcome', values: 'value', dafny: 'larger computation' };
const nameFor = (id, n) => (n === 1 && ONE[id]) || ENTRIES[id][0];

export function makeStrip({ onKind, onHint, onZoom, onWhole, onFull, onView }) {
  const lead = h('p', { class: 'mkey__lead', role: 'status' });
  // The marks are the drawing's own: a thread of the kind's colour, the plait
  // that carries the shared code, and the ring of a computation in Dafny.
  const ring = () => svg('svg', { class: 'mkind__ring', viewBox: '0 0 18 18', width: 18, height: 18, 'aria-hidden': 'true' }, svg('circle', { cx: 9, cy: 9, r: 6.9, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), svg('circle', { cx: 9, cy: 9, r: 2.3, fill: 'currentColor' }));
  const sign = (id) => (id === 'dafny' ? ring() : id === 'shared' ? plaitSign({ width: 34, height: 14 }) : h('i', { class: 'mkind__sign', 'aria-hidden': 'true' }));
  const buttons = new Map(Object.entries(ENTRIES).map(([id, [name, gloss]]) => [id, h('button', {
    type: 'button', class: `mkind kind--${id}`, 'aria-pressed': 'false', 'data-kind': id,
    onclick: () => { onHint(null); onKind(id); },
    onpointerenter: (e) => { if (e.pointerType !== 'touch') onHint(id, buttons.get(id)); }, onpointerleave: () => onHint(null),
    onfocus: (e) => { if (e.target.matches(':focus-visible')) onHint(id, buttons.get(id)); }, onblur: () => onHint(null),
  }, sign(id), h('span', { class: 'mkind__words' }, h('span', { class: 'mkind__name' }, h('b', { class: 'figures', 'data-n': '' }), ' ', h('span', { class: 'mkind__long' }, name), h('span', { class: 'mkind__short', 'aria-hidden': 'true' }, SHORT[id])), h('span', { class: 'mkind__gloss' }, gloss)))]));
  const tool = (name, label, run, attrs = {}) => h('button', { type: 'button', class: 'mtool', 'aria-label': label, title: label, onclick: run, ...attrs }, icon(ICONS[name]));
  const whole = h('button', { type: 'button', class: 'mtool mtool--word', 'data-tool': 'whole', disabled: true, onclick: onWhole }, h('span', {}, 'Whole map'));
  const full = tool('full', 'Full screen', onFull, { 'data-tool': 'full', 'aria-pressed': 'false' });
  const views = [['about', 'About this map']].map(([id, text]) => h('button', { type: 'button', class: 'mtool mtool--word', 'data-view': id, 'aria-pressed': 'false', disabled: true, onclick: () => onView(id) }, h('span', {}, text)));
  const tools = h('div', { class: 'mtools', role: 'group', 'aria-label': 'Map view' }, whole, tool('out', 'Zoom out', () => onZoom(-1), { 'data-tool': 'out' }), tool('in', 'Zoom in', () => onZoom(1), { 'data-tool': 'in' }), full, views);
  const kinds = h('div', { class: 'mkey__kinds', role: 'group', 'aria-label': 'What the marks mean. Press one to light all of its kind' }, [...buttons.values()]);
  // On a phone the whole map comes first and the key is one line until it is pressed.
  const open = h('button', { type: 'button', class: 'mkey__open', 'aria-expanded': 'false', onclick: () => { const on = el.classList.toggle('is-open'); open.setAttribute('aria-expanded', String(on)); } },
    ['decisions', 'predicates', 'outcomes', 'values'].map((id) => h('i', { class: `mkind__sign kind--${id}`, 'aria-hidden': 'true' })), h('span', {}, 'What the colours mean'));
  const el = h('div', { class: 'mkey' }, open, lead, kinds);
  // At rest the first entry says how many proved functions are on the screen,
  // and where: all of them, one family's, or one program's.
  let here = { contracts: 877, href: '/contracts', where: 'each for every possible input' };
  // The list holds what a program owns, so a count that includes shared code stands without a link.
  const linked = (...words) => (here.shared || !here.contracts ? words : h('a', { href: here.href, 'data-route': '' }, words));
  const rest = () => put(lead, h('span', { class: 'mkind__name' }, linked(h('b', { class: 'figures' }, nf(here.contracts)), here.contracts === 1 ? ' function' : ' functions'), ' proved in Rattle'), h('span', { class: 'mkind__gloss' }, here.where));
  rest();
  let totals = {};
  return {
    el, tools,
    /** Count what is on the screen: { kinds, contracts, href, where }. A kind with none there is not shown, and the others stay where they are. */
    fill(next) {
      here = next;
      totals = next.kinds;
      for (const v of views) v.disabled = false;
      for (const [id, b] of buttons) { b.disabled = !totals[id]; put(b.querySelector('[data-n]'), nf(totals[id] || 0)); put(b.querySelector('.mkind__long'), nameFor(id, totals[id])); put(b.querySelector('.mkind__short'), (totals[id] === 1 && SHORT_ONE[id]) || SHORT[id]); b.setAttribute('aria-label', `${nf(totals[id] || 0)} ${nameFor(id, totals[id])}, ${ENTRIES[id][1]}`); }
      kinds.classList.toggle('is-many', [...buttons.values()].filter((b) => !b.disabled).length > 4);
      rest();
    },
    /** Which kind is lit; the first entry then says so and links to the list of them. */
    light(kind, list) {
      for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === kind));
      if (kind) put(lead, h('span', { class: 'mkind__name' }, h('b', { class: 'figures' }, nf(totals[kind])), ' lit'), h('span', { class: 'mkind__gloss' }, h('span', { class: 'mkey__what' }, `${ENTRIES[kind][1]}. `), list(totals[kind])));
      else rest();
    },
    fitted(on) { whole.disabled = on; },
    view(id) { for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.view === id)); },
    screen(on) { const t = on ? 'Leave full screen' : 'Full screen'; full.setAttribute('aria-pressed', String(on)); full.setAttribute('aria-label', t); full.title = on ? `${t} (Esc)` : t; put(full, icon(ICONS[on ? 'leave' : 'full'])); },
    hint(kind) {
      const n = nf(totals[kind] || 0);
      return kind === 'dafny' ? { name: `${n} ${totals[kind] === 1 ? 'computation' : 'computations'} proved in Dafny`, what: 'Larger calculations, each with its own rules', fact: '' }
        : kind === 'shared' ? { name: `${n} ${totals[kind] === 1 ? 'contract' : 'contracts'} in shared code`, what: 'Choices and values used in running the programs, reading files and saving results', fact: '' }
        : { name: `${n} ${nameFor(kind, totals[kind])}`, what: kindPlain(kind), fact: '' };
    },
  };
}
