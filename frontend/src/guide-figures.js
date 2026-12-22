// The guide's figures about all 877 contracts: how many of each kind, how
// many each component calls, and what the rules catch that the worked
// examples do not. Counts come from the API's rule index and src/facts.js.

import { contractGlyph, h, put } from './dom.js';
import { ONE_CHANGE } from './facts.js';
import { contractHref, kindOne, overviewRows } from './rattle.js';
import { codeWords } from './guide-code.js';

/** Lines of Python in the 88 components, and those that use a contract, at the served revision. tests/acceptance.py counts both again from the API. */
export const LINES = { all: 180643, using: 828 };

const n = (x) => x.toLocaleString('en-GB');
const FOUR = ['decisions', 'predicates', 'outcomes', 'values'];

/** Contracts by kind, and by component with the largest first. */
export function countRules(index) {
  const kinds = new Map(), owners = new Map();
  for (const r of index) {
    const kind = FOUR.includes(r.kind) ? r.kind : 'steps';
    kinds.set(kind, (kinds.get(kind) || 0) + 1);
    if (r.owner_type !== 'component') continue;
    const o = owners.get(r.owner_id) || { id: r.owner_id, total: 0, by: { decisions: 0, predicates: 0, outcomes: 0, values: 0 } };
    o.total += 1;
    o.by[r.kind] += 1;
    owners.set(r.owner_id, o);
  }
  return { kinds, owners: [...owners.values()].sort((a, b) => b.total - a.total || a.id.localeCompare(b.id)) };
}

// One real contract of each kind, as a question the function answers.
const EXAMPLES = {
  decisions: { name: 'ready_for_operator_review', says: 'A yes-or-no choice, written by hand.', asks: 'Is this release ready for a person to review? Only when nobody has marked it “no go” and the number of problems blocking it is 0.' },
  predicates: { name: 'body_public_reveal_walkthrough_walkthrough_budget_minutes_valid', says: 'A yes-or-no test that was already in the Python. A script wrote the function from it.', asks: 'May a walkthrough run for this many minutes? Only a number above 0 and no more than 10.' },
  outcomes: { name: 'governance_group_blocks_from_dependencies', says: 'Yes or no, written by hand: does a test of the program’s work pass, or may a saved result be used?', asks: 'Must this group of tasks stop because groups it waits for have failed? If its job is to combine or judge their results, only when all of them have. Otherwise, as soon as one has.' },
  values: { name: 'forecast_split_finding_code', says: 'A number, by an exact formula.', asks: 'Which dates of a forecast are wrong? The answer is 0, 1, 2 or 3, as in section 3.' },
};
export const EXAMPLE_NAMES = Object.values(EXAMPLES).map((e) => e.name);

/** The four kinds as bars on one scale, each with a real contract. `texts` maps a name to its first rule's text. */
export function kindFigure(kinds, texts = new Map()) {
  const top = 300, back = '/guide#many';
  const bar = (kind, count) => h('div', { class: `gd-kind__bar kind--${kind}`, style: `--share:${count / top}` }, h('i', {}), h('b', {}, n(count)));
  const steps = kinds.get('steps') || 0;
  return h('div', { class: 'gd-kinds' },
    h('div', { class: 'gd-kind gd-kind--head', 'aria-hidden': 'true' }, h('span', {}, 'Kind'), h('span', { class: 'gd-kind__scale' }, 'Contracts of this kind'), h('span', {}, 'One of them')),
    FOUR.map((kind) => {
      const e = EXAMPLES[kind], text = texts.get(e.name);
      return h('div', { class: 'gd-kind' },
        h('div', { class: 'gd-kind__name' }, contractGlyph(kind), h('div', {}, h('b', {}, kindOne(kind)), h('span', {}, e.says))),
        bar(kind, kinds.get(kind) || 0),
        h('div', { class: 'gd-kind__one' }, h('p', {}, e.asks), text && kind !== 'values' ? [h('span', { class: 'gd-kind__what' }, kind === 'predicates' ? 'The Python it was written from:' : 'Its rule:'), h('code', { class: 'gd-kind__rule' }, codeWords(text, kind === 'predicates' ? 'python' : 'rattle'))] : null,
          h('a', { href: contractHref(e.name, back), 'data-route': '' }, kind === 'values' ? 'Open this contract' : 'Open that contract', h('span', { class: 'sr-only' }, `: ${e.name}`))));
    }),
    h('div', { class: 'gd-kind gd-kind--rest' }, h('div', { class: 'gd-kind__name' }, contractGlyph('protocol'), h('div', {}, h('b', {}, 'Steps in shared code'), h('span', {}, 'Found only outside the 88 components.'))),
      bar('protocol', steps), h('div', { class: 'gd-kind__one' }, h('p', {}, 'What comes next when a saved result is written? Write, read back, compare, then replace the old file.'), h('a', { href: contractHref('write_transition', back), 'data-route': '' }, 'Open that contract', h('span', { class: 'sr-only' }, ': write_transition')))));
}

