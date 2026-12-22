// A contract's rule and one run of its function, in words. Pure: no page, no
// clock. A sentence is a list of parts, each a string or { code } (a name to
// set in code type), so the same words serve the page and the tests.
//
//   ruleWords(contract, ensures)   what one `ensures` clause says
//   traceOf(contract, run)         what each line of the function did
//
// The words are a translation of the clause's own text, symbol by symbol:
// nothing is added and nothing is dropped. `leb a b` becomes a ≤ b, `cond c
// a b` becomes "a if c, otherwise b". tests/instrument.test.mjs reads every
// clause of all 877 contracts through it.

import { U32_MAX, runContract } from './rattle-eval.js';

export const num = (n) => Number(n).toLocaleString('en-GB');
export const show = (v) => (typeof v === 'number' ? num(v) : v === undefined ? 'no answer' : String(v));
export const textOf = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.code)).join('');

const COMPARE = { eqb: '=', '==': '=', '!=': '≠', leb: '≤', '≤': '≤', '<=': '≤', ltb: '<', '<': '<', '>': '>', '>=': '≥' };
const OPPOSITE = { '=': '≠', '≠': '=', '≤': '>', '<': '≥', '>': '≤', '≥': '<' };
const FLIPPED = { '≤': '≥', '<': '>', '>': '<', '≥': '≤' };
const PLAIN = { '=': '', '≠': 'not ', '≤': 'at most ', '<': 'less than ', '>': 'more than ', '≥': 'at least ' };
const isResult = (e) => e.op === 'name' && e.name === 'result';
const ARITH = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ', '%': ' mod ' };
const isTruth = (e, types) => ['bool', '!', 'not', '&&', '||', '→', '×', '≡'].includes(e.op) || Object.hasOwn(COMPARE, e.op)
  || (e.op === 'name' && types.get(e.name) === 'bool') || (e.op === 'cond' && isTruth(e.args[1], types)) || (e.op === 'call' && types.get(`${e.name}()`) === 'bool');

export function typesOf(contract) {
  const types = new Map(contract.inputs.map((x) => [x.name, x.type]));
  types.set('result', contract.result);
  for (const [name, f] of contract.helpers ?? []) types.set(`${name}()`, f.result);
  return types;
}

const paren = (parts) => ['(', ...parts, ')'];
const join = (lists, word) => lists.flatMap((p, i) => (i ? [word, ...p] : p));
/** a && (b && c) as [a, b, c]. */
export function flat(e, ops) { return ops.includes(e.op) ? e.args.flatMap((x) => flat(x, ops)) : [e]; }
const AND = ['&&', '×'], OR = ['||'];

/** A number, in words. */
function amount(e, types) {
  if (e.op === 'number') return [num(e.value)];
  if (e.op === 'bool') return [String(e.value)];
  if (e.op === 'name') return types.here ? [show(types.here[e.name])] : [{ code: e.name }];
  if (e.op === 'min') return ['the smaller of ', ...amount(e.args[0], types), ' and ', ...amount(e.args[1], types)];
  if (e.op === 'cond') return [...amount(e.args[1], types), ' if ', ...holds(e.args[0], types), ', otherwise ', ...amount(e.args[2], types)];
  if (e.op === 'call') return [{ code: e.name }, '(', ...join(e.args.map((a) => amount(a, types)), ', '), ')'];
  if (Object.hasOwn(ARITH, e.op)) {
    const side = (a, right) => {
      const p = amount(a, types);
      const loose = a.op === 'cond' || a.op === 'min' || (['+', '-'].includes(a.op) && (right ? e.op !== '+' : !['+', '-'].includes(e.op))) || (right && ['*', '/', '%'].includes(a.op) && ['/', '%'].includes(e.op));
      return loose ? paren(p) : p;
    };
    return [...side(e.args[0], false), ARITH[e.op], ...side(e.args[1], true)];
  }
  return holds(e, types);
}

