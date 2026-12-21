// The one layout for pictures of a contract's rule: the small pictures on the
// map (thumbs.js) and the large one on a contract's page are both drawn from
// it, so they are recognisably the same picture. No DOM, no colours.
//
//   const m = ruleModel(parseContract(text, helpers));
//   m.levels      the grid: one entry per input that splits it, outermost first
//   m.plane       what fills each cell of the grid, or null when a cell is one answer
//   m.place(inputs)   where one set of inputs stands: { x, y, box, inside }, y up
//   m.at(x, y)        the inputs at a point of the picture
//   m.run(inputs)     { result, read }: the answer, and how many inputs were read
//   m.coverage        { exact, sentence }: what is drawn, in words
//
// The large picture can also ask for
//   { held: { name: value } }   these inputs keep one value and get no axis
//   { also: [contract] }        split at a second function's constants too
//   { window: { x: [lo, hi], y: [lo, hi] } }   this stretch of the plane
//
// Order. Inputs come in the order the function's body first reads them: the
// first splits the columns, the second the rows, the third the columns inside
// each column, and so on. "No" and low numbers stand left and at the bottom,
// "yes" and high numbers right and at the top, so all-yes is the top right
// corner and an early `return false` is a clean half, quarter or eighth.
//
// Exactness. Most contracts use a whole-number input only to compare it with
// constants. Its axis is then split at those constants, and within each cell
// the function takes the same path, so the picture covers every one of the
// 4,294,967,296 values. Two inputs that are only compared with each other are
// drawn on a square with its diagonal, which is exact in the same way. Only
// inputs used in arithmetic are sampled, and `coverage` says so.

import { U32_MAX } from './rattle-eval.js';

const COMPARE = new Set(['==', '!=', '<=', '>=', '<', '>']);
// toLocaleString is slow enough to matter some ten thousand times over.
const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

// ---------------------------------------------------------------------------
// The function as closures: about a hundred times faster than walking the
// text's tree, which 877 pictures need. tests/thumbs.test.mjs compares it with
// runContract on every contract.

/** `run(values)` in input order; `mask()` tells which inputs the last run read. */
export function compile(contract) {
  let seen = 0;
  const own = new Map(contract.inputs.map((x, i) => [x.name, (E) => { seen |= 1 << i; return E[i]; }]));
  const expr = (e, scope) => {
    if (e.op === 'number' || e.op === 'bool') { const v = e.value; return () => v; }
    if (e.op === 'name') return scope.get(e.name);
    if (e.op === 'call') {
      const f = contract.helpers.get(e.name);
      return block(f.body, new Map(f.inputs.map((x, i) => [x.name, expr(e.args[i], scope)])));
    }
    const [a, b] = e.args.map((x) => expr(x, scope));
    switch (e.op) {
      case '!': return (E) => !a(E);
      case '&&': return (E) => a(E) && b(E);
      case '||': return (E) => a(E) || b(E);
      case '==': return (E) => a(E) === b(E);
      case '!=': return (E) => a(E) !== b(E);
      case '<=': return (E) => a(E) <= b(E);
      case '>=': return (E) => a(E) >= b(E);
      case '<': return (E) => a(E) < b(E);
      case '>': return (E) => a(E) > b(E);
      case '+': return (E) => a(E) + b(E);
      case '-': return (E) => a(E) - b(E);
      case '*': return (E) => a(E) * b(E);
      case '/': return (E) => Math.floor(a(E) / b(E));
      case '%': return (E) => a(E) % b(E);
      default: throw new SyntaxError(`Rattle text: cannot draw "${e.op}"`);
    }
  };
  const block = (list, scope) => {
    const steps = list.map((s) => {
      if (s.kind !== 'if') return expr(s.value, scope);
      const test = expr(s.test, scope), yes = block(s.then, scope), no = s.otherwise ? block(s.otherwise, scope) : null;
      return (E) => (test(E) ? yes(E) : no?.(E));
    });
    if (steps.length === 1) return steps[0];
    return (E) => { for (const s of steps) { const v = s(E); if (v !== undefined) return v; } return undefined; };
  };
  const body = block(contract.body, own);
  return { run: (E) => { seen = 0; return body(E); }, mask: () => seen };
}

// ---------------------------------------------------------------------------
// How the function uses each input.

/**
 * For each input: `cuts` (values at which a comparison with a constant changes
 * its answer), `peers` (inputs it is compared with), `sums` (whether it enters
 * arithmetic or the result). Also the reading order and the constants written.
 */
