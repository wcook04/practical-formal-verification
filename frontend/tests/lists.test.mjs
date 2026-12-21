// The three list pages without a browser: the search and the sorts, the
// sorting of rules by what they say (checked against what the functions
// return), where the pictures stand, and the words on the picks' axes.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { markAt, sideBySide, stepFrom, underneath, unsorted } from '../src/field-layout.js';
import { ownersInOrder, pieces, rowText, searchWords, selectComponents, selectContracts, sentenceFor, sortChecks, workOf } from '../src/lists.js';
import { SHAPE, shapeOf, shapeOfText, shapesOf } from '../src/rule-shape.js';
import { U32_MAX, edgeValues, runContract, truthTable } from '../src/rattle-eval.js';
import { foldStrip, lineRows, markUnder, programsById, shapeBytes } from '../src/strip-layout.js';
import { createStudio, normalText } from '../src/thumb-studio.js';
import { PICKS } from '../src/views/contract-picks.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const helpers = Object.fromEntries(Object.entries(section.helpers).map(([name, x]) => [name, x.text]));
const studio = createStudio();
const texts = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules)
  .map((row) => { const d = { ...row, ...section.rule_details[row.name] }; return normalText(d.name, { ...d, helpers: d.helper_refs }, helpers); });
studio.add(texts);
const names = studio.names();
const shapes = new Map(names.map((n) => [n, shapeOf(studio.contractOf(n))]));
const of = (id) => names.filter((n) => shapes.get(n).shape === id);

test('every rule has a shape the page can name, and reading only its first lines finds the same one', async () => {
  assert.ok(names.length >= 877);
  for (const n of names) assert.ok(SHAPE[shapes.get(n).shape], n);
  for (const t of texts) assert.deepEqual(shapeOfText(t.text), shapes.get(t.name), t.name);
  const slices = await shapesOf(Object.fromEntries(texts.map((t) => [t.name, { text: t.text }])));
  assert.equal(slices.size, names.length);
});

test('"every condition holds" is true on one combination of yes-or-no inputs, "at least one" false on one', () => {
  let tried = 0;
  for (const [id, rare] of [['every', true], ['any', false]]) {
    for (const n of of(id)) {
      const c = studio.contractOf(n);
      if (c.inputs.some((x) => x.type !== 'bool')) continue;
      const rows = truthTable(c);
      assert.equal(rows.filter((r) => r.result === rare).length, 1, n);
      assert.equal(shapes.get(n).conditions, c.inputs.length, n);
      tried += 1;
    }
  }
  assert.ok(tried > 300, String(tried));
});

// The same "random" inputs on every run.
let seed = 7;
const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0; return (seed >>> 0) / 2 ** 32; };

test('with whole numbers, each input of "every" and "at least one" is a condition of its own', () => {
  // From one set of inputs with the rare answer: the values of each input
  // that keep it. The answer elsewhere must be rare exactly when every input
  // has one of its own such values.
  let tried = 0;
  for (const [id, rare] of [['every', true], ['any', false]]) {
    for (const n of of(id)) {
      const c = studio.contractOf(n);
      if (c.inputs.every((x) => x.type === 'bool')) continue;
      const values = (x) => (x.type === 'bool' ? [false, true] : [...new Set([...edgeValues(c), 0, 1, U32_MAX])]);
      const pick = (list) => list[Math.floor(random() * list.length)];
      const start = studio.examples(n).find((s) => runContract(c, s).result === rare)
        ?? Array.from({ length: 3000 }, () => Object.fromEntries(c.inputs.map((x) => [x.name, pick(values(x))]))).find((s) => runContract(c, s).result === rare);
      if (!start) continue;
      const keep = Object.fromEntries(c.inputs.map((x) => [x.name, values(x).filter((v) => runContract(c, { ...start, [x.name]: v }).result === rare)]));
      for (const x of c.inputs) assert.ok(keep[x.name].length && keep[x.name].length < values(x).length, `${n}: ${x.name} changes nothing`);
      for (let k = 0; k < 40; k += 1) {
        const s = Object.fromEntries(c.inputs.map((x) => [x.name, pick(random() < 0.7 ? keep[x.name] : values(x))]));
        assert.equal(runContract(c, s).result === rare, c.inputs.every((x) => keep[x.name].includes(s[x.name])), `${n} ${JSON.stringify(s)}`);
      }
      tried += 1;
    }
  }
  assert.ok(tried > 180, String(tried));
});

test('"counts one more" returns its number, one more, or the largest', () => {
  for (const n of of('count')) {
    const c = studio.contractOf(n), words = c.inputs.filter((x) => x.type !== 'bool').map((x) => x.name);
    for (const v of [0, 1, 6, 41, U32_MAX - 1, U32_MAX]) for (const on of [false, true]) {
      const s = Object.fromEntries(c.inputs.map((x) => [x.name, x.type === 'bool' ? on : v])), r = runContract(c, s).result;
      assert.ok(r === 0 || words.some((w) => r === s[w] || r === s[w] + 1), `${n}: ${JSON.stringify(s)} gives ${r}`);
    }
  }
});