/** A statement that is true or false, in words; `no` says its opposite. */
function holds(e, types, no = false) {
  const say = (x, n = no) => holds(x, types, n);
  if (e.op === 'not' || e.op === '!') return say(e.args[0], !no);
  if (e.op === 'bool') return [String(no ? !e.value : e.value)];
  if (e.op === 'name') return [...(no ? ['not '] : []), ...amount(e, types)];
  if (AND.includes(e.op) || OR.includes(e.op)) {
    const ops = AND.includes(e.op) ? AND : OR;
    // not (a and b) is (not a) or (not b).
    const word = (ops === AND) !== no ? ' and ' : ' or ';
    return join(flat(e, ops).map((x) => {
      const p = say(x);
      const inner = x.op === 'not' || x.op === '!' ? x.args[0] : x;
      return [...AND, ...OR, '→', '≡', 'cond'].includes(inner.op) && !simple(inner, types) ? paren(p) : p;
    }), word);
  }
  if (e.op === '≡' || e.op === 'eqb' || e.op === '==') {
    const [a, b] = e.args;
    if (isTruth(a, types) && isTruth(b, types)) {
      for (const [x, y] of [[a, b], [b, a]]) if (x.op === 'bool') return say(y, no !== !x.value);
      return [...say(a, false), no ? ' exactly when it is not the case that ' : ' exactly when ', ...say(b, false)];
    }
  }
  if (e.op === '→') {
    const [conditions, end] = implied(e);
    const p = ['if ', ...join(conditions.map((x) => { const q = say(x, false); return OR.includes(x.op) ? paren(q) : q; }), ' and '), ', then ', ...say(end, false)];
    return no ? ['it is not the case that ', ...p] : p;
  }
  if (e.op === 'forall') return ['for every whole number ', { code: e.name }, ', ', ...say(e.args[0], false)];
  const sign = e.op === '≡' ? '=' : COMPARE[e.op];
  if (sign) {
    // The number stands on the right and the result, alone, on the left: v0 ≤ 6, "the result is at most 6".
    let [a, b] = e.args, mark = no ? OPPOSITE[sign] : sign;
    const last = (x) => (x.op === 'number' ? 2 : isResult(x) ? 0 : 1);
    if (last(a) > last(b)) { [a, b] = [b, a]; mark = FLIPPED[mark] ?? mark; }
    if (isResult(a) && !types.here) return ['the result is ', PLAIN[mark], ...amount(b, types)];
    return [...amount(a, types), ` ${mark} `, ...amount(b, types)];
  }
  return no ? ['not ', ...paren(amount(e, types))] : amount(e, types);
}
const simple = (e, types) => e.op === '≡' && e.args.some((x) => x.op === 'bool' || !isTruth(x, types));
function implied(e) {
  const conditions = [];
  let at = e;
  while (at.op === '→') { conditions.push(at.args[0]); at = at.args[1]; }
  return [conditions.flatMap((c) => flat(c, AND)), at];
}

/**
 * A chain of `cond`s as cases, to be read from the top: the first case whose
 * `when` holds gives the value. `path` is every test on the way to the case
 * with the value it must have, so a page can mark the one that applies.
 */
function casesOf(e, types, given = [], path = []) {
  if (e.op !== 'cond') return [{ node: e, when: given.length ? join(given, ' and ') : null, value: isTruth(e, types) ? holds(e, types) : amount(e, types), path }];
  const [c, a, b] = e.args;
  const said = holds(c, types);
  const when = c.op === '||' ? paren(said) : said;
  return [...casesOf(a, types, [...given, a.op === 'cond' ? when : given.length ? when : said], [...path, [c, true]]), ...casesOf(b, types, given, [...path, [c, false]])];
}

/**
 * What one `ensures` clause says: { words } a whole sentence, or { words,
 * cases } where the sentence introduces a list of cases read from the top.
 */
