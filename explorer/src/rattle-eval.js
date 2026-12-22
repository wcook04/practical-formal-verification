// Runs a Rattle contract in the browser, so a reader can set the inputs and
// watch the function take its branches. It proves nothing: Rattle did that.
// This module only parses the contract text the API serves and evaluates it.
//
//   const c = parseContract(rule.contract_text.text, helperText);
//   const r = runContract(c, { total: 3, case_guards: 7 });
//   r.result            10
//   r.steps             what ran, line by line, with the value of each test
//   checkClauses(c, env)  every `ensures` clause with both sides worked out
//
// Two sets of number rules, and they differ:
//   the function body   unsigned 32-bit integers; a result outside
//                       0 to 4,294,967,295 is an error (as in
//                       scripts/check/rattle_codegen.py, _checked_u32)
//   the `ensures` text  whole numbers with no upper bound, where a
//                       subtraction that would go below zero gives zero
//
// tests/rattle-eval.test.mjs runs every recorded example of every contract
// through this file and compares the results.

export const U32_MAX = 4294967295;

const TOKEN = /\/\/[^\n]*|\s+|[A-Za-z_]\w*|\d+|&&|\|\||==|!=|<=|>=|->|[^\s]/gu;
const PRECEDENCE = { '→': 0, '×': 1, '≡': 2, '||': 3, '&&': 4, '≤': 5, '<': 5, '>': 5, '==': 5, '!=': 5, '<=': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7 };
const APPLIED = { cond: 3, leb: 2, ltb: 2, eqb: 2, not: 1, min: 2 };

function lex(text) {
  const tokens = [];
  let line = 0, start = 0;
  for (const m of text.matchAll(TOKEN)) {
    const t = m[0];
    if (/^\s/.test(t)) {
      for (let i = 0; i < t.length; i += 1) if (t[i] === '\n') { line += 1; start = m.index + i + 1; }
    } else if (!t.startsWith('//')) {
      tokens.push({ t, line, at: m.index, col: m.index - start });
    }
  }
  return tokens;
}
/** The text's symbols, each with its line and its place in the text. */
export const tokensOf = lex;

class Parser {
  constructor(text) { this.text = text; this.tokens = lex(text); this.i = 0; }
  peek(k = 0) { return this.tokens[this.i + k]?.t; }
  next(want) {
    const tok = this.tokens[this.i];
    if (!tok || (want !== undefined && tok.t !== want)) {
      throw new SyntaxError(`Rattle text: expected ${want ?? 'more text'}, found ${tok ? `"${tok.t}" on line ${tok.line + 1}` : 'the end'}`);
    }
    this.i += 1;
    return tok;
  }
  /** Every node keeps the span of text it was read from. */
  node(first, fields) {
    const last = this.tokens[this.i - 1];
    return { ...fields, line: first.line, at: first.at, end: last.at + last.t.length };
  }

  atom() {
    const first = this.next();
    const t = first.t;
    if (t === '!') { const of = this.atom(); return this.node(first, { op: '!', args: [of] }); }
    if (t === '(') {
      // "(bound : ℕ) → ..." holds for every whole number called bound.
      if (this.peek(1) === ':') {
        const name = this.next().t;
        this.next(':'); this.next('ℕ'); this.next(')'); this.next('→');
        const body = this.expr();
        return this.node(first, { op: 'forall', name, args: [body] });
      }
      const inner = this.expr();
      this.next(')');
      return { ...inner, at: first.at, end: this.tokens[this.i - 1].at + 1, line: first.line, grouped: true };
    }
    if (/^\d+$/.test(t)) return this.node(first, { op: 'number', value: Number(t), args: [] });
    if (t === 'true' || t === 'false') return this.node(first, { op: 'bool', value: t === 'true', args: [] });
    if (!/^[A-Za-z_]/.test(t)) throw new SyntaxError(`Rattle text: unexpected "${t}" on line ${first.line + 1}`);
    if (this.peek() === '(' && !this.spaced()) {
      this.next('(');
      const args = [];
      while (this.peek() !== ')') { args.push(this.expr()); if (this.peek() === ',') this.next(); }
      this.next(')');
      return this.node(first, { op: 'call', name: t, args });
    }
    return this.node(first, { op: 'name', name: t, args: [] });
  }
  /** Is there a space before the next token? `f(x)` is a call, `leb (x)` is not. */
  spaced() { const a = this.tokens[this.i - 1], b = this.tokens[this.i]; return a.at + a.t.length !== b.at; }

  applied() {
    const t = this.peek();
    if (!Object.hasOwn(APPLIED, t)) return this.atom();
    const first = this.next();
    const args = [];
    for (let k = 0; k < APPLIED[t]; k += 1) args.push(this.atom());
    return this.node(first, { op: t, args });
  }
  expr(min = 0) {
    const first = this.tokens[this.i];
    if (!first) this.next();
    let left = this.applied();
    while (Object.hasOwn(PRECEDENCE, this.peek()) && PRECEDENCE[this.peek()] >= min) {
      const op = this.next().t;
      const right = this.expr(op === '→' ? PRECEDENCE[op] : PRECEDENCE[op] + 1);
      left = this.node(first, { op, args: [left, right] });
    }
    return left;
  }

