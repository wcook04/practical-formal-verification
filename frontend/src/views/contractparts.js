// The parts the Rattle pages share: a contract's row (closed: its kind, the
// Python function it guards and its name; open: what it proves, its inputs,
// postconditions or predicate, what is left to Python and where the code
// is), the editor-style code block, the examples table, the headline
// figures, the "Not proved here" block and the way back.

import { h, svg, contractGlyph } from '../dom.js';
import { count, sourceHref } from '../evidence.js';
import {
  CATEGORY_WORDS, KINDS, MODE_WORDS, categoryWord, contractHref, ensuresClause, exampleOf, kindCount, kindTitle, listWords, predicateSources, replayWords, rowId,
  pyRepr, sourceCode, typeWords, valueWords,
} from '../rattle.js';
import { numberWords } from '../instrument-plan.js';
import { ruleModel } from '../thumb-layout.js';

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

/** What a number in a contract's text stands for, printed small behind it. It is not part of the text and is not copied with it. */
export const standsFor = (words) => h('span', { class: 'ct-stands' }, `= ${words.length > 30 ? `${words.slice(0, 28)}…` : words}`);

/** Code in the editor look: monospace grid, line numbers, scrolling inside the block. */
export function codeBlock(text, { start = 1, name = '', label = 'Rattle code', lang = 'rattle', rule = null } = {}) {
  // For a compiled predicate, `rule` puts beside each number what it stands for.
  const notes = rule ? numberWords(rule, text) : [];
  let from = 0;
  const lines = String(text || '').replace(/\n$/, '').split('\n');
  const noted = (line) => {
    const at = from, out = [];
    let to = 0;
    from += line.length + 1;
    for (const n of notes) if (n.at >= at && n.end <= at + line.length) { out.push(...rattleLine(line.slice(to, n.at - at), name, lang), h('span', { class: 'ct-held' }, ...rattleLine(line.slice(n.at - at, n.end - at), name, lang), standsFor(n.words))); to = n.end - at; }
    return [...out, ...rattleLine(line.slice(to), name, lang)];
  };
  return h('pre', { class: 'dafny rt-code', tabindex: '0', 'aria-label': label }, h('code', {}, lines.map((line, i) => h('span', { class: 'dafny__line' },
    h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(start + i)),
    h('span', { class: 'dafny__text' }, noted(line))))));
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
 * The inputs a contract declares, each with its type in words (the exact
 * type small beneath) and the Python that supplies it: for a computed value
 * the argument expression, for a compiled predicate the field it stands for
 * when the recorded Python examples confirm it. For a predicate whose inputs
 * are numbered categories, a key table gives what each number means.
 */
