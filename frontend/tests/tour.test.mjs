// The guided walk: its stops and their numbers, and where the card stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardPlace, dimPath, holePath, isSheet, keyAction, leaderOf, litBox, overlap, roomOf, spring, stepFrom } from '../src/tour-logic.js';
import { SHOWN, combinations, missedMistake, spoken, walkSteps } from '../src/tour-steps.js';

const components = Array.from({ length: 5 }, (_, i) => ({ id: i ? `c${i}` : SHOWN.component, does: 'Runs a few small checks.', family: `f${i % 2}`, rattle: { contracts: 3 + i, rules: i ? [] : [{ name: SHOWN.contract }] } }));
const model = {
  components, byId: new Map(components.map((c) => [c.id, c])),
  totals: { linkedKernels: 3, cores: 2 },
  rattle: { totals: { contracts: 1234, shared_contracts: 21, bodies_with_contract: 40, function_bodies: 1900, components_proved_end_to_end: 0 } },
};
// The real contract, as the index holds it.
const section = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url), 'utf8')).rattle;
const { cases, ...details } = section.rule_details[SHOWN.contract];
const kept = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules).find((r) => r.name === SHOWN.contract);
const rule = { ...kept, ...details, cases: (cases || kept.cases).map((row) => ({ arguments: row.slice(0, 2), result: row[2] })) };
const ids = (steps) => steps.map((s) => s.id);
const ALL = ['components', 'contracts', 'component', 'contract', 'mistake', 'dafny', 'limit'];

test('the walk has seven stops and takes every number from the data', () => {
  const steps = walkSteps(model, rule);
  assert.deepEqual(ids(steps), ALL);
  assert.equal(steps[0].title, '5 Python programs');
  assert.equal(steps[0].caption, 'in 2 families');
  assert.equal(steps[1].title, '1,234 proved functions');
  assert.equal(steps[2].caption, '3 proved functions');
  assert.equal(spoken(steps[2]), 'It runs a few small checks. A line joins each proved function to the place that uses it.');
  assert.match(spoken(steps[3]), /the proof covers all 18,446,744,073,709,551,616 pairs\.$/);
  assert.equal(steps[5].title, '5 larger computations');
  assert.match(spoken(steps[5]), /3 computations are in programs and 2 in the shared code\.$/);
  assert.match(spoken(steps[6]), /40 of the 1,900 Python functions call a small one, and no program is proved end to end\.$/);
  // No digit is typed into the stops themselves.
  const other = walkSteps({ ...model, rattle: { totals: { contracts: 7, shared_contracts: 7, bodies_with_contract: 7, function_bodies: 7, components_proved_end_to_end: 0 } } }, { ...rule, inputs: { a: 'bool' } });
  for (const s of other) assert.doesNotMatch(`${s.title} ${s.caption} ${spoken(s)}`, /\b(88|877|824|53|16|615|2,978)\b/);
});

test('titles have at most four words, captions five, and each stop says one sentence, or two short ones', () => {
  for (const s of walkSteps(model, rule)) {
    assert.ok(s.title.split(/\s+/).length <= 4, s.title);
    assert.ok(s.caption.split(/\s+/).length <= 5, s.caption);
    const text = spoken(s);
    assert.ok(text.split(/(?<=[.!?])\s/).length <= 2 && text.split(/\s+/).length <= 40, text);
    assert.ok(text.endsWith('.'), text);
    assert.doesNotMatch(`${s.title}${s.caption}${text}`, /[\u2013\u2014]/);
  }
});

test('the pictures change with the sentences, and the two stops about one contract stand in one place', () => {
  const [components, contracts, , contract, mistake, dafny, limit] = walkSteps(model, rule);
  for (const key of ['fly', 'level', 'share', 'inputs', 'ring']) assert.deepEqual(mistake[key], contract[key], key);
  assert.equal(mistake.picture, 'mistake');
  assert.deepEqual([dafny.layer, limit.layer], ['rings', 'limit']);
  // A phone draws all the programs in one row, each time in its own way.
  assert.deepEqual([components, contracts, limit].map((s) => [s.small.picture, s.small.look]), [['towers', 'programs'], ['towers', 'used'], ['towers', 'limit']]);
});

