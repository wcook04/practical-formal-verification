import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { asksFor, asksWords, contractTitle, currentSection, lineTicks, nameParts, openingWords, partWords, predicateTest, programModel, resultName, runnerPath, shortContract, sourceRules } from '../src/program.js';
import { lineFacts } from '../src/programpaint.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const index = JSON.parse(read('receipts/code_lens/code_lens_join_index_v0.json'));

test('a contract stands at the line its record gives: where the call begins, or the first line of a yes-or-no test', () => {
  const texts = { 'src/a.py': 'def _q(x):\n    return x\n\ndef run():\n    a = 1\n    if a:\n        return decide(\n            "k1", a)\n    # k1 again\n' };
  const p = programModel({ runner: 'src/a.py#run', functions: [{ name: 'run', line: 4, contracts: ['k1'], entry: true }, { name: '_q', line: 1, contracts: ['k2'] }],
    rules: [{ name: 'k1', kind: 'decisions', symbol: 'run', source: 'src/a.py', line: 7 }, { name: 'k2', kind: 'predicates', symbol: '_q', source: 'src/a.py', line: 1 }] }, { texts });
  assert.deepEqual(p.items.map((i) => [i.name, i.line, i.fn.name]), [['k2', 1, '_q'], ['k1', 7, 'run']]);
  assert.deepEqual(p.functions.map((f) => [f.name, f.line, f.end]), [['_q', 1, 2], ['run', 4, 9]]);
  assert.equal(p.drawn, true);
});

test('every component: each listed function and each contract appears once, with its text and without it', () => {
  let calls = 0;
  for (const [id, r] of Object.entries(index.rattle.components)) {
    const paths = new Set([runnerPath(r.runner), ...r.rules.map((x) => x.source)]);
    const texts = Object.fromEntries([...paths].map((path) => [path, read(path)]));
    for (const p of [programModel(r, { componentId: id, texts }), programModel(r, { componentId: id })]) {
      assert.equal(p.functions.filter((f) => f.listed).length, r.functions.length, id);
      assert.deepEqual(p.items.map((i) => i.name).sort(), r.rules.map((x) => x.name).sort(), id);
      assert.equal(new Set(p.functions.map((f) => f.key)).size, p.functions.length, `${id} keys`);
      for (const f of p.functions) assert.ok(f.end >= f.line && f.end <= p.files.find((x) => x.path === f.file).lines, `${id} ${f.name}`);
      for (const it of p.items) {
        assert.ok(it.fn, `${id} ${it.name} has a caller`);
        if (!p.drawn) continue;
        calls += 1;
        assert.ok(it.line >= it.fn.line && it.line <= it.fn.end, `${id} ${it.name}: line ${it.line} is outside ${it.fn.name}, ${it.fn.line} to ${it.fn.end}`);
        // Where a call is drawn, that line or the next holds the contract's name, or it is the function that is its rule.
        if (it.kind !== 'predicates') assert.ok(it.file.text.slice(it.line - 1, it.line + 1).some((l) => l.includes(it.name)), `${id} ${it.name} at line ${it.line}: ${it.file.text[it.line - 1]}`);
      }
    }
  }
  assert.equal(calls, 824);
});

test('every compiled predicate shows the Python test it was compiled from', () => {
  let n = 0;
  const files = new Map();
  const bare = (text) => text.replace(/[\s(),[\]{}]+/g, '');
  for (const r of Object.values(index.rattle.components)) for (const x of r.rules.filter((v) => v.kind === 'predicates')) {
    if (!files.has(x.source)) { const facts = lineFacts(read(x.source)); files.set(x.source, [facts.text.split('\n'), facts]); }
    const [lines, facts] = files.get(x.source), text = predicateTest(lines, x.line, facts);
    assert.ok(text && !/\breturn\b/.test(text), `${x.name}: ${text}`);
    // Every word of the test stands in the helper's own lines.
    assert.ok(bare(lines.slice(x.line - 1, x.line + 60).join(' ')).includes(bare(text)), x.name);
    n += 1;
  }
  assert.ok(n > 200, String(n));
  const lines = ['def f(', '    a,', ') -> bool:', '    """Say."""', '    return (', '        a.get("x)") in (', '            "p",', '            "q",', '        )', '    )', '', 'x = 1'];
  assert.equal(predicateTest(lines, 1), 'a.get("x)") in ("p", "q")');
  assert.equal(predicateTest(['def g(a):', '    b = a', '    return b or a'], 1), null);
});