export function usesOf(contract, { held = {}, also = [] } = {}) {
  const uses = new Map(contract.inputs.filter((x) => !Object.hasOwn(held, x.name)).map((x, i) => [x.name, { name: x.name, index: i, type: x.type, cuts: new Set(), peers: new Set(), sums: false }]));
  const order = [], numbers = new Set(), divisors = new Set();
  let equality = false;
  const word = (e) => e.op === 'name' && uses.get(e.name)?.type === 'u32';
  // A helper's inputs stand for the expressions the caller passes.
  let helpers = contract.helpers;
  const inline = (e, scope) => (e.op === 'name' ? scope.get(e.name) ?? e : e.args.length ? { ...e, args: e.args.map((x) => inline(x, scope)) } : e);
  const meet = (name) => { if (uses.has(name) && !order.includes(name)) order.push(name); };
  const walk = (e) => {
    if (e.op === 'name') { meet(e.name); if (word(e)) uses.get(e.name).sums = true; return; }
    if (e.op === 'number') { numbers.add(e.value); return; }
    if (e.op === 'call') {
      const f = helpers.get(e.name);
      const scope = new Map(f.inputs.map((x, i) => [x.name, e.args[i]]));
      f.body.forEach((s) => visit(s, scope));
      return;
    }
    if (COMPARE.has(e.op)) {
      const [a, b] = e.args;
      const cut = (input, value, op) => {
        meet(input); numbers.add(value);
        // The first value on the far side of each change.
        const at = op === '==' || op === '!=' ? [value, value + 1] : op === '<' || op === '>=' ? [value] : [value + 1];
        for (const v of at) if (v > 0 && v <= U32_MAX) uses.get(input).cuts.add(v);
      };
      const mirrored = { '<': '>', '>': '<', '<=': '>=', '>=': '<=', '==': '==', '!=': '!=' };
      if (word(a) && b.op === 'number') return cut(a.name, b.value, e.op);
      if (word(b) && a.op === 'number') return cut(b.name, a.value, mirrored[e.op]);
      if (word(a) && word(b)) {
        meet(a.name); meet(b.name);
        uses.get(a.name).peers.add(b.name); uses.get(b.name).peers.add(a.name);
        if (e.op === '==' || e.op === '!=') equality = true;
        return;
      }
      if (e.op === '==' || e.op === '!=') equality = true;
    }
    if ((e.op === '/' || e.op === '%') && e.args[1].op === 'number') divisors.add(e.args[1].value);
    e.args.forEach(walk);
  };
  const visit = (s, scope) => {
    if (s.kind === 'if') { walk(inline(s.test, scope)); s.then.forEach((x) => visit(x, scope)); s.otherwise?.forEach((x) => visit(x, scope)); } else walk(inline(s.value, scope));
  };
  const fixed = new Map(Object.entries(held).map(([name, v]) => [name, { op: typeof v === 'boolean' ? 'bool' : 'number', value: v, args: [] }]));
  for (const c of [contract, ...also]) { helpers = c.helpers; c.body.forEach((s) => visit(s, fixed)); }
  for (const x of contract.inputs) meet(x.name);
  return { uses, order, numbers: [...numbers], divisors: [...divisors], equality };
}

// ---------------------------------------------------------------------------
// Axes.

const range = (lo, hi) => (lo === hi ? count(lo) : `${count(lo)} to ${count(hi)}`);
/** The cells of a whole-number axis cut at `cuts`: each a run of values treated alike. */
function cellsBetween(cuts) {
  const at = [0, ...[...cuts].sort((a, b) => a - b), U32_MAX + 1];
  return at.slice(0, -1).map((from, i) => ({ from, to: at[i + 1] - 1, label: range(from, at[i + 1] - 1) }));
}
// A single value keeps a visible width; a long run grows slowly with its length.
const weight = (c) => (c.to === U32_MAX && c.from !== c.to ? 3 : 1 + 0.5 * Math.log2(c.to - c.from + 1));
function spread(cells, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let at = 0;
  return cells.map((c, i) => { const start = at / total; at += weights[i]; return { ...c, start, end: at / total }; });
}