export function ruleWords(contract, clause) {
  const types = typesOf(contract);
  const e = clause.clause;
  const one = (p) => ({ words: [...capital(p), '.'], cases: null });
  if (e.op === '≡' && e.args[0].op === 'name' && e.args[0].name === 'result') {
    const right = e.args[1];
    if (contract.result === 'bool' && right.op !== 'cond') return one(['the result is true exactly when ', ...holds(right, types)]);
    const cases = casesOf(right, types);
    if (cases.length > 2) return { words: ['The result is given by the first of these cases that applies.'], cases };
    if (cases.length === 2) return one(['the result is ', ...cases[0].value, ' if ', ...cases[0].when, ', otherwise ', ...cases[1].value]);
    return one(['the result is ', ...amount(right, types)]);
  }
  return one(holds(e, types));
}

/**
 * How one clause came out on one input, for the page to print beside it:
 * { required, returned } when the clause gives the result, else { said }, the
 * clause with the values put in. `check` is that clause's entry from
 * checkClauses, and `inputs` includes the result under its own name.
 */
export function clauseHere(contract, clause, check, inputs) {
  const types = typesOf(contract);
  const e = clause.clause;
  if (e.op === '≡' && isResult(e.args[0])) return { required: check.right, returned: check.left };
  if (check.sampled) return { said: 'worked out at a few whole numbers near these inputs' };
  types.here = inputs;
  if (e.op === '→') {
    const [conditions, end] = implied(e);
    const off = conditions.find((c) => check.seen.get(c) === false);
    if (off) return { said: `its condition is false here (${settledBy(off, check.seen)}), so it requires nothing` };
    const said = textOf(holds(end, types));
    return { said: /\d/.test(said) ? said : 'its condition is true here, and so is the rest' };
  }
  if (e.op === '≡' && isTruth(e.args[0], types) && isTruth(e.args[1], types)) {
    return { said: check.left === check.right ? `both sides are ${check.left}` : `one side is ${check.left}, the other ${check.right}` };
  }
  return { said: textOf(holds(e, types)) };
}
/** One part of a clause that came out false, with its values: "12 ≤ 10", "round_up is false". */
function settledBy(e, seen) {
  if (e.op === 'name') return `${e.name} is ${show(seen.get(e))}`;
  if (e.op === '≡' && e.args[1].op === 'bool') return settledBy(e.args[0], seen);
  if (e.op === 'not') return settledBy(e.args[0], seen);
  if (AND.includes(e.op)) return settledBy(e.args.find((x) => seen.get(x) === false) ?? e.args[0], seen);
  const sign = e.op === '≡' ? '=' : COMPARE[e.op];
  return sign ? `${show(seen.get(e.args[0]))} ${sign} ${show(seen.get(e.args[1]))}` : `it is ${seen.get(e)}`;
}
const capital = ([first, ...rest]) => (typeof first === 'string' ? [first.charAt(0).toUpperCase() + first.slice(1), ...rest] : [first, ...rest]);

/** One part of a rule in words, as the page writes it: a statement (`no`: its opposite) or a number. */
export const partWords = (contract, e, no = false) => { const types = typesOf(contract); return isTruth(e, types) && e.op !== 'name' && e.op !== 'bool' || no || (e.op === 'name' && isTruth(e, types)) ? holds(e, types, no) : amount(e, types); };

/** The case that gives the value on this run, from checkClauses' `seen`. */
export function caseAt(cases, seen) {
  return cases ? cases.findIndex((c) => c.path.every(([node, want]) => seen.get(node) === want)) : -1;
}

/* One run, line by line ------------------------------------------------------ */

