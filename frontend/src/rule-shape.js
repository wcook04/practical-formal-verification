// What kind of statement a contract's rule makes, read off its text. Rules
// written for quite different programs often have the same build: "yes only
// when every condition holds" is by far the commonest. This file sorts them
// by that build and says it in plain words. No DOM here.
//
// A condition is any part of the rule that reads one input only: `loaded`,
// `not loaded`, `count is 3 or 5` and `age is at most 60` are one condition
// each.

import { parseFunctions } from './rattle-eval.js';

export const SHAPES = [
  { id: 'every', label: 'Yes only when every condition holds', short: 'Every condition holds', says: 'The answer is yes only when all the conditions hold. One that fails makes it no.' },
  { id: 'any', label: 'Yes when at least one condition holds', short: 'At least one holds', says: 'The answer is yes as soon as one of the conditions holds.' },
  { id: 'mixed', label: 'Yes for some mixtures of conditions', short: 'Mixed conditions', says: 'Some conditions must hold together and others stand in for each other, or two inputs are compared.' },
  { id: 'one', label: 'Yes or no from one input', short: 'One input', says: 'The answer depends on a single input: what type it has, or whether it is past a limit.' },
  { id: 'count', label: 'Counts one more, or not', short: 'Counts one more', says: 'A running total goes up by one when the conditions hold and stops at the largest number that fits.' },
  { id: 'sum', label: 'Adds or subtracts', short: 'Adds or subtracts', says: 'Two or more numbers are added or subtracted. A sum stops at the largest number that fits and a difference stops at zero.' },
  { id: 'step', label: 'Picks a number from a list', short: 'Picks from a list', says: 'The answer is one of a few fixed numbers, such as the next step of a job or the code of the first check that failed.' },
  { id: 'number', label: 'Works out another number', short: 'Other numbers', says: 'The answer is a number worked out in some other way: a distance, a rounding, a larger or a smaller of two.' },
];
export const SHAPE = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

const AND = new Set(['&&', '∧']), OR = new Set(['||', '∨']), NOT = new Set(['not', '!', '¬']);
const kids = (e) => e.args || [];
function reads(e, out = new Set()) {
  if (e.op === 'name') { if (e.name !== 'result') out.add(e.name); } else for (const k of kids(e)) reads(k, out);
  return out;
}
const some = (e, test) => test(e) || kids(e).some((k) => some(k, test));

/** The condition tree of a yes-or-no statement, with `not` moved inwards: { join: 'and' | 'or', parts } or { on: Set of inputs }. */
function tree(e, flipped = false) {
  if (NOT.has(e.op)) return tree(e.args[0], !flipped);
  const on = reads(e);
  if (on.size > 1 && (AND.has(e.op) || OR.has(e.op))) {
    const join = AND.has(e.op) !== flipped ? 'and' : 'or';
    const parts = e.args.map((a) => tree(a, flipped)).flatMap((t) => (t.join === join ? t.parts : [t]));
    // Tests of one input that stand side by side are one condition on it.
    const seen = new Map(), out = [];
    for (const p of parts) {
      const key = !p.join && p.on.size === 1 && !p.odd ? [...p.on][0] : null;
      if (key === null) out.push(p); else if (!seen.has(key)) { seen.set(key, p); out.push(p); }
    }
    return out.length === 1 ? out[0] : { join, parts: out, on };
  }
  // Two inputs compared, or a choice between statements, is no plain condition.
  return { on, odd: on.size > 1 };
}

/** The right-hand side of `result ≡ ...`, or null for a rule written another way. */
function answer(contract) {
  for (const c of contract.ensures) {
    const e = c.clause;
    if (e?.op === '≡' && e.args[0]?.op === 'name' && e.args[0].name === 'result') return e.args[1];
  }
  return null;
}

/** The possible answers of a rule: what stands in its branches, not in its tests. */
const leaves = (e) => (e.op === 'cond' ? [...leaves(e.args[1]), ...leaves(e.args[2])] : [e]);
const same = (a, b) => a.op === b.op && a.name === b.name && a.value === b.value && kids(a).length === kids(b).length && kids(a).every((k, i) => same(k, kids(b)[i]));
const isOne = (e) => e.op === 'number' && e.value === 1;

/** { shape, conditions }: the id of one of SHAPES, and how many conditions a yes-or-no rule has. */
export function shapeOf(contract) {
  const e = answer(contract), inputs = contract.inputs.length;
  if (contract.result === 'bool') {
    if (inputs === 1) return { shape: 'one', conditions: 1 };
    if (!e) return { shape: 'mixed', conditions: inputs };
    const t = tree(e);
    if (!t.join) return { shape: t.on.size <= 1 ? 'one' : 'mixed', conditions: Math.max(1, t.on.size) };
    if (t.parts.every((p) => !p.join && !p.odd)) return { shape: t.join === 'and' ? 'every' : 'any', conditions: t.parts.length };
    return { shape: 'mixed', conditions: inputs };
  }
  if (!e) return { shape: 'number', conditions: inputs };
  const ends = leaves(e), moving = ends.filter((x) => x.op !== 'number');
  if (!moving.length) return { shape: 'step', conditions: inputs };
  const next = moving.find((x) => x.op === '+' && x.args.some(isOne));
  if (next) {
    const from = next.args.find((x) => !isOne(x));
    if (from.op === 'name' && moving.every((x) => same(x, next) || same(x, from))) return { shape: 'count', conditions: inputs };
  }
  const plain = (x) => ['name', 'number', 'bool', 'cond', '+', '-'].includes(x.op) && (x.op === 'cond' ? leaves(x).every((k) => k.op === 'number' || plain(k)) : kids(x).every(plain));
  if (moving.some((x) => x.op === '+' || x.op === '-') && moving.every(plain)) return { shape: 'sum', conditions: inputs };
  return { shape: 'number', conditions: inputs };
}

/**
 * The shape of a contract from its text as served. Only the first line and
 * the rules are read, so a whole list of them takes a moment.
 */
export function shapeOfText(text) {
  const at = String(text).search(/\n\{\n/);
  const f = [...parseFunctions(at < 0 ? text : `${text.slice(0, at)} { 0 }`).values()].at(-1);
  return shapeOf(f);
}

/** Every contract's shape: Map name -> { shape, conditions }. Reads a few at a time, so the page stays responsive. */
export async function shapesOf(contracts, { signal } = {}) {
  const out = new Map();
  let until = performance.now() + 8;
  for (const [name, record] of Object.entries(contracts)) {
    try { out.set(name, shapeOfText(record.text)); } catch { out.set(name, { shape: 'number', conditions: 0 }); }
    if (performance.now() > until) {
      await new Promise((go) => setTimeout(go, 0));
      if (signal?.aborted) return out;
      until = performance.now() + 8;
    }
  }
  return out;
}