/** A sampled axis. `pos(v)` is where a value stands, `value(t)` what stands at t; null where there is none. */
function makeScale(type, lo, hi) {
  if (type === 'ends') {
    // The first few whole numbers, a break, and the last few.
    const n = hi, unit = 1 / (2 * n + 0.25), high = U32_MAX - n + 1;
    const values = Array.from({ length: 2 * n }, (_, i) => (i < n ? i : high + i - n));
    const start = (i) => (i < n ? i : i + 0.25) * unit;
    return { type, lo: 0, hi: U32_MAX, values, unit, words: `0 to ${n - 1} and ${count(high)} to ${count(U32_MAX)}`,
      gap: [n * unit, (n + 0.25) * unit], cell: (i) => [start(i), start(i) + unit],
      pos: (v) => (v < n ? (v + 0.5) * unit : v >= high ? (n + 0.75 + v - high) * unit : null),
      value: (t) => (t < n * unit ? Math.floor(t / unit) : t < (n + 0.25) * unit ? null : Math.min(U32_MAX, high + Math.floor(t / unit - n - 0.25))) };
  }
  // One stretch, evenly: every whole number its own cell when there are few.
  const n = hi - lo + 1;
  return { type: n <= 64 ? 'ints' : 'linear', lo, hi, words: range(lo, hi),
    values: n <= 64 ? Array.from({ length: n }, (_, i) => lo + i) : null, cell: (i) => [i / n, (i + 1) / n],
    pos: (v) => (v >= lo && v <= hi ? (v - lo + 0.5) / n : null), value: (t) => Math.min(hi, lo + Math.floor(Math.max(0, t) * n)) };
}
/** Which stretch of the numbers to draw: the one in which the answer changes. */
function chooseScale({ numbers, divisors, equality }, free) {
  const end = numbers.filter((n) => n > U32_MAX - 64);
  const small = numbers.filter((n) => n > 0 && n <= 16);
  const middle = numbers.filter((n) => n > 16 && n < 2 ** 24);
  const huge = numbers.filter((n) => n >= 2 ** 24 && n <= U32_MAX - 64);
  const to = (hi) => makeScale('stretch', 0, hi);
  if (divisors.length) { const d = Math.max(...divisors); return to(d <= 4 ? 4 * d : 8 * d - 1); }
  if (huge.length) return to(U32_MAX);
  if (middle.length) return to(Math.round(1.5 * Math.max(...middle)));
  if (free === 1 && end.length) return makeScale('ends', 0, 6);
  if (small.length || equality) return to(Math.max(7, 2 * Math.max(0, ...small) + 1));
  return to(U32_MAX);
}

// ---------------------------------------------------------------------------