const LONG = 34;
const BINDS = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 3, '<=': 3, '>': 3, '>=': 3, '+': 4, '-': 4, '*': 5, '/': 5, '%': 5 };
/** The part of an expression that was worked out, with values in place of names. */
function filled(e, seen) {
  if (e.op === 'number') return num(e.value);
  if (e.op === 'bool') return String(e.value);
  if (e.op === 'name') return show(seen.get(e));
  if (e.op === '!') return `!${e.args[0].args.length && e.args[0].op !== 'call' ? `(${filled(e.args[0], seen)})` : filled(e.args[0], seen)}`;
  if (e.op === 'call') return `${e.name}(${e.args.map((a) => filled(a, seen)).join(', ')})`;
  const reached = e.args.filter((a) => seen.has(a));
  return reached.map((a, i) => {
    const text = filled(a, seen);
    return Object.hasOwn(BINDS, a.op) && (BINDS[a.op] < BINDS[e.op] || (i && BINDS[a.op] === BINDS[e.op] && !['&&', '||', '+'].includes(e.op))) ? `(${text})` : text;
  }).join(` ${e.op} `);
}

function lastLeaf(e, seen) {
  if (e.op === 'name') return e;
  if (e.op !== '&&' && e.op !== '||') return null;
  const at = e.args.filter((a) => seen.has(a)).at(-1);
  return at ? lastLeaf(at, seen) : null;
}

/**
 * Why an expression came out as it did, short enough for the end of a code
 * line: the values in place of the names, or, where that would run long, the
 * one part that settled it.
 */
export function because(e, seen, room = LONG) {
  if (e.op === 'name') return e.name;
  if (!e.args.length) return '';
  const whole = filled(e, seen);
  // One yes-or-no input that settled it by itself is better named than printed as "false".
  if (whole === 'true' || whole === 'false') { const leaf = lastLeaf(e, seen); if (leaf) return leaf.name; }
  if (whole.length <= room) return whole;
  if (e.op === '&&' || e.op === '||') {
    const parts = flat(e, [e.op]);
    const stops = e.op === '||';
    const settled = parts.filter((p) => seen.has(p)).at(-1);
    if (seen.get(e) === stops) return because(settled, seen, room);
    return stops ? `none of the ${parts.length} parts is true` : parts.length === 2 ? 'both parts are true' : `all ${parts.length} parts are true`;
  }
  if (e.op === '!') return because(e.args[0], seen, room);
  return whole;
}

/**
 * What each line did, in the order it ran: { line, why, value, kind, names }.
 * `kind` is 'on' (a test that was false: the run goes on to the next line),
 * 'in' (true: the run goes into the braces) or 'return'. `names` are the
 * inputs whose values the line used.
 */
export function traceOf(run, room = LONG) {
  const out = [];
  for (const s of run.steps) {
    const last = out.at(-1);
    const names = new Set();
    const walk = (e) => { if (!run.seen.has(e)) return; if (e.op === 'name') names.add(e.name); e.args.forEach(walk); };
    walk(s.node);
    const why = because(s.node, run.seen, room);
    if (s.kind === 'if') out.push({ line: s.line, why, test: s.value, value: s.value, kind: s.value ? 'in' : 'on', names: [...names] });
    else if (last?.line === s.line && last.kind === 'in') Object.assign(last, { kind: 'return', value: s.value, sum: why, names: [...new Set([...last.names, ...names])] });
    else out.push({ line: s.line, why, value: s.value, kind: 'return', names: [...names] });
  }
  return out;
}

/** Where a run stopped without a result: the line whose arithmetic left the 32-bit range, or null. */
export function stopsAt(contract, run) {
  if (!run.problem) return null;
  let k = 0;
  const walk = (block) => {
    for (const s of block) {
      const step = run.steps[k++];
      if (!step) return s.line;
      if (s.kind !== 'if') return null;
      const inner = step.taken ? s.then : s.otherwise;
      const at = inner ? walk(inner) : null;
      if (at !== null) return at;
    }
    return null;
  };
  return walk(contract.body);
}

/** The lines of the function that can run: each `if`, each result. */
export function linesOf(contract) {
  const out = new Set();
  const visit = (s) => { out.add(s.line); if (s.kind === 'if') { s.then.forEach(visit); s.otherwise?.forEach(visit); } };
  contract.body.forEach(visit);
  return out;
}

