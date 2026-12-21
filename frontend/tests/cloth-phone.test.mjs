// The map on a phone: everything has a place inside the width, in order, and
// a camera never leaves what there is to see.

import assert from 'node:assert/strict';
import test from 'node:test';
import { between, column, createPhoneLayout, pointOf, turned } from '../src/map/cloth-phone-layout.js';

const program = (i, family, n, uses, dafny = 0) => {
  const items = Array.from({ length: uses + dafny }, (_, k) => ({ key: `contract:${i}_${k}`, name: `${i}_${k}`, label: `Contract ${k} of ${i}`, kind: k < uses ? 'decisions' : 'dafny', line: Math.round(((k + 1) * n) / (uses + dafny + 1)), p: i }));
  return { i, family, title: `Program number ${i}`, n, m: Math.ceil(n / 3700), items, stack: items.slice(0, uses), computed: items.slice(uses), dafny };
};
const programs = [], families = [];
[[16, 11760], [3, 900], [18, 3687]].forEach(([count, most], f) => {
  const list = Array.from({ length: count }, (_, k) => { const p = program(programs.length, `f${f}`, Math.round(most / (1 + k * 0.4)), k % 5 ? 8 : 20, k % 4 ? 0 : 1); programs.push(p); return p; });
  families.push({ id: `f${f}`, key: `family:f${f}`, name: `Group ${f}`, list });
});
const groups = [14, 9, 8, 3, 2, 1, 1].map((n, i) => ({ key: `host:${i}`, items: Array(n).fill('contract:x'), min: 90 }));
const wrap = (s, w) => { const out = ['']; for (const word of s.split(' ')) { const t = `${out.at(-1)} ${word}`.trim(); if (t.length * 7.5 > w) out.push(word); else out[out.length - 1] = t; } return out; };
const sizes = [[390, 640], [360, 480], [430, 800], [320, 420]];