export function ruleModel(contract, { held: fixed = {}, also = [], window = null } = {}) {
  const { inputs } = contract;
  const program = compile(contract);
  const how = usesOf(contract, { held: fixed, also });
  const use = (name) => how.uses.get(name);
  const place = new Map(inputs.map((x, i) => [x.name, i]));
  const at = (name) => place.get(name);

  // Sort the whole-number inputs: `cut` (compared with constants only), pairs
  // that are only compared with each other, and `free` ones that need a plane.
  const groups = [], grouped = new Set();
  for (const name of how.order) {
    if (use(name).type !== 'u32' || grouped.has(name) || !use(name).peers.size) continue;
    const members = [name], edges = [];
    grouped.add(name);
    for (let i = 0; i < members.length; i += 1) {
      for (const p of use(members[i]).peers) {
        if (!grouped.has(p)) { grouped.add(p); members.push(p); edges.push([members[i], p]); }
      }
    }
    const links = members.reduce((n, m) => n + use(m).peers.size, 0) / 2;
    groups.push({ members, edges, tree: links === edges.length, sums: members.some((m) => use(m).sums), cuts: new Set(members.flatMap((m) => [...use(m).cuts])) });
  }
  const free = how.order.filter((n) => use(n).type === 'u32' && use(n).sums && !grouped.has(n));
  const relations = [];
  let square = null;
  for (const g of groups) {
    const alone = groups.length === 1 && !free.length;
    if (!g.sums && g.edges.length === 1 && alone && !window) square = { ...g, pair: g.edges[0] };
    else if (!g.sums && g.tree && !g.cuts.size && !(window && alone)) relations.push(...g.edges);
    else free.push(...g.members);
  }
  free.sort((a, b) => how.order.indexOf(a) - how.order.indexOf(b));
  const scale = free.length ? chooseScale(how, free.length) : null;

  // The grid, outermost input first.
  const levels = [];
  const held = free.slice(2);
  for (const name of how.order) {
    const u = use(name);
    if (u.type === 'bool') levels.push({ kind: 'bool', name, reads: [name], cells: [{ from: false, to: false, label: 'no' }, { from: true, to: true, label: 'yes' }] });
    else if (!grouped.has(name) && !u.sums) levels.push({ kind: 'cut', name, reads: [name], cells: cellsBetween(u.cuts) });
    for (const [a, b] of relations) {
      if (b === name) levels.push({ kind: 'relation', name: `${a} and ${b}`, pair: [a, b], reads: [a, b], cells: [{ from: -1, to: -1, label: `${a} < ${b}` }, { from: 0, to: 0, label: `${a} = ${b}` }, { from: 1, to: 1, label: `${a} > ${b}` }] });
    }
  }
  for (const name of held) {
    const values = [0, 1 / 3, 2 / 3].map((t) => Math.round(t * scale.hi));
    levels.push({ kind: 'held', name, reads: [name], cells: values.map((v) => ({ from: v, to: v, label: count(v) })) });
  }
  for (const l of levels) l.type = l.kind === 'bool' ? 'bool' : 'u32';
  levels.forEach((l, i) => { l.axis = i % 2 ? 'y' : 'x'; });

  // Inputs with one member of each cell filled in; the plane's own are left at 0.
  const fill = (E, picks) => {
    for (const [i, l] of levels.entries()) {
      const c = l.cells[picks[i]];
      if (l.kind !== 'relation') { E[at(l.name)] = c.from; continue; }
      const [a, b] = l.pair;
      if (E[at(a)] === undefined) E[at(a)] = 1000;
      E[at(b)] = E[at(a)] - 10 * c.from;
    }
    return E;
  };
  const blank = () => inputs.map((x) => (Object.hasOwn(fixed, x.name) ? fixed[x.name] : x.type === 'bool' ? false : undefined));
  // The columns and rows of the grid, each knowing its cell on every level.
  // Widths come later: they depend on the answers.
  const lines = (axis) => {
    let list = [{ start: 0, end: 1, picks: [] }];
    levels.forEach((l, i) => {
      if (l.axis !== axis) return;
      list = list.flatMap((p) => l.cells.map((c, k) => { const picks = [...p.picks]; picks[i] = k; return { start: 0, end: 1, picks }; }));
    });
    return list;
  };
  const columns = lines('x'), rows = lines('y');
  const picksOf = (column, row) => levels.map((l, i) => (l.axis === 'x' ? column.picks[i] : row.picks[i]));
  /** The values of one grid cell, ready for run(); plane inputs are set by the caller. */
  const valuesOf = (column, row) => {
    const E = fill(blank(), picksOf(column, row));
    for (let i = 0; i < E.length; i += 1) if (E[i] === undefined) E[i] = 0;
    return E;
  };
  const bits = (m) => { let n = 0; for (let v = m; v; v &= v - 1) n += 1; return n; };

  // The answer in each cell of a grid without a plane, row by row.
  const across = columns.length;
  const results = free.length || square ? null : new Float64Array(across * rows.length);
  const reads = results && new Uint8Array(results.length);
  const further = levels.map((l) => l.cells.map(() => false));
  if (results) {
    const readBits = levels.map((l) => l.reads.reduce((n, x) => n | (1 << at(x)), 0));
    rows.forEach((row, r) => columns.forEach((column, c) => {
      results[r * across + c] = Number(program.run(valuesOf(column, row)));
      const mask = program.mask();
      reads[r * across + c] = bits(mask);
      let last = levels.length - 1;
      while (last > 0 && !(mask & readBits[last])) last -= 1;
      for (let i = 0; i < last; i += 1) if (mask & readBits[i]) further[i][(i % 2 ? row : column).picks[i]] = true;
    }));
  }

  // Widths. Booleans split in halves. In a whole-number axis the cells where
  // the function has to read further get at least half the width, so that the
  // place where the answer is settled stays visible however deep it lies.
  for (const [i, l] of levels.entries()) {
    const base = l.cells.map((c) => (l.kind === 'cut' ? weight(c) : 1));
    const open = further[i];
    const inside = base.reduce((n, w, k) => n + (open[k] ? w : 0), 0), outside = base.reduce((n, w, k) => n + (open[k] ? 0 : w), 0);
    const lift = l.kind !== 'bool' && inside && outside > inside ? outside / inside : 1;
    l.cells = spread(l.cells, base.map((w, k) => (open[k] ? w * lift : w)));
  }

  for (const line of [...columns, ...rows]) {
    line.picks.forEach((k, i) => {
      if (k === undefined) return;
      const c = levels[i].cells[k], w = line.end - line.start, from = line.start;
      line.start = from + w * c.start; line.end = from + w * c.end;
    });
  }

  let plane = null;
  if (square) {
    const [a, b] = square.pair;
    const cells = cellsBetween(square.cuts);
    plane = { kind: 'order', x: a, y: b, cells: spread(cells, cells.map(weight)) };
  } else if (free.length) {
    plane = { kind: free.length === 1 ? 'line' : 'field', x: free[0], y: free[1] ?? null, held,
      xScale: window?.x ? makeScale('stretch', ...window.x) : scale, yScale: window?.y ? makeScale('stretch', ...window.y) : scale };
  }

  const answer = (E) => { const result = program.run(E); return { result, mask: program.mask() }; };

  // The highest answer drawn, and the different ones where they are few.
  const words = contract.result === 'u32';
  let top = 1;
  const found = new Set();
  if (!plane) {
    if (words) for (const v of results) found.add(v);
  } else if (plane.kind === 'order') {
    for (const row of rows) for (const column of columns) {
      const E = valuesOf(column, row);
      for (const c of plane.cells) for (const d of plane.cells) {
        for (const [x, y] of c !== d ? [[c.from, d.from]] : c.from === c.to ? [[c.from, c.from]] : [[c.from, c.from], [c.to, c.from], [c.from, c.to]]) {
          E[at(plane.x)] = x; E[at(plane.y)] = y; found.add(program.run(E));
        }
      }
    }
  } else if (words) {
    top = 0;
    const steps = (s) => s.values ?? Array.from({ length: 25 }, (_, i) => s.value(i / 24));
    const xs = steps(plane.xScale), ys = plane.y ? steps(plane.yScale) : [0];
    for (const row of rows) for (const column of columns) {
      const E = valuesOf(column, row);
      for (const x of xs) for (const y of ys) {
        E[at(plane.x)] = x; if (plane.y) E[at(plane.y)] = y;
        top = Math.max(top, program.run(E));
      }
    }
  }
  const codes = [...found].filter((v) => typeof v === 'number').sort((a, b) => a - b);

  const m = {
    name: contract.name, inputs, held: fixed, type: contract.result, order: how.order, levels, columns, rows, plane, codes, top,
    /** The answer in one cell of a grid without a plane, and how many inputs were read for it. */
    result: (row, column) => (words ? results[row * across + column] : results[row * across + column] === 1),
    read: (row, column) => reads[row * across + column],
    results, reads,
    exact: !free.length, valuesOf, answer, index: at,
    run: (given) => { const a = answer(inputs.map((x) => given[x.name])); return { result: a.result, read: bits(a.mask) }; },
    /** 0 to 1: how high a whole-number answer stands among those drawn. */
    height: (v) => (codes.length ? (codes.indexOf(v) + 1) / codes.length : plane?.xScale?.type === 'ends' ? endsHeight(plane.xScale, v) : top ? v / top : 0),
  };

  /** Where one set of inputs stands. `inside` is false when it is off a sampled axis. */
  m.place = (given) => {
    let inside = true;
    const box = { x0: 0, x1: 1, y0: 0, y1: 1 };
    const fine = { x: 0.5, y: 0.5 };
    for (const l of levels) {
      let v = l.kind === 'relation' ? Math.sign(given[l.pair[0]] - given[l.pair[1]]) : given[l.name];
      let c = l.cells.find((k) => v >= k.from && v <= k.to);
      if (!c) { inside = false; c = l.cells[0]; v = c.from; }
      const [a, b] = l.axis === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
      const w = box[b] - box[a], from = box[a];
      box[a] = from + w * c.start; box[b] = from + w * c.end;
      fine[l.axis] = l.kind === 'cut' ? within(c, v) : 0.5;
    }
    if (plane?.kind === 'order') {
      const along = (v) => { const c = plane.cells.find((k) => v >= k.from && v <= k.to); return c.start + (c.end - c.start) * within(c, v); };
      fine.x = along(given[plane.x]); fine.y = along(given[plane.y]);
    } else if (plane) {
      const x = plane.xScale.pos(given[plane.x]);
      const y = plane.y ? plane.yScale.pos(given[plane.y]) : Math.min(1, m.height(m.run(given).result));
      if (x === null || y === null) inside = false;
      fine.x = x ?? 0.5; fine.y = y ?? 0.5;
    }
    return { x: box.x0 + (box.x1 - box.x0) * fine.x, y: box.y0 + (box.y1 - box.y0) * fine.y, box, inside };
  };

  /** The inputs drawn at a point of the picture (0 to 1 each way, y up). */
  m.at = (x, y) => {
    const E = blank(), picks = [];
    const t = { x: Math.max(0, Math.min(0.999999, x)), y: Math.max(0, Math.min(0.999999, y)) };
    levels.forEach((l, i) => {
      const k = Math.max(0, l.cells.findIndex((c) => t[l.axis] < c.end));
      const c = l.cells[k];
      picks[i] = k;
      t[l.axis] = Math.max(0, Math.min(0.999999, (t[l.axis] - c.start) / (c.end - c.start)));
    });
    fill(E, picks);
    if (plane?.kind === 'order') {
      const value = (u) => { const c = plane.cells.find((k) => u < k.end); return valueWithin(c, (u - c.start) / (c.end - c.start)); };
      E[at(plane.x)] = value(t.x); E[at(plane.y)] = value(t.y);
    } else if (plane) {
      E[at(plane.x)] = plane.xScale.value(t.x) ?? plane.xScale.values[plane.xScale.values.length / 2 - 1];
      if (plane.y) E[at(plane.y)] = plane.yScale.value(t.y);
    }
    return Object.fromEntries(inputs.map((q, i) => [q.name, E[i] ?? 0]));
  };

  m.coverage = { exact: m.exact, sentence: describe(m) };
  return m;
}

