// One-symbol changes to every contract's function: what the worked examples
// notice, and an input for each change they do not notice but the contract
// rules out. The totals printed on the pages come from src/facts.js, so they
// are recomputed here.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ONE_CHANGE } from '../src/facts.js';
import { checkClauses, parseContract, runContract } from '../src/rattle-eval.js';
import { breaksAt, judge, mutants } from '../src/rattle-mutants.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const rules = [...Object.values(section.components), ...section.shared].flatMap((owner) => owner.rules)
  .map((row) => ({ ...row, ...section.rule_details[row.name] }));
const helpersOf = (rule) => (rule.helper_refs ?? []).map((name) => section.helpers[name].text).join('\n');
const examplesOf = (rule) => rule.cases.map((row) => Object.fromEntries(rule.input_order.map((name, i) => [name, row[i]])));

test('one-symbol changes: the totals on the pages, and a failing input for each change the examples miss', () => {
  const seen = { contracts: rules.length, changes: 0, noticedByExamples: 0, passedExamples: 0, passedButBroken: 0, noInputFound: 0, contractsWithNoChange: 0 };
  const withOne = new Set();
  for (const rule of rules) {
    const contract = parseContract(rule.contract_text.text, helpersOf(rule));
    const examples = examplesOf(rule);
    const changes = mutants(contract);
    if (!changes.length) seen.contractsWithNoChange += 1;
    for (const change of changes) {
      seen.changes += 1;
      const verdict = judge(contract, change, examples);
      if (!verdict.missed) { seen.noticedByExamples += 1; continue; }
      seen.passedExamples += 1;
      if (!verdict.counter) { seen.noInputFound += 1; continue; }
      seen.passedButBroken += 1;
      withOne.add(rule.name);
      // The function as proved meets every clause on that same input.
      const { inputs } = verdict.counter;
      const proved = runContract(contract, inputs);
      assert.equal(proved.problem, null, rule.name);
      assert.ok(checkClauses(contract, inputs, proved.result).every((c) => c.holds), rule.name);
    }
  }
  assert.deepEqual({ ...seen, contractsWithOne: withOne.size }, { ...ONE_CHANGE });
});

test('a changed symbol is the only difference in the text', () => {
  const rule = rules.find((r) => r.name === 'affinity_clock_distance');
  const contract = parseContract(rule.contract_text.text, helpersOf(rule));
  for (const change of mutants(contract)) {
    assert.equal(contract.text.slice(0, change.at) + change.from + contract.text.slice(change.at + change.from.length), contract.text);
    assert.equal(change.text.slice(change.at, change.end), change.to);
    assert.equal(change.text.slice(change.end), contract.text.slice(change.at + change.from.length));
  }
});

test('the clock example: nine examples pass a function whose answer the contract rules out', () => {
  const rule = rules.find((r) => r.name === 'affinity_clock_distance');
  const contract = parseContract(rule.contract_text.text, helpersOf(rule));
  const examples = examplesOf(rule);
  assert.equal(examples.length, 9);
  const missed = mutants(contract).map((change) => ({ change, verdict: judge(contract, change, examples) }))
    .filter(({ verdict }) => verdict.missed && verdict.counter);
  assert.ok(missed.length > 0);
  for (const { verdict } of missed) assert.ok(breaksAt(contract, verdict.changed, verdict.counter.inputs));
});
