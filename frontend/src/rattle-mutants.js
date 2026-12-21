// One-symbol changes to a proved function, and an input that shows each
// change breaks the contract.
//
// Rattle proved the function as written. This module asks what a reader
// would ask next: would the worked examples have noticed a slip? It changes
// one symbol of the body, runs the examples on the changed function, and
// looks for inputs whose answer an `ensures` clause rules out. One such
// input settles it: the contract is false of the changed function, so no
// proof of it exists.
//
//   mutants(contract)                 every one-symbol change of the body
//   judge(contract, mutant, examples) what the examples and the contract say
//
// tests/rattle-mutants.test.mjs runs this over all 877 contracts and holds the
// totals printed on the guide page (src/facts.js) to what it finds.

import { U32_MAX, checkClauses, edgeValues, parseContract, runContract, tokensOf, truthTable } from './rattle-eval.js';

const SWAPS = {
  '<': ['<='], '<=': ['<'], '>': ['>='], '>=': ['>'],
  '==': ['!='], '!=': ['=='], '&&': ['||'], '||': ['&&'],
  '+': ['-'], '-': ['+'], true: ['false'], false: ['true'],
};

/** The body's own tokens: everything after the contract's clauses. */
function bodyTokens(contract) {
  const first = contract.body[0].at, last = contract.body.at(-1).end;
  return tokensOf(contract.text).filter((k) => k.at >= first && k.at + k.t.length <= last);
}

/**
 * Every change of one symbol in the body: a comparison, a connective, a
 * negation dropped, a sum turned into a difference, a constant moved by one,
 * or one input written in place of another of the same type.
 */
export function mutants(contract) {
  const types = new Map(contract.inputs.map((x) => [x.name, x.type]));
  const out = [];
  const add = (token, to, kind) => {
    const text = contract.text.slice(0, token.at) + to + contract.text.slice(token.at + token.t.length);
    out.push({ kind, line: token.line, at: token.at, from: token.t, to, end: token.at + to.length, text });
  };
  for (const token of bodyTokens(contract)) {
    const { t } = token;
    if (Object.hasOwn(SWAPS, t)) for (const to of SWAPS[t]) add(token, to, 'symbol');
    else if (t === '!') add(token, '', 'negation');
    else if (/^\d+$/.test(t)) {
      if (Number(t) < U32_MAX) add(token, String(Number(t) + 1), 'number');
      if (Number(t) > 0) add(token, String(Number(t) - 1), 'number');
    } else if (types.has(t)) {
      for (const [name, type] of types) if (name !== t && type === types.get(t)) add(token, name, 'input');
    }
  }
  return out.map((m, index) => ({ index, ...m }));
}

/** Does the changed function's answer break the contract on these inputs? */
export function breaksAt(contract, changed, inputs) {
  const run = runContract(changed, inputs);
  if (run.problem) return { inputs, result: undefined, problem: run.problem, clauses: [], run };
  const clauses = checkClauses(contract, inputs, run.result).filter((c) => !c.holds);
  return clauses.length ? { inputs, result: run.result, problem: null, clauses, run } : null;
}

const COMPARES = new Set(['==', '!=', '<', '<=', '>', '>=', '≤', 'eqb', 'leb', 'ltb']);
/** For each input, the numbers the contract compares it with, and their neighbours. */
function comparedWith(contract) {
  const by = new Map(contract.inputs.map((x) => [x.name, new Set([0, 1])]));
  const walk = (e) => {
    if (COMPARES.has(e.op)) {
      const names = [], numbers = [];
      const gather = (n) => { if (n.op === 'name') names.push(n.name); else if (n.op === 'number') numbers.push(n.value); n.args.forEach(gather); };
      gather(e);
      for (const n of names) for (const v of numbers) for (const near of [v - 1, v, v + 1]) if (near >= 0 && near <= U32_MAX) by.get(n)?.add(near);
    }
    e.args.forEach(walk);
  };
  const visit = (s) => { if (s.kind === 'if') { walk(s.test); s.then.forEach(visit); s.otherwise?.forEach(visit); } else walk(s.value); };
  contract.body.forEach(visit);
  contract.ensures.forEach((c) => walk(c.clause));
  return by;
}

/** Inputs worth trying when there are too many to try them all. */
export function* candidates(contract, examples, limit) {
  let given = 0;
  for (const inputs of examples) { if (given >= limit) return; given += 1; yield inputs; }
  const words = edgeValues(contract);
  const seen = new Set(words);
  for (const inputs of examples) for (const v of Object.values(inputs)) if (typeof v === 'number') for (const n of [v - 1, v, v + 1]) if (n >= 0 && n <= U32_MAX) seen.add(n);
  const values = [...seen].sort((a, b) => a - b);
  // Move one or two inputs at a time away from each worked example: the
  // slip is nearly always visible close to one.
  const names = contract.inputs;
  const options = (x) => (x.type === 'bool' ? [false, true] : values);
  const bases = examples.length ? examples : [Object.fromEntries(names.map((x) => [x.name, x.type === 'bool' ? false : 0]))];
  near: for (const base of bases) {
    for (let i = 0; i < names.length; i += 1) {
      for (const a of options(names[i])) {
        for (let j = i; j < names.length; j += 1) {
          for (const b of j === i ? [a] : options(names[j])) {
            if (given >= limit) break near;
            given += 1;
            yield { ...base, [names[i].name]: a, [names[j].name]: b };
          }
        }
      }
    }
  }
  // Then combinations of the numbers each input is compared with, drawn in a
  // fixed order so that the same change always gets the same answer.
  const compared = comparedWith(contract);
  const pools = names.map((x) => (x.type === 'bool' ? [false, true] : [...compared.get(x.name)]));
  let state = 20261221;
  const draw = (n) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return Math.floor((state / 2 ** 32) * n); };
  for (let k = 0; k < limit; k += 1) yield Object.fromEntries(names.map((x, i) => [x.name, pools[i][draw(pools[i].length)]]));
}

/**
 * What becomes of one changed function.
 *   caught    the worked examples whose answer now breaks the contract
 *   missed    true when every worked example still passes
 *   counter   an input that breaks the contract, or null
 *   tried     how many inputs were looked at to find it
 *   complete  true when that was every input there is
 */
export function judge(contract, mutant, examples, { limit = 12000 } = {}) {
  const changed = parseContract(mutant.text, '');
  changed.helpers = new Map([...contract.helpers, [changed.name, changed]]);
  const caught = [];
  examples.forEach((inputs, index) => { if (breaksAt(contract, changed, inputs)) caught.push(index); });
  const first = caught.length ? breaksAt(contract, changed, examples[caught[0]]) : null;
  if (first) return { changed, caught, missed: false, counter: first, tried: examples.length, complete: false };
  const table = truthTable(contract);
  let tried = 0;
  const source = table ? table.map((row) => row.inputs) : candidates(contract, examples, limit);
  for (const inputs of source) {
    tried += 1;
    const counter = breaksAt(contract, changed, inputs);
    if (counter) return { changed, caught, missed: true, counter, tried, complete: false };
  }
  return { changed, caught, missed: true, counter: null, tried, complete: Boolean(table) };
}