  block() {
    this.next('{');
    const out = [];
    while (this.peek() !== '}') out.push(this.statement());
    this.next('}');
    return out;
  }
  statement() {
    const first = this.tokens[this.i];
    if (this.peek() === 'if') {
      this.next();
      const test = this.expr();
      const then = this.block();
      let otherwise = null;
      if (this.peek() === 'else') { this.next(); otherwise = this.block(); }
      return this.node(first, { kind: 'if', test, then, otherwise });
    }
    const word = this.peek() === 'return';
    if (word) this.next();
    const value = this.expr();
    if (this.peek() === ';') this.next();
    return this.node(first, { kind: 'return', word, value });
  }
  fn() {
    const first = this.next('fn');
    const name = this.next().t;
    this.next('(');
    const inputs = [];
    while (this.peek() !== ')') {
      const input = this.next().t;
      this.next(':');
      inputs.push({ name: input, type: this.next().t });
      if (this.peek() === ',') this.next();
    }
    this.next(')'); this.next('->');
    const result = this.next().t;
    const ensures = [];
    while (this.peek() === 'ensures') {
      const start = this.next();
      const label = this.peek() === '{' ? null : this.next().t;
      this.next('{');
      const clause = this.expr();
      this.next('}');
      ensures.push(this.node(start, { name: label, clause, text: this.text.slice(clause.at, clause.end) }));
    }
    const body = this.block();
    return this.node(first, { name, inputs, result, ensures, body });
  }
}

/** Every function in a Rattle source text, by name. */
export function parseFunctions(text) {
  const out = new Map();
  if (!text) return out;
  const p = new Parser(text);
  while (p.i < p.tokens.length) {
    // Attributes and linkage words stand before some functions; skip to `fn`.
    if (p.peek() !== 'fn') { p.next(); continue; }
    const f = p.fn();
    out.set(f.name, f);
  }
  return out;
}

/**
 * One contract, ready to run. `helpers` is the source text of the shared
 * functions its body calls (the rule record's `helper_text`), if any.
 */
export function parseContract(text, helpers = '') {
  const known = parseFunctions(helpers);
  const own = [...parseFunctions(text).values()];
  if (!own.length) throw new SyntaxError('Rattle text: no function in it');
  const f = own.at(-1);
  for (const other of own) known.set(other.name, other);
  const missing = new Set();
  const walk = (e) => { if (e.op === 'call' && !known.has(e.name)) missing.add(e.name); e.args.forEach(walk); };
  const visit = (s) => { if (s.kind === 'if') { walk(s.test); s.then.forEach(visit); s.otherwise?.forEach(visit); } else walk(s.value); };
  f.body.forEach(visit);
  return { ...f, text, lines: text.replace(/\n$/, '').split('\n'), helpers: known, missing: [...missing] };
}

/** A value outside the unsigned 32-bit range, where a body has no answer. */
export class RangeProblem extends Error {}

const checked = (n) => {
  if (n < 0 || n > U32_MAX || !Number.isFinite(n)) throw new RangeProblem(`${n} is outside 0 to ${U32_MAX}`);
  return n;
};
const safe = (n) => { if (!Number.isSafeInteger(n)) throw new RangeProblem('too large to work out exactly here'); return n; };

function evaluate(e, env, ctx) {
  const v = (k) => evaluate(e.args[k], env, ctx);
  let out;
  switch (e.op) {
    case 'number': case 'bool': out = e.value; break;
    case 'name':
      if (!Object.hasOwn(env, e.name)) throw new ReferenceError(`Rattle text: no value for "${e.name}"`);
      out = env[e.name]; break;
    case '!': case 'not': out = !v(0); break;
    case '&&': out = v(0) && v(1); break;
    case '||': out = v(0) || v(1); break;
    case '→': out = !v(0) || v(1); break;
    case '×': out = v(0) && v(1); break;
    case 'cond': out = v(0) ? v(1) : v(2); break;
    case '≡': case '==': case 'eqb': out = v(0) === v(1); break;
    case '!=': out = v(0) !== v(1); break;
    case '≤': case '<=': case 'leb': out = v(0) <= v(1); break;
    case '<': case 'ltb': out = v(0) < v(1); break;
    case '>': out = v(0) > v(1); break;
    case '>=': out = v(0) >= v(1); break;
    case 'min': out = Math.min(v(0), v(1)); break;
    case '+': out = ctx.body ? checked(v(0) + v(1)) : safe(v(0) + v(1)); break;
    case '-': out = ctx.body ? checked(v(0) - v(1)) : Math.max(0, v(0) - v(1)); break;
    case '*': out = ctx.body ? checked(v(0) * v(1)) : safe(v(0) * v(1)); break;
    case '/': { const d = v(1); if (!d && ctx.body) throw new RangeProblem('division by zero'); out = d ? Math.floor(v(0) / d) : 0; break; }
    case '%': { const d = v(1); if (!d && ctx.body) throw new RangeProblem('division by zero'); out = d ? v(0) % d : v(0); break; }
    case 'call': {
      const f = ctx.helpers.get(e.name);
      if (!f) throw new ReferenceError(`Rattle text: "${e.name}" is not among the served helpers`);
      const args = Object.fromEntries(f.inputs.map((input, k) => [input.name, v(k)]));
      out = execute(f.body, args, { ...ctx, seen: null, steps: null }).value;
      break;
    }
    default: throw new SyntaxError(`Rattle text: cannot work out "${e.op}"`);
  }
  // Which parts were reached, and their values: `a && b` never reaches b when a is false.
  ctx.seen?.set(e, out);
  return out;
}

