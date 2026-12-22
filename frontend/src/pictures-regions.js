// The rule's own cases, and where each of them lies on the picture of the
// inputs. The cases are read from the recorded `ensures` clause and worked
// out at the points of the picture; nothing here is placed by hand. No DOM.
//
//   const rule = casesOfRule(contract);
//   rule.cases      [{ value, when, label, nodes, row }]
//   rule.find(values)   which case gives the result on these inputs
//   const map = regionsOf(model, rule, { across, up });
//   map.ids         the case at each point of a grid over the picture
//   map.lines       where one case gives way to the next, as polylines, 0 to 1
//
// A result that is a sum of parts ("one more for each check") is written out
// for each combination of them, and a subtraction that stops at zero gets a
// case of its own there, so that every region has one short name.

import { termsOf } from './instrument-check.js';
import { flat, partWords, textOf } from './instrument-words.js';

const number = (value) => ({ op: 'number', value, args: [] });
const WORK = { '+': (a, b) => a + b, '-': (a, b) => Math.max(0, a - b), '*': (a, b) => a * b, '/': (a, b) => (b ? Math.floor(a / b) : 0), min: Math.min };

/** The same expression with its numbers worked out: (x + 1) + 1 is x + 2. */
function tidy(e) {
  const [a, b] = e.args;
  if (a?.op === 'number' && b?.op === 'number') return number(WORK[e.op](a.value, b.value));
  if (e.op === '+') {
    if (a.op === 'number' && a.value === 0) return b;
    if (b.op === 'number' && b.value === 0) return a;
    if (a.op === 'number') return tidy({ ...e, args: [b, a] });
    if (b.op === 'number' && a.op === '+' && a.args[1].op === 'number') return { ...a, args: [a.args[0], number(a.args[1].value + b.value)] };
    if (a.op === '+' && a.args[1].op === 'number' && b.op !== 'number') return { ...a, args: [{ ...e, args: [a.args[0], b] }, a.args[1]] };
  }
  if (e.op === '-' && b.op === 'number' && b.value === 0) return a;
  return e;
}

const inOrder = (a, b, e) => ({ op: 'leb', args: [a, b], at: e.at, end: e.end });
const MOST = 64;
/** Every way through the conditions of a value: { path: [[test, want]], value, inner }. `inner` when a condition stood inside a sum. */
function ways(e, path = [], inner = false) {
  if (e.op === 'cond') return [...ways(e.args[1], [...path, [e.args[0], true]], inner), ...ways(e.args[2], [...path, [e.args[0], false]], inner)];
  if (!Object.hasOwn(WORK, e.op)) return [{ path, value: e, inner, from: [e] }];
  if (e.op === 'min') {
    // The smaller of two numbers is the first where it is at most the second.
    const first = inOrder(e.args[0], e.args[1], e), short = (x) => (x.op === 'number' ? 1 : 0);
    if (short(e.args[0]) > short(e.args[1])) return ways({ ...e, args: [e.args[1], e.args[0]] }, path, inner);
    return [...ways(e.args[0], [...path, [first, true]], true), ...ways(e.args[1], [...path, [first, false]], true)];
  }
  const [a, b] = e.args.map((x) => ways(x, [], true));
  if (a.length * b.length === 1 || a.length * b.length > MOST) return [{ path, value: e, inner, from: [e] }];
  return a.flatMap((x) => b.map((y) => ({ path: [...path, ...x.path, ...y.path], value: tidy({ ...e, args: [x.value, y.value] }), inner: true, from: [e] })));
}

const ANDS = ['&&', '×'], ORS = ['||'];
/** The parts of a statement that must all hold (or of which one must), with `not` carried inwards. */
function parts(e, no = false) {
  if (e.op === 'not' || e.op === '!') return parts(e.args[0], !no);
  const and = ANDS.includes(e.op), or = ORS.includes(e.op);
  if (!and && !or) return { every: true, list: [{ e, no }] };
  const list = flat(e, and ? ANDS : ORS).flatMap((x) => { const p = parts(x, no); return p.list.length > 1 && p.every === (and !== no) ? p.list : p.list.length === 1 ? p.list : [{ e: x, no }]; });
  return { every: and !== no, list };
}

