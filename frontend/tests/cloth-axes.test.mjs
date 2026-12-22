// The one-contract view of the map: the axes agree with the picture, and an
// arrow key always lands on a place whose answer is the drawn one.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { axisOf, pictureLayout, step } from '../src/map/cloth-axes.js';
import { createStudio, normalText } from '../src/thumb-studio.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const helpers = Object.fromEntries(Object.entries(section.helpers).map(([name, x]) => [name, x.text]));
const studio = createStudio();
studio.add([...Object.values(section.components), ...section.shared].flatMap((o) => o.rules)
  .map((row) => { const d = { ...row, ...section.rule_details[row.name] }; return normalText(d.name, { ...d, helpers: d.helper_refs }, helpers); }));
const names = studio.names();
const measure = (text, mono) => text.length * (mono ? 7.6 : 6.4);

test('every input of every contract has a named axis, and its stretches fill the side', () => {
  for (const name of names) {
    const m = studio.model(name), axes = [...axisOf(m, 'x'), ...axisOf(m, 'y')];
    for (const x of m.inputs) assert.ok(axes.some((l) => l.name.split(' and ').includes(x.name)), `${name}: ${x.name}`);
    for (const l of axes) {
      assert.equal(l.cells[0].a, 0);
      assert.ok(Math.abs(l.cells.at(-1).b - 1) < 1e-9);
      l.cells.forEach((c, i) => assert.ok(!i || Math.abs(c.a - l.cells[i - 1].b) < 1e-9));
    }
  }
});

test('the picture and its axes stay inside the box, on a laptop, a large monitor and a phone', () => {
  for (const [w, h, narrow] of [[744, 640, false], [1364, 1160, false], [362, 0, true]]) {
    for (const name of names) {
      const L = pictureLayout(studio.model(name), { x: 0, y: 0, w, h }, { narrow, measure, most: narrow ? 330 : 1100 });
      assert.ok(L.pic.w >= 80, name);
      assert.ok(L.right <= w, `${name} is ${L.right} wide in ${w}`);
      if (!narrow) assert.ok(L.bottom <= h + 1, `${name} is ${L.bottom} high in ${h}`);
      for (const c of L.beside) assert.ok(c.label.x >= 0, name);
    }
  }
});

test('arrow keys move to a neighbouring place and stop at the edge', () => {
  for (const name of names) {
    const m = studio.model(name);
    let given = m.at(0.5, 0.5);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      let moves = 0;
      for (; moves < 700; moves += 1) {
        const next = step(m, given, dx, dy);
        if (m.inputs.every((x) => next[x.name] === given[x.name])) break;
        const a = m.place(given), b = m.place(next);
        // Where the answer is the height, up and down go from one row of cells to the next.
        const up = m.plane && !m.plane.y ? b.box.y0 - a.box.y0 : b.y - a.y;
        assert.ok(dx ? (b.x - a.x) * dx > -1e-9 : up * dy > -1e-9, `${name} goes back at ${JSON.stringify(given)} -> ${JSON.stringify(next)}`);
        assert.notEqual(m.run(next).result, undefined);
        given = next;
      }
      assert.ok(moves < 700, `${name} never reaches its edge`);
    }
  }
});
