// /break: the counts, the windows of the zoom, the chosen functions, the
// random inputs and the words, without a page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ALL, between, descent, duration, rarity, roughly, rungOf, rungs, ticks, widthWords } from '../src/break-camera.js';
import { homeOf, modelOf, mutants, nearestWrong, openingSides, sidesOf, sizeOf, studyOf } from '../src/break-model.js';
import { randomWords, trier } from '../src/break-race.js';
import { NONE, countIn, countSlice, countWrong, regionsOf, valueAt } from '../src/break-regions.js';
import { CHOSEN, changeOf } from '../src/break-set.js';
import { checkClauses, edgeValues, parseContract, runContract } from '../src/rattle-eval.js';
import { judge } from '../src/rattle-mutants.js';
import { compileBody, wrongAt } from '../src/instrument-check.js';

const section = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url), 'utf8')).rattle;
const rules = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules).map((r) => ({ ...r, ...section.rule_details[r.name] }));
const parsed = new Map(rules.map((r) => [r.name, parseContract(r.contract_text.text, (r.helper_refs ?? []).map((n) => section.helpers[n].text).join('\n'))]));
const examplesOf = (r) => r.cases.map((row) => Object.fromEntries(r.input_order.map((n, i) => [n, row[i]])));
const changedBy = (c, m) => { const x = parseContract(m.text, ''); x.helpers = new Map([...c.helpers, [x.name, x]]); return x; };
let state = 11;
const draw = (n) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return Math.floor((state / 2 ** 32) * n); };

const chosen = CHOSEN.map((entry) => {
  const r = rules.find((x) => x.name === entry.name), contract = parsed.get(entry.name), examples = examplesOf(r), change = changeOf(entry, mutants(contract)), wish = { ...entry, found: change };
  const sides = openingSides(contract, wish, examples);
  return { entry, contract, examples, change, sides, study: studyOf(contract, change, sides, examples, wish) };
});

test('every chosen function has its change, which passes every worked example and breaks a rule at the input shown', () => {
  assert.equal(CHOSEN.length, 8);
  for (const { entry, contract, examples, change, study } of chosen) {
    assert.ok(change, entry.name);
    assert.deepEqual(judge(contract, change, examples).caught, [], entry.name);
    assert.equal(study.fate, 'slipped', entry.name);
    // The slow evaluator agrees: some rule is false of the changed function there, and none of the proved one.
    const now = runContract(study.changed, study.input), was = runContract(contract, study.input);
    if (!now.problem) assert.ok(checkClauses(contract, study.input, now.result).some((c) => !c.holds), entry.name);
    assert.ok(checkClauses(contract, study.input, was.result).every((c) => c.holds), entry.name);
    assert.equal(study.broken.result, now.problem ? undefined : now.result);
    assert.equal(study.broken.proved, was.result);
  }
});

test('the clock: 1,439 wrong pairs out of 2^64, each counted by hand as well', () => {
  const { contract, study } = chosen.at(-1);
  assert.equal(study.count.wrong, 1439n);
  assert.equal(study.count.all, true);
  assert.equal(sizeOf(contract), 18446744073709551616n);
  assert.deepEqual(study.input, { a: 1440, b: 1 });
  const wrong = wrongAt(contract, study.changed);
  let n = 0;
  for (const a of [...Array(12).keys(), 719, 720, 721, ...Array.from({ length: 20 }, (_, i) => 1430 + i), 100000, 4294967295]) for (let b = 0; b < 1500; b += 1) if (wrong([a, b])) { n += 1; assert.equal(a, 1440); }
  assert.equal(n, 1439);
  assert.equal(rarity(1439n, sizeOf(contract)).words, '1 input in 13 thousand trillion');
});

