// The contract page's words, line trace and fast checker, over every contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkClauses, edgeValues, parseContract, runContract } from '../src/rattle-eval.js';
import { breaksAt, mutants } from '../src/rattle-mutants.js';
import { compileBody, compileRules, wrongAt } from '../src/instrument-check.js';
import { freeOf, heldFor, windowFor } from '../src/pictures-window.js';
import { ruleModel } from '../src/thumb-layout.js';
import { answerWords, caseAt, clauseHere, domainWords, inputWords, linesOf, ruleWords, show, textOf, traceOf } from '../src/instrument-words.js';

const section = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url), 'utf8')).rattle;
const rules = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules).map((r) => ({ ...r, ...section.rule_details[r.name] }));
const parsed = new Map(rules.map((r) => [r.name, parseContract(r.contract_text.text, (r.helper_refs ?? []).map((n) => section.helpers[n].text).join('\n'))]));
const examplesOf = (r) => r.cases.map((row) => Object.fromEntries(r.input_order.map((n, i) => [n, row[i]])));
let state = 7;
const draw = (n) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return Math.floor((state / 2 ** 32) * n); };
const some = (c, n) => { const edges = edgeValues(c); return Array.from({ length: n }, () => Object.fromEntries(c.inputs.map((x) => [x.name, x.type === 'bool' ? draw(2) === 1 : edges[draw(edges.length)]]))); };

test('every ensures clause reads as a sentence and leaves no notation in it', () => {
  let clauses = 0;
  for (const c of parsed.values()) {
    for (const e of c.ensures) {
      const w = ruleWords(c, e);
      const all = textOf([...w.words, ...(w.cases ?? []).flatMap((k) => [...(k.when ?? []), ...k.value])]);
      assert.match(textOf(w.words), /^[A-Za-z0-9].*\.$/, c.name);
      assert.doesNotMatch(all, /\b(eqb|leb|ltb|cond|undefined|NaN)\b|≡|&&|\|\||→/, `${c.name}: ${all}`);
      // Every input the clause names is named in the words.
      const names = new Set();
      const walk = (n) => { if (n.op === 'name' && n.name !== 'result') names.add(n.name); n.args.forEach(walk); };
      walk(e.clause);
      for (const n of names) assert.ok(all.includes(n), `${c.name} loses ${n}`);
      clauses += 1;
    }
  }
  assert.ok(clauses > 1200);
  const said = (name, i = 0) => textOf(ruleWords(parsed.get(name), parsed.get(name).ensures[i]).words);
  assert.equal(said('benchmark_held_out_guard_total'), 'The result is total + case_guards if total + case_guards ≤ 4,294,967,295, otherwise 4,294,967,295.');
  assert.equal(said('affinity_clock_distance', 2), 'The result is 0 exactly when a ≥ 1,440 or b ≥ 1,440 or a = b.');
  assert.equal(said('packed_total', 2), 'If used ≤ budget, then the result is at most budget.');
  assert.equal(said('governance_group_blocks_from_dependencies'), 'The result is true exactly when has_dependencies and ((requires_all and all_blocking) or (not requires_all and any_blocking)).');
});

test('on every example one case applies, the trace ends in the answer and the clause sides are filled in', () => {
  for (const r of rules) {
    const c = parsed.get(r.name), lines = linesOf(c);
    for (const inputs of examplesOf(r)) {
      const run = runContract(c, inputs), checks = checkClauses(c, inputs, run.result);
      const trace = traceOf(run);
      assert.equal(trace.at(-1).kind, 'return');
      assert.equal(trace.at(-1).value, run.result);
      assert.equal(new Set(trace.map((t) => t.line)).size, trace.length);
      for (const t of trace) { assert.ok(lines.has(t.line)); assert.doesNotMatch(t.why, /undefined|NaN|no answer/); }
      c.ensures.forEach((e, i) => {
        const here = clauseHere(c, e, checks[i], { ...inputs, result: run.result });
        if (here.said === undefined) assert.equal(here.required, here.returned, `${r.name} ${inputWords(c, inputs)}`);
        else assert.doesNotMatch(here.said, /undefined|NaN|no answer/);
        const cases = ruleWords(c, e).cases;
        if (cases) assert.ok(caseAt(cases, checks[i].seen) >= 0, r.name);
      });
    }
  }
});