test('the words on the axes of the picks name the stretch an input falls in', () => {
  const said = (list, at) => list.find(([a, b]) => at * 100 >= a - 0.5 && at * 100 <= b + 0.5)?.[2];
  const cases = {
    affinity_clock_distance: [[{ a: 700, b: 3 }, 'up to 1,439'], [{ a: 1700, b: 3 }, 'too large']],
    governance_group_blocks_from_dependencies: [
      [{ has_dependencies: false, all_blocking: false, requires_all: true, any_blocking: false }, 'waits for none', 'combines results'],
      [{ has_dependencies: true, all_blocking: false, requires_all: false, any_blocking: true }, 'not all', 'any other'],
      [{ has_dependencies: true, all_blocking: true, requires_all: true, any_blocking: true }, 'all', 'combines results']],
    bridge_heartbeat_fresh: [
      [{ alive: false, age_present: true, age_seconds: 9 }, 'not alive', 'given'], [{ alive: true, age_present: true, age_seconds: 9 }, 'up to 60 s', 'given'],
      [{ alive: true, age_present: false, age_seconds: 61 }, 'older', 'not given']],
    write_transition: [[{ phase: 2, succeeded: false, has_observers: false }, 'it failed', 'no'], [{ phase: 2, succeeded: true, has_observers: true }, 'it succeeded', 'yes']],
  };
  for (const [name, list] of Object.entries(cases)) {
    const pick = PICKS.find((p) => p.name === name), m = studio.model(name);
    for (const [inputs, x, y] of list) {
      const at = m.place(inputs);
      assert.equal(said(pick.x.at, at.x), x, `${name} ${JSON.stringify(at)}`);
      if (y) assert.equal(said(pick.y.at, at.y), y, `${name} ${JSON.stringify(at)}`);
    }
  }
  // Past the last minute of the day the clock's answer is 0, and 12 hours is the most.
  const clock = studio.contractOf('affinity_clock_distance');
  assert.equal(runContract(clock, { a: 1440, b: 3 }).result, 0);
  assert.equal(runContract(clock, { a: 0, b: 720 }).result, 720);
  assert.equal(runContract(clock, { a: 1439, b: 1 }).result, 2);
});

const groups = [{ id: 'a', runs: [{ label: '2', marks: [0, 1, 2, 3, 4] }, { label: '3', marks: [5, 6] }] }, { id: 'b', runs: [{ label: '', marks: [7, 8, 9] }] }];

test('pictures stand apart, inside the figure, in both layouts', () => {
  for (const layout of [sideBySide(groups, 900, 60, { minPitch: 14 }), underneath(groups, 200, { pitch: 20 })]) {
    assert.equal(layout.at.size, 10);
    const spots = [...layout.at.values()];
    for (const [i, p] of spots.entries()) {
      assert.ok(p.x >= layout.pitch / 2 - 1e-9 && p.y >= layout.pitch / 2 - 1e-9 && p.y <= layout.height - layout.pitch / 2 + 1e-9);
      for (const q of spots.slice(i + 1)) assert.ok(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) >= layout.pitch - 1e-9);
    }
    const p = layout.at.get(7);
    assert.equal(markAt(layout, p.x + 1, p.y - 1), 7);
    assert.equal(markAt(layout, p.x, p.y, (i) => i !== 7), -1);
    assert.equal(unsorted(10, 900, layout).size, 10);
  }
  assert.equal(sideBySide(groups, 60, 20), null);
});

test('arrow keys reach every picture and stop at the edge', () => {
  const layout = sideBySide(groups, 900, 60, { minPitch: 14 });
  const seen = new Set([0]), todo = [0];
  while (todo.length) { const at = todo.pop(); for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { const to = stepFrom(layout, at, key); if (!seen.has(to)) { seen.add(to); todo.push(to); } } }
  assert.equal(seen.size, 10);
  assert.equal(stepFrom(layout, 0, 'ArrowLeft'), 0);
  assert.equal(stepFrom(layout, 0, 'ArrowRight', (i) => i >= 7) >= 7, true);
});

test('a search needs every word and marks each place it stands', () => {
  const row = (name, claim, kind = 'values') => ({ name, claim, kind, family: 'f', shape: 'sum', ownerTitle: 'Owner', owner: { id: 'o', type: 'component' }, symbol: '' });
  const all = [row('a_total', 'Adds a token estimate'), row('b', 'Adds a price', 'decisions')];
  assert.deepEqual(selectContracts(all, { q: 'token ADDS' }).map((c) => c.name), ['a_total']);
  assert.equal(selectContracts(all, { q: '', rule: 'every' }).length, 0);
  assert.equal(selectContracts(all, { kind: 'decisions', rule: 'sum' }).length, 1);
  assert.deepEqual(pieces('Token, tokens', searchWords('token')), [{ text: 'Token', hit: true }, { text: ', ', hit: false }, { text: 'token', hit: true }, { text: 's', hit: false }]);
  assert.deepEqual(ownersInOrder(all, ['decisions', 'values'])[0].contracts.map((c) => c.name), ['b', 'a_total']);
});

