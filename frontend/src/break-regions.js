// The inputs of a function cut into regions, on each of which its answer is
// one formula. The bodies of these contracts only compare, add and subtract,
// so every branch turns on a straight line through the square of inputs, and
// the square falls into pieces with straight edges. Three things follow:
//
//   a picture that is exact at every zoom, from 4,294,967,296 numbers to 20
//   the number of inputs on which a changed function is wrong, exactly
//   the smallest of those pieces, which no sample would land on
//
// Pure: no page, no clock. tests/break.test.mjs compares the pieces and the
// counts with instrument-check.js, input by input, in windows all over the
// square. A contract that divides, or multiplies by a large number, has no
// such pieces here: regionsOf then returns null and the page samples instead.

import { U32_MAX } from './rattle-eval.js';

export const NONE = 'none';
class Curved extends Error {}

/* A number is a formula a·x + b·y + c. */
const plain = (c) => ({ a: 0, b: 0, c });
const sum = (p, q, k = 1) => ({ a: p.a + k * q.a, b: p.b + k * q.b, c: p.c + k * q.c });
const times = (p, k) => ({ a: p.a * k, b: p.b * k, c: p.c * k });
const fixed = (p) => p.a === 0 && p.b === 0;
export const valueAt = (v, x, y) => (typeof v === 'object' ? v.a * x + v.b * y + v.c : v);

/** The part of a polygon on which a·x + b·y + c ≤ 0. Corners are [x, y]. */
export function clip(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const s = a * p[0] + b * p[1] + c, t = a * q[0] + b * q[1] + c;
    if (s <= 0) out.push(p);
    if ((s < 0 && t > 0) || (s > 0 && t < 0)) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  }
  return out;
}
// A point that meets every limit lies at least 0.5 / √(a² + b²) inside each
// edge. With no slope steeper than STEEP that leaves room for a small disc, so
// a part with less area than this holds no input and can be dropped.
const STEEP = 8;
const thin = (poly) => {
  if (poly.length < 3) return true;
  let twice = 0;
  const [ox, oy] = poly[0];
  for (let i = 1; i + 1 < poly.length; i += 1) twice += (poly[i][0] - ox) * (poly[i + 1][1] - oy) - (poly[i + 1][0] - ox) * (poly[i][1] - oy);
  return Math.abs(twice) < 1e-4;
};

/**
 * The square of two inputs, or the line of one, in pieces.
 *   regionsOf(contract, changed, { x, y, held })
 * `x` and `y` name the inputs drawn (y may be null) and `held` gives every
 * other input a value. Each piece is
 *   { value, was, wrong, poly, limits }
 * the changed function's answer and the proved function's, both true, false,
 * NONE or a formula; whether a rule is broken there; its corners, where the
 * input (x, y) is the unit square centred on that point; and its edges as
 * [a, b, c], each meaning a·x + b·y + c ≤ 0 over whole numbers.
 */