test('stops name things by the engine’s keys, and only the last has doors', () => {
  const steps = walkSteps(model, rule);
  const KEY = /^(all|kernel:\S+|components|contracts|shared|dafny|component:\S+|contract:\S+)$/;
  for (const s of steps) for (const key of [...s.light, s.fly, s.ring, ...(s.small?.light || []), s.small?.fly || s.fly]) assert.match(key, KEY);
  // On a phone the Dafny stop opens a program at its own proof.
  const kernels = [{ id: 'apart', componentId: null }, { id: 'k', componentId: 'c1' }];
  assert.deepEqual(walkSteps({ ...model, kernels }, rule)[5].small, { light: ['component:c1', 'shared', 'kernel:k'], fly: 'kernel:k' });
  // One computation is named by the question it answers, once the data has it.
  const asks = walkSteps({ ...model, kernels: [{ ...kernels[1], question: 'Does it fit?' }] }, rule)[5];
  assert.match(spoken(asks), /; one is labelled with the question it answers\.$/);
  assert.match(asks.small.say.at(-1).number, /^Does it fit\?$/);
  assert.deepEqual(steps.slice(0, -1).flatMap((s) => s.doors || []), []);
  assert.deepEqual(steps.at(-1).doors.map((d) => d.href.split('?')[0]), ['/guide', `/contracts/${SHOWN.contract}`]);
});

test('a stop is left out when the data does not carry its number', () => {
  assert.deepEqual(ids(walkSteps(model, null)), ALL.filter((id) => id !== 'mistake'));
  assert.deepEqual(ids(walkSteps(model, null, { pending: true })), ALL);
  assert.deepEqual(ids(walkSteps({ ...model, rattle: null }, rule)), ['components', 'component', 'contract', 'mistake']);
  assert.deepEqual(ids(walkSteps({ components, byId: new Map(), totals: {}, rattle: null }, null)), ['components']);
});

test('the mistake is a real one: every worked example passes, and one pair of times gives an answer the rule rules out', () => {
  const m = missedMistake(rule);
  assert.equal(m.examples, rule.cases.length);
  assert.equal(m.proved, 40);
  assert.notEqual(m.changed, m.proved);
  assert.equal(`${m.code.before}${m.code.from}${m.code.after}`, 'return 1440 - (b - a);');
  assert.match(spoken(walkSteps(model, rule)[4]), /for 00:20 and 23:40 it returns 0 minutes instead of 40, so Rattle would reject it\.$/);
  // Without that line there is nothing to tell, and the stop is left out.
  assert.equal(missedMistake({ ...rule, contract_text: { text: rule.contract_text.text.replace('1440 - (b - a);', '40;') } }), null);
  assert.equal(missedMistake(null), null);
});

test('if a component is ever proved end to end the last stop says so', () => {
  const m = structuredClone({ ...model, byId: null });
  m.rattle.totals.components_proved_end_to_end = 2;
  assert.match(spoken(walkSteps(m, null).at(-1)), /2 of the 5 programs are proved end to end\.$/);
});

test('input combinations: two for a Boolean, 2^32 for a whole number', () => {
  assert.equal(combinations({ a: 'bool', b: 'bool' }), 4n);
  assert.equal(combinations({ a: 'u32', b: 'bool' }), 8589934592n);
  assert.equal(combinations({ a: 'text' }), null);
  assert.equal(combinations(null), null);
});

test('moving on, back, past the ends, and the keys', () => {
  const steps = ['a', 'b', 'c'];
  assert.equal(stepFrom(steps, 0, 1), 1);
  assert.equal(stepFrom(steps, 2, 1), null);
  assert.equal(stepFrom(steps, 0, -1), null);
  assert.equal(stepFrom(steps, 0, 1, (s) => s === 'b'), 2);
  assert.deepEqual(['ArrowRight', 'PageUp', 'Escape', 'a'].map(keyAction), ['next', 'back', 'close', null]);
});