const names = (e, out = new Set()) => { if (e.op === 'name') out.add(e.name); e.args.forEach((x) => names(x, out)); return out; };

/**
 * The cases of the clause that gives the result. For a true-or-false rule
 * they are its parts: the first part that fails gives false, and the last case
 * is the one in which all of them hold. A part that fails is reason enough by
 * itself, so the parts are taken in the order the picture splits on them.
 */
export function casesOfRule(contract, order = contract.inputs.map((x) => x.name), { say: named = null } = {}) {
  const clause = contract.ensures.find((c) => c.clause.op === '≡' && c.clause.args[0].op === 'name' && c.clause.args[0].name === 'result');
  if (!clause) return null;
  const term = termsOf(contract);
  const say = (e, no = false) => named?.(e, no) ?? partWords(contract, e, no);
  const right = clause.clause.args[1];
  const ensure = contract.ensures.indexOf(clause);
  const out = [];
  // As in the code, 1440 is written without a comma; a longer number keeps its commas.
  const word = (p) => textOf(p).replace(/(?<![\d,])(\d),(\d{3})(?![\d,])/g, '$1$2');
  const add = (c) => { const value = word(c.value), when = c.when && word(c.when); out.push({ ...c, said: { value, when, short: c.short ?? null }, text: when ? `${value}, ${when}` : value }); };

  if (contract.result === 'bool') {
    const { every, list } = parts(right), listed = list.length > 2 || Boolean(named);
    const depth = ({ e }) => Math.max(-1, ...[...names(e)].map((n) => order.indexOf(n)));
    const sorted = list.map((p, i) => ({ ...p, i, at: depth(p) })).sort((a, b) => a.at - b.at || a.i - b.i);
    for (const p of sorted) {
      const holds = term(p.e), stop = p.no === every;
      add({ value: [String(!every)], when: say(p.e, p.no !== every), constant: true, nodes: [p.e], row: listed ? p.i : null, test: stop ? (E) => holds(E) : (E) => !holds(E) });
    }
    const n = list.length;
    const joined = n === 2 ? sorted.flatMap((p, i) => (i ? [every ? ' and ' : ' or ', ...say(p.e, p.no)] : say(p.e, p.no))) : null;
    const short = every ? (n === 2 ? 'both hold' : `all ${n} hold`) : n === 2 ? 'neither holds' : `none of the ${n} holds`;
    add({ value: [String(every)], when: n === 1 ? say(list[0].e, list[0].no === every) : every && joined ? joined : [short], short: n === 1 ? null : short, constant: true, nodes: [right], row: null, rest: true, test: () => true });
    return finish(clause, ensure, out, listed ? { every, list: list.map((p) => ({ words: say(p.e, p.no), node: p.e, no: p.no })) } : null);
  }

  // Conditions that stand outside the sums are the rule's own list of cases, in its order.
  const rows = [];
  const outer = (e, path = []) => { if (e.op !== 'cond') { rows.push({ e, path }); return; } outer(e.args[1], [...path, [e.args[0], true]]); outer(e.args[2], [...path, [e.args[0], false]]); };
  outer(right);
  const met = (path) => { const tests = path.map(([e, want]) => { const t = term(e); return want ? t : (E) => !t(E); }); return (E) => tests.every((t) => t(E)); };
  rows.forEach(({ e, path }, row) => {
    const given = path.filter(([, want]) => want).map(([t]) => t);
    const why = given.length ? given.flatMap((t, i) => (i ? [' and ', ...say(t)] : say(t))) : null;
    const inside = met(path), leaves = ways(e), [last, wanted] = path.at(-1) ?? [];
    const nodes = [...path.slice(-1).map(([t]) => t), e];
    const same = new Map();
    for (const leaf of leaves) {
      const text = textOf(say(leaf.value));
      if (!same.has(text)) same.set(text, []);
      same.get(text).push({ ...leaf, met: met(leaf.path) });
    }
    for (const list of same.values()) {
      const { value } = list[0];
      const here = leaves.length > 1 ? (E) => inside(E) && list.some((l) => l.met(E)) : inside;
      const constant = value.op === 'number', plain = { value: say(value), constant, nodes, row, why, inner: list[0].inner };
      if (value.op === '-') {
        // Taking away stops at zero, and from there on the result stays 0.
        const none = term({ op: 'ltb', args: value.args });
        add({ ...plain, value: ['0'], when: say(inOrder(value.args[0], value.args[1], value)), constant: true, made: true, test: (E) => here(E) && none(E) });
      }
      // The place on the picture says which conditions came before, so a label
      // names the last one: "0, a ≥ 1440". A case with parts gets one for each.
      if (!constant || list[0].inner || !last) { add({ ...plain, when: null, test: here }); continue; }
      const { every, list: sides } = parts(last, !wanted);
      if (!every && sides.length > 1 && sides.length <= 4) for (const s of sides) { const t = term(s.e); add({ ...plain, when: say(s.e, s.no), nodes: [s.e, e], test: (E) => here(E) && t(E) === !s.no }); }
      else add({ ...plain, when: !wanted && path.length > 1 && !given.length ? ['otherwise'] : say(last, !wanted), test: here });
    }
  });
  return finish(clause, ensure, out, null);
}

