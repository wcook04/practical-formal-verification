// The parts the Rattle pages share: a contract's row (closed: its kind, the
// Python function it guards and its name; open: what it proves, its inputs,
// postconditions or predicate, what is left to Python and where the code
// is), the editor-style code block, the examples table, the headline
// figures, the "Not proved here" block and the way back.

import { h, contractGlyph } from '../dom.js';
import { count, sourceHref } from '../evidence.js';
import {
  KINDS, contractHref, ensuresClause, exampleOf, kindCount, kindTitle, listWords, replayWords, rowId, typeWords, valueWords,
} from '../rattle.js';

const KEYWORDS = new Set('fn ensures requires let if else return while for in match true false cond not mut'.split(' '));
const PY_KEYWORDS = new Set('and or not is in None True False if else lambda for'.split(' '));
const PY_BUILTINS = new Set('isinstance len int str bool dict list tuple set any all get type'.split(' '));
const TYPES = new Set('u32 u64 u8 i32 bool'.split(' '));
const BUILTINS = new Set('eqb leb ltb geb gtb saturating_add saturating_sub min max'.split(' '));
const TOKEN = /(\/\/.*$|#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+\b)|(≡|≤|≥|≠|→|->|&&|\|\||!=|==|<=|>=)|([A-Za-z_][A-Za-z0-9_']*)|(\s+)|(.)/gmu;

/** One line of Rattle as spans: keywords, types, numbers, comments and the declared name. */
export function rattleLine(line, name = '', lang = 'rattle') {
  const keywords = lang === 'python' ? PY_KEYWORDS : KEYWORDS;
  const builtins = lang === 'python' ? PY_BUILTINS : BUILTINS;
  const out = [];
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    const [tok, comment, str, num, op, word] = m;
    let cls = '';
    if (comment) cls = 'tok-c';
    else if (str) cls = 'tok-s';
    else if (num) cls = 'tok-n';
    else if (op) cls = 'tok-o';
    else if (word) cls = keywords.has(word) ? 'tok-k' : TYPES.has(word) && lang !== 'python' ? 'tok-t' : word === name ? 'tok-d' : builtins.has(word) ? 'tok-f' : '';
    out.push(cls ? h('span', { class: cls }, tok) : tok);
    if (m.index === TOKEN.lastIndex) TOKEN.lastIndex += 1;
  }
  return out;
}

/** Code in the editor look: monospace grid, line numbers, scrolling inside the block. */
export function codeBlock(text, { start = 1, name = '', label = 'Rattle code', lang = 'rattle' } = {}) {
  const lines = String(text || '').replace(/\n$/, '').split('\n');
  return h('pre', { class: 'dafny rt-code', tabindex: '0', 'aria-label': label }, h('code', {}, lines.map((line, i) => h('span', { class: 'dafny__line' },
    h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(start + i)),
    h('span', { class: 'dafny__text' }, rattleLine(line, name, lang))))));
}

/** Headline figures: each a large number with a short label under it. */
export function figures(items) {
  return h('ul', { class: 'ct-figures' }, items.filter(Boolean).map((f) => h('li', { class: `ct-figure${f.tone ? ` ct-figure--${f.tone}` : ''}` },
    h('span', { class: 'ct-figure__n figures' }, f.value),
    h('span', { class: 'ct-figure__label' }, f.label),
    f.note ? h('span', { class: 'ct-figure__note' }, f.note) : null)));
}

/** The inputs in declared order: the input_order list, else the inputs object's own order. */
export function inputOrder(rule) {
  const inputs = rule?.inputs || {};
  return Array.isArray(rule?.input_order) && rule.input_order.length ? rule.input_order : Object.keys(inputs);
}

/**
 * The inputs a contract declares, each with its exact type and the type in
 * words; for a computed value, the Python expression that supplies it.
 */
export function inputsTable(rule) {
  const inputs = rule?.inputs || {};
  const order = inputOrder(rule);
  if (!order.length) return h('p', { class: 'small muted' }, 'It takes no inputs.');
  const supplied = Array.isArray(rule.arguments) && rule.arguments.length === order.length ? rule.arguments : null;
  return h('div', { class: 'ct-scroll', tabindex: '0', role: 'region', 'aria-label': 'Inputs' }, h('table', { class: 'table ct-table ct-inputs' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Input'), h('th', { scope: 'col' }, 'Type'), h('th', { scope: 'col' }, 'In words'),
      supplied ? h('th', { scope: 'col' }, 'Python supplies it as') : null)),
    h('tbody', {}, order.map((name, i) => h('tr', {},
      h('td', {}, h('code', {}, name)), h('td', {}, h('code', {}, String(inputs[name]))), h('td', { class: 'muted' }, typeWords(inputs[name])),
      supplied ? h('td', {}, h('code', { class: 'ct-wrap' }, supplied[i])) : null)))));
}

