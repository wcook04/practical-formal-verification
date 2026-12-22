// Where the map's programs, lines and contracts stand: sums only, no canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAXN, createLayout } from '../src/map/programs-layout.js';
import { joinPrograms, nameOf, phrase } from '../src/map/programs-data.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
/** Four programs in two families, one of them long enough for three columns, and a shared file. */
function small() {
  const programs = [], add = (family, n, lines, dafny = [], aside = false) => {
    const i = programs.length;
    const items = [...lines.map((line, k) => ({ name: `r${i}_${k}`, kind: 'decisions', line, p: i })), ...dafny.map((line) => ({ name: `d${i}`, kind: 'dafny', line, p: i }))].sort((a, b) => a.line - b.line);
    const stack = items.filter((r) => r.kind !== 'dafny'); stack.forEach((r, k) => { r.slot = k; });
    items.filter((r) => r.kind === 'dafny').forEach((r, k) => { r.slot = stack.length + k; });
    const p = { i, family, n, m: Math.ceil(n / MAXN), items, stack, dafny: dafny.length, aside };
    programs.push(p); return p;
  };
  const a = [add('a', 9000, [10, 11, 12, 5000, 8990]), add('a', 900, [1, 2, 900], [400])];
  const b = [add('b', 3700, [3700]), add('b', 60, [5, 6, 7, 8, 9, 10])];
  const s = [add('shared', 500, [250], [], true)];
  const L = createLayout({ programs, families: [{ id: 'a', list: a }, { id: 'b', list: b }, { id: 'shared', list: s, aside: true }] });
  L.resize({ w: 1440, h: 600 });
  return { L, programs };
}
const boxesAt = (L, cam, p) => { const G = L.geometry(cam), b = L.boxes(G, p); return { G, b, cells: L.cells(G, p, b), marks: L.marks(G, p, b) }; };