function finish(clause, ensure, cases, together) {
  const tests = cases.map((c) => c.test);
  return {
    clause, ensure, cases, together,
    /** The case that gives the result; -1 when a changed rule has none. */
    find: (E) => { for (let i = 0; i < tests.length; i += 1) if (tests[i](E)) return i; return -1; },
  };
}

/**
 * sampler(model) -> (x, y) => the inputs at a point of the picture, y up, or
 * null in the break of an axis. The same array is filled again at each call.
 */
export function sampler(model, { band = 0 } = {}) {
  const { columns, rows, plane } = model;
  const kept = new Map();
  const cellAt = (list, t) => { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (t < list[m].end) hi = m; else lo = m + 1; } return lo; };
  const ix = plane ? model.index(plane.x) : -1, iy = plane?.y ? model.index(plane.y) : -1;
  return (x, y) => {
    const c = cellAt(columns, x), r = cellAt(rows, y), key = r * columns.length + c;
    let E = kept.get(key);
    if (!E) { E = model.valuesOf(columns[c], rows[r]); kept.set(key, E); }
    if (!plane) return E;
    const u = (x - columns[c].start) / (columns[c].end - columns[c].start), v = (y - rows[r].start) / (rows[r].end - rows[r].start);
    if (plane.kind === 'order') {
      const p = plane.cells[cellAt(plane.cells, u)], q = plane.cells[cellAt(plane.cells, v)];
      let a = p.from, b = q.from;
      if (p === q && p.from !== p.to) { const far = (u - v) * (columns[c].end - columns[c].start); if (Math.abs(far) >= band) { if (far > 0) a = p.to; else b = p.to; } }
      E[ix] = a; E[iy] = b;
      return E;
    }
    const a = plane.xScale.value(u);
    if (a === null) return null;
    E[ix] = a;
    if (plane.y) E[iy] = plane.yScale.value(v);
    return E;
  };
}

/** Which case stands at each point of a grid, row by row from the bottom. */
export function gridOf(model, rule, across, up, options) {
  const at = sampler(model, options), ids = new Int16Array(across * up);
  for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) { const E = at((i + 0.5) / across, (j + 0.5) / up); ids[j * across + i] = E ? rule.find(E) : -1; }
  return ids;
}

/** Straight runs instead of steps: a point stays only when leaving it out would move the line by more than `by`. */
function straight(line, by) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy);
  let far = 0, at = 0;
  for (let i = 1; i < line.length - 1; i += 1) {
    const [x, y] = line[i];
    const d = long ? Math.abs(dy * (x - a[0]) - dx * (y - a[1])) / long : Math.hypot(x - a[0], y - a[1]);
    if (d > far) { far = d; at = i; }
  }
  return far <= by ? [a, b] : [...straight(line.slice(0, at + 1), by).slice(0, -1), ...straight(line.slice(at), by)];
}

/**
 * The edges between different cases on a grid whose columns and rows stand at
 * `xs` and `ys` (each one longer than the grid), as polylines.
 */
