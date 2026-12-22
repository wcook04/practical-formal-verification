// The working model of one contract: its inputs as a table, its code, its
// rules with both sides worked out, one-symbol changes and the picture of
// every input. Every part shows the same run; setting an input anywhere
// changes all of them at once.
//
// Everything here is worked out in the browser from the contract's own text
// (rattle-eval.js). It proves nothing, and the page says so.

import { numberField, playerBar, truthSwitch } from './controls.js';
import { fold, h, put } from './dom.js';
import { closePop, openPopover, term } from './glossary.js';
import { wrongAt } from './instrument-check.js';
import { standsFor } from './views/contractparts.js';
import { answerWords, caseAt, clauseHere, linesOf, long, num, ruleWords, show, stopsAt, textOf, traceOf, unreached } from './instrument-words.js';
import { EASE, makePlayer, reduced, tween } from './motion.js';
import { inputPicture } from './pictures.js';
import { casesOfRule } from './pictures-regions.js';
import { checkClauses, domainOf, parseContract, runContract, tokensOf } from './rattle-eval.js';
import { mutants } from './rattle-mutants.js';
import { ruleModel } from './thumb-layout.js';

const CONTROL = new Set(['if', 'else', 'return']), WORDS = new Set(['fn', 'ensures', 'let', 'true', 'false', 'cond', 'not']), CALLS = new Set(['leb', 'ltb', 'eqb', 'min']);
/** The words of Rattle's rules that are not everyday ones. */
const MEANS = {
  leb: ['leb a b', 'True exactly when a ≤ b.'], ltb: ['ltb a b', 'True exactly when a < b.'], eqb: ['eqb a b', 'True exactly when a and b are the same.'],
  cond: ['cond t a b', 'Gives a when t is true, and b when t is false.'], min: ['min a b', 'The smaller of a and b.'],
  '≡': ['a ≡ b', 'The two sides are the same.'], '×': ['a × b', 'Both hold.'], '→': ['a → b', 'Whenever a holds, b holds too.'],
};
/** A symbol of the rule that says what it means when it is pointed at or pressed. */
function explain(el, t) {
  const [form, line] = MEANS[t];
  let timer = 0;
  el.classList.add('ins-means');
  const open = (pinned) => openPopover(el, [h('p', { class: 'pop__term' }, h('code', {}, form)), h('p', { class: 'pop__line' }, line)], pinned ? { pinned } : undefined);
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') timer = setTimeout(() => { if (el.isConnected) open(false); }, 420); });
  el.addEventListener('pointerleave', () => { clearTimeout(timer); });
  el.addEventListener('click', () => { clearTimeout(timer); open(true); });
}
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/** A long name that may break after an underscore. */
const broken = (name) => name.split(/(?<=_)/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
/** A sentence from instrument-words.js as text and code. */
export const said = (parts) => parts.map((p) => (typeof p === 'string' ? p : h('code', {}, broken(p.code))));

const tidy = (problem) => problem.replace(/\d+/g, (d) => num(d));

/** The colour class of one symbol, as VS Code would paint it. */
function paintOf(tokens, i, inputs) {
  const { t } = tokens[i];
  if (CONTROL.has(t)) return 'tok-ctl';
  if (WORDS.has(t)) return 'tok-k';
  if (t === 'u32' || t === 'bool') return 'tok-t';
  if (/^\d/.test(t)) return 'tok-n';
  if (CALLS.has(t) || tokens[i - 1]?.t === 'fn' || (/^\w/.test(t) && tokens[i + 1]?.t === '(' && !inputs.has(t))) return 'tok-f';
  if (/^\w/.test(t)) return 'tok-v';
  return 'tok-o';
}

/**
 * instrument({ contract, start, examples, meanings, codeHead, codeFoot })
 *   examples    [{ inputs, result }] as recorded
 *   meanings    name -> { plain, note(value) }: what each input stands for
 * Returns the parts for the page to place, and destroy().
 */
export function instrument({ contract, start = 1, examples, kind, meanings = new Map(), question = '', codeHead = null, codeFoot = null, helpers = '', plan = null, marks = [], breakHref = null, onState = null }) {
  const names = new Set(contract.inputs.map((x) => x.name));
  const sets = examples.map((e) => e.inputs);
  const swaps = mutants(contract);
  const canRun = linesOf(contract);
  const texts = contract.text.trimEnd().split('\n');
  const starts = texts.reduce((out, l) => { out.push(out.at(-1) + l.length + 1); return out; }, [0]);
  const bodyFrom = contract.body[0].at, bodyTo = contract.body.at(-1).end;
  const bodyLines = [contract.body[0].line, Math.max(...canRun)];

  // The rule's cases, taken in the order the picture splits on them.
  const cases = casesOfRule(contract, ruleModel(contract).order, { say: plan?.say });
  let given = opening(), before = null, active = contract, change = null, verdict = null, run = null, checks = null, trace = [], picked = -1;

  /** The example to open on: one that is accepted, or gives a number, by the longest way through. */
  function opening() {
    const zeros = (i) => Object.values(sets[i]).filter((v) => v === 0).length;
    const runs = sets.map((s, i) => ({ i, r: runContract(contract, s) }));
    runs.sort((a, b) => Number(Boolean(b.r.result)) - Number(Boolean(a.r.result)) || b.r.steps.length - a.r.steps.length || zeros(a.i) - zeros(b.i) || a.i - b.i);
    return { ...(sets[runs[0]?.i] ?? Object.fromEntries(contract.inputs.map((x) => [x.name, x.type === 'bool' ? false : 0]))) };
  }

  /* The inputs ------------------------------------------------------------------ */
  const controls = new Map(), notes = new Map(), rows = new Map();
  const wordInputs = contract.inputs.filter((x) => x.type === 'u32').length;
  const rowsEl = contract.inputs.map((x) => {
    const change1 = (v) => set({ ...given, [x.name]: v });
    const control = x.type === 'bool' ? truthSwitch({ value: given[x.name], label: x.name, onChange: change1 }) : numberField({ value: given[x.name], label: x.name, onChange: change1 });
    controls.set(x.name, control);
    const m = meanings.get(x.name);
    const note = h('span', { class: 'ins-in__note' });
    if (m?.note) notes.set(x.name, note);
    const row = h('tr', { class: 'ins-in' }, h('th', { scope: 'row' }, h('code', { class: 'ins-in__name' }, broken(x.name)), m?.plain ? h('span', { class: 'ins-in__plain' }, m.plain) : null),
      h('td', {}, control, m?.note ? note : null));
    rows.set(x.name, row);
    return row;
  });
  const resultValue = h('output', { class: 'ins-result__value' });
  const resultWords = h('span', { class: 'ins-result__words' });
  const resultRow = h('tr', { class: 'ins-result' }, h('th', { scope: 'row' }, 'Result'), h('td', {}, resultWords, resultValue));
  const domainEl = h('p', { class: 'ins-domain' }, 'No ', term('precondition'), ': the function has a result on every input.');
  const chips = examples.map((e, i) => h('button', { type: 'button', class: 'ins-chip', role: 'radio', tabindex: '-1', onclick: () => set({ ...e.inputs }, { travel: true }) }, String(i + 1)));
  const chipBox = h('div', { class: 'ins-chips', role: 'radiogroup', 'aria-label': 'Load a worked example', onkeydown: (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const i = chips.indexOf(e.target.closest('.ins-chip')), next = (i + by + chips.length) % chips.length;
    set({ ...examples[next].inputs }, { travel: true });
    chips[next].focus();
  } }, chips);
  const chipWords = h('span', { class: 'ins-examples__words' });
  const inputs = h('section', { id: 's-inputs', class: 'ins-inputs', 'aria-labelledby': 'h-inputs' },
    h('h2', { id: 'h-inputs', class: 'ins-h' }, 'Inputs and result'),
    h('table', { class: 'ct-inputs ins-table' }, h('thead', { class: 'sr-only' }, h('tr', {}, h('th', { scope: 'col' }, 'Input'), h('th', { scope: 'col' }, 'Value'))), h('tbody', {}, rowsEl), h('tfoot', {}, resultRow)));
  const row = examples.length ? h('div', { class: 'ins-examples' }, h('p', { class: 'ins-examples__head' }, h('b', {}, `Worked example${examples.length === 1 ? '' : 's'}`), chipWords), chipBox) : null;
  // More examples than two rows hold stand under one line.
  const loads = examples.length > 16 ? fold(`Load one of the ${num(examples.length)} worked examples`, { cls: 'ins-many' }, row) : row;
  inputs.append(...[loads, domainEl].filter(Boolean));

  /* The answer ------------------------------------------------------------------- */
  // Under the page's question: what the function gives on the inputs in the table.
  const answer = h('p', { class: 'ctp-answer' });
  const says = new Map([...meanings].filter(([, m]) => m.says).map(([name, m]) => [name, m.says]));
  function drawAnswer() {
    const a = answerWords(contract, given, run, { says, question, plan });
    const value = h('b', { class: 'ctp-answer__value' }, a.value), on = a.on.map((w) => (w.code ? h('code', {}, w.code) : w));
    put(answer, change ? h('span', { class: 'ctp-answer__changed' }, 'With the changed symbol: ') : null, a.first ? [value, on.some((w) => typeof w === 'string' && w.startsWith(' is ')) ? ': ' : ', with ', on] : [on, ': ', value]);
  }

  /* One symbol changed ------------------------------------------------------------ */
  const changeBody = h('div', { class: 'ins-change__body', 'aria-live': 'polite' });
  const changing = swaps.length ? h('section', { id: 's-change', class: 'ins-change', 'aria-label': 'Change one symbol' }, changeBody) : null;

  /* The code -------------------------------------------------------------------- */
  const tokens = tokensOf(contract.text);
  const at2swaps = new Map();
  for (const m of swaps) { if (!at2swaps.has(m.at)) at2swaps.set(m.at, []); at2swaps.get(m.at).push(m); }
  const stands = new Map(marks.map((n) => [n.at, n.words]));
  const lineEls = [], ruleTokens = [], tokenEls = new Map(), traceEls = new Map(), symbols = [];
  const byLine = new Map();
  tokens.forEach((k, i) => { if (!byLine.has(k.line)) byLine.set(k.line, []); byLine.get(k.line).push([k, i]); });
  const ruleAt = new Map(contract.ensures.map((e, i) => [e.line ?? contract.text.slice(0, e.at ?? e.clause.at).split('\n').length - 1, i]));
  const width = Math.max(...texts.slice(bodyLines[0], bodyLines[1] + 1).map((l) => l.length));
  texts.forEach((line, n) => {
    const text = h('code', { class: 'dafny__text' });
    let at = starts[n];
    const gapTo = (to) => { if (to > at) { const s = contract.text.slice(at, to); const c = s.indexOf('//'); if (c < 0) text.append(s); else text.append(s.slice(0, c), h('span', { class: 'tok-c' }, s.slice(c))); } at = to; };
    for (const [k, i] of byLine.get(n) ?? []) {
      gapTo(k.at);
      const cls = paintOf(tokens, i, names);
      const list = at2swaps.get(k.at);
      const el = list ? h('button', { type: 'button', class: `ins-sym ${cls}`, tabindex: '-1', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': `${k.t}, line ${start + n}: change this symbol`, onclick: () => openChoices(el, k) }, k.t) : h('span', { class: cls }, k.t.length > 40 ? k.t.split(/(?<=_)/).flatMap((part, j) => (j ? [h('wbr'), part] : [part])) : k.t);
      if (list) symbols.push(el);
      if (k.at < bodyFrom && contract.ensures.some((e) => k.at >= e.clause.at && k.at < e.clause.end)) { ruleTokens.push({ at: k.at, el }); if (Object.hasOwn(MEANS, k.t)) explain(el, k.t); }
      if (k.at >= bodyFrom && k.at < bodyTo) tokenEls.set(k.at, { el, t: k.t });
      // A closing bracket, comma or semicolon stays on the line of what it closes.
      const held = text.lastChild?.classList?.contains('ct-held') && at === k.at && /^[;),]$/.test(k.t) ? text.lastChild : null;
      if (held) held.append(el);
      else text.append(list || stands.has(k.at) ? h('span', { class: 'ct-held' }, el, stands.has(k.at) ? standsFor(stands.get(k.at)) : null) : el);
      at = k.at + k.t.length;
    }
    gapTo(starts[n] + line.length);
    const inBody = n >= bodyLines[0] && n <= bodyLines[1];
    const value = canRun.has(n) ? h('span', { class: 'ins-trace' }) : null;
    if (value) traceEls.set(n, value);
    const mark = h('span', { class: 'ins-gut', 'aria-hidden': 'true' });
    const indent = line.match(/^ */)[0].length;
    lineEls.push(h('div', { class: `dafny__line ins-line${inBody ? ' ins-line--body' : ''}${ruleAt.has(n) ? ' ins-line--rule' : ''}`, 'data-line': n, style: `--in:${indent}ch` }, mark, h('span', { class: 'dafny__no' }, String(start + n)), text, value));
  });
  if (symbols[0]) symbols[0].tabIndex = 0;
  const editor = h('div', { class: 'dafny ins-code', style: `--code-w:${Math.min(width + 2, 76)}ch;--no:${String(start + texts.length - 1).length + 2}ch`, onkeydown: (e) => {
    const i = symbols.indexOf(e.target);
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (i < 0 || !by) return;
    e.preventDefault();
    const next = symbols[(i + by + symbols.length) % symbols.length];
    symbols[i].tabIndex = -1; next.tabIndex = 0; next.focus();
  } }, lineEls);
  const story = h('p', { class: 'ins-story', 'aria-live': 'off' });
  const player = makePlayer({ count: 1, show: showStep, ms: () => 1250, onState: (s) => bar?.sync(s) });
  let bar = null;
  bar = playerBar(player, { label: 'the run, line by line' });
  const headDo = h('span', { class: 'ins-headdo' });
  codeHead?.append(headDo);
  const code = h('section', { id: 's-text', class: 'ins-coding', 'aria-labelledby': 'h-text' },
    h('h2', { id: 'h-text', class: 'sr-only' }, 'The contract'),
    h('div', { class: 'excerpt ctp-excerpt' }, codeHead, editor, h('div', { class: 'ins-play' }, bar, story), changing, codeFoot));

  /* The rules ------------------------------------------------------------------- */
  const n = contract.ensures.length;
  const space = domainOf(contract).size;
  const cases1 = cases;
  const ruleRows = contract.ensures.map((e) => {
    const w = ruleWords(contract, e);
    const from = contract.text.slice(0, e.clause.at).split('\n').length - 1, to = contract.text.slice(0, e.clause.end).split('\n').length - 1;
    const flash = (on) => { for (let k = from; k <= to; k += 1) lineEls[k].classList.toggle('is-shown', on); };
    const lines = from === to ? `line ${start + from}` : `lines ${start + from} to ${start + to}`;
    const cases = w.cases?.map((c) => h('tr', {}, h('td', { class: `ins-case__value${textOf(c.value).length < 20 ? ' is-short' : ''}` }, said(c.value)), h('td', {}, c.when ? ['when ', said(c.when)] : 'otherwise')));
    const said1 = h('span', { class: 'ins-rule__word' }), state = h('span', { class: 'ins-rule__state' }, said1);
    const sides = h('p', { class: 'ins-rule__sides' });
    const all = cases1?.ensure === contract.ensures.indexOf(e) ? cases1.together : null;
    const words = h('p', { class: `ins-rule__words${cases ? ' ins-rule__words--case' : ''}` }, !all ? said(w.words) : all.list.length === 1 ? said(['The result is true exactly when ', ...all.list[0].words, '.']) : `The result is true exactly when ${!all.every ? 'at least one of these holds' : all.list.length === 2 ? 'both of these hold' : `all of these ${num(all.list.length)} hold`}.`);
    const parts = all && all.list.length > 1 ? all.list.map((p) => ({ ...p, el: h('li', {}, h('span', { class: 'ins-part__state', 'aria-hidden': 'true' }), h('span', {}, said(p.words)), h('span', { class: 'sr-only' })) })) : null;
    const el = h('li', { class: 'ins-rule', onpointerenter: () => flash(true), onpointerleave: () => flash(false) },
      state, h('div', { class: 'ins-rule__body' }, words, parts ? h('ul', { class: 'ins-parts' }, parts.map((p) => p.el)) : null,
        h('div', { class: 'ins-rule__work' }, e.name ? h('p', { class: 'ins-rule__name' }, 'Named ', h('code', {}, broken(e.name)), ' in the code') : null, sides)),
      h('span', { class: 'ins-rule__line' }, lines));
    return { el, parts, state: said1, sides, words, cases, w, e, lines };
  });
  // How each rule comes out on these inputs is worked out on demand; a broken rule always shows it.
  const working = h('button', { type: 'button', class: 'textbtn ins-working', 'aria-pressed': 'false', onclick: () => working.setAttribute('aria-pressed', String(rules.classList.toggle('is-worked'))) }, 'Show the working');
  const rules = h('section', { id: 's-checks', class: 'ins-rules', 'aria-labelledby': 'h-checks' },
    h('div', { class: 'ins-rules__head' }, h('h2', { id: 'h-checks', class: 'ins-h' }, n === 1 ? 'The rule' : `The ${n} rules`), working),
    h('ol', { class: 'ins-rulelist' }, ruleRows.map((r) => r.el)));
  const long1 = ruleRows.filter((r) => r.cases);
  const inWords = long1.length ? fold(h('span', { role: 'heading', 'aria-level': '2' }, 'The rule in words, case by case'), { id: 's-words', note: `${num(long1.reduce((k, r) => k + r.cases.length, 0))} cases`, cls: 'ins-words' }, long1.map((r) => [n === 1 ? null : h('h3', {}, 'The rule ', h('code', {}, r.e.name || r.lines)),
    h('p', { class: 'ins-note' }, 'The result is given by the first case that applies. The marked case applies to the inputs in the table.'),
    h('table', { class: 'ins-cases' }, h('tbody', {}, r.cases))])) : null;

  /* A case, wherever it is written ------------------------------------------------ */
  // Its region on the picture, its part of the `ensures` clause and its row
  // among the rules are lit together, whichever of them is pointed at.
  const main1 = cases ? ruleRows[cases.ensure] : null;
  function lightCases(ids) {
    const list = ids === null || ids < 0 ? [] : [ids].flat().map((i) => cases.cases[i]);
    const on = (at) => list.some((c) => c.nodes.some((k) => at >= k.at && at < k.end));
    for (const t of ruleTokens) t.el.classList.toggle('is-case', on(t.at));
    main1?.cases?.forEach((tr, i) => tr.classList.toggle('is-lit', list.some((c) => c.row === i)));
    main1?.parts?.forEach((p, i) => p.el.classList.toggle('is-lit', list.some((c) => c.row === i || c.rest)));
  }
  const idsOf = (row) => cases.cases.flatMap((c, i) => (c.row === row ? [i] : []));
  const lead = (el, ids) => { el.addEventListener('pointerenter', () => { picture.light(ids); lightCases(ids); }); el.addEventListener('pointerleave', () => { picture.light(null); lightCases(null); }); };
  if (cases) {
    main1.cases?.forEach((tr, i) => lead(tr, idsOf(i)));
    main1.parts?.forEach((p, i) => lead(p.el, idsOf(i)));
    // In the code the narrowest part that belongs to a case counts.
    for (const t of ruleTokens) {
      const spans = cases.cases.flatMap((c, i) => c.nodes.filter((k) => t.at >= k.at && t.at < k.end).map((k) => [k.end - k.at, i]));
      if (!spans.length) continue;
      const least = Math.min(...spans.map(([w]) => w));
      lead(t.el, spans.filter(([w]) => w === least).map(([, i]) => i));
    }
  }

  const picture = inputPicture({ contract, examples: sets, given, kind, rule: cases, plan, onCase: lightCases, onPick: (next, { animate }) => set(next, { travel: animate, from: 'picture' }) });

  // Which part is drawn and which inputs are its axes: a choice for a reader who wants another view.
  const tools = picture.el.querySelector('.pic__tools');
  if (tools?.childElementCount) picture.el.append(fold(tools.querySelector('.pic__axes') ? 'Draw another part, or change the axes' : 'Draw another part of the picture', { cls: 'pic__more' }, tools));

  /* Drawing one run ----------------------------------------------------------------- */
  function set(next, { travel = false, from = 'control' } = {}) {
    // Inputs set by hand while a symbol is changed are the reader's own, and stay.
    if (change) before = null;
    given = next;
    work();
    for (const x of contract.inputs) if (controls.get(x.name).value !== given[x.name]) controls.get(x.name).set(given[x.name]);
    picture.set(given, { animate: travel });
    if (from !== 'control') closePop();
    tell();
  }
  /** The inputs and the change as they stand, for the page's address. */
  const tell = () => onState?.({ inputs: contract.inputs.map((x) => given[x.name]), change: change ? change.index : null });
  function work() {
    run = runContract(active, given);
    checks = checkClauses(contract, given, run.result);
    trace = traceOf(run);
    const stop = stopsAt(active, run);
    if (stop !== null) { if (trace.at(-1)?.line === stop) trace.pop(); trace.push({ line: stop, why: '', kind: 'stop', names: [] }); }
    picked = sets.findIndex((s) => contract.inputs.every((x) => s[x.name] === given[x.name]));
    for (const [name, el] of notes) el.textContent = meanings.get(name).note(given[name], given) ?? '';
    chips.forEach((c, i) => { const on = i === picked; c.setAttribute('aria-checked', String(on)); c.tabIndex = on || (picked < 0 && !i) ? 0 : -1; });
    drawCode();
    player.recount(trace.length + 1, trace.length);
    drawRules();
    drawAnswer();
  }
  const swapAt = (at) => (change && at > change.at ? at + (change.to.length - change.from.length) : at);
  /** How many characters fit beside a line of the function. */
  function roomBeside() { const el = traceEls.values().next().value; const w = el?.clientWidth ?? 0; return w ? Math.floor((w - 18) / 7.25) : 60; }
  function drawCode() {
    const room = roomBeside();
    const skip = unreached(run);
    for (const [at, k] of tokenEls) {
      const here = change?.at === at;
      if (k.el.textContent !== (here ? change.to || ' ' : k.t)) k.el.textContent = here ? change.to || ' ' : k.t;
      k.el.classList.toggle('is-changed', here);
      const now = swapAt(at);
      k.el.classList.toggle('is-skip', skip.some(([a, b]) => now >= a && now < b));
    }
    lineEls.forEach((el, i) => { if (canRun.has(i)) { el.classList.toggle('is-off', !trace.some((t) => t.line === i)); el.classList.toggle('is-changed', change?.line === i); } });
    for (const [line, el] of traceEls) {
      const t = trace.find((x) => x.line === line);
      const tail = !t ? 0 : t.kind === 'return' ? 11 + show(t.value).length + (t.test !== undefined ? 6 : 0) : 8;
      const why = t?.why && t.why.length + tail <= room ? t.why : '';
      put(el, !t ? null : [why ? h('span', { class: 'ins-trace__why' }, why) : null, why ? h('span', { class: 'ins-trace__is', 'aria-hidden': 'true' }, '→') : null,
        t.kind === 'stop' ? h('b', { class: 'is-broken' }, tidy(run.problem)) : t.kind === 'return' ? [t.test !== undefined && tail <= room + 2 ? [h('b', {}, 'true'), ', '] : null, 8 + show(t.value).length <= room ? 'returns ' : null, h('b', { class: 'ins-trace__out' }, show(t.value))] : h('b', {}, String(t.value))]);
      el.title = t?.why ? `${t.why} is ${show(t.test ?? t.value)}` : '';
    }
    ruleAt.forEach((i, line) => { lineEls[line].dataset.rule = checks[i]?.holds === false || run.problem ? 'broken' : 'holds'; });
  }
  function drawRules() {
    ruleRows.forEach((r, i) => {
      const c = checks[i];
      const fails = Boolean(run.problem) || c.holds === false;
      r.el.classList.toggle('is-broken', fails);
      r.state.textContent = run.problem ? 'no result' : fails ? 'broken' : 'holds';
      r.state.classList.toggle('sr-only', !fails);
      if (run.problem) put(r.sides, 'The function has no result on these inputs.');
      else {
        const here = clauseHere(contract, r.e, c, { ...given, result: run.result });
        put(r.sides, here.said !== undefined ? here.said : ['rule gives ', h('b', {}, show(here.required)), ', function gives ', h('b', {}, show(here.returned))]);
      }
      r.parts?.forEach((p) => {
        const holds = checks[i].seen.get(p.node), ok = holds === undefined ? null : holds !== p.no;
        const state = ok === null ? '' : ok ? 'holds' : 'does not hold';
        p.el.dataset.state = ok === null ? 'unread' : ok ? 'yes' : 'no'; p.el.lastElementChild.textContent = state ? `, ${state} here` : ', not needed here';
      });
      if (r.cases) {
        const at = run.problem ? -1 : caseAt(r.w.cases, c.seen), one = r.w.cases[at];
        r.cases.forEach((tr, k) => tr.classList.toggle('is-here', k === at));
        put(r.words, !one ? said(r.w.words) : one.when ? ['The result is ', said(one.value), ', because ', said(one.when), '.'] : ['The result is ', said(one.value), ', because none of the other cases applies.']);
      }
    });
  }
  function storyOf(i) {
    if (i >= trace.length) {
      if (run.problem) return `The changed function has no result here: ${tidy(run.problem)}.`;
      const bad = checks.filter((c) => c.holds === false).length;
      return bad ? `The ${change ? 'changed ' : ''}function returns ${show(run.result)}, and ${n === 1 ? 'the rule is' : `${num(bad)} of the ${n} rules ${bad === 1 ? 'is' : 'are'}`} broken.`
        : `The function returns ${show(run.result)}, and ${n === 1 ? 'the rule holds' : n === 2 ? 'both rules hold' : `all ${n} rules hold`}.`;
    }
    const t = trace[i], line = `Line ${start + t.line}`;
    if (t.kind === 'stop') return `${line} has no result: ${tidy(run.problem)}.`;
    const what = t.why || 'the test';
    if (t.kind === 'on') return `${line}: ${what} is false, so the run moves on to line ${start + trace[i + 1].line}.`;
    if (t.kind === 'in') return `${line}: ${what} is true, so the run goes inside, to line ${start + trace[i + 1].line}.`;
    if (t.test !== undefined) return `${line}: ${what} is true, so the function returns ${show(t.value)}.`;
    return `${line} is reached, and the function returns ${t.why && t.why !== show(t.value) ? `${t.why}, which is ` : ''}${show(t.value)}.`;
  }
  let flights = [];
  function showStep(i, { animate = false } = {}) {
    flights.forEach((f) => { f.run.cancel(); f.el.remove(); });
    flights = [];
    const whole = i >= trace.length;
    trace.forEach((t, k) => {
      lineEls[t.line].classList.toggle('is-ran', whole || k <= i);
      lineEls[t.line].classList.toggle('is-now', !whole && k === i);
      traceEls.get(t.line).classList.toggle('is-waiting', !whole && k > i);
    });
    lineEls.forEach((el, k) => { if (canRun.has(k) && !trace.some((t) => t.line === k)) el.classList.remove('is-ran', 'is-now'); });
    editor.classList.toggle('is-stepping', !whole);
    root.classList.toggle('is-stepping', !whole);
    const done = whole || i === trace.length - 1;
    resultRow.classList.toggle('is-waiting', !done);
    resultValue.textContent = run.problem ? 'none' : show(run.result);
    resultValue.className = `ins-result__value${run.result === false ? ' is-false' : ''}${whole && (run.problem || checks.some((c) => c.holds === false)) ? ' is-broken' : ''}`;
    put(resultWords, change ? 'changed function' : '');
    rules.classList.toggle('is-waiting', !whole);
    put(story, storyOf(i));
    for (const [name, row] of rows) row.classList.toggle('is-used', !whole && trace[i]?.names.includes(name));
    if (!animate || reduced()) return;
    if (whole) fly(resultValue, ruleRows[0].sides, show(run.result));
    else {
      const t = trace[i];
      for (const name of t.names.slice(0, 4)) {
        const target = [...tokenEls].find(([at, k]) => k.t === name && !k.el.classList.contains('is-skip') && lineEls[t.line].contains(k.el));
        if (target) fly(controls.get(name), target[1].el, show(given[name]));
      }
      if (t.kind === 'return') fly(traceEls.get(t.line), resultValue, show(t.value), 420);
    }
  }
  /** A value moves from where it stands to where it is used. */
  function fly(from, to, words, delay = 0) {
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), frame = root.getBoundingClientRect();
    if (!a.width || !b.width || b.bottom < 0 || b.top > innerHeight || a.bottom < 0 || a.top > innerHeight) return;
    const el = h('span', { class: 'ins-ghost', 'aria-hidden': 'true' }, words);
    el.style.opacity = delay ? '0' : '1';
    root.append(el);
    const w = el.offsetWidth, x0 = a.left - frame.left + a.width / 2 - w / 2, y0 = a.top - frame.top + a.height / 2 - 11;
    const x1 = b.left - frame.left + Math.min(b.width, 80) / 2 - w / 2, y1 = b.top - frame.top - 4;
    el.style.transform = `translate(${x0}px, ${y0}px)`;
    const run1 = tween((k) => { el.style.opacity = String(k > 0.85 ? (1 - k) / 0.15 : 1); el.style.transform = `translate(${x0 + (x1 - x0) * k}px, ${y0 + (y1 - y0) * k}px)`; }, { ms: 640, ease: EASE.move, delay, done: () => el.remove() });
    flights.push({ run: run1, el });
  }

  /* Trying a change -------------------------------------------------------------------- */
  let worker = null, tally = null, asked = 0;
  const waiting = new Map();
  function hear({ data }) {
    if (data.done) { tally = data.all; if (!change) drawChange(); return; }
    waiting.get(data.index)?.(data.out);
    waiting.delete(data.index);
  }
  if (swaps.length) {
    try {
      worker = new Worker(new URL('./instrument-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = hear;
      worker.onerror = () => { worker?.terminate(); worker = null; for (const [i, tell] of waiting) here(i).then(tell); waiting.clear(); };
      worker.postMessage({ text: contract.text, helpers, examples: sets });
    } catch { worker = null; }
  }
  /** The same trial on the page, where a worker cannot start. */
  async function here(index) {
    const { judge } = await import('./rattle-mutants.js');
    const j = judge(contract, swaps[index], sets);
    return { caught: j.caught, missed: j.missed, tried: j.tried, complete: j.complete, counter: j.counter?.inputs ?? null };
  }
  const trial = (index) => (worker ? new Promise((tell) => { waiting.set(index, tell); worker.postMessage({ one: index }); }) : here(index));

  function openChoices(el, k) {
    if (el.getAttribute('aria-expanded') === 'true') { closePop(); return; }
    const list = at2swaps.get(k.at);
    const choose = (index) => { closePop(); el.focus({ preventScroll: true }); if (index === null) restore(); else apply(index); };
    const options = [h('button', { type: 'button', class: 'ins-pick', 'aria-pressed': String(change?.at !== k.at), onclick: () => choose(null) }, h('code', {}, k.t), h('span', {}, 'as proved')),
      ...list.map((m) => h('button', { type: 'button', class: 'ins-pick', 'aria-pressed': String(change?.index === m.index), onclick: () => choose(m.index) }, h('code', {}, m.to || 'nothing'), h('span', {}, m.kind === 'negation' ? `drop the ${m.from}` : m.kind === 'number' ? (Number(m.to) > Number(m.from) ? 'one more' : 'one less') : m.kind === 'input' ? 'another input' : 'another symbol')))];
    const box = h('div', { class: 'ins-picks', role: 'group', 'aria-label': `Change ${k.t} on line ${start + k.line}`, onkeydown: (e) => {
      const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault(); e.stopPropagation();
      options[(options.indexOf(document.activeElement) + by + options.length) % options.length].focus();
    } }, h('p', { class: 'ins-picks__head' }, 'Change ', h('code', {}, k.t), ' to'), options);
    symbols.forEach((s) => { s.tabIndex = s === el ? 0 : -1; });
    openPopover(el, box, { pinned: true });
    box.parentElement.setAttribute('role', 'dialog');
    options[1].focus({ preventScroll: true });
  }

  async function apply(index) {
    const mine = ++asked;
    if (!change) before = given;
    change = { ...swaps[index], index };
    tell();
    active = parseContract(change.text, '');
    active.helpers = new Map([...contract.helpers, [active.name, active]]);
    active.missing = contract.missing;
    verdict = null;
    root.classList.add('is-changed');
    work(); drawChange();
    const out = { ...await trial(index) };
    if (mine !== asked) return;
    // Inputs that some Python value gives come first.
    if (plan && out.counter && !out.caught.length) { const found = reachable(index); out.sent = Boolean(found); if (found) out.counter = found; }
    verdict = out;
    chips.forEach((c, i) => c.toggleAttribute('data-broken', out.caught.includes(i)));
    if (out.counter) { given = out.counter; for (const x of contract.inputs) controls.get(x.name).set(given[x.name]); }
    work();
    picture.set(given);
    picture.change(active);
    drawChange(); countChips();
  }
  /** Inputs that a Python value gives and on which this change breaks the rule, or null. */
  const known = new Map();
  function reachable(index) {
    if (known.has(index)) return known.get(index);
    const other = parseContract(swaps[index].text, '');
    other.helpers = new Map([...contract.helpers, [other.name, other]]);
    const numbers = [...new Set([...`${contract.text} ${swaps[index].text}`.matchAll(/\b\d+\b/g)].map((m) => Number(m[0])))];
    const E = plan.find(wrongAt(contract, other), numbers), found = E && Object.fromEntries(contract.inputs.map((x, i) => [x.name, E[i]]));
    known.set(index, found);
    return found;
  }
  function restore() {
    asked += 1;
    if (!change) return;
    if (before) { given = before; for (const x of contract.inputs) controls.get(x.name).set(given[x.name]); picture.set(given); }
    before = null; change = null; active = contract; verdict = null;
    root.classList.remove('is-changed');
    chips.forEach((c) => c.removeAttribute('data-broken'));
    work(); picture.change(null); drawChange(); countChips(); tell();
  }
  function countChips() {
    const total = examples.length;
    chipWords.textContent = verdict ? (verdict.caught.length ? `${num(total - verdict.caught.length)} of ${num(total)} still pass` : `${total === 1 ? 'It still passes' : `all ${num(total)} still pass`}`) : total === 1 ? 'pick it to load it' : 'pick one to load it';
    chips.forEach((c, i) => c.setAttribute('aria-label', `Example ${i + 1}: ${contract.inputs.map((x) => `${x.name} ${show(sets[i][x.name])}`).join(', ')}, result ${show(examples[i].result)}${verdict?.caught.includes(i) ? '. The changed function breaks the rule here' : ''}`));
  }
  const missedList = () => { const list = tally?.filter((t) => t.missed && t.broken) ?? []; return plan ? [...list.filter((t) => reachable(t.index)), ...list.filter((t) => !reachable(t.index))] : list; };
  /** A changed symbol between the two it stands among: "a > 1440". */
  function slipWords(m) {
    const i = tokens.findIndex((k) => k.at === m.at), near = (k) => (k && k.line === m.line && !'{};'.includes(k.t) ? k.t : '');
    const before = near(tokens[i - 1]), after = near(tokens[i + 1]);
    return [before, before && !'!('.includes(before) ? ' ' : '', h('del', {}, m.from), m.to ? h('mark', {}, m.to) : null, after && !'),'.includes(after) && m.from !== '!' ? ' ' : '', after];
  }
  /** The box keeps the tallest height it has had at this width, so nothing under it moves back and forth. */
  let boxed = { w: 0, h: 0 };
  function drawChange() {
    if (!changing) return;
    fillChange();
    const w = changeBody.clientWidth;
    if (w !== boxed.w) { boxed = { w, h: 0 }; changeBody.style.minHeight = ''; }
    if (w && changeBody.scrollHeight > boxed.h) { boxed.h = changeBody.scrollHeight; changeBody.style.minHeight = `${boxed.h}px`; }
  }
  function fillChange() {
    // The button pressed is drawn anew: the keyboard stays on the one in its place.
    const inHead = headDo.contains(document.activeElement), inBody = changeBody.contains(document.activeElement);
    fillParts();
    if ((inHead && !headDo.contains(document.activeElement)) || (inBody && !changeBody.contains(document.activeElement))) (inHead ? headDo : changeBody).querySelector('button')?.focus({ preventScroll: true });
  }
  function fillParts() {
    const total = examples.length;
    const missed = missedList();
    const at = change ? missed.findIndex((t) => t.index === change.index) : -1;
    const another = missed.length > (at < 0 ? 0 : 1) ? () => h('button', { type: 'button', class: 'ins-miss', onclick: () => apply(missed[(at + 1) % missed.length].index) }, at < 0 ? 'Show me a wrong change that passes' : 'Show me another') : null;
    const undo = () => h('button', { type: 'button', class: 'ins-back', onclick: (e) => { const near = changeBody.contains(e.currentTarget); restore(); if (!near) symbols.find((s) => s.tabIndex === 0)?.focus({ preventScroll: true }); } }, 'Put it back');
    put(headDo, change ? undo() : null, another?.());
    if (!change) {
      const quiet = tally?.filter((t) => t.missed && !t.broken).length ?? 0, noticed = tally ? tally.length - missed.length - quiet : 0;
      put(changeBody, h('p', { class: 'ins-change__lead' }, h('b', {}, 'Change one symbol.'), ' Press any underlined symbol in the function to put another in its place.'),
        h('p', { class: 'ins-change__tally' }, tally ? [
          `${plural(tally.length, 'one-symbol change')} can be made here. ${noticed === tally.length ? (noticed === 1 ? 'It fails' : 'Every one fails') : `${num(noticed)} fail${noticed === 1 ? 's' : ''}`} ${total === 1 ? 'the' : 'a'} worked example.`,
          quiet ? ` For ${num(quiet)}, no input that breaks a rule was found.` : '',
          missed.length ? h('b', {}, ` ${num(missed.length)} pass${missed.length === 1 ? 'es' : ''} every worked example and still break${missed.length === 1 ? 's' : ''} ${n === 1 ? 'the' : 'a'} rule:`) : ''] : `${plural(swaps.length, 'one-symbol change')} can be made here. Trying ${swaps.length === 1 ? 'it' : 'each one'} on the worked example${total === 1 ? '' : 's'}…`),
        missed.length ? h('div', { class: 'ins-slips' }, missed.slice(0, 6).map(({ index }) => { const m = swaps[index]; return h('button', { type: 'button', class: 'ins-slip', 'aria-label': `Line ${start + m.line}: change ${m.from} to ${m.to || 'nothing'}`, onclick: () => apply(index) }, h('span', {}, `line ${start + m.line}`), h('code', {}, slipWords(m))); }),
          missed.length > 6 ? h('span', { class: 'ins-slips__more' }, `and ${num(missed.length - 6)} more`) : null) : null,
        plan && missed.length && !missed.some((t) => reachable(t.index)) ? h('p', { class: 'ins-note' }, `${missed.length === 1 ? 'It breaks' : 'They break'} the rule only on inputs that no Python value gives.`) : null,
        breakHref ? h('p', { class: 'ins-change__more' }, h('a', { href: breakHref, 'data-route': '' }, 'Open this function in Break it')) : null);
      return;
    }
    const before = texts[change.line], after = change.text.split('\n')[change.line];
    const diff = (sign, line, from, len) => h('div', { class: `ins-diff__line ins-diff__line--${sign === '−' ? 'old' : 'new'}` }, h('span', { 'aria-hidden': 'true' }, sign), h('span', { class: 'dafny__no' }, String(start + change.line)), h('code', {}, line.slice(0, from).trimStart(), h('mark', {}, line.slice(from, from + len)), line.slice(from + len)));
    const col = change.at - starts[change.line];
    const parts = [h('p', { class: 'ins-change__do' }, undo(), another?.())];
    if (!verdict) parts.push(h('p', { class: 'ins-verdict' }, 'Trying inputs…'));
    else {
      const kept = total - verdict.caught.length;
      if (verdict.counter) parts.push(h('p', { class: 'ins-verdict' }, 'Rattle would reject this function: ', run.problem ? 'it must have a result on every input.' : n === 1 ? 'the rule is false of it on the input shown.' : `${(() => { const f = checks.filter((c) => c.holds === false).length; return f === 1 ? `one of its ${num(n)} rules is` : `${num(f)} of its ${num(n)} rules are`; })()} false of it on the input shown.`));
      else parts.push(h('p', { class: 'ins-verdict ins-verdict--quiet' }, verdict.complete ? `This change does not break ${n === 1 ? 'the rule' : 'any rule'} on any of the ${long(space)} inputs.` : `No input that breaks a rule was found, in ${num(verdict.tried)} tried.`));
      parts.push(h('p', { class: 'ins-change__lead' }, h('b', {}, kept === total ? (total === 1 ? 'The worked example still passes.' : `All ${num(total)} worked examples still pass.`) : `${num(kept)} of the ${num(total)} worked examples still pass.`),
        verdict.counter ? run.problem ? ` On ${brief()} the changed function has no result: ${tidy(run.problem)}.` : [' On ', brief(), ' the changed function gives ', h('b', { class: 'is-broken' }, show(run.result)), requires(), verdict.sent === false ? ' No Python value gives these inputs, so the component would not show it. The proof still covers them.' : ''] : null));
    }
    parts.push(h('div', { class: 'ins-diff', role: 'img', 'aria-label': `Line ${start + change.line}: ${change.from} became ${change.to || 'nothing'}` }, diff('−', before, col, change.from.length), diff('+', after, col, change.to.length)));
    put(changeBody, parts);
  }
  const brief = () => (contract.inputs.length <= 4 ? contract.inputs.map((x) => `${x.name} = ${show(given[x.name])}`).join(', ') : 'the inputs now in the table');
  function requires() {
    const i = checks.findIndex((c) => c.holds === false);
    if (i < 0) return '.';
    const here1 = clauseHere(contract, contract.ensures[i], checks[i], { ...given, result: run.result });
    return here1.said === undefined ? [', and the rule gives ', h('b', {}, show(here1.required)), '.'] : [`. The rule${contract.ensures.length > 1 ? ' ' : ''}`, contract.ensures.length > 1 ? (contract.ensures[i].name ? h('code', {}, contract.ensures[i].name) : `on line ${start + contract.ensures[i].clause.line}`) : '', ' is broken: ', here1.said, '.'];
  }

  // The element that holds the parts: values fly across it from one to another.
  let root = h('div'), roomed = 0;
  work(); countChips(); drawChange();
  return { attach(el) { root = el; new ResizeObserver(() => { if (roomBeside() !== roomed) { roomed = roomBeside(); drawCode(); showStep(player.state.at); } }).observe(editor); }, answer, inputs, code, rules, inWords, loads, picture: picture.el, draw: () => { picture.draw(); drawChange(); }, set, apply, changes: swaps.length, get given() { return given; }, get result() { return run.result; }, resultAt: (i) => runContract(contract, sets[i]).result,
    destroy() { asked += 1; player.destroy(); picture.destroy(); worker?.terminate(); flights.forEach((f) => { f.run.cancel(); f.el.remove(); }); closePop(); } };
}
