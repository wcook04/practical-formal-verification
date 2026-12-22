// The rule's cases on the picture, and the Python values behind a compiled
// predicate's numbers, over every contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compileBody } from '../src/instrument-check.js';
import { codesNote, numberWords, planOf } from '../src/instrument-plan.js';
import { ruleWords } from '../src/instrument-words.js';
import { casesOfRule, namesOn, regionsOf, sampler } from '../src/pictures-regions.js';
import { parseContract } from '../src/rattle-eval.js';
import { ruleModel } from '../src/thumb-layout.js';

const section = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url), 'utf8')).rattle;
const rules = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules).map((r) => ({ ...r, ...section.rule_details[r.name] }));
const parsed = new Map(rules.map((r) => [r.name, parseContract(r.contract_text.text, (r.helper_refs ?? []).map((n) => section.helpers[n].text).join('\n'))]));
const SIZES = [{ size: 13, em: 7.83, line: 17 }, { size: 12, em: 7.23, line: 15.5 }];
const drawn = (name, { across = 90, up = 90, w = 400, h = 400, avoid } = {}) => {
  const c = parsed.get(name), model = ruleModel(c), rule = casesOfRule(c, model.order), map = regionsOf(model, rule, { across, up, band: 0.012 });
  return { c, model, rule, map, ...namesOn(map, rule, { w, h, sizes: SIZES, avoid }) };
};

test('every case is named inside its own region or handed out for a line to it, on all contracts', () => {
  let inside = 0, out = 0;
  for (const name of parsed.keys()) {
    const p = drawn(name), at = sampler(p.model, { band: 0.012 }), run = compileBody(p.c);
    assert.ok(!p.map.seen.has(-1), `${name}: a point has no case`);
    const named = new Set([...p.inside, ...p.out].map((n) => n.case));
    for (const id of p.map.seen.keys()) assert.ok(named.has(id), `${name}: ${p.rule.cases[id].text} is not named`);
    for (const n of p.inside) {
      // The four corners and the middle of the name lie in the region, and the function gives the value written there.
      for (const [dx, dy] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const E = at((n.x + dx * n.w / 2) / 400, (n.y + dy * n.h / 2) / 400);
        assert.equal(p.rule.find(E), n.case, `${name}: the name ${n.lines.join(' ')} reaches into another case`);
        const c = p.rule.cases[n.case];
        if (c.constant) assert.equal(String(run(E)), c.said.value.replace(/,/g, ''), `${name}: ${c.text}`);
      }
      assert.ok(n.lines.every((l) => l && !/undefined|NaN/.test(l)));
    }
    inside += p.inside.length; out += p.out.length;
  }
  assert.ok(inside > 3 * out, `${inside} inside, ${out} beside`);
});

test('the dashed lines stand where one case gives way to the next', () => {
  const near = (line, points) => points.every(([x, y]) => line.some((p, i) => { if (!i) return false; const [a, b] = [line[i - 1], p], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y) < 0.012; }));
  const clock = drawn('affinity_clock_distance', { across: 300, up: 300 }).map.lines, n = 2160;
  // b - a = 720, a = b, a - b = 720 and the two edges at 1440.
  for (const points of [[[100, 820], [600, 1320]], [[100, 100], [1300, 1300]], [[820, 100], [1320, 600]]]) assert.ok(clock.some((l) => near(l, points.map((p) => p.map((v) => v / n)))), JSON.stringify(points));
  const m = ruleModel(parsed.get('queue_lease_expired')), lease = regionsOf(m, casesOfRule(parsed.get('queue_lease_expired'), m.order), { across: 300, up: 300 }).lines;
  assert.ok(lease.some((l) => near(l, [[0.6, 0.6], [0.9, 0.9]])));
  for (const name of parsed.keys()) {
    const c = parsed.get(name), model = ruleModel(c);
    if (model.plane) continue;
    // Between blocks each line runs along an edge, with a different case on each side of it.
    const rule = casesOfRule(c, model.order), at = sampler(model), id = (x, y) => rule.find(at(x, y));
    for (const line of regionsOf(model, rule, { across: 8, up: 8 }).lines) for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1], line[i]], upright = a[0] === b[0];
      assert.ok(upright || a[1] === b[1], name);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = 1e-7;
      assert.notEqual(id(mid[0] - (upright ? d : 0), mid[1] - (upright ? 0 : d)), id(mid[0] + (upright ? d : 0), mid[1] + (upright ? 0 : d)), name);
    }
  }
});