test('words for functions and contracts', () => {
  assert.deepEqual(partWords({ loops: 2, conditionals: 1, reads: { field_read: 3 }, effects: { file_read: 1 } }), ['2 loops', '1 condition', '1 file read', '3 record fields read']);
  assert.deepEqual(nameParts('outer.inner'), { own: 'inner', inside: 'outer' });
  assert.equal(shortContract('body_abc_is_ok', 'abc'), 'is_ok');
  assert.equal(contractTitle('body_abc_mcp_is_ok', 'abc'), 'MCP is ok');
  assert.equal(contractTitle('tool_report_source_status'), 'Tool report source status');
  assert.deepEqual(asksFor([{ key: 'a', loops: 1 }, { key: 'b', effects: { clock: 1 }, items: [1] }]).map((a) => [a.id, a.keys]), [['calls', ['b']], ['loops', ['a']], ['clock', ['b']]]);
  assert.deepEqual(lineTicks(2846, 6), [0, 500, 1000, 1500, 2000, 2500]);
});

test('the section being read', () => {
  assert.equal(currentSection([100, 500, 900], { line: 160 }), 0);
  assert.equal(currentSection([-900, -10, 400], { line: 160 }), 1);
  assert.equal(currentSection([300, 500], { line: 160 }), -1);
  assert.equal(currentSection([-900, -10, 400], { line: 160, atEnd: true }), 2);
  assert.equal(currentSection([-900, -10, 400], { line: 160, atEnd: true, held: 1 }), 1);
});

test('what a component does opens with two sentences, and the rest is kept', () => {
  assert.deepEqual(openingWords({ plain: 'One thing. Two, e.g. this. Three? Four.', summary: 's' }), { opening: 'One thing. Two, e.g. this.', rest: 'Three? Four.' });
  assert.deepEqual(openingWords({ plain: 'One. Two. Three.', summary: 's', does: 'Adds two.' }), { opening: 'Adds two.', rest: 'One. Two. Three.' });
  assert.deepEqual(openingWords({ plain: 'One. Two. Three.', summary: 's', does: 's' }), { opening: 'One. Two.', rest: 'Three.' });
  assert.deepEqual(asksWords([{ kind: 'values', question: 'How many?' }, { kind: 'dafny' }]), { head: '1 question', rest: ' answered by functions proved in Rattle, 1 in Dafny' });
  assert.equal(asksWords([{ kind: 'values', question: 'How many?' }, { kind: 'values', question: '' }]), null);
  assert.deepEqual(openingWords({ plain: '', summary: 'A summary.' }), { opening: 'A summary.', rest: '' });
});

test('the component page and the map give a call the same line, also where the call is spread over two', () => {
  const r = index.rattle.components.mcp_tool_authority_replay, path = runnerPath(r.runner);
  const p = programModel(r, { componentId: 'mcp_tool_authority_replay', texts: { [path]: read(path) } });
  const at = Object.fromEntries(p.items.map((i) => [i.name, i.line]));
  // The map's lines are the second number of each use; the server fills them from the same records.
  for (const rule of r.rules) assert.equal(at[rule.name], rule.line, rule.name);
  const text = read(path).split('\n'), spread = p.items.filter((i) => i.kind !== 'predicates' && !text[i.line - 1].includes(`"${i.name}"`));
  assert.ok(spread.length >= 4, `${spread.length} calls spread over two lines`);
  assert.deepEqual(p.items.map((i) => i.line).filter((l) => [1018, 2274, 2277, 2285].includes(l)), [1018, 2274, 2277, 2285]);
});

test('a rule is printed as its file has it', () => {
  const { text, clauses } = sourceRules('// owner\nfn f(a: u32) -> bool\n    ensures exact { result ≡ (eqb a 1) }\n    ensures {\n        (leb a 2)\n    }\n{\n    a == 1\n}\n');
  assert.ok(text.startsWith('fn f(a: u32)') && text.endsWith('}'));
  assert.deepEqual(clauses, ['ensures exact { result ≡ (eqb a 1) }', 'ensures { (leb a 2) }']);
});

test('saved results of one day have different names', () => {
  const names = ['fixture_acceptance', 'result', 'board', 'validation_receipt'].map((x) => resultName(`receipts/a/abc_${x}.json`, 'abc'));
  assert.equal(new Set(names).size, 4);
  assert.equal(names[1], 'Result of the run');
  assert.equal(resultName('receipts/x/route_lease.json', 'abc'), 'Route lease');
  assert.equal(resultName('receipts/x/public_first_slice_build_execution_receipt_v1.json', 'abc'), 'Public first slice build execution receipt');
  let same = 0;
  for (const c of index.organs ?? []) { const all = (c.receipt_refs || []).map((r) => resultName(r.ref ?? r, c.organ_id)); same += all.length - new Set(all).size; }
  assert.ok(same < 5, String(same));
});
