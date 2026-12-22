// The browser's contract evaluator against the retained records: every served
// example of every contract, every `ensures` clause on each of them, and a
// sweep of boundary values. The evaluator proves nothing; these tests say
// that what a reader sees when they change an input is what the contract says.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { U32_MAX, checkClauses, domainOf, edgeValues, parseContract, runContract, truthTable } from '../src/rattle-eval.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const rows = [...Object.values(section.components), ...section.shared].flatMap((owner) => owner.rules);
const rules = rows.map((row) => ({ ...row, ...section.rule_details[row.name] }));
// The text of each function a contract calls, as the API serves it in `helpers`.
const helpersOf = (rule) => (rule.helper_refs ?? []).map((name) => section.helpers[name].text).join('\n');
const parsed = new Map(rules.map((rule) => [rule.name, parseContract(rule.contract_text.text, helpersOf(rule))]));

const inputsOf = (rule, values) => Object.fromEntries(rule.input_order.map((name, i) => [name, values[i]]));

test('every contract parses, with its recorded name, inputs and result type', () => {
  assert.equal(rules.length, 877);
  for (const rule of rules) {
    const c = parsed.get(rule.name);
    assert.equal(c.name, rule.name);
    assert.deepEqual(c.inputs.map((x) => x.name), rule.input_order);
    assert.deepEqual(Object.fromEntries(c.inputs.map((x) => [x.name, x.type])), { ...rule.inputs });
    assert.equal(c.result, rule.result);
    assert.deepEqual(c.missing, [], `${rule.name} calls a function whose text is not served`);
  }
});

test('the 73 contracts that call another function name its retained text', () => {
  const calling = rules.filter((rule) => rule.helper_refs);
  assert.equal(calling.length, 73);
  assert.equal(calling.filter((rule) => rule.kind === 'values').length, 72);
  assert.deepEqual(rules.find((rule) => rule.name === 'packed_total').helper_refs, ['fits_recipe_section']);
  assert.equal(Object.keys(section.helpers).length, 14);
  assert.deepEqual(parseContract(calling[0].contract_text.text).missing, calling[0].helper_refs);
});

test('every recorded example gives its recorded answer and meets every clause', () => {
  let examples = 0, clauses = 0;
  for (const rule of rules) {
    const c = parsed.get(rule.name);
    for (const row of rule.cases) {
      const inputs = inputsOf(rule, row.slice(0, -1));
      const run = runContract(c, inputs);
      assert.equal(run.problem, null, rule.name);
      assert.strictEqual(run.result, row.at(-1), `${rule.name} ${JSON.stringify(row)}`);
      assert.equal(run.steps.at(-1).kind, 'return');
      for (const clause of checkClauses(c, inputs, run.result)) {
        assert.equal(clause.holds, true, `${rule.name} ${clause.name} ${JSON.stringify(row)}`);
        clauses += 1;
      }
      examples += 1;
    }
  }
  assert.equal(examples, rules.reduce((n, rule) => n + rule.cases.length, 0));
  assert.ok(examples > 4700 && clauses > examples);
});

test('boundary values never leave the 32-bit range or break a clause', () => {
  // A fixed sequence, so a failure can be repeated.
  let seed = 20261221;
  const next = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
  for (const rule of rules) {
    const c = parsed.get(rule.name);
    const pool = [...new Set([...edgeValues(c), U32_MAX - 1, 7, 1000])];
    for (let k = 0; k < 40; k += 1) {
      const inputs = Object.fromEntries(c.inputs.map((x) => [x.name, x.type === 'bool' ? next(2) === 1 : pool[next(pool.length)]]));
      const run = runContract(c, inputs);
      assert.equal(run.problem, null, `${rule.name} ${JSON.stringify(inputs)}`);
      for (const clause of checkClauses(c, inputs, run.result)) assert.equal(clause.holds, true, `${rule.name} ${clause.name} ${JSON.stringify(inputs)}`);
    }
  }
});

test('a wrong answer fails its clause, so a tick is never automatic', () => {
  for (const rule of rules) {
    const c = parsed.get(rule.name);
    const inputs = inputsOf(rule, rule.cases[0].slice(0, -1));
    const right = runContract(c, inputs).result;
    const wrong = c.result === 'bool' ? !right : (right === U32_MAX ? right - 1 : right + 1);
    assert.ok(checkClauses(c, inputs, wrong).some((clause) => !clause.holds), rule.name);
  }
});

test('an all-Boolean contract has one row per combination, and the examples are among them', () => {
  let tables = 0;
  for (const rule of rules) {
    const c = parsed.get(rule.name);
    const { complete, bools } = domainOf(c);
    const rows = truthTable(c);
    if (!complete) { assert.equal(rows, null); continue; }
    assert.equal(rows.length, 2 ** bools);
    const byInputs = new Map(rows.map((row) => [JSON.stringify(rule.input_order.map((n) => row.inputs[n])), row.result]));
    assert.equal(byInputs.size, rows.length);
    for (const row of rule.cases) assert.strictEqual(byInputs.get(JSON.stringify(row.slice(0, -1))), row.at(-1));
    tables += 1;
  }
  assert.ok(tables > 400);
});

test('the trace names the lines that ran, and a skipped operand has no value', () => {
  const c = parsed.get('locked_evaluator_declarations_ok');
  const stopped = runContract(c, { has_evaluators: false, all_required_fields_present: true });
  assert.equal(stopped.result, false);
  assert.deepEqual(stopped.steps.map((s) => [s.kind, c.lines[s.line].trim(), s.value]), [
    ['if', 'if !has_evaluators { return false; }', true],
    ['return', 'if !has_evaluators { return false; }', false],
  ]);
  const through = runContract(c, { has_evaluators: true, all_required_fields_present: true });
  assert.deepEqual(through.steps.map((s) => s.value), [false, true]);
  const and = parseContract('fn both(a: bool, b: bool) -> bool\n    ensures { result ≡ (a && b) }\n{\n    a && b\n}\n');
  const run = runContract(and, { a: false, b: true });
  const value = and.body[0].value;
  assert.equal(run.seen.has(value.args[1]), false);
  assert.equal(run.seen.get(value.args[0]), false);
});

test('bodies are checked 32-bit; `ensures` subtraction stops at zero', () => {
  const body = parseContract('fn less(a: u32, b: u32) -> u32\n    ensures { result ≡ a - b }\n{\n    a - b\n}\n');
  assert.match(runContract(body, { a: 1, b: 2 }).problem, /outside 0/);
  assert.equal(checkClauses(body, { a: 1, b: 2 }, 0)[0].holds, true);
  assert.equal(runContract(body, { a: 5, b: 2 }).result, 3);
});

test('text that is not Rattle is refused, never guessed at', () => {
  assert.throws(() => parseContract('let x = 1;'), SyntaxError);
  assert.throws(() => parseContract('fn f(a: bool) -> bool\n ensures { result ≡ a }\n{ a && }'), SyntaxError);
  assert.deepEqual(parseContract('fn f(a: u32) -> u32\n ensures { result ≡ a }\n{ unknown_helper(a) }').missing, ['unknown_helper']);
});
