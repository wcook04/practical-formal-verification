// What /break draws for one contract and one change of it: which inputs are
// the two sides of the picture, where the worked examples stand, the regions
// (break-regions.js), and the input that shows the change is wrong.
//
// Two numbers are the two sides of a square; one number is a line, with a
// row for each setting of the yes-or-no inputs. Yes-or-no inputs alone make a
// table with one square for every case. Every other input is held at one
// value, and the page says which. Pure: no page, no clock.

import { ALL } from './break-camera.js';
import { compileBody, compileRules, wrongAt } from './instrument-check.js';
import { countSlice, countWrong, regionsOf, settings } from './break-regions.js';
import { U32_MAX, edgeValues, parseContract } from './rattle-eval.js';
import { judge, mutants } from './rattle-mutants.js';

/** The contract with one symbol of its function changed. */
export function changedBy(contract, change) {
  const next = parseContract(change.text, '');
  next.helpers = new Map([...contract.helpers, [next.name, next]]);
  next.missing = contract.missing;
  return next;
}

export const numbersOf = (contract) => contract.inputs.filter((x) => x.type === 'u32').map((x) => x.name);

/**
 * The sides of the picture and the inputs held still.
 * `wish` may name { x, y, held } (break-set.js does, for the chosen functions).
 */
export function sidesOf(contract, wish = {}, input = null) {
  const numbers = numbersOf(contract), flags = contract.inputs.filter((x) => x.type === 'bool').map((x) => x.name);
  if (!numbers.length) {
    const across = flags.slice(0, Math.ceil(flags.length / 2)), down = flags.slice(across.length);
    return { kind: 'table', flags, across, down, x: null, y: null, rows: null, held: {} };
  }
  if (numbers.length === 1) return { kind: 'line', x: numbers[0], y: null, rows: settings(contract), flags, held: {} };
  const x = wish.x ?? numbers[0], y = wish.y ?? numbers.find((n) => n !== x);
  const others = contract.inputs.filter((i) => i.name !== x && i.name !== y);
  const held = Object.fromEntries(others.map((i) => [i.name, input?.[i.name] ?? wish.held?.[i.name] ?? (i.type === 'bool')]));
  return { kind: 'square', x, y, rows: null, flags, held };
}

/** The sides to open on: those that hold the most worked examples. */
export function openingSides(contract, wish, examples) {
  if (wish) return sidesOf(contract, wish);
  const numbers = numbersOf(contract), tries = [];
  if (numbers.length < 2) return sidesOf(contract);
  for (let i = 0; i < numbers.length; i += 1) for (let j = i + 1; j < numbers.length; j += 1) for (const e of examples.length ? examples : [{}]) {
    const sides = sidesOf(contract, { x: numbers[i], y: numbers[j] }, e);
    tries.push({ sides, n: spotsOf(sides, examples).length });
  }
  return tries.reduce((a, b) => (b.n > a.n ? b : a)).sides;
}

const bitsOf = (names, n) => Object.fromEntries(names.map((name, i) => [name, Boolean((n >> (names.length - 1 - i)) & 1)]));
const placeIn = (names, input) => names.reduce((n, name) => n * 2 + (input[name] ? 1 : 0), 0);

/** The function on the picture's own places: a place is (x, y), and y is the row on a line. */
function reader(contract, sides) {
  if (sides.kind === 'table') return (x, y) => { const at = { ...bitsOf(sides.across, x), ...bitsOf(sides.down, y) }; return contract.inputs.map((i) => at[i.name]); };
  const values = contract.inputs.map((i) => sides.held?.[i.name]);
  const ix = contract.inputs.findIndex((i) => i.name === sides.x), iy = contract.inputs.findIndex((i) => i.name === sides.y);
  const byRow = sides.rows?.map((r) => contract.inputs.map((i) => r[i.name]));
  return (x, y) => {
    const E = byRow ? byRow[y].slice() : values.slice();
    E[ix] = x;
    if (iy >= 0) E[iy] = y;
    return E;
  };
}

/**
 * One picture. `changed` may be the contract itself: the function as proved.
 *   pieces     regions with their corners in the picture's own places, or null
 *   read(x,y)  { value, was, wrong } at one input; value undefined: no result
 *   spots      the worked examples that lie in this slice, [{ n, x, y }]
 */