/**
 * Postconditions by name; with the contract's text, each name is followed
 * by its own clause exactly as the contract states it.
 */
export function postconditionList(names, text = '', fnName = '') {
  return h('ol', { class: 'ct-post' }, (names || []).map((n) => {
    const clause = text ? ensuresClause(text, n) : null;
    return h('li', {}, h('code', { class: 'ct-post__name' }, n), clause ? h('code', { class: 'ct-post__clause' }, rattleLine(clause, fnName)) : null);
  }));
}

/** The recorded examples: a column per argument in declared order, then the expected result. */
export function examplesTable(cases, order = [], { resultLabel = 'Expected result', label = 'Recorded examples' } = {}) {
  const rows = (cases || []).map(exampleOf);
  if (!rows.length) return h('p', { class: 'small muted' }, 'No examples are recorded with this snapshot.');
  const positional = rows.some((r) => Array.isArray(r.args));
  let cols;
  if (positional) {
    const width = Math.max(...rows.map((r) => (Array.isArray(r.args) ? r.args.length : 0)));
    cols = Array.from({ length: width }, (_, i) => order[i] || `argument ${i + 1}`);
  } else {
    cols = [...order];
    for (const r of rows) if (r.args && typeof r.args === 'object') for (const k of Object.keys(r.args)) if (!cols.includes(k)) cols.push(k);
  }
  const cell = (v) => h('td', { class: `${typeof v === 'number' ? 'num ' : ''}${typeof v === 'boolean' ? `is-${v} ` : ''}figures`.trim() }, valueWords(v));
  return h('div', { class: 'ct-scroll', tabindex: '0', role: 'region', 'aria-label': label },
    h('table', { class: 'table ct-table ct-cases' },
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col', class: 'num' }, h('span', { class: 'sr-only' }, 'Example number'), '#'),
        cols.map((c) => h('th', { scope: 'col', class: 'ct-arg' }, h('code', {}, c))),
        h('th', { scope: 'col', class: 'ct-expect' }, resultLabel))),
      h('tbody', {}, rows.map((r, i) => h('tr', {},
        h('td', { class: 'num muted figures' }, String(i + 1)),
        cols.map((c, j) => cell(positional ? (Array.isArray(r.args) ? r.args[j] : undefined) : r.args?.[c])),
        cell(r.expected))))));
}

/**
 * One contract as a row that opens. Closed: kind mark, the Python function
 * it guards, the contract name. Open: the claim, inputs, postconditions or
 * predicate, what is left to Python, the source and the contract page.
 */