export function edgesOf(ids, xs, ys, { by = 0, apart = () => false } = {}) {
  const across = xs.length - 1, up = ys.length - 1, W = across + 1;
  const next = new Map();
  const join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!next.has(p)) next.set(p, []); next.get(p).push(q); } };
  const differ = (a, b) => a !== b && a >= 0 && b >= 0;
  for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
    const id = ids[j * across + i];
    if (i + 1 < across && differ(id, ids[j * across + i + 1]) && !apart('x', i + 1)) join(j * W + i + 1, (j + 1) * W + i + 1);
    if (j + 1 < up && differ(id, ids[(j + 1) * across + i]) && !apart('y', j + 1)) join((j + 1) * W + i, (j + 1) * W + i + 1);
  }
  const used = new Set(), out = [];
  const name = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  const walk = (from, to) => {
    const line = [from];
    let a = from, b = to;
    for (;;) {
      used.add(name(a, b));
      line.push(b);
      const on = next.get(b);
      if (on.length !== 2) break;
      const c = on[0] === a ? on[1] : on[0];
      if (used.has(name(b, c))) break;
      [a, b] = [b, c];
    }
    out.push(line);
  };
  for (const [p, list] of next) if (list.length !== 2) for (const q of list) if (!used.has(name(p, q))) walk(p, q);
  for (const [p, list] of next) for (const q of list) if (!used.has(name(p, q))) walk(p, q);
  return out.map((line) => {
    const points = line.map((p) => [p % W, Math.floor(p / W)]);
    // A closed line is cut in two at its farthest point, so that it keeps its shape.
    let done;
    if (line[0] === line.at(-1)) { const mid = Math.floor(points.length / 2); done = [...straight(points.slice(0, mid + 1), by).slice(0, -1), ...straight(points.slice(mid), by)]; } else done = straight(points, by);
    return done.map(([i, j]) => [xs[i], ys[j]]);
  });
}

/** The whole map of one picture at a given fineness. */
export function regionsOf(model, rule, { across = 160, up = 160, band = 0 } = {}) {
  const ids = gridOf(model, rule, across, up, { band });
  const even = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
  let lines;
  if (!model.plane) {
    // Every column and row of the layout has one case to a cell, so its own edges are the exact ones.
    const { columns, rows } = model, exact = new Int16Array(columns.length * rows.length);
    rows.forEach((r, j) => columns.forEach((c, i) => { exact[j * columns.length + i] = rule.find(model.valuesOf(c, r)); }));
    lines = edgesOf(exact, [0, ...columns.map((c) => c.end)], [0, ...rows.map((r) => r.end)]);
  } else if (model.plane.xScale?.values && (!model.plane.y || model.plane.yScale.values)) {
    // Each whole number has a square of its own, and the lines run along them.
    const { xScale, yScale, y: name } = model.plane;
    const along = (list, scale) => list.flatMap((c) => { const w = c.end - c.start; return scale ? scale.values.map((_, k) => scale.cell(k).map((t) => c.start + t * w)) : [[c.start, c.end]]; });
    const xs = along(model.columns, xScale), ys = along(model.rows, name ? yScale : null), at = sampler(model), exact = new Int16Array(xs.length * ys.length);
    const mid = ([a, b]) => (a + b) / 2;
    ys.forEach((y, j) => xs.forEach((x, i) => { const E = at(mid(x), mid(y)); exact[j * xs.length + i] = E ? rule.find(E) : -1; }));
    const nx = xScale.values.length;
    lines = edgesOf(exact, [0, ...xs.map((c) => c[1])], [0, ...ys.map((c) => c[1])], { apart: (axis, k) => Boolean(axis === 'x' && xScale.gap && k % nx === nx / 2) });
  } else {
    lines = edgesOf(ids, even(across), even(up), { by: 1.9 });
  }
  const seen = new Map();
  for (const id of ids) if (id >= 0) seen.set(id, (seen.get(id) ?? 0) + 1);
  if (!model.plane) for (const c of model.columns) for (const r of model.rows) { const id = rule.find(model.valuesOf(c, r)); if (!seen.has(id)) seen.set(id, 0); }
  return { ids, across, up, lines, seen };
}

