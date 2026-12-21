// The guide's figures: geometry, the picture of every pair of times, and the
// lines of code it shows, checked against the files they were copied from.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DAY, apart, arcPath, hhmm, minuteAt, minutesOf, pairToXY, pointAt, shortWay, splay, stageLayout, wholeWidthKm, xyToPair, AXIS } from '../src/guide-geometry.js';
import { NONE, countMarks, emptyDay, ramp, paintAnswers, paintMarks, rowRunner, sampleDay } from '../src/guide-plane.js';
import { BECAME, EXCERPTS, GENERATED_FILE, ranAs } from '../src/guide-source.js';
import { parseContract, runContract } from '../src/rattle-eval.js';
import { mutants } from '../src/rattle-mutants.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lines = (path) => readFileSync(root + path, 'utf8').split('\n');
const values = lines('formal/rattle/values.rt');
const START = 44;
const text = values.slice(START - 1, 63).join('\n');
const contract = parseContract(text);
const change = mutants(contract).find((m) => m.line === 59 - START && m.from === '-' && m.to === '+' && text.slice(0, m.at).endsWith('return 1440 - (b '));
const changed = parseContract(text.slice(0, change.at) + '+' + text.slice(change.at + 1));

test('a minute turns into a direction and back', () => {
  for (const m of [0, 1, 359, 360, 720, 1080, 1439]) { const [x, y] = pointAt(0, 100, m); assert.equal(minuteAt(x, y), m); }
  assert.equal(hhmm(0), '00:00'); assert.equal(hhmm(1439), '23:59'); assert.equal(hhmm(1440), '24:00');
});

test('the short way is what the function returns, and it knows when midnight is crossed', () => {
  for (const [a, b] of [[20, 1420], [0, 720], [0, 721], [1439, 1], [600, 600], [1200, 180], [180, 1200]]) {
    const way = shortWay(a, b);
    assert.equal(way.minutes, runContract(contract, { a, b }).result);
    assert.equal(way.minutes, apart(a, b));
    assert.equal((a + way.turn * way.minutes + DAY) % DAY, b);
    assert.equal(way.midnight, way.minutes !== Math.abs(a - b));
  }
  assert.equal(arcPath(100, 50, 10, 0), '');
});

test('two labels are pushed apart, and only when they are close', () => {
  const [a, b] = splay(20, 1420, 200);
  assert.ok(Math.abs(apart(a, b) - 200) < 1e-9);
  assert.deepEqual(splay(0, 720, 200), [0, 720]);
});

test('a point on the square is its pair, at any size', () => {
  for (const side of [292, 498, 1061]) for (const [a, b] of [[0, 0], [1439, 1439], [180, 1200], [1, 1438]]) assert.deepEqual(xyToPair(...pairToXY(a, b, side), side), [a, b]);
  assert.deepEqual(xyToPair(-40, 9999, 500), [0, 0]);
  assert.ok(Math.abs(wholeWidthKm(498) - 393) < 1);
});

test('one minute is said as one', () => {
  assert.deepEqual([0, 1, 2, 719].map(minutesOf), ['0 minutes', '1 minute', '2 minutes', '719 minutes']);
});

test('clock, square and readout never overlap', () => {
  for (const [w, h] of [[340, 0], [358, 0], [760, 560], [850, 640], [900, 700], [1700, 1180], [1558, 1170], [1195, 830], [1000, 460]]) {
    const { stacked, side, plane, clock, read } = stageLayout(w, h, true, true);
    assert.ok(plane.x + AXIS.left + side + AXIS.right <= w + 1, `the square fits ${w}`);
    if (stacked) assert.ok(clock.y >= plane.y + AXIS.top + side + AXIS.bottom && read.x >= clock.x + clock.box);
    else assert.ok(clock.x + clock.box <= plane.x && read.y >= clock.y + clock.box && read.w <= plane.x);
  }
});

test('the row evaluator agrees with the page’s evaluator', () => {
  const into = new Float64Array(DAY);
  for (const c of [contract, changed]) {
    const row = rowRunner(c);
    for (const b of [0, 1, 719, 720, 721, 1000, 1260, 1439]) {
      row(b, into);
      for (let a = 0; a < DAY; a += 7) { const r = runContract(c, { a, b }); assert.equal(into[a], r.problem ? NONE : r.result, `${a}, ${b}`); }
    }
  }
});

test('every pair of a day: the changed line gets 258,121 wrong, all in one corner', () => {
  const day = emptyDay();
  for (const _ of sampleDay(rowRunner(contract), rowRunner(changed), day)) { /* one row a step */ }
  const n = countMarks(day.marks);
  assert.deepEqual([n.wrong, n.stops, n.wrong + n.stops], [129240, 128881, 258121]);
  assert.equal(n.same + n.wrong + n.stops, 2073600);
  for (let b = 0; b < DAY; b += 11) for (let a = 0; a < DAY; a += 11) {
    const bad = a > 0 && b > a + 720;
    assert.equal(day.marks[b * DAY + a], !bad ? 0 : a + b > DAY ? 2 : 1);
  }
  // The picture: only wrong pairs are painted over, and a longer answer is a lighter ink.
  const inks = ramp([40, 20, 10], [180, 80, 20], [250, 240, 230]), px = new Int32Array(DAY * DAY), over = new Int32Array(DAY * DAY);
  const light = (v) => (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255);
  paintAnswers(px, day, inks);
  paintMarks(over, day, inks, [0, 0, 0], [255, 0, 0]);
  const at = (a, b) => (DAY - 1 - b) * DAY + a;
  assert.ok(light(px[at(0, 720)]) > light(px[at(0, 360)]) && light(px[at(0, 360)]) > light(px[at(5, 5)]));
  assert.equal(over[at(0, 1000)], 0);
  assert.notEqual(over[at(180, 1200)], 0);
});

test('the nine worked examples all pass on the changed function', () => {
  const nine = [[0, 0, 0], [0, 720, 720], [0, 721, 719], [0, 1439, 1], [1439, 1, 2], [720, 0, 720], [721, 0, 719], [1440, 0, 0], [4294967295, 1, 0]];
  for (const [a, b, result] of nine) for (const c of [contract, changed]) assert.equal(runContract(c, { a, b }).result, result);
  assert.equal(runContract(contract, { a: 180, b: 1200 }).result, 420);
  assert.equal(runContract(changed, { a: 180, b: 1200 }).result, 60);
});

test('every line of code on the page is in the repository, at its line number', () => {
  for (const [name, { file, start, lines: shown }] of Object.entries(EXCERPTS)) {
    const real = lines(file);
    shown.forEach((line, i) => assert.equal(line, real[start - 1 + i], `${name}, line ${start + i} of ${file}`));
  }
});

test('each generated line comes from one proved line, and the step that runs is one of them', () => {
  const all = Object.values(BECAME).flat();
  const { start, lines: shown } = EXCERPTS.generated;
  assert.deepEqual([...all].sort((a, b) => a - b), shown.map((_, i) => start + i));
  const real = lines(GENERATED_FILE);
  for (const [a, b] of [[120, 960], [960, 120], [100, 200], [200, 100], [1440, 0]]) {
    for (const s of runContract(contract, { a, b }).steps) {
      const line = real[ranAs(START + s.line, s.kind) - 1].trim();
      assert.ok(line.startsWith(s.kind === 'if' ? 'if ' : 'return '), `${line} is a ${s.kind}`);
    }
  }
});