export function contractRow(rule, { source = null, back = null, open = false } = {}) {
  const href = sourceHref(source, rule.source, rule.line ? [rule.line] : null);
  const where = rule.source ? `${rule.source}${rule.line ? `, line ${rule.line}` : ''}` : '';
  const id = rowId(rule.name);
  const body = h('div', { class: 'ct-row__body' },
    rule.claim ? h('p', { class: 'ct-claim' }, rule.claim) : null,
    h('div', { class: 'ct-row__grid' },
      h('div', {},
        h('h4', {}, 'Inputs'), inputsTable(rule),
        rule.kind === 'values' && rule.postconditions?.length ? [h('h4', {}, `Postconditions (${rule.postconditions.length})`),
          h('p', { class: 'ct-names' }, rule.postconditions.map((n) => h('code', {}, n)))] : null,
        rule.parameters?.length ? h('p', { class: 'small' }, 'Compiled from the Python body over ', codeList(rule.parameters), '.') : null,
        rule.kind === 'values' && rule.shared_implementation ? h('p', { class: 'small' }, 'Uses the shared arithmetic ', h('code', {}, rule.shared_implementation), '.') : null,
        rule.expression ? [h('h4', {}, 'The Python expression it compiles'), codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' })] : null),
      h('div', {},
        rule.outside ? [h('h4', {}, 'Left to Python'), h('p', { class: 'ct-outside' }, rule.outside)] : null,
        h('h4', {}, 'Where it runs'),
        h('p', { class: 'small' }, 'Guards ', h('code', {}, rule.symbol || 'a Python function'),
          where ? [' in ', href ? h('a', { href, rel: 'noopener', target: '_blank' }, h('code', {}, where), ' ↗') : h('code', {}, where)] : null, '.'),
        rule.examples != null ? h('p', { class: 'small muted' }, `${count(rule.examples, 'recorded example')}.${rule.in_ordinary_replay === true ? ' It runs in the component\'s ordinary replay.' : rule.in_ordinary_replay === false ? ' It does not run in the component\'s ordinary replay.' : ''}`) : null)),
    h('p', { class: 'ct-row__go' }, h('a', { class: 'btn', href: contractHref(rule.name, back ? `${back}#${id}` : null), 'data-route': '' }, 'Open the contract page →')));
  return h('details', { class: `ct-row kind--${rule.kind}`, id, open: open || null },
    h('summary', {},
      contractGlyph(rule.kind),
      h('span', { class: 'ct-row__head' },
        h('code', { class: 'ct-row__symbol' }, rule.symbol || 'shared code'),
        h('code', { class: 'ct-row__name' }, rule.name)),
      h('span', { class: 'sr-only' }, `, ${kindTitle(rule.kind)}`)),
    body);
}

/** Names as code, joined in words: a, b and c. */
export function codeList(names) {
  return names.flatMap((n, i) => [i === 0 ? '' : i === names.length - 1 ? ' and ' : ', ', h('code', {}, n)]);
}

/** Rows grouped by kind, each group headed by its mark and count. */
export function contractGroups(rules, options = {}) {
  const groups = new Map(KINDS.map((k) => [k, []]));
  for (const r of rules || []) { if (!groups.has(r.kind)) groups.set(r.kind, []); groups.get(r.kind).push(r); }
  return h('div', { class: 'ct-groups' }, [...groups].filter(([, list]) => list.length).map(([kind, list]) => h('section', { class: `ct-group kind--${kind}`, 'aria-label': kindTitle(kind) },
    h('h3', { class: 'ct-group__title' }, contractGlyph(kind), kindCount(kind, list.length)),
    h('div', { class: 'ct-rows' }, list.map((r) => contractRow(r, options))))));
}

/** A component's or host's path through its contracts, numbered. */
export function flowList(flow) {
  if (!flow?.length) return null;
  return h('ol', { class: 'ct-flow' }, flow.map((step) => h('li', {}, step)));
}

/** The one plain statement of what the contracts leave open for a component. */
export function notProvedBlock(r) {
  const items = [...(r.open || [])];
  const bodies = r.function_bodies != null
    ? `${Number(r.bodies_with_contract || 0).toLocaleString('en-GB')} of its ${count(r.function_bodies, 'Python function body', 'Python function bodies')} carry a contract; the rest run unproved, and Python's own meaning is not proved for any of them.`
    : null;
  return h('div', { class: 'limit ct-limit' },
    h('span', { class: 'limit__label' }, 'Not proved here'),
    items.length ? h('ul', {}, items.map((t) => h('li', {}, t))) : null,
    h('ul', {},
      bodies ? h('li', {}, bodies) : null,
      h('li', {}, 'The component as a whole is not proved end to end.'),
      r.replay ? h('li', {}, replayWords(r.replay)) : null));
}

/** The visible way back: a pill to the exact place the reader came from. */
export function backPill(href, label) {
  return h('a', { class: 'back-pill', href, 'data-route': '' }, h('span', { 'aria-hidden': 'true' }, '← '), `Back to ${label}`);
}

/** A compact mark of a component's contracts: total, then each kind's count. */
export function kindTally(summary, { total = true } = {}) {
  if (!summary) return null;
  const by = summary.by_kind || {};
  const label = `${count(summary.contracts || 0, 'proved contract')}: ${listWords(KINDS.filter((k) => by[k]).map((k) => kindCount(k, by[k])))}`;
  return h('span', { class: 'ct-tally', role: 'img', 'aria-label': label, title: label },
    total ? h('span', { class: 'ct-tally__n figures' }, String(summary.contracts || 0)) : null,
    KINDS.map((k) => h('span', { class: `ct-tally__k kind--${k}${by[k] ? '' : ' is-zero'}` }, contractGlyph(k), h('span', { class: 'figures' }, String(by[k] || 0)))));
}