test('the whole view holds every program inside the window, on one ground, at one scale', () => {
  const { L, programs } = small(), cam = L.homeCam(), G = L.geometry(cam);
  assert.equal(L.place(cam).level, 'whole');
  near(G.off, L.home.left); assert.ok(G.off + G.total <= 1440 - L.home.right + 0.01);
  const scale = L.geometry(cam).sy(programs[0]);
  for (const p of programs) if (!p.aside) {
    const { b, cells } = boxesAt(L, cam, p);
    near(b.sy, scale); near(b.gy, G.ground);
    assert.ok(L.lineY(G, p, b, 1) >= L.home.sky - 0.01, 'no tower stands above the drawing');
    for (const c of cells) assert.ok(c.y >= G.ground && c.y + c.h <= 600, 'cells hang under the ground, inside the window');
  }
});
test('a program longer than one column goes on in the next, and no line is lost', () => {
  const { L, programs } = small(), p = programs[0], { G, b } = boxesAt(L, L.homeCam(), p);
  assert.equal(p.m, 3);
  assert.deepEqual([1, MAXN, MAXN + 1, 9000].map((l) => L.columnOf(p, l)), [0, 0, 1, 2]);
  near(L.lineY(G, p, b, 1), L.lineY(G, p, b, MAXN + 1));
  near(L.lineY(G, p, b, 9000) + b.sy, b.gy);
});
test('every cell of the whole view has the same width, the long program included', () => {
  const { L, programs } = small(), widths = programs.filter((p) => !p.aside).flatMap((p) => boxesAt(L, L.homeCam(), p).cells.map((c) => c.w));
  for (const w of widths) near(w, widths[0]);
});
test('neighbouring marks never cover each other, and a mark alone stands on its own line', () => {
  const { L, programs } = small();
  for (const p of programs) for (const cam of [L.homeCam(), L.familyCam('b'), L.programCam(p.i)]) {
    const { marks } = boxesAt(L, cam, p), ys = p.stack.filter((r) => L.columnOf(p, r.line) === 0).map((r) => marks.at.get(r)).sort((a, b) => a - b);
    for (let k = 1; k < ys.length; k += 1) assert.ok(ys[k] - ys[k - 1] >= Math.min(marks.high, L.geometry(cam).sy(p)) - 1e-6);
  }
  const { G, b, marks } = boxesAt(L, L.homeCam(), programs[2]);
  near(marks.at.get(programs[2].items[0]), L.lineY(G, programs[2], b, 3700) + b.sy / 2);
});
test('near a family a thread joins each lit line to its own cell, beside the program and never over a neighbour', () => {
  const { L, programs } = small();
  for (const id of ['a', 'b']) for (const p of programs.filter((q) => q.family === id)) {
    const cam = L.familyCam(id), { G, b, cells, marks } = boxesAt(L, cam, p), ways = L.threads(G, p, b, marks, cells);
    assert.equal(ways.length, p.items.length);
    for (const { r, at } of ways) {
      const c = cells.find((v) => v.r === r), [x, y] = at.at(-1);
      near(at[0][1], marks.at.get(r)); assert.ok(x >= c.x - 0.01 && x <= c.x + c.w + 0.01 && y > c.y && y < c.y + c.h, 'it ends at the cell of its own contract');
      for (const [px] of at) assert.ok(px >= b.x - 0.01 && px <= b.x + b.w + 0.01, 'it stays in the slot of its program');
    }
    const lanes = ways.map(({ at }) => at.at(-2)[0]); assert.equal(new Set(lanes.map((v) => v.toFixed(3))).size, lanes.length, 'each has a lane of its own');
  }
});
test('the marks of a short program that uses many contracts stay on it', () => {
  const { L, programs } = small(), p = programs[1];
  for (const cam of [L.homeCam(), L.familyCam('a')]) { const { G, b, marks } = boxesAt(L, cam, p); for (const r of p.stack) assert.ok(marks.at.get(r) >= L.lineY(G, p, b, 1) && marks.at.get(r) <= b.gy); }
});
test('on the way to one program no cell crosses its source', () => {
  const { L, programs } = small(), p = programs[1], way = L.between(L.homeCam(), L.programCam(p.i));
  for (let k = 0; k <= 60; k += 1) {
    const { G, b, cells } = boxesAt(L, way.at(k / 60), p);
    for (const c of cells) assert.ok(c.y >= G.ground - 1 || c.x >= b.sx + b.sw - 1, `at ${k}/60 a cell lies over the source`);
  }
});
test('a flight starts and ends exactly at its two views', () => {
  const { L, programs } = small(), r = programs[1].items[1];
  const views = [L.homeCam(), L.familyCam('b'), L.programCam(1), L.lineCam(1, 400), L.contractCam(r)];
  for (const a of views) for (const b of views) {
    const way = L.between(a, b); assert.ok(way.ms > 0); assert.deepEqual(way.at(1), b);
    const first = L.geometry(way.at(0)), was = L.geometry(a), p = programs[b.p];
    near(first.off + first.x[p.i], was.off + was.x[p.i], 0.01);
    for (const v of Object.values(way.at(0.5))) assert.ok(v === null || typeof v === 'string' || Number.isFinite(v));
  }
});
test('each view knows its level', () => {
  const { L, programs } = small();
  assert.equal(L.place(L.familyCam('b')).level, 'family');
  assert.equal(L.place(L.familyCam('b')).p.family, 'b');
  assert.equal(L.place(L.programCam(1)).level, 'program');
  assert.deepEqual([L.place(L.lineCam(1, 400)).level, L.place(L.lineCam(1, 400)).line], ['lines', 400]);
  assert.equal(L.place(L.contractCam(programs[1].items[0])).level, 'contract');
});
test('zooming out always arrives at the whole view, and never past it', () => {
  const { L } = small(); let cam = L.lineCam(1, 400);
  for (let k = 0; k < 200; k += 1) cam = L.zoomed(cam, 0.85, 700, 300);
  near(cam.s, L.home.s0); assert.equal(cam.vz, 1); near(L.geometry(cam).off, L.home.left, 0.6);
});
test('something that covers the left makes the whole view narrower, not cut', () => {
  const { L } = small(), cam = L.homeCam({ left: 350 }), G = L.geometry(cam);
  assert.ok(G.off >= 350); assert.ok(G.off + G.total <= 1440 - L.home.right + 1);
});