// ---------------------------------------------------------------------------
// Names on the regions.

/** The ways to break a case's name into lines, fewest lines first. `most` is the longest line in letters. */
function broken(said, most) {
  const fold = (text, room) => {
    // At the spaces outside brackets, a sign staying with what follows it, and
    // inside a long name after an underscore.
    const words = [];
    let deep = 0;
    for (const w of text.split(' ')) {
      if (deep > 0 || /^([+−×÷<>=≤≥≠]|mod)$/.test(words.at(-1)?.split(' ').at(-1) ?? '')) words[words.length - 1] += ` ${w}`; else words.push(w);
      deep += (w.match(/\(/g) ?? []).length - (w.match(/\)/g) ?? []).length;
    }
    const bits = words.flatMap((w) => (w.length > room ? w.split(/(?<=_)/) : [w]).map((t, i) => ({ t, tight: i > 0 })));
    const lines = [];
    for (const { t, tight } of bits) {
      const last = lines.at(-1), joined = last === undefined ? t : `${last}${tight ? '' : ' '}${t}`;
      if (last !== undefined && joined.length <= room) lines[lines.length - 1] = joined; else lines.push(t);
    }
    return lines;
  };
  const { value, when } = said, out = [], seen = new Set();
  const add = (lines, first) => { const key = lines.join('|'); if (seen.has(key) || lines.length > 5 || lines.some((l) => l.length > most)) return; seen.add(key); out.push({ lines, first }); };
  if (!when) { add([value], 1); for (const r of [24, 18, 14, 10]) { const l = fold(value, r); add(l, l.length); } return out; }
  for (const w of said.short && said.short !== when ? [when, said.short] : [when]) {
    add([`${value}, ${w}`], 1);
    for (const r of [60, 30, 24, 20, 16, 13, 10]) add([value, ...fold(w, r)], 1);
  }
  return out;
}

/** Sums over any upright box of a grid in four look-ups. */
function sums(across, up, holds) {
  const S = new Int32Array((across + 1) * (up + 1));
  for (let j = 0; j < up; j += 1) { let row = 0; for (let i = 0; i < across; i += 1) { row += holds(j * across + i) ? 1 : 0; S[(j + 1) * (across + 1) + i + 1] = S[j * (across + 1) + i + 1] + row; } }
  return (i0, j0, i1, j1) => S[j1 * (across + 1) + i1] - S[j0 * (across + 1) + i1] - S[j1 * (across + 1) + i0] + S[j0 * (across + 1) + i0];
}

/** The middle of the largest square inside the given cells: { i, j, r } in cells. */
function middle(across, up, holds) {
  const D = new Int16Array(across * up);
  let best = 0, i1 = 0, j1 = 0, n = 0;
  for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
    const k = j * across + i;
    if (!holds(k)) continue;
    D[k] = i && j ? 1 + Math.min(D[k - 1], D[k - across], D[k - across - 1]) : 1;
    if (D[k] > best) { best = D[k]; i1 = i; j1 = j; n = 1; }
    // Along a strip the largest square slides; its middle place is taken.
    else if (D[k] === best && j === j1 && i === i1 + n) n += 1;
  }
  return best ? { i: i1 + (n - 1) / 2 - best / 2 + 0.5, j: j1 - best / 2 + 0.5, r: best / 2 } : null;
}

/**
 * Where the names of the cases go on a picture `w` by `h` pixels. Each case
 * gets its name inside its own region, on one ground, clear of the points in
 * `avoid`; a region with no room for it is returned in `out` with the point a
 * line can lead from.
 *   sizes   the letter sizes to try, as { size, em, line }: one letter's width and a line's height
 *   ground  a second grid: a name never lies across two of its values
 */
