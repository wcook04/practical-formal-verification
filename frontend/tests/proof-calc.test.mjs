// The calculations drawn on the proof pages against what the generated Python
// returned for the same inputs (tests/proof-cases.json, made by
// tests/make_proof_cases.py), and against their own statements: every
// statement is true of every result, and each broken copy breaks one. The
// broken copies are compared too, with the same change made in that Python.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as calc from '../src/proof-calc.js';
import { labFor } from '../src/proof-labs.js';
import { PROOFS } from '../src/proof-words.js';

const { broken, ...cases } = JSON.parse(readFileSync(process.env.PROOF_CASES || new URL('./proof-cases.json', import.meta.url), 'utf8'));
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
  informationFlow: ['information_flow', (r) => [r.untrusted, r.hidden, r.verdicts.map((v) => calc.VERDICTS[v])]],
  mcpAuthority: ['mcp_authority', (r) => [r.faults, r.writes, r.untrusted, r.batch]],
  premiseRanking: ['premise_ranking', (r) => r.order.map((e) => [e.index, e.score])],
  egressPolicy: ['egress_policy', (r, i) => [i.pairs.flatMap((p, k) => ['trigger', 'permit'].map((side) => p[side].filter((phrase) => r.seen[k][side].some((o) => o.found && o.phrase === phrase)))), r.violations, r.red]],
  sandboxPolicy: ['sandbox_policy', (r) => [r.verdict, `rule:${r.rule}`]],
  ownershipClassification: ['ownership_classification', (r) => [r.rows.map((x) => [x.owner, x.kind]), r.classification, r.action]],
  navigationMetrics: ['navigation_metrics', (r) => [r.flags, r.found, r.relevant, r.decision, r.latency]],
  tacticSelection: ['tactic_selection', (r) => [r.index, r.preference]],
  repair: ['repair', (r) => [r.dirty, r.blocked, r.plans]],
  replayAdmission: ['replay_admission', (r) => [r.entries, r.matched, r.accepted]],
  compatibility: ['compatibility', (r) => [r.mismatch, r.accepted], (i) => ({ ...i, relation: i.relation || i.approved.next.map((_, s) => i.candidate.next.map((__, t) => s === t)) })],
  views: ['views', (r) => [r.checked, r.checked ? r.sliced : []], view],
  viewsProgram: ['views', (r) => [r.checked, r.slice, r.left, r.right, r.sliced], null, calc.views],
  evidenceDiff: ['evidence_diff', (out, given) => {
    const of = (k) => out.cells.flatMap((c, i) => (c.category === k ? [i] : [])), ids = (k) => of(k).map((i) => `E${i}`), last = (k, side) => of(k).map((i) => ({ ledger_id: `E${i}`, at: given[side].lastIndexOf(i) }));
    of(1).forEach((i) => assert.equal(out.cells[i].lab, given.lab.lastIndexOf(i))); of(2).forEach((i) => assert.equal(out.cells[i].oracle, given.oracle.lastIndexOf(i)));
    return { missed_ledger_ids: ids(2), extra_ledger_ids: ids(1), overlap_ledger_ids: ids(3), missed_entries: last(2, 'oracle'), extra_entries: last(1, 'lab') };
  }],
  walkthroughValidation: ['walkthrough_validation', (r) => ({ accepted: r.accepted, command_count: r.commands, evidence_count: r.evidence })],
};
const input = (name, given) => (LABS[name]?.[2] ? LABS[name][2](given) : given);

for (const [name, [short, shape, , lab = calc[name]]] of Object.entries(LABS)) {
  test(`${name}: ${cases[name].length} results equal the generated Python’s, and every statement is true of them`, () => {
    for (const [given, wanted] of cases[name]) {
      const i = input(name, given), out = lab.run(i);
      assert.deepEqual(shape(out, i), wanted, JSON.stringify(given));
      const ok = lab.check(i, out);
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
// "Run it" runs the copy's changed line in the page's own calculation. Dafny
// rejected the copy and generated no Python for it, so make_proof_cases.py makes
// the same change in the Python generated for the proved version.
const FORMAL = Object.fromEntries(Object.entries(PROOFS).flatMap(([short, words]) => Object.keys(words.broken).map((copy) => [copy, short])));
test('every broken copy on a page has saved results, from the files as they are now', () => {
  assert.deepEqual(Object.keys(broken).sort(), Object.keys(FORMAL).sort());
  for (const [copy, { sha256 }] of Object.entries(broken)) {
    assert.ok(Object.keys(sha256).some((ref) => ref.endsWith(`/negative/${copy}.dfy`)), copy);
    for (const [ref, saved] of Object.entries(sha256)) {
      const now = createHash('sha256').update(readFileSync(new URL(`../../${ref}`, import.meta.url))).digest('hex');
      assert.equal(now, saved, `${ref} has changed: check the edit for ${copy} in make_proof_cases.py and run it again`);
    }
  }
});
for (const [copy, { differs }] of Object.entries(broken)) {
  const names = Object.keys(differs), n = names.reduce((a, name) => a + cases[name].length, 0), apart = names.reduce((a, name) => a + Object.keys(differs[name]).length, 0);
  test(`${copy}: ${n} results equal those of the generated Python with the same change, ${apart} of them unlike the proved version’s`, () => {
    for (const name of names) {
      assert.ok(Object.keys(differs[name]).length, `${name} never tells it apart`);
      const [short, shape, , lab = calc[name]] = LABS[name] || ['information_flow', (r) => r, null, { run: (rows, c) => rows.map((r) => calc.VERDICTS[calc.decideFlow(r, c)]) }];
      assert.equal(short, FORMAL[copy]);
      cases[name].forEach(([given, right], k) => {
        const i = input(name, given);
        assert.deepEqual(shape(lab.run(i, copy), i), differs[name][k] ?? right, JSON.stringify(given));
      });
    }
  });
}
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