export function regionsOf(contract, changed, { x, y = null, held = {} }, most = 6000) {
  const top = U32_MAX;
  let steps = 0;
  const whole = { limits: [], poly: [[-0.5, -0.5], [top + 0.5, -0.5], [top + 0.5, y ? top + 0.5 : 0.5], [-0.5, y ? top + 0.5 : 0.5]] };
  /** Two parts: where f ≤ 0, and where f ≥ 1. Over whole numbers nothing lies between. */
  const split = (R, f, yes, no) => {
    if (fixed(f)) { (f.c <= 0 ? yes : no)(R); return; }
    if ((steps += 1) > most) throw new Curved('too many pieces');
    if (Math.abs(f.a) > STEEP || Math.abs(f.b) > STEEP) throw new Curved('too steep to cut safely');
    const low = clip(R.poly, f.a, f.b, f.c - 0.5), high = clip(R.poly, -f.a, -f.b, 0.5 - f.c);
    if (!thin(low)) yes({ limits: [...R.limits, [f.a, f.b, f.c]], poly: low });
    if (!thin(high)) no({ limits: [...R.limits, [-f.a, -f.b, 1 - f.c]], poly: high });
  };
  const inRange = (v, R, ctx, k) => split(R, times(v, -1), (S) => split(S, sum(v, plain(top), -1), (T) => k(v, T), (T) => ctx.stop(T)), (S) => ctx.stop(S));
  const COMPARE = {
    '<=': (f, R, k) => split(R, f, (S) => k(true, S), (S) => k(false, S)),
    '<': (f, R, k) => split(R, sum(f, plain(1)), (S) => k(true, S), (S) => k(false, S)),
    '==': (f, R, k) => split(R, f, (S) => split(S, times(f, -1), (T) => k(true, T), (T) => k(false, T)), (S) => k(false, S)),
  };
  const compare = (op, p, q, R, k) => {
    if (typeof p !== 'object') { k(op === '!=' ? p !== q : p === q, R); return; }
    if (op === '>=') COMPARE['<='](sum(q, p, -1), R, k);
    else if (op === '>') COMPARE['<'](sum(q, p, -1), R, k);
    else if (op === '!=') COMPARE['=='](sum(p, q, -1), R, (v, S) => k(!v, S));
    else COMPARE[op](sum(p, q, -1), R, k);
  };
  const SAME = { '≡': '==', eqb: '==', '≤': '<=', leb: '<=', ltb: '<' };
  /** Works `e` out on the region, calling `k(value, part)` for each part it splits into. */
  const work = (e, env, R, ctx, k) => {
    const two = (then) => work(e.args[0], env, R, ctx, (p, S) => work(e.args[1], env, S, ctx, (q, T) => then(p, q, T)));
    const op = SAME[e.op] ?? e.op;
    switch (op) {
      case 'number': k(plain(e.value), R); return;
      case 'bool': k(e.value, R); return;
      case 'name': k(env[e.name], R); return;
      case '!': case 'not': work(e.args[0], env, R, ctx, (v, S) => k(!v, S)); return;
      case '&&': case '×': work(e.args[0], env, R, ctx, (v, S) => (v ? work(e.args[1], env, S, ctx, k) : k(false, S))); return;
      case '||': work(e.args[0], env, R, ctx, (v, S) => (v ? k(true, S) : work(e.args[1], env, S, ctx, k))); return;
      case '→': work(e.args[0], env, R, ctx, (v, S) => (v ? work(e.args[1], env, S, ctx, k) : k(true, S))); return;
      case 'cond': work(e.args[0], env, R, ctx, (v, S) => work(e.args[v ? 1 : 2], env, S, ctx, k)); return;
      case 'min': two((p, q, S) => split(S, sum(p, q, -1), (T) => k(p, T), (T) => k(q, T))); return;
      case '+': two((p, q, S) => { const v = sum(p, q); if (ctx.body) inRange(v, S, ctx, k); else k(v, S); }); return;
      case '-': two((p, q, S) => { const v = sum(p, q, -1); if (ctx.body) inRange(v, S, ctx, k); else split(S, v, (T) => k(plain(0), T), (T) => k(v, T)); }); return;
      case '*': two((p, q, S) => { if (!fixed(p) && !fixed(q)) throw new Curved('two inputs multiplied'); const v = fixed(p) ? times(q, p.c) : times(p, q.c); if (ctx.body) inRange(v, S, ctx, k); else k(v, S); }); return;
      case 'call': {
        const f = contract.helpers.get(e.name), inner = {};
        if (!f) throw new Curved('an unknown function');
        const arg = (i, S) => (i === f.inputs.length ? run(f.body, 0, inner, S, ctx, k, () => {}) : work(e.args[i], env, S, ctx, (v, T) => { inner[f.inputs[i].name] = v; arg(i + 1, T); }));
        arg(0, R);
        return;
      }
      default:
        if (['<=', '<', '>', '>=', '==', '!='].includes(op)) { two((p, q, S) => compare(op, p, q, S, k)); return; }
        throw new Curved(`"${e.op}" has no straight edges`);
    }
  };
  /** Runs a list of statements; `after` is what follows when none of them returns. */
  const run = (list, i, env, R, ctx, k, after) => {
    if (i === list.length) { after(R); return; }
    const s = list[i], on = (S) => run(list, i + 1, env, S, ctx, k, after);
    if (s.kind !== 'if') { work(s.value, env, R, ctx, k); return; }
    work(s.test, env, R, ctx, (v, S) => (v ? run(s.then, 0, env, S, ctx, k, on) : s.otherwise ? run(s.otherwise, 0, env, S, ctx, k, on) : on(S)));
  };
  const env = Object.fromEntries(contract.inputs.map((n) => [n.name, n.name === x ? { a: 1, b: 0, c: 0 } : n.name === y ? { a: 0, b: 1, c: 0 } : typeof held[n.name] === 'number' ? plain(held[n.name]) : Boolean(held[n.name])]));
  const answer = (f, R, k) => run(f.body, 0, { ...env }, R, { body: true, stop: (S) => k(NONE, S) }, k, (S) => k(NONE, S));
  // A clause `result ≡ …` settles the answer, and the function as written is
  // proved to give it. Where the changed function gives the same answer every
  // clause holds, and where it gives another that clause is false.
  const settled = contract.ensures.some((c) => c.clause.op === '≡' && c.clause.args[0].op === 'name' && c.clause.args[0].name === 'result');
  const out = [];
  const keep = (value, was, wrong, R) => out.push({ value, was, wrong, limits: R.limits, poly: R.poly });
  const judge = (value, was, R) => {
    if (value === NONE) { keep(value, was, true, R); return; }
    if (settled) { keep(value, was, true, R); return; }
    const rules = (i, S) => (i === contract.ensures.length ? keep(value, was, false, S) : work(contract.ensures[i].clause, { ...env, result: value }, S, { body: false }, (v, T) => (v ? rules(i + 1, T) : keep(value, was, true, T))));
    rules(0, R);
  };
  try {
    answer(contract, whole, (was, R) => (changed === contract ? keep(was, was, false, R) : answer(changed, R, (value, S) => {
      if (value === was) keep(value, was, false, S);
      else if (typeof value === 'object' && typeof was === 'object') {
        const f = sum(value, was, -1);
        split(S, f, (T) => split(T, times(f, -1), (U) => keep(value, was, false, U), (U) => judge(value, was, U)), (T) => judge(value, was, T));
      } else judge(value, was, S);
    })));
  } catch (error) {
    if (error instanceof Curved) return null;
    throw error;
  }
  return out.filter((p) => !p.wrong || countIn(p.limits, box(Boolean(y))) > 0n);
}
const box = (two) => ({ x: [0, U32_MAX], y: two ? [0, U32_MAX] : [0, 0] });