const screens = [
  [{ width: 1440, height: 900, top: 59 }, { left: 389, top: 59, width: 1051, height: 841 }],
  [{ width: 2560, height: 1313, top: 59 }, { left: 680, top: 59, width: 1880, height: 1254 }],
  [{ width: 1100, height: 700, top: 59 }, { left: 0, top: 59, width: 1100, height: 641 }],
  [{ width: 844, height: 390, top: 58 }, { left: 0, top: 58, width: 844, height: 332 }],
  [{ width: 768, height: 1024, top: 59 }, { left: 0, top: 110, width: 768, height: 914 }],
  [{ width: 390, height: 844, top: 90 }, { left: 0, top: 150, width: 390, height: 694 }],
];
test('the card never covers the light, at any size, and its foot never moves', () => {
  for (const [view, canvas] of screens) {
    const width = isSheet(view) ? Math.min(view.width, 640) : 340;
    const feet = new Set();
    for (const height of [230, 270, 300]) {
      const card = { width, height, tallest: 300 };
      const at = cardPlace(view, canvas, card);
      feet.add(at.top + height);
      const box = { left: at.left, top: at.top, width, height };
      assert.ok(box.left >= 0 && box.left + width <= view.width && box.top >= 0 && box.top + height <= view.height, `inside ${view.width}`);
      const room = roomOf(canvas, at.insets, view);
      // Whatever the camera shows, the light stays in the room that is left.
      for (const thing of [canvas, { left: canvas.left - 50, top: view.height - 90, width: 60, height: 20 }]) {
        const lit = litBox(thing, room);
        if (lit) assert.ok(!overlap(lit, box), `clear at ${view.width}x${view.height}`);
      }
      assert.ok(room.width > 200 && room.height > 200, `room at ${view.width}x${view.height}: ${room.width} by ${room.height}`);
    }
    assert.equal(feet.size, 1, `the buttons hold still at ${view.width}x${view.height}`);
  }
});

test('the light has a least size and nothing to show off the map', () => {
  const room = { left: 0, top: 0, width: 1000, height: 800 };
  assert.deepEqual(litBox({ left: 500, top: 400, width: 4, height: 4 }, room), { left: 474, top: 374, width: 56, height: 56 });
  assert.equal(litBox({ left: 2000, top: 0, width: 50, height: 50 }, room), null);
  assert.equal(litBox(null, room), null);
});

test('the frame may stand outside the canvas, and never outside the window', () => {
  const view = { width: 1440, height: 790, top: 59 }, canvas = { left: 0, top: 152, width: 1440, height: 590 }, insets = { top: 0, right: 0, bottom: 0, left: 380 };
  assert.deepEqual(roomOf(canvas, insets, view), { left: 385, top: 157, width: 1050, height: 580 });
  assert.deepEqual(roomOf(canvas, insets, view, -7), { left: 385, top: 145, width: 1050, height: 604 });
  assert.equal(roomOf({ ...canvas, top: 59, height: 731 }, insets, view, -7).top, 64);
});

test('the dimming is the window with the light cut out', () => {
  const box = { left: 10, top: 20, width: 100, height: 50 };
  assert.ok(dimPath({ width: 300, height: 200 }, box).startsWith('M0 0H300V200H0ZM24 20'));
  assert.equal(dimPath({ width: 300, height: 200 }, null), 'M0 0H300V200H0Z');
  assert.match(holePath({ left: 0, top: 0, width: 8, height: 8 }), /A4 4/);
});

test('the line from the card is level, and absent when it could not be', () => {
  const card = { left: 10, top: 300, width: 300, height: 200 };
  assert.deepEqual(leaderOf(card, { left: 500, top: 100, width: 200, height: 600 }), { x1: 310, x2: 500, y: 400 });
  assert.equal(leaderOf(card, { left: 320, top: 100, width: 200, height: 600 }), null);
  assert.equal(leaderOf(card, { left: 500, top: 10, width: 200, height: 60 }), null);
});

test('the light’s spring settles on its place', () => {
  let x = 0, v = 0;
  for (let i = 0; i < 120; i += 1) [x, v] = spring(x, 100, v, 1 / 60);
  assert.ok(Math.abs(x - 100) < 0.1);
});
