// The page round the map: what the address, the search, the way back and the
// phone's card do, without a browser.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from '../src/data.js';
import { around, buildIndex, find, marked } from '../src/views/map/find.js';
import { heightsFor, landing } from '../src/views/map/sheet.js';
import { addressFor, hashFor, keyInHash, lookup, nextSide, placeFor, stepBack } from '../src/views/map/state.js';
import { combinationWords, contractTitle, label } from '../src/views/readout.js';

const comp = (id, title, names) => ({ organ_id: id, title, plain: `${title} in plain words.`, classification: { family: 'formal_math_and_proof' }, kernel_ref: null,
  rattle: { contracts: names.length, by_kind: { decisions: names.length }, function_bodies: 9, bodies_with_contract: 2, rule_names: names, rule_kinds: names.map(() => 'decisions') } });
const model = build({
  components: [comp('budget_replay', 'Check a budget', ['budget_fits', 'budget_total_ok']), comp('cache_replay', 'Check a cache', ['cache_reuse_ok'])],
  kernels: [], cores: [], coverage: { component_presence: {} },
  rattle: { totals: { contracts: 4 }, kinds: [], shared: [{ host_id: 'writer', label: 'File writer', contracts: 1, by_kind: { protocol: 1 }, rule_names: ['write_step'] }], shared_kinds: [] },
}, 'r');
const rules = [{ name: 'budget_fits', kind: 'decisions', claim: 'The total is within the budget.', owner_id: 'budget_replay', owner_type: 'component' },
  { name: 'budget_total_ok', kind: 'decisions', claim: 'The total agrees.', owner_id: 'budget_replay', owner_type: 'component' },
  { name: 'cache_reuse_ok', kind: 'decisions', claim: 'A saved result may be used again.', owner_id: 'cache_replay', owner_type: 'component' },
  { name: 'write_step', kind: 'protocol', claim: 'The next step of a write.', owner_id: 'writer', owner_type: 'shared' }];

test('an address names one thing and survives the round trip', () => {
  assert.equal(keyInHash(hashFor('contract:budget_fits')), 'contract:budget_fits');
  assert.equal(keyInHash('#o=comp%3Abudget_replay&at=lines&line=12'), 'comp:budget_replay');
  assert.equal(keyInHash('#elsewhere') || null, null);
  const next = addressFor('http://x/?utm=1#o=comp%3Aa', { query: 'cache', hash: '' });
  assert.equal(next.searchParams.get('q'), 'cache');
  assert.equal(next.hash, '');
  assert.equal(addressFor(next.href, { query: '', hash: '#o=a%3Ab' }).searchParams.has('q'), false);
});

test('a key is looked up from the model alone; an unknown one is nothing', () => {
  assert.equal(lookup(model, 'comp:budget_replay').comp.title, 'Check a budget');
  assert.equal(lookup(model, 'contract:write_step').host.id, 'writer');
  assert.equal(lookup(model, 'contract:write_step').comp ?? null, null);
  for (const key of ['', 'comp:', 'comp:none', 'contract:none', 'nothing', null]) assert.equal(lookup(model, key), null, String(key));
});

test('the crumbs run family, program, contract, and start at the owner for shared code', () => {
  assert.deepEqual(placeFor(lookup(model, 'contract:budget_fits')).trail.map((t) => t.level), ['family', 'program', 'contract']);
  assert.deepEqual(placeFor(lookup(model, 'contract:write_step')).trail.map((t) => t.key), ['host:writer', 'contract:write_step']);
  assert.equal(placeFor(null).level, 'whole');
});

test('Escape undoes one thing at a time: the words, the card, the kind, then the level', () => {
  const at = { query: '', side: [], kind: null, place: { level: 'whole' }, fitted: true };
  assert.equal(stepBack({ ...at, query: 'x', side: ['view:about'], kind: 'values' }), 'query');
  assert.equal(stepBack({ ...at, side: ['view:about'], kind: 'values' }), 'side');
  assert.equal(stepBack({ ...at, kind: 'values', place: { level: 'program' } }), 'kind');
  assert.equal(stepBack({ ...at, place: { level: 'program' } }), 'up');
  assert.equal(stepBack({ ...at, fitted: false }), 'camera');
  assert.equal(stepBack(at), null);
});