/** One column to a component, as tall as the contracts it calls. Arrow keys and the pointer read a column; Enter opens it. */
export function componentFigure(owners, { navigate }) {
  const most = owners[0].total, top = Math.ceil(most / 5) * 5;
  const says = h('p', { class: 'gd-comps__says', 'aria-live': 'polite' });
  const cols = owners.map((o) => h('i', { class: 'gd-comps__col' }, FOUR.map((k) => (o.by[k] ? h('b', { class: `kind--${k}`, style: `height:${(o.by[k] / top) * 100}%` }) : null))));
  let at = -1, titles = null, asked = false;
  const total = owners.reduce((s, o) => s + o.total, 0);
  const rest = () => put(says, `${n(total)} contracts are called inside the ${owners.length} components, from ${owners.at(-1).total} to ${most} in each. The other 53 are in code the components share.`);
  const words = (id) => id.replace(/_/g, ' ');
  function read(i) {
    at = Math.max(0, Math.min(owners.length - 1, i));
    if (!asked) { asked = true; overviewRows().then((r) => { titles = r.byId; if (at >= 0) read(at); }).catch(() => {}); }
    const o = owners[at], name = titles?.get(o.id)?.title || words(o.id);
    cols.forEach((c, k) => c.classList.toggle('is-on', k === at));
    put(says, h('b', {}, name), `: ${o.total} ${o.total === 1 ? 'contract' : 'contracts'}. `, h('span', { class: 'gd-comps__hint' }, 'Press to open the component.'));
  }
  const leave = () => { at = -1; cols.forEach((c) => c.classList.remove('is-on')); rest(); };
  const open = () => { if (at >= 0) navigate(`/components/${encodeURIComponent(owners[at].id)}`); };
  const plot = h('button', { type: 'button', class: 'gd-comps__plot', style: `--n:${owners.length}`, 'aria-label': `The ${owners.length} components, most contracts first. Left and right read a component, Enter opens it.` },
    h('span', { class: 'gd-comps__lines', 'aria-hidden': 'true' }, [0, top / 2, top].map((v) => h('span', { style: `bottom:${(v / top) * 100}%` }, h('em', {}, String(Math.round(v)))))), h('span', { class: 'gd-comps__cols' }, cols));
  const under = (e) => { const r = plot.querySelector('.gd-comps__cols').getBoundingClientRect(); return Math.floor(((e.clientX - r.left) / r.width) * owners.length); };
  plot.addEventListener('pointermove', (e) => { const i = under(e); if (i !== at) read(i); });
  plot.addEventListener('pointerleave', leave);
  plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) read(0); });
  plot.addEventListener('blur', leave);
  plot.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowLeft: -1, PageDown: 10, PageUp: -10 }[e.key]; const to = by ? at + by : e.key === 'Home' ? 0 : e.key === 'End' ? owners.length - 1 : null; if (to === null) return; e.preventDefault(); read(to); });
  plot.addEventListener('click', (e) => { if (e.detail) read(under(e)); open(); });
  rest();
  return h('figure', { class: 'gd-comps' }, h('figcaption', { class: 'gd-figtitle' }, 'Contracts called in each component'), h('div', { class: 'gd-comps__frame' }, h('span', { class: 'gd-comps__y' }, 'Contracts called'), plot),
    h('p', { class: 'gd-comps__x' }, `The ${owners.length} components, most contracts first`), says);
}

/** What one changed symbol does: a bar of every change, and its last part drawn again larger. */
export function changeFigure() {
  const c = ONE_CHANGE, pct = (x, of) => (x / of) * 100;
  const missed = pct(c.passedExamples, c.changes), broken = pct(c.passedButBroken, c.passedExamples);
  return h('figure', { class: 'gd-change', style: `--missed:${missed}%;--broken:${broken}%` },
    h('figcaption', { class: 'gd-figtitle' }, `${n(c.changes)} copies of the functions, each with one symbol changed`),
    h('div', { class: 'gd-change__top' }, h('p', {}, h('b', {}, n(c.noticedByExamples)), ' give a wrong answer on a worked example.'), h('p', { class: 'is-end' }, h('b', {}, n(c.passedExamples)), ' pass every worked example.')),
    h('div', { class: 'gd-change__bar', 'aria-hidden': 'true' }, h('i', { class: 'is-seen' }), h('i', { class: 'is-missed' })),
    h('div', { class: 'gd-change__zoom', 'aria-hidden': 'true' }),
    h('div', { class: 'gd-change__bar gd-change__bar--near', 'aria-hidden': 'true' }, h('i', { class: 'is-broken' }), h('i', { class: 'is-same' })),
    h('div', { class: 'gd-change__low' }, h('p', {}, h('b', {}, n(c.passedButBroken)), ' of those give an answer the rule doesn’t allow, on some other input.'), h('p', {}, h('b', {}, n(c.noInputFound)), ' gave no wrong answer on any input tried.')));
}

/** Every line of the components' Python as one bar, the lines that use a contract at its start. */
export function linesFigure() {
  return h('figure', { class: 'gd-lines', style: `--share:${(LINES.using / LINES.all) * 100}%` },
    h('figcaption', { class: 'gd-figtitle' }, `${n(LINES.all)} lines of Python in the 88 components`),
    h('div', { class: 'gd-lines__bar', 'aria-hidden': 'true' }, h('i', {})),
    h('div', { class: 'gd-lines__say' }, h('p', {}, h('b', {}, n(LINES.using)), ' use a function proved in Rattle'), h('p', {}, h('b', {}, n(LINES.all - LINES.using)), ' do not')));
}

/** The functions replaced by a constant, and what Rattle did with them. */
export function constantFigure() {
  const row = (code, what, count) => h('tr', {}, h('th', { scope: 'row' }, h('code', {}, codeWords(code))), h('td', {}, what), h('td', { class: 'num' }, h('b', {}, n(count)), ` of ${n(count)}`));
  return h('table', { class: 'gd-const' }, h('caption', { class: 'gd-figtitle' }, 'Functions whose code was replaced by one fixed answer'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Its code became'), h('th', { scope: 'col' }, 'Which functions'), h('th', { scope: 'col', class: 'num' }, 'Rejected by Rattle'))),
    h('tbody', {}, row('{ true }', 'every yes-or-no function', 751), row('{ false }', 'every yes-or-no function', 751), row('{ 0 }', 'every computed value', 111)));
}