export function modelOf(contract, changed, sides, examples) {
  const values = reader(contract, sides), body = compileBody(changed), proved = compileBody(contract), wrong = changed === contract ? () => false : wrongAt(contract, changed);
  const read = (x, y) => { const E = values(x, y); return { value: body(E), was: proved(E), wrong: wrong(E) }; };
  const cols = sides.kind === 'table' ? 2 ** sides.across.length : 0;
  let pieces = cols ? null : [];
  if (pieces) for (let row = 0; row < (sides.rows?.length ?? 1); row += 1) {
    const part = regionsOf(contract, changed, { x: sides.x, y: sides.y, held: sides.rows ? sides.rows[row] : sides.held });
    if (!part) { pieces = null; break; }
    for (const p of part) pieces.push(sides.rows ? { ...p, row, poly: p.poly.map(([x, y]) => [x, y + row]) } : p);
  }
  const inputsAt = (x, y) => Object.fromEntries(contract.inputs.map((i, k) => [i.name, values(x, y)[k]]));
  return { contract, changed, sides, pieces, read, inputsAt, spots: spotsOf(sides, examples), cols, rows: cols ? 2 ** sides.down.length : sides.rows?.length ?? 0 };
}

export function spotsOf(sides, examples) {
  return examples.flatMap((e, i) => {
    if (sides.kind === 'table') return [{ n: i + 1, x: placeIn(sides.across, e), y: placeIn(sides.down, e) }];
    if (sides.rows) return [{ n: i + 1, x: e[sides.x], y: sides.rows.findIndex((r) => sides.flags.every((f) => r[f] === e[f])) }];
    return Object.entries(sides.held).every(([n, v]) => e[n] === v) ? [{ n: i + 1, x: e[sides.x], y: e[sides.y] }] : [];
  });
}

/** The place of an input in the picture, or null when it lies in another slice. */
export const placeOf = (sides, input) => { const [s] = spotsOf(sides, [input]); return s ? { x: s.x, y: s.y } : null; };

/**
 * The wrong input to go to: the one nearest a worked example, within a few
 * steps of one; else the given one. Nearest is what makes the point: this
 * close, and still not noticed.
 */
export function nearestWrong(model, given) {
  const { spots, sides, read } = model;
  let best = given ? { ...given, far: Infinity, by: null } : null;
  if (model.cols) {
    for (let x = 0; x < model.cols; x += 1) for (let y = 0; y < model.rows; y += 1) if (read(x, y).wrong) return { x, y, by: null };
    return null;
  }
  const reach = sides.rows ? 60 : 12;
  for (const s of spots) for (let i = -reach; i <= reach; i += 1) for (let j = sides.rows ? -model.rows : -reach; j <= (sides.rows ? model.rows : reach); j += 1) {
    const x = s.x + i, y = s.y + j, far = sides.rows ? Math.abs(i) * 1000 + Math.abs(j) : Math.max(Math.abs(i), Math.abs(j)) * 100 + Math.abs(i) + Math.abs(j);
    if (x < 0 || y < 0 || x > U32_MAX || y > (sides.rows ? model.rows - 1 : U32_MAX) || (best && far >= best.far) || !read(x, y).wrong) continue;
    best = { x, y, far, by: s.n };
  }
  if (!best && model.pieces) {
    // None close by: the nearest corner of a region that is wrong.
    const away = (x, y) => (spots.length ? Math.min(...spots.map((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)))) : x + y);
    for (const p of model.pieces) if (p.wrong) for (const [cx, cy] of p.poly) for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) {
      const x = Math.round(cx) + i, y = Math.round(cy) + j;
      if (x < 0 || y < 0 || x > U32_MAX || y > (sides.rows ? model.rows - 1 : U32_MAX) || !read(x, y).wrong) continue;
      const far = away(x, y);
      if (!best || far < best.far) best = { x, y, far, by: null };
    }
  }
  return best && { x: best.x, y: best.y, by: best.by };
}