test('counts written by hand for the slices agree with counting a small world of the same shape', () => {
  // The same change in a world of N numbers instead of 2^32: every input tried.
  const count = (e, N) => {
    const { contract, study } = e, wrong = wrongAt(contract, study.changed);
    const at = contract.inputs.map((x) => (x.type === 'bool' ? [false, true] : Array.from({ length: N }, (_, i) => i)));
    let n = 0n;
    const go = (i, v) => { if (i === at.length) { if (wrong(v)) n += 1n; return; } for (const x of at[i]) { v[i] = x; go(i + 1, v); } };
    go(0, []);
    return n;
  };
  const by = (name) => chosen.find((c) => c.entry.name === name);
  for (const N of [9, 14]) {
    assert.equal(by('spatial_placeable_actor_growth').entry.every(BigInt(N)), count(by('spatial_placeable_actor_growth'), N));
    assert.equal(by('fits_walkthrough_interval').entry.every(BigInt(N)), count(by('fits_walkthrough_interval'), N));
  }
  // Four numbers: 64 wrong pairs of bytes at every cut from 2 up, whatever the byte before them.
  const letter = by('worker_utf8_report_prefix'), N = BigInt(ALL);
  for (const cut of [0, 1, 2, 3, 4, 6, 1000000, 4294967295]) for (const previous_byte of [0, 127, 128, 159, 191, 192, 4294967295]) {
    assert.equal(countSlice(letter.contract, letter.study.changed, { x: 'next_byte', y: 'last_byte', held: { cut, previous_byte } }), cut < 2 ? 0n : 64n, `${cut} ${previous_byte}`);
  }
  assert.equal(letter.entry.every(N), 64n * (N - 2n) * N);
});

test('regions: every input lies in one, with the value and the verdict of the fast checker, and counts match', () => {
  let points = 0, boxes = 0;
  for (const r of rules) {
    const c = parsed.get(r.name), numbers = c.inputs.filter((x) => x.type === 'u32').map((x) => x.name);
    if (!numbers.length || draw(9)) continue;
    const ms = mutants(c), E = edgeValues(c);
    for (let k = 0; k < 3 && ms.length; k += 1) {
      const ch = changedBy(c, ms[draw(ms.length)]), held = Object.fromEntries(c.inputs.map((i) => [i.name, i.type === 'bool' ? draw(2) === 1 : E[draw(E.length)]]));
      const [x, y = null] = numbers, parts = regionsOf(c, ch, { x, y, held });
      if (!parts) continue;
      const body = compileBody(ch), wrong = wrongAt(c, ch);
      const x0 = Math.max(0, Math.min(ALL - 10, E[draw(E.length)] - draw(8))), y0 = y ? Math.max(0, Math.min(ALL - 10, E[draw(E.length)] - draw(8))) : 0;
      let n = 0n;
      for (let i = x0; i < x0 + 9; i += 1) for (let j = y0; j < y0 + (y ? 9 : 1); j += 1) {
        const v = c.inputs.map((q) => (q.name === x ? i : q.name === y ? j : held[q.name])), at = parts.filter((p) => p.limits.every(([a, b, d]) => a * i + b * j + d <= 0));
        assert.equal(at.length, 1, r.name);
        assert.equal(at[0].value === NONE ? undefined : valueAt(at[0].value, i, j), body(v), r.name);
        assert.equal(at[0].wrong, wrong(v), r.name);
        if (at[0].wrong) n += 1n;
        points += 1;
      }
      assert.equal(parts.reduce((t, p) => (p.wrong ? t + countIn(p.limits, { x: [x0, x0 + 8], y: [y0, y0 + (y ? 8 : 0)] }) : t), 0n), n, r.name);
      boxes += 1;
    }
  }
  assert.ok(points > 4000 && boxes > 60, `${points} inputs, ${boxes} boxes`);
});

test('a function the examples would not miss has no wrong input counted when it is unchanged', () => {
  for (const { contract } of chosen) { const n = countWrong(contract, contract); assert.ok(n === null || n === 0n); }
});

test('the zoom never jumps, never leaves the square, and ends with the wrong input at least 8 pixels wide', () => {
  for (const { entry, study } of chosen) for (const side of [250, 540, 1180]) {
    const cells = Math.max(9, Math.floor(side / 30)) | 1, down = descent({ target: study.target, cells, rows: study.model.rows });
    let last = null;
    for (let i = 0; i <= 2000; i += 1) {
      const w = Math.exp(Math.log(ALL) + (Math.log(cells) - Math.log(ALL)) * (i / 2000)), f = down.at(i === 2000 ? cells : w);
      assert.ok(f.x >= 0 && f.x + f.w <= ALL + 1e-3, entry.name);
      if (!study.model.rows) assert.ok(f.y >= 0 && f.y + f.h <= ALL + 1e-3, entry.name);
      // Between one frame and the next no edge moves by more than a fortieth of the window.
      if (last) assert.ok(Math.abs(f.x - last.x) / last.w < 0.025 && (study.model.rows || Math.abs(f.y - last.y) / last.h < 0.025), `${entry.name} at ${w}`);
      last = f;
    }
    assert.ok(study.target.x >= last.x && study.target.x < last.x + last.w, entry.name);
    if (!study.model.rows) assert.ok(study.target.y >= last.y && study.target.y < last.y + last.h, entry.name);
    assert.ok(side / last.w >= 8, entry.name);
    assert.equal(last.x, Math.round(last.x));
  }
});