test('a card opened from a card can be left again; one opened from the map starts afresh', () => {
  const one = nextSide([], 'view:shared', 'panel');
  const two = nextSide(one, 'host:writer', 'panel');
  assert.deepEqual(two, ['view:shared', 'host:writer']);
  assert.deepEqual(nextSide(two, 'kernel:k', 'map'), ['kernel:k']);
  assert.deepEqual(nextSide(two, 'host:writer', 'panel'), two, 'the same card twice is one step');
});

test('the search reads programs, contracts and what the contracts say', () => {
  const index = buildIndex(model, rules);
  assert.ok(find(index, 'budget').keys.includes('comp:budget_replay'));
  assert.ok(find(index, 'BUDGET').keys.includes('contract:budget_fits'));
  assert.deepEqual(find(index, 'used again').keys, ['contract:cache_reuse_ok'], 'words of the rule');
  assert.equal(find(index, 'write step').total, 1, 'every word must be found');
  assert.equal(find(index, 'zebra').total, 0);
  assert.equal(find(index, '   ').total, 0);
  assert.ok(find(buildIndex(model), 'cache').keys.includes('comp:cache_replay'), 'names work before the rules are read');
  assert.match(around('A long sentence about many things and then the budget at the end of it all, with more', ['budget'], 40), /budget/);
});

test('the phone\'s card comes to rest at the height it was thrown towards', () => {
  const hs = heightsFor(700, 216);
  assert.ok(hs.peek < hs.half && hs.half < hs.full && hs.full < 700);
  assert.equal(landing(hs.half + 5, 0, hs), 'half');
  assert.equal(landing(hs.half, 1.4, hs), 'full');
  assert.equal(landing(hs.half, -1.4, hs), 'peek');
});

test('a label gives a name, the kind of thing and one fact, with no score', () => {
  for (const key of ['comp:budget_replay', 'contract:budget_fits', 'contract:write_step', 'host:writer', 'family:formal_math_and_proof']) {
    const l = label(model, lookup(model, key));
    assert.ok(l.name && l.what && l.fact, key);
    assert.doesNotMatch(`${l.name} ${l.what} ${l.fact}`, /%|score|undefined|NaN/);
  }
  assert.equal(contractTitle('budget_fits', 'budget_replay')[0], contractTitle('budget_fits', 'budget_replay')[0].toUpperCase());
  assert.match(combinationWords({ a: 'bool', b: 'bool' }), /^4\b/);
});

test('the first picture waits for no script it can do without', () => {
  const src = new URL('../src/', import.meta.url);
  const wants = (file) => [...readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)].map((m) => new URL(m[1] || m[2], file).href);
  const seen = new Set(), queue = [new URL('views/explorer.js', src).href];
  while (queue.length) { const f = queue.pop(); if (!seen.has(f)) { seen.add(f); queue.push(...wants(new URL(f))); } }
  const names = [...seen].map((f) => f.slice(src.href.length));
  for (const later of ['tour.js', 'markdown.js', 'lists.js', 'instrument-words.js', 'views/map/find.js', 'views/map/lists.js', 'views/map/parts.js', 'views/map/principles.js', 'views/map/dafny-card.js',
    'map/cloth-phone.js', 'map/cloth-contract.js', 'map/cloth-axes.js', 'views/contractparts.js', 'thumbs.js', 'thumb-studio.js', 'thumb-weave.js', 'thumb-layout.js', 'rattle-eval.js', 'proofclauses.js']) {
    assert.ok(!names.includes(later), `${later} is read before the picture stands`);
  }
});

test('a word is found and marked whichever apostrophe it was typed with', () => {
  const entries = buildIndex(model, [{ name: 'budget_fits', question: 'Is the walk’s time within its budget?', claim: '', kind: 'decisions', owner_id: 'budget_replay', owner_type: 'component' }]);
  for (const typed of ["walk's", 'walk’s', 'walks']) {
    const hit = find(entries, typed).groups[0].hits[0].entry;
    assert.equal(hit.sub, 'Is the walk’s time within its budget?');
    assert.deepEqual(marked(hit.sub, typed).filter(([, on]) => on), [['walk’s', true]]);
  }
});

test('every name the page’s scripts import is there', async () => {
  // Node joins the scripts before it runs them, so a missing name is a SyntaxError; without a document they then stop.
  for (const file of ['explorer', 'map/find', 'map/parts', 'map/lists']) {
    await import(`../src/views/${file}.js`).catch((e) => assert.notEqual(e.name, 'SyntaxError', `${file}: ${e.message}`));
  }
});