test('a component row says what the component does, or the sentence that was searched for', () => {
  const text = 'Records can go stale. This check is given a list of records and a clock. It rejects any record older than a day.';
  assert.equal(workOf(text), 'It rejects any record older than a day.');
  assert.equal(sentenceFor(text, ['clock']), 'This check is given a list of records and a clock.');
  assert.equal(sentenceFor(text, ['clock'], 'A clock check'), 'It rejects any record older than a day.');
  assert.equal(workOf('One sentence only.'), 'One sentence only.');
});

test('a component found by its summary or its ID shows where the word stands', () => {
  const c = { id: 'gate_seven', title: 'Checks records', plain: 'Records go stale. It rejects old ones.', summary: 'Compares dates. Writes a ledger.' };
  assert.deepEqual(rowText(c, []), { said: 'It rejects old ones.', id: false });
  assert.deepEqual(rowText(c, ['stale']), { said: 'Records go stale.', id: false });
  assert.deepEqual(rowText(c, ['ledger']), { said: 'Writes a ledger.', id: false });
  assert.deepEqual(rowText(c, ['seven']), { said: 'It rejects old ones.', id: true });
});

test('components sort and filter by what is recorded, and equal checks are kept together', () => {
  const c = (id, contracts, functionBodies, withContract, checks = {}) => ({ id, title: id, plain: '', summary: '', family: 'x', evidenceClass: 'e', checks: { all: true, proof: false, variants: false, backends: true, whole: null, ...checks }, rattle: { contracts, functionBodies, withContract } });
  const all = [c('p', 3, 10, 1), c('q', 9, 40, 20, { proof: true, variants: true }), c('r', 5, 4, 4, { backends: false })];
  assert.deepEqual(selectComponents(all, { sort: 'share' }).map((x) => x.id), ['r', 'q', 'p']);
  assert.deepEqual(selectComponents(all, { check: 'not-both' }).map((x) => x.id), ['r']);
  const s = sortChecks(all, ['all', 'proof', 'variants', 'backends', 'whole'].map((id) => ({ id })));
  assert.deepEqual([s.same, s.unknown, s.differ.map((g) => g.tracks)].flat(2).map((t) => t.id), ['all', 'whole', 'proof', 'variants', 'backends']);
  assert.equal(s.differ.length, 2);
});

test('a program is folded at the scale, and each picture stands under the line that calls its function', () => {
  const packed = Buffer.from([0, 20, 4, 128 + 40, 0, 0]).toString('base64');
  const files = [{ path: 'src/a.py', lines: 3, shape: packed }, { path: 'src/b.py', lines: 247, shape: null }];
  const p = programsById({ files, programs: [{ component_id: 'one', files: [0, 1], uses: [[1, 240, 'z'], [0, 2, 'x'], [1, 1, 'y']], computations: [[1, 90, 'd']] }] }).get('one');
  assert.equal(p.lines, 250);
  assert.deepEqual(p.marks.map((m) => [m.name, m.line, m.file, m.fileLine, m.dafny]), [['x', 2, 'a.py', 2, false], ['y', 4, 'b.py', 1, false], ['d', 93, 'b.py', 90, true], ['z', 243, 'b.py', 240, false]]);
  assert.deepEqual([...shapeBytes(packed)], [0, 20, 4, 168, 0, 0]);
  const rows = lineRows(p);
  assert.equal(rows.length, 250);
  assert.deepEqual(rows.slice(0, 4), [[0, 20], [4, 168], null, null]);
  const folds = foldStrip(p, { width: 200, per: 100, size: 10, gap: 2 });
  assert.deepEqual(folds.map((f) => [f.from, f.to, f.w]), [[0, 100, 200], [100, 200, 200], [200, 250, 100]]);
  assert.deepEqual(folds.map((f) => f.marks.map((m) => m.name)), [['x', 'y', 'd'], [], ['z']]);
  const [x, y, d] = folds[0].marks;
  assert.ok(y.at - x.at >= 12 && x.at >= 6, `${x.at} ${y.at}`);
  assert.equal(d.at, undefined);
  assert.equal(folds[2].marks[0].x, 85);
  assert.equal(markUnder(folds[0], x.at, true, 10), x);
  assert.equal(markUnder(folds[0], d.x + 3, false, 10), d);
  assert.equal(markUnder(folds[0], d.x + 3, true, 10), null);
});
