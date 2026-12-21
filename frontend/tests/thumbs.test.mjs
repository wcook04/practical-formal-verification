// The small rule pictures: the fast evaluator against rattle-eval.js, the
// claim that a picture marked exact covers every input, and the pixels.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { U32_MAX, edgeValues, parseContract, runContract } from '../src/rattle-eval.js';
import { compile, ruleModel } from '../src/thumb-layout.js';
import { rasterize } from '../src/thumb-raster.js';
import { createStudio, normalText } from '../src/thumb-studio.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const helpers = Object.fromEntries(Object.entries(section.helpers).map(([name, x]) => [name, x.text]));
const studio = createStudio();
studio.add([...Object.values(section.components), ...section.shared].flatMap((o) => o.rules)
  .map((row) => { const d = { ...row, ...section.rule_details[row.name] }; return normalText(d.name, { ...d, helpers: d.helper_refs }, helpers); }));
const names = studio.names();

// The same "random" inputs on every run.
let seed = 7;
const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0; return (seed >>> 0) / 2 ** 32; };
/** Inputs near the constants a contract names, near each other, and anywhere. */
function inputsFor(contract, n) {
  const edges = edgeValues(contract);
  return Array.from({ length: n }, () => {
    let last = 0;
    return Object.fromEntries(contract.inputs.map((x) => {
      if (x.type === 'bool') return [x.name, random() < 0.5];
      const k = random();
      last = k < 0.55 ? edges[Math.floor(random() * edges.length)] : k < 0.85 ? Math.max(0, Math.min(U32_MAX, last + Math.floor(random() * 3) - 1)) : Math.floor(random() * 2 ** 32);
      return [x.name, last];
    }));
  });
}
const LIGHT = { ground: [248, 240, 226], ink: [25, 21, 32], kind: [176, 74, 16] };

test('the fast evaluator gives runContract\'s answer on every contract', () => {
  assert.equal(names.length, 877);
  for (const name of names) {
    const contract = studio.contractOf(name), quick = compile(contract);
    for (const given of [...studio.examples(name), ...inputsFor(contract, 60)]) {
      const slow = runContract(contract, given);
      assert.equal(slow.problem, null);
      assert.strictEqual(quick.run(contract.inputs.map((x) => given[x.name])), slow.result, `${name} ${JSON.stringify(given)}`);
    }
  }
});

test('a picture marked exact has the right answer for any input at all', () => {
  let exact = 0, tried = 0;
  for (const name of names) {
    const m = studio.model(name);
    if (!m.exact) { assert.match(m.coverage.sentence, /^A sample: /); continue; }
    assert.doesNotMatch(m.coverage.sentence, /^A sample/);
    exact += 1;
    for (const given of inputsFor(studio.contractOf(name), 60)) {
      const p = m.place(given);
      assert.ok(p.inside && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, name);
      // The inputs shown at that point of the picture have the same answer.
      if (!m.plane) assert.strictEqual(m.run(m.at(p.x, p.y)).result, m.run(given).result, `${name} ${JSON.stringify(given)}`);
      else {
        const { x, y } = m.plane, shown = m.at(p.x, p.y);
        // Points of a square carry the order of the two inputs, not their distance.
        if (Math.sign(shown[x] - shown[y]) === Math.sign(given[x] - given[y])) assert.strictEqual(m.run(shown).result, m.run(given).result, `${name} ${JSON.stringify(given)}`);
      }
      tried += 1;
    }
  }
  assert.equal(exact, 769);
  assert.equal(names.length - exact, 108);
  assert.ok(tried > 45000);
});

test('inputs stand in the order the function reads them, yes and high at the top right', () => {
  const m = studio.model('benchmark_citations_ok');
  assert.deepEqual(m.levels.map((l) => [l.name, l.axis]), [['sources', 'x'], ['receipts', 'y'], ['has_pattern', 'x'], ['fixtures', 'y']]);
  assert.deepEqual(m.levels[0].cells.map((c) => [c.from, c.to]), [[0, 2], [3, U32_MAX]]);
  const top = m.place({ has_pattern: true, sources: U32_MAX, receipts: U32_MAX, fixtures: U32_MAX });
  assert.ok(top.box.x1 > 0.999 && top.box.y1 > 0.999);
  assert.equal(m.run(m.at(0.99, 0.99)).result, true);
  assert.equal(m.run(m.at(0.01, 0.01)).read, 1, 'the first test already returns');
  for (const name of names) {
    for (const l of studio.model(name).levels) {
      assert.equal(l.cells[0].start, 0);
      assert.ok(Math.abs(l.cells.at(-1).end - 1) < 1e-9);
      if (l.kind === 'bool') assert.equal(l.cells[0].end, 0.5, 'every combination of yes-or-no inputs has the same area');
    }
  }
});

test('an input can be held, a second function drawn on the same grid, a stretch enlarged', () => {
  const json = studio.contractOf('json_prefix_encoding');
  const slice = ruleModel(json, { held: { length: 4, third: 0, fourth: 0 } });
  assert.deepEqual(slice.levels.map((l) => l.name), ['first', 'second']);
  assert.equal(slice.at(0.5, 0.5).length, 4);
  assert.equal(slice.run({ length: 4, first: 0, second: 0, third: 0, fourth: 0 }).result, 6);

  const clock = studio.contractOf('benchmark_citations_ok');
  const changed = parseContract(clock.text.replace('receipts < 2', 'receipts < 5'));
  const both = ruleModel(clock, { also: [changed] });
  assert.deepEqual(both.levels[1].cells.map((c) => c.from), [0, 2, 5]);

  const near = ruleModel(studio.contractOf('affinity_clock_distance'), { window: { x: [700, 740], y: [0, 9] } });
  assert.equal(near.at(0.01, 0.01).a, 700);
  assert.equal(near.place({ a: 699, b: 0 }).inside, false);
  assert.equal(near.place({ a: 740, b: 9 }).inside, true);
});

test('both answers show at 24 pixels, and different rules look different', () => {
  const ground = '248,240,226', seen = new Set();
  for (const name of names) {
    const m = studio.model(name);
    const px = rasterize(m, 24, LIGHT);
    assert.equal(px.length, 24 * 24 * 4);
    const colours = new Set();
    for (let i = 0; i < px.length; i += 4) { assert.equal(px[i + 3], 255); colours.add(`${px[i]},${px[i + 1]},${px[i + 2]}`); }
    colours.delete(ground);
    if (m.exact && m.type === 'bool') assert.ok(colours.has('176,74,16') && colours.size > 1, `${name} shows only one answer`);
    seen.add(studio.print(name));
  }
  assert.ok(seen.size >= 270, `${seen.size} different pictures`);
});

test('worked examples are drawn from the served rows', () => {
  const m = studio.model('affinity_clock_distance');
  const plain = rasterize(m, 96, LIGHT), dotted = rasterize(m, 96, LIGHT, { examples: studio.examples('affinity_clock_distance') });
  assert.notDeepEqual(plain, dotted);
  assert.deepEqual(normalText('x', { text: 'a', helpers: ['h'], input_order: ['n'], cases: [{ arguments: [3], result: 4 }] }, { h: 'b' }),
    { name: 'x', text: 'a', helpers: 'b', kind: undefined, order: ['n'], cases: [[3]] });
});

test('every picture has one plain sentence', () => {
  for (const name of names) {
    const { sentence } = studio.model(name).coverage;
    assert.match(sentence, /^(All|Both|Every|A sample).*\.$/);
    assert.doesNotMatch(sentence, /undefined|null|NaN|—|\bone [a-z-]+ inputs/, name);
  }
});