test('the fast checker agrees with the evaluator on functions as written and as changed', () => {
  for (const r of rules) {
    const c = parsed.get(r.name), body = compileBody(c), check = compileRules(c);
    const tries = [...examplesOf(r).slice(0, 4), ...some(c, 12)];
    for (const inputs of tries) {
      const values = c.inputs.map((x) => inputs[x.name]);
      const run = runContract(c, inputs);
      assert.strictEqual(body(values), run.result, r.name);
      assert.equal(check(values, run.result), -1, r.name);
    }
    const all = mutants(c);
    for (let k = 0; k < Math.min(3, all.length); k += 1) {
      const m = all[draw(all.length)];
      const changed = parseContract(m.text, '');
      changed.helpers = new Map([...c.helpers, [changed.name, changed]]);
      const wrong = wrongAt(c, changed);
      for (const inputs of tries.slice(-14)) assert.equal(wrong(c.inputs.map((x) => inputs[x.name])), Boolean(breaksAt(c, changed, inputs)), `${r.name} ${m.from} to ${m.to} at ${inputWords(c, inputs)}`);
    }
  }
});

test('the number of inputs is counted from their types', () => {
  assert.equal(domainWords(parsed.get('governance_group_blocks_from_dependencies')).text, '16 combinations of the inputs');
  assert.equal(domainWords(parsed.get('affinity_clock_distance')).text, '18,446,744,073,709,551,616 pairs of whole numbers');
  assert.equal(domainWords(parsed.get('jsonl_blank_codepoint')).text, '4,294,967,296 whole numbers');
  assert.match(domainWords(parsed.get('json_prefix_encoding')).text, /^about 1\.4 × 10⁴⁸ /);
  assert.equal(show(true), 'true');
});

test('the picture opens on a stretch that holds the input in the table, whichever example is loaded', () => {
  let drawn = 0, moved = 0, more = 0;
  for (const r of rules) {
    const c = parsed.get(r.name), examples = examplesOf(r), free = freeOf(c);
    if (!free.length) continue;
    drawn += 1;
    const outer = [{ v: 0 }, { v: 5 }, { v: 700 }, { v: 65536 }, { v: 4294967295 }].map(({ v }) => Object.fromEntries(c.inputs.map((x) => [x.name, x.type === 'bool' ? true : v])));
    for (const given of [...examples, ...outer, ...some(c, 12)]) {
      const names = heldFor(c, examples, given), held = names ? Object.fromEntries(names.map((n) => [n, given[n]])) : {};
      const window = windowFor(c, examples, given, held);
      const model = ruleModel(c, { held, window }), usual = ruleModel(c, { held });
      const where = `${r.name} ${JSON.stringify(given)} ${JSON.stringify(window)}`;
      assert.ok(model.place(given).inside, where);
      for (const range of window ? [window.x, window.y] : []) assert.ok(range[0] >= 0 && range[1] <= 4294967295 && range[1] - range[0] >= 1, where);
      // It never shows fewer examples than the usual stretch when that one holds the input too.
      const seen = (m) => examples.filter((e) => Object.entries(held).every(([n, v]) => e[n] === v) && m.place(e).inside).length;
      if (usual.place(given).inside) assert.ok(seen(model) >= seen(usual), where);
      if (window) moved += 1;
      if (seen(model) > seen(usual)) more += 1;
    }
  }
  assert.ok(drawn > 90 && moved > 100 && more > 50, `${drawn} ${moved} ${more}`);
});

test('the answer under the question is the recorded result, for every worked example', () => {
  let turned = 0;
  for (const r of rules) {
    const c = parsed.get(r.name);
    examplesOf(r).forEach((given, i) => {
      const run = runContract(c, given), a = answerWords(c, given, run, { question: 'How many?' }), want = r.cases[i].at(-1);
      const said = a.on.map((w) => w.code ?? w).join('');
      if (typeof want === 'boolean') assert.equal(a.value, want ? 'Yes' : 'No', r.name);
      else assert.equal(a.value.replace(/,| minutes?/g, ''), String(want), r.name);
      assert.equal(a.first, typeof want === 'boolean');
      assert.doesNotMatch(said, /\b(undefined|null|NaN)\b/, said);
      assert.ok(said.length > 3, `${r.name}: ${said}`);
      if (/, and the other/.test(said)) turned += 1;
    });
  }
  assert.ok(turned > 50, String(turned));
  const clock = parsed.get('affinity_clock_distance'), on = (given) => { const a = answerWords(clock, given, runContract(clock, given)); return `${a.on.join('')}: ${a.value}`; };
  assert.equal(on({ a: 1350, b: 75 }), '22:30 and 01:15: 165 minutes');
  assert.equal(on({ a: 1440, b: 75 }), 'minute 1,440, past the end of the day, and 01:15: 0 minutes');
});