/** Σ floor((a·i + b) / m) for i from 0 to n − 1, in whole numbers, without a loop over i. */
export function floorSum(n, m, a, b) {
  let out = 0n;
  if (n <= 0n) return 0n;
  // Bring a and b into 0…m−1 first; the rest is Euclid's division, step by step.
  const down = (v) => { const r = ((v % m) + m) % m; return [(v - r) / m, r]; };
  let q;
  [q, a] = down(a); out += (q * n * (n - 1n)) / 2n;
  [q, b] = down(b); out += q * n;
  while (a > 0n) {
    const last = a * n + b;
    if (last < m) break;
    n = last / m; b = last % m;
    [m, a] = [a, m];
    out += ((a / m) * n * (n - 1n)) / 2n; a %= m;
    out += (b / m) * n; b %= m;
  }
  return out;
}

/**
 * How many whole-number points meet every limit inside a box: for each x the
 * y that fit run from the highest lower edge to the lowest upper edge, and
 * between two crossings of those edges the same pair is in force.
 */
export function countIn(limits, { x: [x0, x1], y: [y0, y1] }) {
  let lo = x0, hi = x1;
  // Each edge as y ≤ (p·x + q) / r or y ≥ (p·x + q) / r, with r above zero.
  const under = [[0, y1, 1]], over = [[0, y0, 1]];
  for (const [a, b, c] of limits) {
    if (b > 0) under.push([-a, -c, b]);
    else if (b < 0) over.push([a, c, -b]);
    else if (a > 0) hi = Math.min(hi, Math.floor(-c / a));
    else if (a < 0) lo = Math.max(lo, Math.ceil(c / -a));
    else if (c > 0) return 0n;
  }
  if (lo > hi) return 0n;
  const cuts = new Set([lo, hi + 1]);
  const all = [...under, ...over];
  for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) {
    const [p, q, r] = all[i], [s, t, u] = all[j], d = p * u - s * r;
    if (!d) continue;
    // One step to either side, so that rounding cannot misplace a crossing.
    const at = Math.floor((t * r - q * u) / d);
    for (const v of [at - 1, at, at + 1, at + 2]) if (v > lo && v <= hi) cuts.add(v);
  }
  const stops = [...cuts].sort((a, b) => a - b);
  let count = 0n;
  const at = ([p, q], x) => BigInt(p) * x + BigInt(q);
  const less = (e, f, x) => at(e, x) * BigInt(f[2]) < at(f, x) * BigInt(e[2]);
  for (let i = 0; i + 1 < stops.length; i += 1) {
    const from = BigInt(stops[i]), to = BigInt(stops[i + 1]), n = to - from;
    const u = under.reduce((m, e) => (less(e, m, from) || (at(e, from) * BigInt(m[2]) === at(m, from) * BigInt(e[2]) && less(e, m, to - 1n)) ? e : m));
    const l = over.reduce((m, e) => (less(m, e, from) || (at(e, from) * BigInt(m[2]) === at(m, from) * BigInt(e[2]) && less(m, e, to - 1n)) ? e : m));
    if (less(u, l, from) || less(u, l, to - 1n)) {
      // Upper edge under lower edge: nothing here, but a short stretch is counted one x at a time.
      if (n > 8n) continue;
      for (let v = from; v < to; v += 1n) { const c = floorDiv(at(u, v), BigInt(u[2])) + floorDiv(-at(l, v), BigInt(l[2])) + 1n; if (c > 0n) count += c; }
      continue;
    }
    // floor(U) − ceil(L) + 1, summed over the stretch; ceil(L) is −floor(−L).
    count += floorSum(n, BigInt(u[2]), BigInt(u[0]), at(u, from)) + floorSum(n, BigInt(l[2]), BigInt(-l[0]), -at(l, from)) + n;
  }
  return count;
}
const floorDiv = (a, b) => { const q = a / b; return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q; };