test('the frame round a program never crosses the braid or the names of the families', () => {
  const { L, programs } = small(), round = (cam, p) => { const { G, b, cells } = boxesAt(L, cam, p), y = L.lineY(G, p, b, 1); return { G, y, cells, spans: L.frames(G, p, b, Math.min(...cells.map((c) => c.y)), { x: b.x, y: y - 40, w: b.w, h: 400 }) }; };
  for (const p of programs) if (!p.aside) {
    const { G, spans, cells } = round(L.homeCam(), p);
    assert.equal(spans.length, 2);
    assert.ok(spans[0][1] <= G.ground + 1, 'the frame of the code ends at its foot');
    assert.ok(spans[1][0] >= Math.min(...cells.map((c) => c.y)) - 2, 'the frame of the contracts starts at the first of them');
    const close = round(L.familyCam(p.family), p);
    assert.equal(close.spans.length, 1);
    near(close.spans[0][0], close.y - 3);
  }
});
test('names keep their initials and their commas', () => {
  assert.equal(nameOf('mcp_count_json_ids'), 'MCP count JSON IDs');
  assert.equal(phrase('Import, Projection & Drift'), 'Import, projection and drift');
});
test('files, uses and computations join to their component; shared files stand apart', () => {
  const shape = (n) => Buffer.from(new Uint8Array(n * 2)).toString('base64');
  const comp = (id, names) => ({ id, title: id, family: 'formal_math_and_proof', rattle: { rules: names.map((name) => ({ name, kind: 'decisions' })) } });
  const model = { components: [comp('a', ['a_one'])], byId: new Map(), cores: [{ id: 'views', proofId: 'core::dafny::views' }],
    rattle: { shared: [{ id: 'json', label: 'JSON reading', ruleNames: ['json_one', 'json_two'] }] } };
  const file = (path, lines) => ({ module: path, path: `${path}.py`, sha256: '', lines, shape: shape(lines) });
  const D = joinPrograms({ files: [file('a', 10), file('b', 5), file('json', 8), file('views', 4)],
    programs: [{ component_id: 'a', files: [0, 1], uses: [[1, 2, 'a_one']], computations: [[0, 3, 'proof::dafny::a_sum']] }],
    shared: { files: [2, 3, 1], uses: [[2, 4, 'json_one'], [1, 5, 'json_two']], computations: [[3, 1, 'core::dafny::views']] } }, model);
  const a = D.byKey.get('comp:a');
  assert.equal(a.n, 15); assert.deepEqual(a.items.map((r) => [r.key, r.line, r.fileLine]), [['kernel:proof::dafny::a_sum', 3, 3], ['contract:a_one', 12, 2], ['contract:json_two', 15, 5]]);
  assert.deepEqual(D.programs.filter((p) => p.aside).map((p) => p.key), ['host:json', 'core:views']);
  assert.equal(D.facts.lines, 15); assert.equal(D.facts.lit, 2);
  assert.deepEqual(D.facts.of('a'), { lines: 15, lit: 2, contracts: 2, computations: 1, files: ['a.py', 'b.py'] });
});

test('the lift: each place on the rail gives a view, and that view stands at the same place', () => {
  const { L, programs } = small();
  for (const p of programs.filter((q) => !q.aside && q.n > 400)) for (const v of [0, 0.05, 0.13, 0.2, 0.26, 0.31, 0.36, 0.5, 0.75, 1]) near(L.railAt(L.railCam(v, p.i)), v, 0.012);
});
test('the lift: its stops are the whole map, the family, the program and line 1, in that order', () => {
  const { L, programs } = small(), p = programs[2], level = (v) => L.place(L.railCam(v, p.i)).level;
  assert.deepEqual(Object.values(L.stops), Object.values(L.stops).toSorted((a, b) => a - b));
  assert.deepEqual(['whole', 'family', 'program', 'lines'].map((k) => level(L.stops[k])), ['whole', 'family', 'program', 'lines']);
  assert.equal(level(1), 'lines');
});
test('the text moved past its last line is the same view, so the wheel can leave it', () => {
  const { L, programs } = small(), end = L.railCam(1, programs[0].i);
  assert.equal(L.scrolled(end, -400), end);
  assert.notEqual(L.scrolled(end, 400), end);
});