for (const [w, h] of sizes) {
  const L = createPhoneLayout({ programs, families, groups, ask: programs[20].items[1] });
  L.resize({ w, h, insets: { top: 0, bottom: 0 }, wrap });

  test(`every program and contract has its place inside ${w} pixels`, () => {
    for (const f of families) for (const cam of [{ v: 'whole', y: 0 }, { v: 'family', f: f.id, y: 0 }]) for (const p of f.list) {
      const s = L.stand(cam, p.i);
      for (const r of p.items) {
        const c = s.cells(r), m = pointOf(s.strip, p.n, r.line, 0.5);
        assert.ok(c.x >= 15.9 && c.x + c.w <= w - 15.9, `${cam.v}: ${r.key} from ${c.x} to ${c.x + c.w}`);
        assert.ok(m.x >= 15.9 && m.x <= w - 15.9, `${cam.v}: line ${r.line} at ${m.x}`);
        assert.ok(m.y < c.y + (cam.v === 'whole' ? 1 : 0), 'a contract stands under its line');
      }
    }
    for (const b of L.whole.plait.bands) assert.ok(b.groups.reduce((n, g) => n + g.min, 0) <= b.w);
    assert.equal(L.whole.plait.bands.flatMap((b) => b.groups).length, groups.length);
  });

  test(`strips are wide enough to tell apart at ${w} pixels, and sections follow each other`, () => {
    for (const p of programs) assert.ok(L.stand({ v: 'whole', y: 0 }, p.i).box.w >= 13, `${p.i} is ${L.stand({ v: 'whole', y: 0 }, p.i).box.w} wide`);
    L.whole.sections.forEach((s, k, all) => assert.ok(!k || s.y >= all[k - 1].end));
    for (const s of L.whole.sections) {
      assert.deepEqual(s.rows.flatMap((r) => r.names.map((n) => n.p.i)), s.f.list.map((p) => p.i), 'every program is named, once');
      for (const r of s.rows) r.names.forEach((n, k, all) => {
        assert.ok(n.y + n.lines.length * n.step <= r.end + 0.01);
        if (k) assert.ok(n.y >= all[k - 1].y + all[k - 1].lines.length * n.step && n.lane < all[k - 1].lane);
      });
    }
    for (const f of families) f.list.forEach((p, k) => { if (k) { const a = L.stand({ v: 'family', f: f.id, y: 0 }, f.list[k - 1].i).box, b = L.stand({ v: 'family', f: f.id, y: 0 }, p.i).box; assert.ok(b.y >= a.y + a.h - 0.01); } });
  });

  test(`one lit line and its question stand over the first group at ${w} pixels`, () => {
    const q = L.whole.ask, p = programs[20], m = pointOf(q.strip, p.n, q.r.line, 0.5);
    assert.ok(q.head < q.words && q.words + 26 < m.y && q.said < q.end && q.end < L.whole.sections[0].y);
    assert.ok(m.x >= 15.9 && m.x <= w - 15.9);
  });

  test(`no two cards or contracts overlap at ${w} pixels`, () => {
    for (const p of programs) {
      const cards = L.programOf(p).cards;
      cards.forEach((c, k) => assert.ok(!k || c.y >= cards[k - 1].y + cards[k - 1].h));
      const cells = p.items.map((r) => L.stand({ v: 'family', f: p.family, y: 0 }, p.i).cells(r));
      cells.forEach((c, k) => assert.ok(!k || c.x >= cells[k - 1].x + cells[k - 1].w - 0.01));
    }
  });

  test(`a contract is titled with its question, then its name, at ${w} pixels`, () => {
    const p = programs.find((o) => o.items.length > 1), [a, b] = p.items;
    const told = new Map([[a.name, { question: 'How many are left?', claim: 'c' }], [b.name, { claim: 'It is so.' }]]);
    const [one, two] = L.programOf(p, told).cards;
    assert.equal(one.label.join(' '), 'How many are left?');
    assert.equal(one.named.join(' '), a.label);
    assert.deepEqual(one.text, []);
    assert.equal(two.label.join(' '), b.label);
    assert.equal(two.text.join(' '), 'It is so.');
    assert.ok(two.y >= one.y + one.h);
  });

  test(`a camera stays inside its view at ${w} pixels`, () => {
    for (const v of [{ v: 'whole' }, { v: 'family', f: 'f0' }, { v: 'program', f: 'f0', p: 0 }, { v: 'lines', f: 'f0', p: 0 }]) {
      assert.equal(L.kept({ ...v, y: -500, x: -500 }).y, 0);
      const end = L.kept({ ...v, y: 1e9, x: 1e9 });
      assert.equal(end.y, Math.max(0, L.view(end).tall - h));
      assert.ok(v.v === 'lines' || end.x === 0);
    }
    const cam = L.lineCam(0, 5000);
    assert.equal(L.lineAt(cam, 34 + 4999 * 19 - cam.y + 5), 5000);
  });
}

test('a long file folds into columns on one ground and opens into one strip', () => {
  const folded = { x: 0, y: 0, w: 20, len: 1000, turn: 0, fold: 1, colw: 25 }, open = { ...folded, fold: 0, colw: 0 }, n = 10000;
  const foot = (s, j) => { const c = column(s, n, j); return c.y + (c.rows * s.len) / n; };
  assert.ok([0, 1, 2].every((j) => Math.abs(foot(folded, j) - 370) < 1e-6));
  assert.ok(Math.abs(foot(open, 2) - 1000) < 1e-6);
  const lying = between(open, { ...open, turn: -1 }, 1), a = pointOf(lying, n, 1, 0), z = pointOf(lying, n, n, 0);
  assert.ok(z.x > a.x + 990 && Math.abs(z.y - a.y) < 1e-6, 'lying down, the file reads from left to right');
});

test('a strip that lies down turns about its middle and arrives exactly', () => {
  const up = { x: 100, y: 50, w: 20, len: 160, turn: 0, fold: 0, colw: 0 }, down = { x: 14, y: 300, w: 24, len: 360, turn: -1, fold: 0, colw: 0 };
  for (const [t, to] of [[0, up], [1, down]]) for (const k of Object.keys(to)) assert.ok(Math.abs(turned(up, down, t)[k] - to[k]) < 1e-9);
  const m = pointOf(turned(up, down, 0.5), 1001, 501, 0.5);
  assert.ok(Math.abs(m.x - (110 + 194) / 2) < 0.5 && Math.abs(m.y - (130 + 288) / 2) < 0.5);
});
