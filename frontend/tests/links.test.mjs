import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { backToLinks, bySource, linkGroups, linkKinds, linkWords, recordName, twoSides, typeWords } from '../src/links.js';

const index = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url), 'utf8'));
const edges = Array.isArray(index.edges) ? index.edges : Object.values(index.edges).flat();

test('every kind of link in the index has its own words at both ends', () => {
  // The server adds the two between design rules.
  const kinds = [...new Set([...edges.map((e) => e.kind), 'rests_on', 'violates'])];
  assert.ok(edges.length > 1000);
  for (const kind of kinds) {
    const w = linkWords(kind);
    assert.ok(w.name && w.out && w.into && w.between && ['person', 'proof', 'file'].includes(w.by), kind);
    assert.ok(!w.into.endsWith(', from'), `${kind} has no words yet`);
  }
  assert.equal(new Set(kinds.map((k) => linkWords(k).name)).size, kinds.length, 'no two kinds share a name');
  assert.equal(linkKinds(['zz_new', 'member_of_family', 'asserts_claim']).join(), 'asserts_claim,member_of_family,zz_new');
  for (const e of edges) for (const t of [e.from_type, e.to_type]) assert.ok(!/_/.test(typeWords(t)), t);
});

test('links are grouped by kind and direction, each once, and shared between two sides', () => {
  const g = { root: { type: 'organ', id: 'a' }, edges: [
    { kind: 'wires_to', from_type: 'organ', from: 'a', to_type: 'organ', to: 'b' }, { kind: 'wires_to', from_type: 'organ', from: 'c', to_type: 'organ', to: 'a' },
    { kind: 'asserts_claim', from_type: 'organ', from: 'a', to_type: 'claim', to: 'claim::a' }, { kind: 'asserts_claim', from_type: 'organ', from: 'b', to_type: 'claim', to: 'claim::b' }] };
  const { groups, further } = linkGroups(g);
  assert.deepEqual(groups.map((x) => [x.title, x.links.map((l) => l.id)]), [['What it claims', ['claim::a']], ['Says it works with', ['b']], ['Components that say they work with it', ['c']]]);
  assert.deepEqual(further.map((x) => [x.kind, x.links.length]), [['asserts_claim', 1]]);
  const link = (from, to) => ({ from_type: 'organ', from, to_type: 'doctrine_ref', to });
  assert.deepEqual(bySource([link('a', '1'), link('b', '1'), link('a', '2'), link('b', '3')]).map((l) => l.map((e) => e.to)), [['1', '2'], ['1', '3']]);
  assert.equal(bySource([link('a', '1'), link('b', '1'), link('a', '2')]), null);
  const [left, right] = twoSides(groups);
  assert.equal(left.length + right.length, 3);
  assert.equal(left[0], groups[0]);
});

test('records go by their titles, files by their names, and the exact ID stays', () => {
  const model = { byId: new Map([['a_b', { title: 'A and B' }]]), ruleById: new Map([['AX-1', { title: 'Say it once' }]]) };
  assert.deepEqual(recordName('organ', 'a_b', model), { name: 'A and B', exact: 'a_b', code: false });
  assert.equal(recordName('claim', 'claim::a_b', model).name, 'The claim of A and B');
  assert.equal(recordName('doctrine_ref', 'AX-1', model).name, 'Say it once');
  assert.deepEqual(recordName('artifact', 'tests/t.py::test_x', model), { name: 't.py test_x', exact: 'tests/t.py::test_x', code: true });
  assert.equal(recordName('doctrine_ref', 'paper_modules/a_b.md', model).name, 'The write-up of A and B');
  assert.equal(recordName('doctrine_ref', 'concept.mcp_tool_rules', model).name, 'MCP tool rules');
  assert.equal(recordName('route', 'ai-safety', model).name, 'AI safety');
  assert.equal(recordName('artifact', 'src/a.py#run', model).name, 'a.py run');
  assert.equal(recordName('artifact', 'examples/a/b', model).name, 'b');
  assert.equal(backToLinks('/graph?type=organ&id=a'), '/graph?type=organ&id=a');
  assert.equal(backToLinks('//evil/graph?x'), null);
  assert.equal(backToLinks('/graph?x#y'), null);
});