function execute(block, env, ctx) {
  for (const s of block) {
    if (s.kind === 'if') {
      const value = evaluate(s.test, env, ctx);
      ctx.steps?.push({ kind: 'if', line: s.line, node: s.test, value, taken: value });
      const inner = value ? s.then : s.otherwise;
      const out = inner ? execute(inner, env, ctx) : null;
      if (out) return out;
    } else {
      const value = evaluate(s.value, env, ctx);
      ctx.steps?.push({ kind: 'return', line: s.line, node: s.value, value });
      return { value };
    }
  }
  return null;
}

/**
 * Run the function on one set of inputs. Returns the result, the steps it
 * took in order, and `seen`: the value of each part of the text it reached.
 * A body never leaves the 32-bit range on inputs inside it (Rattle proves
 * that), so `problem` stays null for every served contract.
 */
export function runContract(contract, inputs) {
  const steps = [], seen = new Map();
  try {
    const out = execute(contract.body, inputs, { body: true, helpers: contract.helpers, steps, seen });
    return { result: out?.value, steps, seen, problem: out ? null : 'the function returned nothing' };
  } catch (error) {
    if (!(error instanceof RangeProblem)) throw error;
    return { result: undefined, steps, seen, problem: error.message };
  }
}

/** Points at which to try a clause that ranges over every whole number. */
function samplePoints(env) {
  const near = Object.values(env).filter((x) => typeof x === 'number').flatMap((x) => [x - 1, x, x + 1]);
  return [...new Set([0, 1, 2, U32_MAX - 2, U32_MAX - 1, U32_MAX, ...near])].filter((x) => x >= 0);
}

/**
 * Every `ensures` clause for one set of inputs and the result. `holds` is
 * true or false; `sampled` marks a clause about every whole number, which
 * can only be tried at a few of them here. For `result ≡ e` the two sides
 * are given as `left` and `right`.
 */
export function checkClauses(contract, inputs, result) {
  const env = { ...inputs, result };
  return contract.ensures.map((c) => {
    const seen = new Map();
    const ctx = { body: false, helpers: contract.helpers, seen };
    const e = c.clause;
    if (e.op === 'forall') {
      const holds = samplePoints(env).every((n) => evaluate(e.args[0], { ...env, [e.name]: n }, { ...ctx, seen: null }));
      return { name: c.name, text: c.text, line: c.line, holds, sampled: true, seen };
    }
    const holds = evaluate(e, env, ctx);
    const sides = e.op === '≡' ? { left: seen.get(e.args[0]), right: seen.get(e.args[1]) } : {};
    // P → Q with P false asks nothing of this input.
    const idle = e.op === '→' && seen.get(e.args[0]) === false;
    return { name: c.name, text: c.text, line: c.line, holds, sampled: false, idle, ...sides, seen };
  });
}

/** Counts of each input type, and how many input combinations there are. */
export function domainOf(contract) {
  const bools = contract.inputs.filter((x) => x.type === 'bool').length;
  const words = contract.inputs.length - bools;
  return { bools, words, bits: bools + 32 * words, size: 2n ** BigInt(bools + 32 * words), complete: words === 0 };
}

/** Every row of an all-Boolean contract: 2^n inputs with their results. */
export function truthTable(contract) {
  const { bools, complete } = domainOf(contract);
  if (!complete) return null;
  const rows = [];
  for (let k = 0; k < 2 ** bools; k += 1) {
    const inputs = Object.fromEntries(contract.inputs.map((x, i) => [x.name, Boolean((k >> (bools - 1 - i)) & 1)]));
    rows.push({ index: k, inputs, result: runContract(contract, inputs).result });
  }
  return rows;
}

/** The whole numbers written in the contract, with their neighbours: where its answers change. */
export function edgeValues(contract) {
  const found = new Set([0, 1, U32_MAX]);
  const walk = (e) => { if (e.op === 'number') found.add(e.value); e.args.forEach(walk); };
  const visit = (s) => { if (s.kind === 'if') { walk(s.test); s.then.forEach(visit); s.otherwise?.forEach(visit); } else walk(s.value); };
  contract.body.forEach(visit);
  contract.ensures.forEach((c) => walk(c.clause));
  return [...new Set([...found].flatMap((n) => [n - 1, n, n + 1]))].filter((n) => n >= 0 && n <= U32_MAX).sort((a, b) => a - b);
}