test('drawing back from the examples keeps a still point and lands on every input', () => {
  for (const { contract, sides, examples, entry } of chosen) {
    const home = homeOf(contract, sides, examples, entry.home), whole = { x: 0, y: 0, w: ALL, h: sides.rows ? home.h : ALL };
    assert.deepEqual(between(home, whole, 0), home);
    assert.deepEqual(between(home, whole, 1), whole);
    for (let i = 1, w = home.w; i < 60; i += 1) { const f = between(home, whole, i / 60); assert.ok(f.w > w); assert.ok(f.x >= -1e-6); w = f.w; }
  }
});

test('the wrong input shown is the nearest to a worked example', () => {
  const { contract, examples, sides, study } = chosen.at(-1), model = modelOf(contract, study.changed, sides, examples);
  assert.deepEqual(nearestWrong(model, { x: 1440, y: 900 }), { x: 1440, y: 1, by: 5 });
  // Examples 5 and 8 both stand next to it: (1439, 1) beside it and (1440, 0) under it.
  assert.deepEqual([4, 7].map((i) => examples[i]), [{ a: 1439, b: 1 }, { a: 1440, b: 0 }]);
});

test('every contract and any of its changes gives a picture and a verdict', () => {
  const fates = { caught: 0, slipped: 0, none: 0 };
  for (const r of rules) {
    if (draw(5)) continue;
    const c = parsed.get(r.name), ms = mutants(c), examples = examplesOf(r), sides = openingSides(c, null, examples), home = homeOf(c, sides, examples);
    assert.ok(home.w > 0 && home.h > 0, r.name);
    if (!ms.length) continue;
    const s = studyOf(c, ms[draw(ms.length)], sides, examples);
    fates[s.fate] += 1;
    if (s.target) assert.ok(s.model.read(s.target.x, s.target.y).wrong, r.name);
    assert.equal(s.fate === 'caught', s.caught.length > 0, r.name);
  }
  assert.ok(fates.caught > 50, JSON.stringify(fates));
});

test('random inputs cover the range evenly, and a wrong one is reported as it is', () => {
  const next = randomWords([1, 2, 3, 4]), bins = new Array(16).fill(0);
  for (let i = 0; i < 64000; i += 1) { const v = next(); assert.ok(Number.isInteger(v) && v >= 0 && v <= 4294967295); bins[Math.floor(v / 2 ** 28)] += 1; }
  assert.ok(bins.every((n) => n > 3600 && n < 4400), bins.join(' '));
  const often = chosen.find((c) => c.entry.name === 'fits_walkthrough_interval'), t = trier(often.contract, often.study.changed, randomWords([9, 8, 7, 6]));
  const hit = t(4000);
  assert.ok(hit && wrongAt(often.contract, often.study.changed)(hit));
  assert.equal(trier(chosen.at(-1).contract, chosen.at(-1).study.changed, randomWords([5, 6, 7, 8]))(20000), null);
  // One in six for the dates of a forecast: found at once.
  assert.ok(trier(chosen[0].contract, chosen[0].study.changed, randomWords([5, 6, 7, 8]))(200));
});

test('sizes, widths and lengths of time in words', () => {
  assert.equal(widthWords(1e9), '1 billion'); assert.equal(widthWords(1e8), '100 million'); assert.equal(widthWords(1e4), '10,000');
  assert.equal(roughly(12819141111680000), '13 thousand trillion'); assert.equal(roughly(8589934592), '8.6 billion');
  assert.equal(duration(1), 'about a second'); assert.equal(duration(3600 * 5), '5 hours'); assert.equal(duration(31557600 * 46), '46 years');
  const list = rungs(17);
  assert.deepEqual([list[0], list[1], list.at(-1)], [ALL, 1e9, 17]);
  assert.equal(rungOf(list, ALL), 0); assert.equal(rungOf(list, 1e9), 1);
  for (const [a, b] of [[0, 17], [1432, 17], [0, ALL], [5000, 46067]]) { const t = ticks(a, b); assert.ok(t.length >= 2 && t.length <= 6, `${a} ${b}: ${t}`); }
});

test('each question and sentence is plain, and names no rule of the code', () => {
  for (const e of CHOSEN) { assert.match(e.question, /\?$/); assert.match(e.says, /\.$/); assert.doesNotMatch(e.question + e.says, /_|—|ensures/); assert.equal(sidesOf(parsed.get(e.name), e).x, e.x); }
});