export function namesOn(map, rule, { w, h, sizes, avoid = [], ground = null, blocks = null, pad = 6 }) {
  const { ids, across, up } = map;
  const cw = w / across, ch = h / up;
  const inside = [], out = [];
  const grounds = ground ? [...new Set(ground)] : [null];
  const clear = (x, y, tw, th) => avoid.every((p) => { const dx = Math.max(x - p.x, 0, p.x - x - tw), dy = Math.max(y - p.y, 0, p.y - y - th); return dx * dx + dy * dy > p.r * p.r; });
  const fitIn = (said, holds, size) => {
    const mid = middle(across, up, holds);
    if (!mid) return null;
    // Only the box round the region is searched.
    let i0 = across, i1 = 0, j0 = up, j1 = 0;
    for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) if (holds(j * across + i)) { if (i < i0) i0 = i; if (i >= i1) i1 = i + 1; if (j < j0) j0 = j; if (j >= j1) j1 = j + 1; }
    const total = sums(across, up, holds);
    const mx = mid.i * cw, my = mid.j * ch;
    for (const s of size) for (const { lines, first } of broken(said, Math.floor((w - 2 * pad) / s.em))) {
      const tw = Math.max(...lines.map((l) => l.length)) * s.em, th = lines.length * s.line;
      const bi = Math.ceil((tw + 2 * pad) / cw), bj = Math.ceil((th + 2 * pad - 2) / ch);
      if (bi > i1 - i0 || bj > j1 - j0) continue;
      let best = null, near = Infinity;
      for (let j = j0; j + bj <= j1; j += 1) for (let i = i0; i + bi <= i1; i += 1) {
        const x = (i + bi / 2) * cw, y = (j + bj / 2) * ch, d = Math.abs(x - mx) + 1.2 * Math.abs(y - my);
        if (d >= near || total(i, j, i + bi, j + bj) !== bi * bj) continue;
        if (!clear(x - tw / 2, y - th / 2, tw, th)) continue;
        near = d; best = { x, y, w: tw, h: th, lines, first, size: s.size, line: s.line, em: s.em };
      }
      if (best) return best;
    }
    return null;
  };
  for (const [id, area] of map.seen) {
    if (id < 0) continue;
    const { said } = rule.cases[id];
    let spot = null;
    // Within one block first, the roomiest, if the name takes three lines at most.
    if (blocks) {
      const room = new Map();
      for (let k = 0; k < ids.length; k += 1) if (ids[k] === id && !ground?.[k]) room.set(blocks[k], (room.get(blocks[k]) ?? 0) + 1);
      for (const [b] of [...room].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, 3)) { const one = fitIn(said, (k) => ids[k] === id && blocks[k] === b, sizes); if (one && one.lines.length <= 3) { spot = one; break; } }
    }
    for (const g of grounds) { const holds = (k) => ids[k] === id && (g === null || ground[k] === g); spot ??= fitIn(said, holds, sizes); }
    if (spot) { inside.push({ case: id, ...spot }); continue; }
    const mid = middle(across, up, (k) => ids[k] === id);
    out.push({ case: id, x: mid ? mid.i * cw : 0, y: mid ? mid.j * ch : 0, r: mid ? Math.min(cw, ch) * mid.r : 0, area });
  }
  // A case that lies in several parts of the picture is named again in each other large one.
  const seen = new Uint8Array(ids.length), stack = [];
  for (let k0 = 0; k0 < ids.length; k0 += 1) {
    if (seen[k0] || ids[k0] < 0) continue;
    const id = ids[k0], part = new Set();
    stack.push(k0); seen[k0] = 1;
    while (stack.length) {
      const k = stack.pop(), i = k % across; part.add(k);
      for (const [n, ok] of [[k - 1, i > 0], [k + 1, i < across - 1], [k - across, k >= across], [k + across, k + across < ids.length]]) if (ok && !seen[n] && ids[n] === id) { seen[n] = 1; stack.push(n); }
    }
    const named = inside.filter((s) => s.case === id);
    if (part.size < ids.length * 0.03 || !named.length || inside.length > 11) continue;
    if (named.some((s) => part.has(Math.floor(s.y / ch) * across + Math.floor(s.x / cw)))) continue;
    for (const g of grounds) { const spot = fitIn(rule.cases[id].said, (k) => part.has(k) && (g === null || ground[k] === g), sizes); if (spot) { inside.push({ case: id, again: true, ...spot }); break; } }
  }
  return { inside, out };
}
