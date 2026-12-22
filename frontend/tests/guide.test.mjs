// How it works: the two examples it is told with, and the lines of code it
// shows, compared with the files they were copied from.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FAIR, LATE, RANGE, START_NUMBER, dateOf, makeForecast } from '../src/forecast.js';
import { callFrames } from '../src/guide-path.js';
import { callValues, linesRun } from '../src/guide-route.js';
import { BECAME, EXCERPTS, GENERATED_FILE, PYTHON_FILE, ranAs } from '../src/guide-source.js';
import { runContract } from '../src/rattle-eval.js';
import { FACTS, START, makeReport, verdictOf } from '../src/report.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lines = (path) => readFileSync(root + path, 'utf8').split('\n');
const section = JSON.parse(lines('receipts/code_lens/code_lens_join_index_v0.json').join('\n')).rattle;
/** A contract's record as the API serves it. */
function served(name) {
  const row = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules).find((r) => r.name === name), d = { ...row, ...section.rule_details[name] };
  const order = d.input_order || Object.keys(d.inputs);
  return { ...d, input_order: order, cases: d.cases.map((c) => ({ arguments: c.slice(0, order.length), result: c[order.length] })) };
}
const report = makeReport(served('flag_unchecked_test_pass'));
const forecast = makeForecast(served('forecast_split_finding_code'));
const all = Array.from({ length: 16 }, (_, bits) => Object.fromEntries(FACTS.map((f, i) => [f.name, Boolean(bits & (8 >> i))])));

test('the switches are the function\u2019s inputs, and the page opens on a report that is flagged', () => {
  assert.deepEqual(FACTS.map((f) => f.name), report.contract.inputs.map((i) => i.name));
  assert.deepEqual(verdictOf(report, START), { flagged: true, why: 'The report says the test passed, but it doesn\u2019t say that anyone looked at the test\u2019s result.' });
  // The same report is the program's own bad example.
  const bad = lines(PYTHON_FILE).join('\n');
  assert.match(bad, /unchecked_pass_claim/);
});

test('of the 16 combinations, eight say the test passed and seven of those are flagged', () => {
  const says = all.filter((s) => s.claims_pass), flagged = all.filter((s) => verdictOf(report, s).flagged);
  assert.deepEqual([says.length, flagged.length, flagged.every((s) => s.claims_pass)], [8, 7, true]);
  assert.equal(new Set(report.examples.map((e) => JSON.stringify(e.inputs))).size, 5);
  for (const s of all) assert.match(verdictOf(report, s).why, /^The report .*\.$/);
});

test('the lines the page shades are the ones that ran, and the values are Python\u2019s', () => {
  const real = lines('formal/rattle/decisions/agent_reliability_and_safety.rt');
  report.contract.lines.forEach((line, i) => assert.equal(line, real[report.start - 1 + i]));
  assert.deepEqual(linesRun(report, START), [13, 14, 15]);
  assert.deepEqual(linesRun(report, { ...START, claims_pass: false }), [13, 13]);
  // In the program the third value is read only when the names agree.
  assert.equal(callValues({ ...START, node_matches: false, status_checked: true })[315], 'False');
});

test('the changed word passes all nine worked examples and is wrong for the dates the page names', () => {
  assert.equal(forecast.examples.length, 9);
  for (const e of forecast.examples) for (const c of [forecast.contract, forecast.changed]) assert.equal(runContract(c, e.inputs).result, e.result);
  assert.deepEqual([forecast.change.from, forecast.change.to], ['start', 'cutoff']);
  assert.deepEqual(forecast.results(LATE), { written: 1, changed: 3 });
  assert.deepEqual(forecast.results(FAIR), { written: 0, changed: 0 });
  assert.deepEqual([START_NUMBER, dateOf(0), dateOf(LATE.cutoff), dateOf(LATE.end)], [739283, '1 February', '10 March', '1 March']);
});

test('the red part of the picture is exactly where the two answers differ', () => {
  for (let cutoff = RANGE.x[0]; cutoff <= RANGE.x[1]; cutoff += 1) for (let end = RANGE.y[0]; end <= RANGE.y[1]; end += 1) {
    const { written, changed } = forecast.results({ cutoff, end });
    assert.equal(written !== changed, end >= 0 && cutoff > end, `${cutoff}, ${end}`);
    assert.equal(written, (cutoff >= 0 ? 1 : 0) + (end < 0 ? 2 : 0));
  }
});

test('about one combination of three numbers in six gets a wrong answer', () => {
  // The same change in a world of N numbers instead of 2^32: every combination tried.
  const N = 40; let wrong = 0;
  for (let cutoff = 0; cutoff < N; cutoff += 1) for (let start = 0; start < N; start += 1) for (let end = 0; end < N; end += 1) {
    if (runContract(forecast.contract, { cutoff, start, end }).result !== runContract(forecast.changed, { cutoff, start, end }).result) wrong += 1;
  }
  assert.equal(wrong, (N * (N - 1) * (N - 2)) / 6);
  assert.ok(Math.abs(wrong / N ** 3 - 1 / 6) < 0.02);
});

test('every line of code on the page is in the repository, at its line number', () => {
  for (const [name, { file, start, lines: shown }] of Object.entries(EXCERPTS)) {
    const real = lines(file);
    shown.forEach((line, i) => assert.equal(line, real[start - 1 + i], `${name}, line ${start + i} of ${file}`));
  }
});

test('each line of the Python copy comes from one proved line, and the step that runs is one of them', () => {
  const { start, lines: shown } = EXCERPTS.generated;
  assert.deepEqual(Object.values(BECAME).flat().sort((a, b) => a - b), shown.map((_, i) => start + i));
  const real = lines(GENERATED_FILE);
  for (const s of all) {
    for (const step of report.run(s).steps) {
      const line = real[ranAs(report.start + step.line, step.kind) - 1].trim();
      assert.ok(line.startsWith(step.kind === 'if' ? 'if ' : 'return '), `${line} is a ${step.kind}`);
    }
    assert.ok(callFrames(report, s).frames.every((f) => f.words.endsWith('.')));
  }
});