/** The largest answer in a window, for the scale of light and dark. */
export function topIn(model, win) {
  if (model.contract.result === 'bool') return 1;
  if (!model.pieces) {
    let top = 1;
    const { x, y, w, h } = win;
    for (let i = 0; i < 12; i += 1) for (let j = 0; j < 12; j += 1) { const v = model.read(Math.min(U32_MAX, Math.floor(x + ((i + 0.5) / 12) * w)), Math.min((model.rows || ALL) - 1, Math.floor(y + ((j + 0.5) / 12) * h))).value; if (typeof v === 'number') top = Math.max(top, v); }
    return top;
  }
  let top = 0;
  const { x, y, w, h } = win;
  for (const p of model.pieces) {
    if (typeof p.value !== 'object' || p.wrong) continue;
    for (const [px, py] of cut(p.poly, x - 0.5, y - 0.5, w, h)) top = Math.max(top, p.value.a * px + p.value.b * (model.rows ? py - p.row : py) + p.value.c);
  }
  return Math.max(1, Math.min(U32_MAX, top));
}
/** A polygon cut to a window; the corners are kept in the same places. */
export function cut(poly, x, y, w, h) {
  let out = poly;
  for (const [side, at, sign] of [[0, x, 1], [0, x + w, -1], [1, y, 1], [1, y + h, -1]]) {
    const from = out;
    if (from.length < 3) return [];
    out = [];
    for (let i = 0; i < from.length; i += 1) {
      const p = from[i], q = from[(i + 1) % from.length], s = (p[side] - at) * sign, t = (q[side] - at) * sign;
      if (s >= 0) out.push(p);
      if ((s < 0 && t > 0) || (s > 0 && t < 0)) { const k = s / (s - t), v = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; v[side] = at; out.push(v); }
    }
  }
  return out.length < 3 ? [] : out;
}

/** The part of the picture to open on: round the worked examples and the numbers the function compares with. */
export function homeOf(contract, sides, examples, wish = null) {
  if (sides.kind === 'table') return { x: 0, y: 0, w: 2 ** sides.across.length, h: 2 ** sides.down.length };
  if (wish) return { x: wish[0], y: sides.rows ? 0 : wish[1], w: wish[2], h: sides.rows ? sides.rows.length : wish[2] };
  const far = (name) => {
    const near = [...edgeValues(contract), ...examples.map((e) => e[name])].filter((v) => typeof v === 'number' && v < 1e6);
    return Math.max(8, ...near);
  };
  const w = Math.min(ALL, Math.ceil(1.3 * Math.max(far(sides.x), sides.y ? far(sides.y) : 0)));
  return { x: 0, y: 0, w, h: sides.rows ? sides.rows.length : w };
}

/**
 * On how many inputs the changed function is wrong. `all` when the count is
 * over every input there is, otherwise it is over the slice drawn.
 */
export function wrongCount(contract, changed, sides) {
  const every = countWrong(contract, changed);
  if (every !== null) return { wrong: every, of: sizeOf(contract), all: true };
  if (sides.kind !== 'square') return null;
  const wrong = countSlice(contract, changed, { x: sides.x, y: sides.y, held: sides.held });
  return wrong === null ? null : { wrong, of: 2n ** 64n, all: false };
}

/**
 * Everything the page says about one change, from the change's text.
 * `sides` are the ones on the page now; they are kept when a wrong input
 * lies in them, so that the picture need not change under the reader.
 */
export function studyOf(contract, change, sides, examples, wish = null) {
  const j = judge(contract, change, examples), { changed } = j;
  let at = sides, model = modelOf(contract, changed, at, examples), target = null, count = null;
  if (j.missed) {
    count = j.complete ? { wrong: 0n, of: sizeOf(contract), all: true } : wrongCount(contract, changed, at);
    target = nearestWrong(model, j.counter && placeOf(at, j.counter.inputs));
    if (!target && j.counter) {
      at = sidesOf(contract, wish ?? { x: at.x, y: at.y }, j.counter.inputs);
      model = modelOf(contract, changed, at, examples);
      target = nearestWrong(model, placeOf(at, j.counter.inputs));
      count = wrongCount(contract, changed, at);
    }
  }
  if (count && !count.all && wish?.every && change === wish.found) count = { ...count, every: wish.every(BigInt(ALL)), everyOf: sizeOf(contract) };
  const input = target ? model.inputsAt(target.x, target.y) : null;
  return {
    changed, sides: at, model, target, input, count, caught: j.caught, missed: j.missed,
    fate: !j.missed ? 'caught' : target ? 'slipped' : 'none',
    broken: input && brokenRule(contract, changed, input),
    // Seen in the picture of every input without going any closer.
    showing: Boolean(count && target && !model.cols && Number(count.wrong) / Number(count.all ? sizeOf(contract) : count.of) > 0.004),
  };
}
/** How many inputs the contract has. */
export const sizeOf = (contract) => 2n ** BigInt(contract.inputs.reduce((n, i) => n + (i.type === 'bool' ? 1 : 32), 0));

/** The first rule broken at an input, with the changed function's answer; for the words under the picture. */
export function brokenRule(contract, changed, input) {
  const values = contract.inputs.map((i) => input[i.name]), result = compileBody(changed)(values);
  return { result, proved: compileBody(contract)(values), rule: result === undefined ? -1 : compileRules(contract)(values, result) };
}

export { mutants };