export function inputsTable(rule, { sources = undefined } = {}) {
  const inputs = rule?.inputs || {};
  const order = inputOrder(rule);
  if (!order.length) return h('p', { class: 'small muted' }, 'It takes no inputs.');
  const supplied = Array.isArray(rule.arguments) && rule.arguments.length === order.length ? rule.arguments : null;
  const from = sources === undefined ? (rule.kind === 'predicates' ? predicateSources(rule) : null) : sources;
  const pyCell = (i) => {
    if (supplied) return h('td', {}, h('code', { class: 'ct-wrap' }, supplied[i]));
    if (from) return h('td', {}, h('code', { class: 'ct-wrap' }, sourceCode(from[i])), h('span', { class: 'ct-sub muted' }, MODE_WORDS[from[i].mode]));
    return null;
  };
  // Many inputs with nothing more than a type: a list in columns reads faster than a tall table.
  if (!supplied && !from && order.length > 4) {
    return h('ul', { class: 'ct-inputlist', 'aria-label': 'Inputs' }, order.map((name) => h('li', {},
      codeName(name, 'ct-inputlist__name'), h('span', { class: 'ct-inputlist__type' }, typeWords(inputs[name]), ' ', h('code', { class: 'ct-type' }, String(inputs[name]))))));
  }
  const wide = h('div', { class: 'table-frame ct-scroll', tabindex: '0', role: 'region', 'aria-label': 'Inputs' }, h('table', { class: 'table ct-table ct-inputs' },
    h('thead', {}, h('tr', {},
      h('th', { scope: 'col' }, 'Input', h('span', { class: 'th-code ct-th-code' }, 'Rattle name')),
      h('th', { scope: 'col' }, 'Type'),
      supplied || from ? h('th', { scope: 'col' }, 'Python value it stands for') : null)),
    h('tbody', {}, order.map((name, i) => h('tr', {},
      h('td', { class: 'ct-in-name' }, h('code', {}, name)),
      h('td', {}, typeWords(inputs[name]), ' ', h('code', { class: 'ct-type' }, String(inputs[name]))),
      pyCell(i))))));
  // On a narrow window each input is a card: name and type, then the Python value beneath.
  const pyText = (i) => (supplied ? supplied[i] : from ? sourceCode(from[i]) : null);
  const cards = h('ul', { class: 'ct-cards ct-incards', 'aria-label': 'Inputs' }, order.map((name, i) => h('li', { class: 'ct-card' },
    h('p', { class: 'ct-card__top' }, h('code', { class: 'ct-card__name' }, name), h('span', { class: 'ct-card__type' }, typeWords(inputs[name]), ' ', h('code', { class: 'ct-type' }, String(inputs[name])))),
    pyText(i) != null ? h('p', { class: 'ct-card__py' }, breakable(h('code', { class: 'ct-pycode' }, rattleLine(pyText(i), '', 'python')), CODE_BREAKS),
      from && !supplied ? h('span', { class: 'ct-sub muted' }, MODE_WORDS[from[i].mode]) : null) : null)));
  const table = dual(wide, cards);
  if (rule.kind !== 'predicates') return table;
  const notes = [];
  if (from?.some((s) => s.mode === 'category')) {
    notes.push(h('div', { class: 'ct-key' }, categoryKey(rule, from)));
  } else if (!from) {
    notes.push(h('p', { class: 'small muted' }, `Python turns the values the expression reads into ${order.length === 1 ? 'this numbered input' : 'these numbered inputs'}. The contract's own page names each one.`));
  }
  if (from) notes.push(h('p', { class: 'small muted ct-key__note' }, 'Which Python value each input stands for is read from the expression and matched against every recorded Python example.'));
  return [table, ...notes];
}

/** What each numbered category in a compiled predicate's examples stands for. */
export function categoryKey(rule, from) {
  const seen = new Set((rule.cases || []).flatMap((c) => (c.arguments || []).filter((v, i) => from[i]?.mode === 'category')));
  const keyed = CATEGORY_WORDS.filter(([n]) => seen.has(n) || n === 0 || n === 7);
  const named = [...seen].some((n) => n > 12);
  return [h('p', { class: 'small ct-key__lede' }, 'Python first sorts each value into a numbered category. The numbers in this contract\'s examples:'),
    h('table', { class: 'table ct-table ct-keytable' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'num' }, 'Number'), h('th', { scope: 'col' }, 'The Python value is'))),
      h('tbody', {}, keyed.map(([n, w]) => h('tr', {}, h('td', { class: 'num figures' }, String(n)), h('td', {}, w))),
        named ? h('tr', {}, h('td', { class: 'num figures' }, '13+'), h('td', {}, 'one of the strings the expression compares against')) : null))];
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

