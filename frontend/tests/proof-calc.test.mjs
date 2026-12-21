// The calculations drawn on the proof pages against what the generated Python
// returned for the same inputs (tests/proof-cases.json, made by
// tests/make_proof_cases.py), and against their own statements: every
// statement is true of every result, and each broken copy breaks one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as calc from '../src/proof-calc.js';
import { labFor } from '../src/proof-labs.js';
import { PROOFS } from '../src/proof-words.js';

const cases = JSON.parse(readFileSync(new URL('./proof-cases.json', import.meta.url), 'utf8'));
const expr = (e) => (e.input ? { field: e.input } : e.literal !== undefined ? { text: e.literal } : e.concat ? { join: e.concat.map(expr) } : e);
export const program = (c) => (c.seq ? c.seq.flatMap(program) : c.skip ? [] : c.emit ? [{ emit: c.emit.channel === 'public' ? 'public' : 'private', of: expr(c.emit.value) }]
  : [{ when: expr(c.if.condition), yes: program(c.if.then), no: program(c.if.else) }]);
const view = ({ plan, passed }) => {
  const p = program(JSON.parse(readFileSync(new URL(`../../examples/operations/public_views/${plan}.json`, import.meta.url), 'utf8')));
  const row = { run_id: 'r1', score: '8/10', passed };
  return { program: p, secret: ['private_note', 'embargo'], left: { ...row, private_note: 'a', embargo: true }, right: { ...row, private_note: 'b', embargo: false } };
};
const LABS = {
  budgetPacking: ['budget_packing', (r) => [r.decisions, r.total]],
  dependencyReachability: ['dependency_reachability', (r) => r.reached],
  informationFlow: ['information_flow', (r) => [r.untrusted, r.hidden]],
  mcpAuthority: ['mcp_authority', (r) => [r.faults, r.writes, r.untrusted, r.batch]],
  premiseRanking: ['premise_ranking', (r) => r.order.map((e) => [e.index, e.score])],
  egressPolicy: ['egress_policy', (r) => [r.flags.flat(), r.violations]],
  sandboxPolicy: ['sandbox_policy', (r) => [r.verdict, `rule:${r.rule}`]],
  ownershipClassification: ['ownership_classification', (r) => [r.rows.map((x) => [x.owner, x.kind]), r.classification, r.action]],
  navigationMetrics: ['navigation_metrics', (r) => [r.flags, r.found, r.relevant, r.decision, r.latency]],
  tacticSelection: ['tactic_selection', (r) => [r.index, r.preference]],
  repair: ['repair', (r) => [r.dirty, r.blocked]],
  replayAdmission: ['replay_admission', (r) => r.accepted],
  compatibility: ['compatibility', (r) => r.mismatch, (i) => ({ ...i, relation: i.approved.next.map((_, s) => i.candidate.next.map((__, t) => s === t)) })],
  views: ['views', (r) => [r.checked, r.checked ? r.sliced : []], view],
};
const input = (name, given) => (LABS[name]?.[2] ? LABS[name][2](given) : given);

for (const [name, [short, shape]] of Object.entries(LABS)) {
  test(`${name}: ${cases[name].length} results equal the generated Python’s, and every statement is true of them`, () => {
    for (const [given, wanted] of cases[name]) {
      const i = input(name, given), out = calc[name].run(i);
      assert.deepEqual(shape(out), wanted, JSON.stringify(given));
      const ok = calc[name].check(i, out);
      assert.deepEqual(Object.keys(ok).sort(), PROOFS[short].rules.map((r) => r.key).sort());
      for (const [k, v] of Object.entries(ok)) assert.equal(v, true, `${name} ${k} ${JSON.stringify(given)}`);
    }
  });
}
test('information flow: the 16 verdicts equal the generated Python’s', () => {
  const [[rows, verdicts]] = cases.flowTable;
  assert.equal(rows.length, 16);
  assert.deepEqual(rows.map((r) => calc.VERDICTS[calc.decideFlow(r)]), verdicts);
});
test('evidence diff: the four groups and the last positions equal the generated Python’s', () => {
  for (const [given, wanted] of cases.evidenceDiff) {
    const out = calc.evidenceDiff.run(given), ids = (k) => out.cells.flatMap((c, i) => (c.category === k ? [`E${i}`] : [])), text = JSON.stringify(wanted);
    assert.deepEqual([wanted.extra_ledger_ids, wanted.missed_ledger_ids, wanted.overlap_ledger_ids], [ids(1), ids(2), ids(3)], text);
    for (const [side, key, k] of [['lab', 'extra_entries', 1], ['oracle', 'missed_entries', 2]]) {
      assert.deepEqual(wanted[key].map((e) => [e.ledger_id, e.at]), out.cells.flatMap((c, i) => (c.category === k ? [[`E${i}`, c[side]]] : [])), text);
    }
    for (const v of Object.values(calc.evidenceDiff.check(given, out))) assert.equal(v, true);
  }
});
test('walkthrough: verdict and both counts equal the generated Python’s', () => {
  for (const [given, wanted] of cases.walkthroughValidation) {
    const out = calc.walkthroughValidation.run(given);
    assert.deepEqual({ accepted: out.accepted, command_count: out.commands, evidence_count: out.evidence }, wanted, JSON.stringify(given));
    for (const v of Object.values(calc.walkthroughValidation.check(given, out))) assert.equal(v, true);
  }
});
// What "Run it" does on a page: the copy's changed line runs on the input set
// for it, and at least one statement must then be false. The proved version
// must keep every statement true on the same input.
for (const [short, words] of Object.entries(PROOFS)) {
  const lab = labFor(short);
  if (!lab) continue;
  test(`${short}: each rejected copy breaks a statement on the input the page gives it`, () => {
    assert.deepEqual(Object.keys(lab.expose).sort(), Object.keys(words.broken).sort());
    for (const [copy, given] of Object.entries(lab.expose)) {
      assert.ok(Object.values(lab.check(given, lab.run(given))).every(Boolean), `${copy}: the proved version`);
      assert.ok(Object.values(lab.check(given, lab.run(given, copy))).some((ok) => !ok), `${copy} breaks nothing`);
    }
  });
}