// Inside a run of values: a single value in the middle, a long run by the
// logarithm of the distance from its first value, clear of both edges.
const within = (c, v) => (c.from === c.to ? 0.5 : 0.12 + 0.76 * (Math.log2(1 + v - c.from) / Math.log2(1 + c.to - c.from)));
const valueWithin = (c, t) => Math.min(c.to, Math.round(c.from + 2 ** (Math.max(0, Math.min(1, (t - 0.12) / 0.76)) * Math.log2(1 + c.to - c.from)) - 1));
/** On the broken axis a result between the two ends stands in the break. */
const endsHeight = (scale, v) => { const p = scale.pos(v); return p === null ? (v > U32_MAX ? 1 : scale.gap[1]) : p + scale.unit / 2; };

const trues = (m) => m.results.reduce((n, v) => n + v, 0);
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
/** ", in 4 panels split by a and b", for a plane repeated over other inputs. */
function panels(m) {
  const by = m.levels.filter((l) => l.kind !== 'held');
  if (!by.length) return '';
  const names = by.flatMap((l) => (l.kind === 'relation' ? [`how ${l.pair[0]} compares with ${l.pair[1]}`] : [l.name]));
  return `, in ${by.reduce((n, l) => n * l.cells.length, 1)} panels split by ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`;
}
/** One plain sentence: what the picture shows, whether it is all of it, and how many are true. */
function describe(m) {
  const shown = m.inputs.filter((x) => !Object.hasOwn(m.held, x.name));
  const bools = shown.filter((x) => x.type === 'bool').length, words = shown.length - bools;
  const some = [bools && `${NUMBER[bools]} yes-or-no input${bools > 1 ? 's' : ''}`, words && `${NUMBER[words]} whole-number input${words > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
  if (!words) {
    const n = 2 ** bools;
    const head = n === 2 ? `Both answers of ${some}` : `All ${count(n)} combinations of ${some}`;
    if (m.type === 'u32') return `${head}; ${m.codes.length} different answers, from ${count(m.codes[0])} to ${count(m.codes.at(-1))}.`;
    const yes = trues(m);
    return `${head}; true on ${count(yes)}.`;
  }
  if (!m.plane) {
    const head = `Every value of ${some}, in ${count(m.results.length)} blocks that each have one answer`;
    if (m.type === 'u32') return `${head}; ${m.codes.length} different answers, from ${count(m.codes[0])} to ${count(m.codes.at(-1))}.`;
    return `${head}; true in ${count(trues(m))}.`;
  }
  if (m.plane.kind === 'order') return `Every value of ${some}: ${m.plane.x} across, ${m.plane.y} up, and the diagonal where the two are equal${panels(m)}.`;
  const { x, y, xScale, yScale, held } = m.plane;
  const also = held.length ? `, with ${held.join(' and ')} each held at three values` : '';
  const head = y ? `A sample: ${x} across and ${y} up, ${xScale.words === yScale.words ? `both over ${xScale.words}` : `over ${xScale.words} and ${yScale.words}`}` : `A sample: ${x} over ${xScale.words}, with the answer as the height`;
  return `${head}${panels(m)}${also}.`;
}
