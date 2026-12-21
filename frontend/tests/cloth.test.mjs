// The cloth of the map: where the shared code stands in the plait.

import assert from 'node:assert/strict';
import test from 'node:test';
import { bandLayout } from '../src/map/cloth-plait.js';

const sizes = [14, 11, 10, 4, 3, 3, 3, 2, 2, 1];
const groups = [
  ...sizes.map((n, g) => ({ key: `host:${g}`, items: Array.from({ length: n }, (_, i) => `contract:${g}.${i}`) })),
  ...[1, 2, 3, 4].map((n) => ({ key: `core:${n}`, items: [`core:${n}`], round: true })),
];

test('every contract of the shared code has its own place inside the plait', () => {
  for (const box of [{ x: 50, y: 300, w: 1340, h: 42 }, { x: 60, y: 10, w: 2400, h: 92 }, { x: 0, y: 0, w: 700, h: 90 }]) {
    const { items, eyes, crossings } = bandLayout(groups, box);
    assert.equal(items.length, 57);
    assert.equal(crossings.length, groups.length + 1);
    assert.ok(Math.abs(crossings.at(-1) - (box.x + box.w)) < 0.01, 'the plait fills its band');
    items.forEach((it, i) => {
      assert.ok(it.w > 4 && it.h > 4 && it.y >= box.y && it.y + it.h <= box.y + box.h);
      if (i) assert.ok(it.x >= items[i - 1].x + items[i - 1].w - 0.01, 'no two overlap');
      const eye = eyes.find((e) => e.key === it.group);
      assert.ok(it.x >= eye.x && it.x + it.w <= eye.x + eye.w, 'inside its own file');
    });
  }
});