/** A Boolean result as a mark and a word, so it never rests on colour alone. */
export function boolMark(value) {
  if (typeof value !== 'boolean') return valueWords(value);
  const mark = svg('svg', { class: 'ct-bool__mark', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true', focusable: 'false' },
    value ? svg('path', { d: 'M2.2 6.4l2.5 2.5 5.1-5.6', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
      : svg('path', { d: 'M3.2 3.2l5.6 5.6M8.8 3.2l-5.6 5.6', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round' }));
  return h('span', { class: `ct-bool ct-bool--${value}` }, mark, value ? 'true' : 'false');
}

/** A column heading: the words on top, the code name small beneath. */
function head(words, code = null, cls = '') {
  return h('th', { scope: 'col', class: cls || null }, h('span', { class: 'ct-th-words' }, words), code ? h('code', { class: 'th-code ct-th-code' }, code) : null);
}

/** What a numbered Rattle input stands for, as words for its column heading. */
function sourceWords(s) {
  const what = s.field == null ? s.param : s.field;
  const mode = s.mode === 'category' ? 'kind of value' : s.mode === 'rank' ? 'rank' : 'length';
  return [codeName(what, 'ct-th-field'), h('span', { class: 'ct-th-mode' }, `, ${mode}`)];
}

/** One recorded Rattle value: a number right-aligned, with a category's meaning beneath. */
const big = (v) => (typeof v === 'number' && Math.abs(v) >= 10000 ? v.toLocaleString('en-GB') : valueWords(v));
function rattleCell(v, source) {
  const word = source?.mode === 'category' && typeof v === 'number' ? categoryWord(v) : null;
  return h('td', { class: `${typeof v === 'number' ? 'num ' : ''}figures ct-val` }, typeof v === 'boolean' ? h('span', { class: `ct-word ct-word--${v}` }, valueWords(v)) : h('span', { class: 'ct-num' }, big(v)),
    word ? h('span', { class: 'ct-sub ct-cat' }, word) : null);
}

/** Wide windows get the table, narrow ones the cards; CSS shows one. */
function dual(wide, cards) {
  return h('div', { class: `ct-dual${cards ? '' : ' ct-dual--one'}` }, h('div', { class: 'ct-dual__wide' }, wide), cards ? h('div', { class: 'ct-dual__narrow' }, cards) : null);
}

/** Break points for Python in a narrow card: after an underscore, slash, comma, dot or opening bracket. */
const CODE_BREAKS = /(?<=[_/,.([{])/;

/** Cards after the first eight sit behind a "Show all" toggle. */
function cardList(items, label) {
  const list = (xs) => h('ol', { class: 'ct-cards', 'aria-label': label }, xs);
  if (items.length <= 10) return list(items);
  return [list(items.slice(0, 8)), h('details', { class: 'ct-cards__more' },
    h('summary', {}, `Show all ${items.length}`), list(items.slice(8)))];
}

/** One example card's input list: name, the Rattle number and, for a category, its word. */
function cardInputs(names, values, sources) {
  return h('dl', { class: 'ct-card__ins' }, names.map((n, j) => {
    const v = values[j];
    const word = sources?.[j]?.mode === 'category' && typeof v === 'number' ? categoryWord(v) : null;
    return h('div', { class: 'ct-card__in' }, h('dt', {}, codeName(n)),
      h('dd', {}, typeof v === 'boolean' ? h('span', { class: `ct-word ct-word--${v}` }, valueWords(v)) : h('span', { class: 'ct-num figures' }, big(v)), word ? h('span', { class: 'ct-cat' }, word) : null));
  }));
}

function cardPython(v, fixture) {
  const text = fixture && typeof v === 'string' ? v : pyRepr(v);
  return [h('p', { class: 'ct-card__py' }, breakable(h('code', { class: 'ct-pycode' }, rattleLine(text, '', 'python')), CODE_BREAKS)),
    fixture ? h('p', { class: 'ct-fixture' }, 'From the negative fixture ', codeName(fixture.source, 'ct-fixture__path')) : null];
}

function cardResult(label, v) {
  return h('p', { class: 'ct-card__res' }, h('span', { class: 'ct-card__reslabel' }, `${label}: `), typeof v === 'boolean' ? boolMark(v) : h('span', { class: 'ct-num figures' }, big(v)));
}

/** Lets code wrap only after an underscore, a slash or a comma, never mid-word. */
function breakable(el, at = /(?<=[_/,])/) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const t of texts) {
    const parts = t.data.split(at);
    if (parts.length < 2) continue;
    t.replaceWith(...parts.flatMap((p, i) => (i ? [document.createElement('wbr'), p] : [p])));
  }
  return el;
}

/** One Python argument as Python code; a fixture example names its file beneath. */
function pythonCell(v, fixture) {
  const text = fixture && typeof v === 'string' ? v : pyRepr(v);
  return h('td', { class: 'ct-py' }, breakable(h('code', { class: 'ct-pycode' }, rattleLine(text, '', 'python'))),
    fixture ? h('span', { class: 'ct-fixture' }, 'From the negative fixture ', codeName(fixture.source, 'ct-fixture__path')) : null);
}

function resultCell(v) {
  return h('td', { class: `ct-expect${typeof v === 'number' ? ' num' : ''} figures` }, typeof v === 'boolean' ? boolMark(v) : h('span', { class: 'ct-num' }, big(v)));
}

const TYPE_HEAD = { bool: 'bool', u32: 'u32' };

/**
 * The recorded examples: a column per argument in declared order, then the
 * result. Headings are in words with the code name small beneath; with a
 * predicate's input mapping (sources) each Rattle column names the Python
 * value it stands for. python: true writes each argument as Python code.
 */
export function examplesTable(cases, order = [], { resultLabel = 'Expected result', label = 'Recorded examples', sources = null, python = false, types = {}, resultType = null, start = 1 } = {}) {
  const rows = (cases || []).map((c) => ({ ...exampleOf(c), fixture: c?.fixture || null }));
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
  const src = sources && sources.length === cols.length ? sources : null;
  const colHead = (c, i) => (python ? head(cols.length === 1 ? 'Python argument' : `Argument ${i + 1}`, c, 'ct-arg')
    : src ? h('th', { scope: 'col', class: 'ct-arg num' }, h('span', { class: 'ct-th-words' }, sourceWords(src[i])), h('code', { class: 'th-code ct-th-code' }, c))
      : head(codeName(c, 'ct-th-field'), types[c] || null, `ct-arg${types[c] === 'bool' ? '' : ' num'}`));
  const valueAt = (r, c, j) => (positional ? (Array.isArray(r.args) ? r.args[j] : undefined) : r.args?.[c]);
  // Up to three short columns fit a phone as a table; more are read one example at a time.
  const cards = !python && cols.length <= 3 && cols.every((c) => c.length <= 14) ? null : cardList(rows.map((r, i) => h('li', { class: 'ct-card' },
    h('p', { class: 'ct-card__top' }, h('span', { class: 'ct-card__no' }, `Example ${start + i}`), typeof r.expected === 'boolean' ? boolMark(r.expected) : null),
    python ? cols.map((c, j) => cardPython(valueAt(r, c, j), r.fixture)) : cardInputs(cols, cols.map((c, j) => valueAt(r, c, j)), src),
    cardResult(resultLabel, r.expected))), label);
  return dual(h('div', { class: 'table-frame ct-scroll', tabindex: '0', role: 'region', 'aria-label': label },
    h('table', { class: `table ct-table ct-cases${python ? ' ct-cases--py' : ''}` },
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col', class: 'num ct-no' }, h('span', { class: 'sr-only' }, 'Example number'), '#'),
        cols.map(colHead),
        head(resultLabel, resultType ? TYPE_HEAD[resultType] || resultType : null, 'ct-expect'))),
      h('tbody', {}, rows.map((r, i) => h('tr', {},
        h('td', { class: 'num muted figures ct-no' }, String(start + i)),
        cols.map((c, j) => {
          const v = positional ? (Array.isArray(r.args) ? r.args[j] : undefined) : r.args?.[c];
          return python ? pythonCell(v, r.fixture) : rattleCell(v, src?.[j]);
        }),
        resultCell(r.expected)))))), cards);
}

/**
 * A compiled predicate's Python examples and the Rattle examples they become,
 * one row each, when every Python example maps onto a recorded Rattle example
 * (links from pythonToRattle). Python on the left, Rattle on the right.
 */
export function pairedExamplesTable(rule, links, sources) {
  const py = rule.python_cases || [];
  const cases = rule.cases || [];
  const order = inputOrder(rule);
  const params = rule.parameters || [];
  const firstUse = new Map();
  const identity = links.every((l, i) => l === i) && links.length === cases.length;
  const cards = cardList(py.map((pc, i) => {
    const c = cases[links[i]] || {};
    return h('li', { class: 'ct-card' },
      h('p', { class: 'ct-card__top' }, h('span', { class: 'ct-card__no' }, `Example ${i + 1}`), h('span', { class: 'ct-card__ret' }, 'Python returned ', boolMark(pc.result))),
      (pc.arguments || []).map((v) => cardPython(v, pc.fixture)),
      h('p', { class: 'ct-card__sub' }, identity ? 'As Rattle inputs' : `As Rattle inputs (Rattle example ${links[i] + 1})`),
      cardInputs(order, c.arguments || [], sources),
      cardResult('Contract requires', c.result));
  }), 'Python examples and the Rattle examples they become');
  return dual(h('div', { class: 'table-frame ct-scroll', tabindex: '0', role: 'region', 'aria-label': 'Python examples and the Rattle examples they become' },
    h('table', { class: 'table ct-table ct-cases ct-paired' },
      h('thead', {},
        h('tr', { class: 'ct-group-row' },
          h('th', { scope: 'colgroup', colspan: String(1 + params.length + 1), class: 'ct-group ct-group--py' }, 'In Python'),
          h('th', { scope: 'colgroup', colspan: String(order.length + 1 + (identity ? 0 : 1)), class: 'ct-group ct-group--rt' }, 'As Rattle inputs')),
        h('tr', {},
          h('th', { scope: 'col', class: 'num ct-no' }, h('span', { class: 'sr-only' }, 'Example number'), '#'),
          params.map((p) => head(params.length === 1 ? 'Python argument' : p, p, 'ct-arg')),
          head('Python returned', null, 'ct-expect ct-split'),
          identity ? null : head('Rattle example', null, 'num'),
          order.map((name, i) => h('th', { scope: 'col', class: 'ct-arg num' }, h('span', { class: 'ct-th-words' }, sourceWords(sources[i])), h('code', { class: 'th-code ct-th-code' }, name))),
          head('Contract requires', 'bool', 'ct-expect'))),
      h('tbody', {}, py.map((pc, i) => {
        const c = cases[links[i]] || {};
        const again = firstUse.has(links[i]);
        if (!again) firstUse.set(links[i], i);
        const args = pc.arguments || [];
        return h('tr', { class: again ? 'is-repeat' : null },
          h('td', { class: 'num muted figures ct-no' }, String(i + 1)),
          params.map((_, j) => pythonCell(args[j], pc.fixture)),
          h('td', { class: 'ct-expect ct-split' }, boolMark(pc.result)),
          identity ? null : h('td', { class: 'num figures muted' }, String(links[i] + 1), again ? h('span', { class: 'ct-sub' }, `same as row ${firstUse.get(links[i]) + 1}`) : null),
          order.map((_, j) => rattleCell((c.arguments || [])[j], sources[j])),
          resultCell(c.result));
      })))), cards);
}

/**
 * What each number a compiled predicate takes stands for, from its input
 * plan: the codes of a type, and the stretches of a size that the function
 * tells apart.
 */
export function planKey(plan, contract) {
  const model = ruleModel(contract), tags = plan.rows.filter((r) => r.operation === 'tag'), rest = plan.rows.filter((r) => r.operation !== 'tag');
  const row = (n, words) => h('tr', {}, h('td', { class: 'num figures' }, n), h('td', {}, words));
  const table = (...rows) => h('table', { class: 'table ct-table ct-keytable' }, h('thead', { class: 'sr-only' }, h('tr', {}, h('th', { scope: 'col' }, 'Number'), h('th', { scope: 'col' }, 'Python value'))), h('tbody', {}, rows));
  const out = [];
  if (tags.length) {
    // Inputs that take the same codes share one table.
    const kinds = new Map();
    for (const t of tags) { const codes = plan.codes(t.input).filter(([v]) => plan.open(t.input, v)); const key = JSON.stringify(codes); if (!kinds.has(key)) kinds.set(key, { codes, of: [] }); kinds.get(key).of.push(t.input); }
    for (const { codes, of } of kinds.values()) out.push(h('div', { class: 'ct-keypart' }, h('p', { class: 'ct-key__lede' }, of.length > 3 ? `${of.length} of the inputs, each the type of the value read:` : of.flatMap((n, i) => [i ? '; ' : '', h('code', {}, n), `, ${plan.about(n)}`])), table(codes.map(([v, , words]) => row(String(v), words)))));
  }
  for (const r of rest) {
    const cells = model.levels.find((l) => l.kind === 'cut' && l.name === r.input)?.cells;
    const said = r.operation === 'length' ? 'the number itself.' : `0 below zero, otherwise the number${r.operation === 'number_exact' ? '' : ` rounded ${r.operation === 'number_floor' ? 'down' : 'up'}`} plus one.`;
    const n = (c) => (c.from === c.to ? big(c.from) : c.to >= 4294967295 ? `${big(c.from)} or more` : `${big(c.from)} to ${big(c.to)}`);
    out.push(h('div', { class: 'ct-keypart' }, h('p', { class: 'ct-key__lede' }, h('code', {}, r.input), `, ${plan.about(r.input)}: ${said}`), cells && r.operation !== 'length' ? table(cells.map((c) => row(n(c), plan.cell(r.input, c.from, c.to)))) : null));
  }
  return h('div', { class: 'ct-keyparts' }, out);
}

/**
 * A compiled predicate's examples in one table: the Python values, the
 * numbers they become and the result. `unsent` counts the values that are not
 * sent to the contract.
 */
export function planTable(rule, plan) {
  const order = inputOrder(rule), params = rule.parameters || [], cases = rule.cases || [];
  const read = (text) => ({ True: true, False: false, None: null })[text] ?? (/^-?\d+(\.\d+)?$/.test(text) ? Number(text) : String(text).replace(/^'(.*)'$/, '$1'));
  const recorded = (E) => cases.some((c) => c.arguments.every((v, i) => v === E[i]));
  const rows = (rule.python_cases || []).map((pc) => ({ pc, E: plan.encode(pc.fixture ? params.map(() => ({ [pc.fixture.field]: read(pc.fixture.value_python) })) : pc.arguments || [], params, recorded) }));
  rows.sort((a, b) => Number(!a.E) - Number(!b.E));
  const el = h('div', { class: 'table-frame ct-scroll ct-planframe', tabindex: '0', role: 'region', 'aria-label': 'Worked examples' },
    h('table', { class: 'table ct-table ct-plan' },
      h('thead', {}, h('tr', {}, params.map((p) => h('th', { scope: 'col' }, h('code', {}, p))), order.map((n) => h('th', { scope: 'col', class: 'ct-code' }, h('code', {}, n))), h('th', { scope: 'col' }, 'result'))),
      h('tbody', {}, rows.map(({ pc, E }) => h('tr', {},
        params.map((_, j) => pythonCell((pc.arguments || [])[j], pc.fixture)),
        E ? order.map((n, i) => h('td', { class: 'ct-code' }, h('span', { class: 'ct-num figures' }, big(E[i])), h('span', { class: 'ct-sub' }, plan.one(n, E[i], E)))) : h('td', { class: 'ct-unsent', colspan: String(order.length) }, 'not sent to Rattle'),
        h('td', {}, boolMark(pc.result)))))));
  el.unsent = rows.filter((x) => !x.E).length;
  return el;
}

/** The small mark for a contract off the component's ordinary run. */
export function offRunTag(rule) {
  return rule.in_ordinary_replay === false ? h('span', { class: 'ct-tag' }, 'Not on the ordinary run') : null;
}

/**
 * One contract as a row that opens. Closed: its kind mark and what it
 * checks, in the records' own sentence, with the Python function and the
 * contract's name beneath in small code type. Open: the inputs,
 * postconditions or predicate, what is left to Python and the source.
 */
export function contractRow(rule, { source = null, back = null, open = false } = {}) {
  const href = sourceHref(source, rule.source, rule.line ? [rule.line] : null);
  const where = rule.source ? `${rule.source}${rule.line ? `, line ${rule.line}` : ''}` : '';
  const id = rowId(rule.name);
  const body = h('div', { class: 'ct-row__body' },
    h('div', { class: 'ct-row__grid' },
      h('div', {},
        h('h4', {}, 'Inputs'), inputsTable(rule),
        rule.kind === 'values' && rule.postconditions?.length ? [h('h4', {}, `Postconditions (${rule.postconditions.length})`),
          h('p', { class: 'ct-names' }, rule.postconditions.map((n) => h('code', {}, n)))] : null,
        rule.kind === 'values' && rule.shared_implementation ? h('p', { class: 'small' }, 'Uses the shared arithmetic ', h('code', {}, rule.shared_implementation), '.') : null,
        rule.expression ? [h('h4', {}, 'The Python expression it compiles'),
          rule.parameters?.length ? h('p', { class: 'small muted' }, 'A Boolean expression over ', codeList(rule.parameters), '.') : null,
          codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' })] : null),
      h('div', {},
        rule.outside ? [h('h4', {}, 'Left to Python'), h('p', { class: 'ct-outside' }, rule.outside)] : null,
        h('h4', {}, 'Where it runs'),
        h('p', { class: 'small' }, 'Checks ', h('code', {}, rule.symbol || 'a Python function'),
          where ? [' in ', href ? h('a', { href, rel: 'noopener', target: '_blank' }, codeName(rule.source), h('span', { class: 'ctp-nowrap' }, rule.line ? `, line ${rule.line} ↗` : ' ↗')) : [codeName(rule.source), rule.line ? `, line ${rule.line}` : '']] : null, '.'),
        rule.in_ordinary_replay === false ? h('p', { class: 'small' }, 'It is not reached on the component\'s ordinary replay. In the Rattle records some calls run only on a cache hit, an alternate entry point or a negative fixture.')
          : rule.in_ordinary_replay === true ? h('p', { class: 'small muted' }, 'It is reached on the component\'s ordinary replay.') : null,
        rule.examples != null ? h('p', { class: 'small muted' }, `${count(rule.examples, 'worked example')} stored with the contract.`) : null)),
    h('p', { class: 'ct-row__go' }, h('a', { class: 'btn', href: contractHref(rule.name, back ? `${back}#${id}` : null), 'data-route': '' }, 'Open the contract page →')));
  return h('details', { class: `ct-row kind--${rule.kind}`, id, open: open || null },
    h('summary', {},
      contractGlyph(rule.kind),
      h('span', { class: 'ct-row__head' },
        h('span', { class: 'ct-row__claim' }, rule.claim || h('code', {}, rule.name)),
        h('span', { class: 'ct-row__meta' },
          rule.symbol ? codeName(rule.symbol, 'ct-row__symbol') : null,
          rule.claim ? codeName(rule.name, 'ct-row__name') : null,
          offRunTag(rule))),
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

/**
 * The one plain statement of what is not proved for a component: the
 * records' open items, its functions without a contract, the trusted
 * Python, the whole component and its replay, then any further limits the
 * page passes in.
 */
export function notProvedBlock(r, extra = []) {
  const items = [...(r?.open || [])];
  const bodies = r?.function_bodies != null
    ? `${Number(r.bodies_with_contract || 0).toLocaleString('en-GB')} of its ${count(r.function_bodies, 'Python function')} have a contract; the other ${Number(r.function_bodies - (r.bodies_with_contract || 0)).toLocaleString('en-GB')} run unproved.`
    : null;
  return h('div', { class: 'limit ct-limit ct-limit--body' },
    h('ul', {},
      items.map((t) => h('li', {}, t)),
      bodies ? h('li', {}, bodies) : null,
      r ? h('li', {}, 'The Python language itself, and the Python code around each contract, are trusted without proof.') : null,
      r ? h('li', {}, 'The component as a whole is not proved end to end.') : null,
      r?.replay ? h('li', {}, replayWords(r.replay)) : null,
      extra.filter(Boolean).map((t) => h('li', {}, t))));
}

/** The visible way back: a pill to the exact place the reader came from. */
/** A machine name or path in code type that breaks only after an underscore or a slash. */
export function codeName(text, cls = '') {
  const parts = String(text ?? '').split(/(?<=[_/])/);
  return h('code', { class: `ct-wbr${cls ? ` ${cls}` : ''}` }, parts.flatMap((p, i) => (i ? [h('wbr'), p] : [p])));
}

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