/** Parts of the text that short-circuiting never reached: [from, to] places in the text. */
export function unreached(run) {
  const out = [];
  const walk = (e) => { if (!run.seen.has(e)) out.push([e.at, e.end]); else if (e.op !== 'call') e.args.forEach(walk); };
  run.steps.forEach((s) => walk(s.node));
  return out;
}

/** How many inputs a contract has, as a count with its unit: "16 combinations". */
export function domainWords(contract) {
  const u = contract.inputs.filter((x) => x.type === 'u32').length, n = contract.inputs.length;
  const size = (2n ** BigInt(n - u + 32 * u));
  const unit = n === 1 ? (u ? 'whole numbers' : 'values') : n === 2 && u === 2 ? 'pairs of whole numbers' : 'combinations of the inputs';
  return { size, unit, text: `${long(size)} ${unit}` };
}
/** A large count, in digits up to the trillions and as a power of ten above. */
export function long(n) {
  const digits = n.toLocaleString('en-GB');
  if (digits.length <= 26) return digits;
  const s = String(n);
  return `about ${s[0]}.${s[1]} × 10${[...String(s.length - 1)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')}`;
}

/** An input set as "a = 0, b = 720". */
export const inputWords = (contract, inputs) => contract.inputs.map((x) => `${x.name} = ${show(inputs[x.name])}`).join(', ');

/** Units, for the contracts whose recorded claim names them. */
const minute = (v) => (v < 1440 ? `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}` : `minute ${num(v)}, past the end of the day,`);
export const UNITS = { affinity_clock_distance: { input: minute, result: (v) => `${num(v)} minute${v === 1 ? '' : 's'}` } };

/**
 * The answer to the page's question on one set of inputs:
 * { value, on, first }. `on` is what the answer is for, as words and code;
 * `first` is true where the answer opens the line (Yes or No).
 *   says    name -> (value) => words for an input that stands for a Python value
 *   run     the run on these inputs, from runContract
 */
export function answerWords(contract, inputs, run, { says = new Map(), question = '', plan = null } = {}) {
  const units = UNITS[contract.name];
  const one = (x) => says.get(x.name)?.(inputs[x.name]) ?? [{ code: x.name }, ` = ${show(inputs[x.name])}`];
  const join = (list) => list.flatMap((words, i) => (i ? [i === list.length - 1 ? ' and ' : ', ', ...words] : words));
  const yes = typeof run.result === 'boolean';
  const value = run.problem ? 'no result' : yes ? (run.result ? 'Yes' : 'No') : units ? units.result(run.result) : /^(What|Which)\b/.test(question) ? `result ${num(run.result)}` : num(run.result);
  if (units) return { value, first: false, on: join(contract.inputs.map((x) => [units.input(inputs[x.name])])) };
  // Only the inputs this run read had a part in the answer.
  const read = new Set();
  for (const e of run.seen?.keys() ?? []) if (e.op === 'name') read.add(e.name);
  const used = contract.inputs.filter((x) => read.has(x.name));
  // A compiled predicate's numbers are read back into the Python values behind them.
  if (plan) { const words = plan.values(contract.inputs.map((x) => inputs[x.name]), used.map((x) => x.name)); if (words.length <= 3) return { value, first: true, on: join(words) }; }
  if (used.length <= 4) return { value, first: yes, on: join((used.length ? used : contract.inputs).map(one)) };
  // With more, the last one read is named when changing it alone turns the answer.
  const last = yes && [...read].at(-1), x = contract.inputs.find((k) => k.name === last);
  const other = x && (x.type === 'bool' ? [!inputs[last]] : [0, 1, 7, 13, U32_MAX, inputs[last] + 1, inputs[last] - 1].filter((v) => v >= 0 && v <= U32_MAX));
  const turns = !run.result && other?.some((v) => runContract(contract, { ...inputs, [last]: v }).result === !run.result);
  return { value, first: yes, on: turns ? [...one(x), `, and the other ${num(contract.inputs.length - 1)} inputs as in the table`] : [`the ${num(contract.inputs.length)} inputs in the table`] };
}
export { U32_MAX };