test('the cases are those the rule states, in its words', () => {
  const texts = (name) => { const p = drawn(name); return [...p.map.seen.keys()].sort((a, b) => a - b).map((i) => p.rule.cases[i].text); };
  assert.deepEqual(texts('affinity_clock_distance'), ['b − a', '1440 − (b − a)', 'a − b', '1440 − (a − b)', '0, a ≥ 1440', '0, b ≥ 1440']);
  assert.deepEqual(texts('queue_lease_expired'), ['false, not active_state', 'false, not has_expiry', 'false, expiry_order ≥ now_order', 'true, all 3 hold']);
  assert.deepEqual(texts('packed_total'), ['used + item', 'used']);
  assert.equal(texts('replay_state').length, 10);
  assert.equal(texts('replay_state').at(-1), '9, otherwise');
  assert.deepEqual(texts('measure_joined_verifier_checks'), ['5', '4', '3', '2', '1']);
  // A case of the rule's own list keeps its place in that list.
  for (const c of parsed.values()) {
    const rule = casesOfRule(c), rows = ruleWords(c, rule.clause).cases;
    if (rows && c.result === 'u32') assert.deepEqual([...new Set(rule.cases.map((k) => k.row))], rows.map((_, i) => i), c.name);
    for (const k of rule.cases) for (const node of k.nodes) assert.ok(node.at >= rule.clause.clause.at && node.end <= rule.clause.clause.end, c.name);
  }
});

const CONTRACT = parsed.get('body_public_reveal_walkthrough_walkthrough_budget_minutes_valid');
const PLAN = [{ input: 'v0', argument: 'budget', field: null, operation: 'tag', constants: {} }, { input: 'v1', argument: 'budget', field: null, operation: 'number_ceil', constants: {} }];

test('an input plan names every code and tells which pairs a Python value gives', () => {
  const plan = planOf({ input_plan: PLAN }, CONTRACT);
  assert.equal(planOf({}, CONTRACT), null);
  for (const [value, want] of [[0, [2, 1]], [1, [8, 2]], [1.5, [9, 3]], [10.5, [9, 12]], [true, [7, 2]], [-3, [8, 0]], ['1', null], [null, null]]) assert.deepEqual(plan.encode([value], ['budget']), want, String(value));
  const reaches = (a, b) => plan.reaches([[a, a], [b, b]]);
  assert.deepEqual([[2, 1], [8, 2], [9, 3], [7, 2], [8, 0]].map((p) => reaches(...p)), [true, true, true, true, true]);
  assert.deepEqual([[2, 2], [3, 11], [4, 1], [8, 1], [7, 3], [13, 2]].map((p) => reaches(...p)), [false, false, false, false, false, false]);
  assert.deepEqual([plan.one('v0', 2), plan.one('v0', 8), plan.cell('v1', 2, 11), plan.cell('v1', 0, 1), plan.cell('v1', 12, 4294967295)], ['0', 'any other integer', 'above 0, up to 10', '0 or less', 'above 10']);
  const cases = casesOfRule(CONTRACT, ['v0', 'v1'], { say: plan.say }).cases.map((c) => c.text);
  assert.deepEqual(cases, ['false, budget is not an integer or a float', 'false, budget is 0 or less', 'false, budget is above 10', 'true, all 3 hold']);
  assert.equal(plan.find(() => true, [2, 11]).length, 2);
  assert.equal(plan.find((E) => E[0] === 2 && E[1] === 2, [2, 11]), null);
});

test('each number a compiled predicate compares with an input says what it stands for', () => {
  const text = CONTRACT.text, marks = numberWords({ input_plan: PLAN }, text);
  assert.deepEqual([...new Set(marks.map((m) => `${text.slice(m.at, m.end)} ${m.words}`))], ['2 0', '8 other integer', '3 0.0', '9 other float', '1 0', '11 10']);
  // Every number of the rule and of the function has its words.
  assert.equal(marks.length, 12);
  const input_plan = [{ input: 'v0', argument: 'x', field: 'kind', operation: 'tag', constants: { synthesis: 13 } }, { input: 'v1', argument: 'x', field: 'ids', operation: 'length', constants: {} }];
  assert.deepEqual(numberWords({ input_plan }, 'ensures { result ≡ ((eqb v0 13) && (leb 2 v1)) }').map((m) => m.words), ['"synthesis"']);
  assert.deepEqual(numberWords({}, text), []);
  assert.equal(codesNote({}), null);
  assert.match(codesNote({ input_plan }), /^v0 and v1 are whole numbers that stand for the values the Python line reads: a length as itself; a type or a known text as a code\. .* tested and not proved\.$/);
});