/** Every way to set the yes-or-no inputs of a contract. */
export function settings(contract) {
  const flags = contract.inputs.filter((x) => x.type === 'bool').map((x) => x.name);
  return Array.from({ length: 2 ** flags.length }, (_, k) => Object.fromEntries(flags.map((n, i) => [n, Boolean((k >> (flags.length - 1 - i)) & 1)])));
}

/**
 * On how many of all its inputs the changed function breaks a rule, exactly,
 * for a contract with one or two numbers and any yes-or-no inputs. null where
 * this module cannot tell.
 */
export function countWrong(contract, changed) {
  const numbers = contract.inputs.filter((x) => x.type === 'u32').map((x) => x.name);
  if (!numbers.length || numbers.length > 2 || contract.inputs.length - numbers.length > 6) return null;
  let total = 0n;
  for (const held of settings(contract)) {
    const n = countSlice(contract, changed, { x: numbers[0], y: numbers[1] ?? null, held });
    if (n === null) return null;
    total += n;
  }
  return total;
}
/** The same for one slice: every input but two (or one) held at a value. */
export function countSlice(contract, changed, axes) {
  const pieces = regionsOf(contract, changed, axes);
  return pieces && pieces.reduce((n, p) => (p.wrong ? n + countIn(p.limits, box(Boolean(axes.y))) : n), 0n);
}
