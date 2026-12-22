// Loading-rule tests for the API client, with controlled responses.
// Run: node --test frontend/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  API_SCHEMA, ApiError, apiPath, withQuery, getEnvelope, latestOnly, loadTogether, Collection,
} from '../src/api.js';
import { fetchWriteup, guideResult } from '../src/markdown.js';

const envelope = (data, revision = 'r1') => ({ schema_version: API_SCHEMA, snapshot_revision: revision, data });
const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const fetchFrom = (handler) => async (url, init) => handler(url, init);

test('write-ups cache only successful text bound to the expected snapshot', async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  let revision = 'guide-A';
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    assert.match(url, /^\/api\/v1\/components\//);
    return reply(200, envelope({ guide: { text: `text ${revision}`, availability: 'available', ref: 'paper_modules/example.md' } }, revision));
  };
  const a = await fetchWriteup('component', 'revision-cache-probe', 'guide-A');
  assert.equal(a.text, 'text guide-A');
  assert.equal(await fetchWriteup('component', 'revision-cache-probe', 'guide-A'), a);
  assert.equal(calls, 1);
  revision = 'guide-B';
  const b = await fetchWriteup('component', 'revision-cache-probe', 'guide-B');
  assert.equal(b.text, 'text guide-B');
  assert.equal(calls, 2, 'a new model revision fetches its own guide');
  const mismatch = await fetchWriteup('component', 'revision-mismatch-probe', 'guide-A');
  assert.equal(mismatch.status, 409);
  assert.equal(mismatch.text, '', 'a stale model cannot render a different snapshot guide');
  revision = 'guide-A';
  assert.equal((await fetchWriteup('component', 'revision-mismatch-probe', 'guide-A')).status, 200);
  let failed = true;
  globalThis.fetch = async () => {
    if (failed) throw new TypeError('offline');
    return reply(200, envelope({ guide: { text: 'recovered', availability: 'available' } }, 'retry'));
  };
  assert.equal((await fetchWriteup('component', 'network-retry-probe', 'retry')).status, 0);
  failed = false;
  assert.equal((await fetchWriteup('component', 'network-retry-probe', 'retry')).text, 'recovered');
  let status = 409;
  globalThis.fetch = async () => reply(status, status === 200
    ? envelope({ guide: { text: 'changed', availability: 'available' } }, 'retry')
    : { ...envelope({}, 'retry'), error: { code: 'revision', message: 'changed' } });
  assert.equal((await fetchWriteup('component', 'conflict-retry-probe', 'retry')).status, 409);
  status = 200;
  assert.equal((await fetchWriteup('component', 'conflict-retry-probe', 'retry')).status, 200);
  globalThis.fetch = async () => reply(200, envelope({ guide: { text: 'unbound', availability: 'available' } }, ''));
  assert.notEqual((await fetchWriteup('component', 'missing-revision-probe', 'retry')).status, 200);
});

test('IDs are encoded as one path segment', () => {
  assert.equal(apiPath('proofs', 'proof::dafny::mcp_authority'), '/api/v1/proofs/proof%3A%3Adafny%3A%3Amcp_authority');
  assert.equal(apiPath('components', 'a/b'), '/api/v1/components/a%2Fb');
});

test('blank query values are omitted, never sent empty', () => {
  assert.equal(withQuery('/api/v1/components', { q: '  ', family: '', limit: 25 }), '/api/v1/components?limit=25');
  assert.equal(withQuery('/api/v1/components', { q: 'owner ship' }), '/api/v1/components?q=owner+ship');
});

test('error statuses become distinct kinds', async () => {
  const cases = [
    [404, { schema_version: API_SCHEMA, snapshot_revision: 'r', error: { code: 'unknown_id', message: 'unknown resource ID' } }, 'not_found'],
    [400, { schema_version: API_SCHEMA, snapshot_revision: 'r', error: { code: 'invalid_parameters', message: 'x'.repeat(900) } }, 'request'],
    [409, { schema_version: API_SCHEMA, snapshot_revision: 'r', error: { code: 'stale_cursor', message: 'snapshot changed' } }, 'stale_cursor'],
    [500, { schema_version: API_SCHEMA, error: { code: 'internal_error', message: 'request could not be completed' } }, 'server'],
    [502, 'component API unreachable', 'network'],
    [200, { schema_version: 'plectis_component_http_v2', snapshot_revision: 'r', data: {} }, 'schema'],
    [200, '<html>', 'schema'],
  ];
  for (const [status, body, kind] of cases) {
    const error = await getEnvelope('/x', { fetchImpl: fetchFrom(() => reply(status, body)) }).catch((e) => e);
    assert.ok(error instanceof ApiError, `${status} should throw`);
    assert.equal(error.kind, kind, `${status} -> ${kind}`);
    assert.ok(error.message.length <= 240);
  }
  const offline = await getEnvelope('/x', { fetchImpl: async () => { throw new TypeError('fetch failed'); } }).catch((e) => e);
  assert.equal(offline.kind, 'network');
});

test('a slow earlier search cannot replace a later one', async () => {
  const run = latestOnly();
  let release;
  const slow = run(() => new Promise((resolve) => { release = resolve; }));
  const fast = run(async () => 'later results');
  release('earlier results');
  assert.equal(await fast, 'later results');
  await assert.rejects(slow, (e) => e.kind === 'aborted');
});

test('parts from different revisions are retried once, then refused', async () => {
  let calls = 0;
  const flapping = fetchFrom((url) => { calls += 1; return reply(200, envelope({ url }, url.endsWith('b') ? 'r2' : 'r1')); });
  const error = await loadTogether(['/a', '/b'], { fetchImpl: flapping }).catch((e) => e);
  assert.equal(error.kind, 'revision');
  assert.equal(calls, 4, 'one retry, then an explicit state rather than a loop');

  let second = 0;
  const settles = fetchFrom((url) => reply(200, envelope({ url }, url.endsWith('b') && second++ === 0 ? 'r2' : 'r1')));
  const together = await loadTogether(['/a', '/b'], { fetchImpl: settles });
  assert.equal(together.revision, 'r1');
  assert.deepEqual(together.parts.map((p) => p.url), ['/a', '/b']);
});

test('a page from a new revision is not appended', async () => {
  const seen = [];
  let revision = 'r1';
  const fetchImpl = fetchFrom((url) => {
    seen.push(url);
    const cursor = new URL(url, 'http://x').searchParams.get('cursor');
    return reply(200, envelope({ items: [cursor ? 'b' : 'a'], total: 2, limit: 1, next_cursor: cursor ? null : 'c1' }, revision));
  });
  const list = new Collection('/api/v1/components', { q: 'owner', family: 'formal_math_and_proof' }, { pageSize: 1, fetchImpl });
  await list.first();
  assert.deepEqual(list.items, ['a']);
  revision = 'r2';
  await assert.rejects(list.more(), (e) => e.kind === 'revision');
  assert.deepEqual(list.items, ['a']);
  const second = new URL(seen[1], 'http://x').searchParams;
  assert.equal(second.get('q'), 'owner');
  assert.equal(second.get('family'), 'formal_math_and_proof');
  assert.equal(second.get('limit'), '1');
  assert.equal(second.get('cursor'), 'c1');
});


test('old indexes and unavailable guides cannot become live-file text', async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(url);
    return reply(200, envelope({ guide: { ref: 'paper_modules/old.md' } }, 'old'));
  };
  const absent = await fetchWriteup('component', 'old-index', 'old');
  assert.equal(absent.status, 404);
  assert.equal(absent.text, '');
  assert.equal(absent.availability, 'unrecorded');
  assert.deepEqual(requests, ['/api/v1/components/old-index']);
  assert.equal(guideResult({ text: 'do not show', availability: 'unavailable' }).text, '');
  assert.equal(guideResult({ text: null, availability: 'available' }).status, 404);
});

test('leaving a view aborts its latest request even when the transport ignores abort', async () => {
  const run = latestOnly();
  let resolve, signal;
  const pending = run((s) => { signal = s; return new Promise((r) => { resolve = r; }); });
  run.abort();
  assert.equal(signal.aborted, true);
  resolve('late');
  await assert.rejects(pending, (error) => error.kind === 'aborted');
});


test('an aborted route cannot consume a transport that returns late', async () => {
  const controller = new AbortController();
  let finish;
  const pending = getEnvelope('/api/v1/overview', {
    signal: controller.signal,
    fetchImpl: () => new Promise((resolve) => { finish = resolve; }),
  });
  controller.abort();
  finish(reply(200, envelope({ components: [] })));
  await assert.rejects(pending, (error) => error.kind === 'aborted');
});

// ---- The Rattle words and data helpers -----------------------------------
import {
  allContracts, backWords, casesCaption, claimGlosses, contractHref, ensuresClause, exampleOf, indexRows, kindCount, leadLine, predicateSources, replayWords, safeBack, valueWords,
} from '../src/rattle.js';

test('a component lead states the real counts of each kind', () => {
  const summary = { contracts: 8, by_kind: { decisions: 2, predicates: 3, outcomes: 2, values: 1 } };
  assert.equal(leadLine(summary), '8 proved contracts are called in this component: 2 decisions, 3 compiled predicates, 2 outcome rules and 1 computed value.');
  assert.equal(leadLine({ contracts: 1, by_kind: { values: 1 } }), '1 proved contract is called in this component: 1 computed value.');
  assert.equal(kindCount('predicates', 1), '1 compiled predicate');
  assert.match(replayWords('metadata_or_build_witness_only'), /not rerun with either version of the Rattle functions; only its recorded details and build/);
  assert.match(replayWords('admitted_both_backends'), /compiled Rattle library, once with the Python version/);
});

test('the way back accepts only this explorer\'s own pages', () => {
  assert.equal(safeBack('/components/abc_1#c-x'), '/components/abc_1#c-x');
  assert.equal(safeBack('/contracts?q=held&kind=values#c-held'), '/contracts?q=held&kind=values#c-held');
  assert.equal(safeBack('/#o=comp%3Aabc_1'), '/#o=comp%3Aabc_1', 'the map, with the reader\'s choice');
  for (const [from, words] of [['/coverage?kind=values', 'the coverage page'], ['/guide#mistake', 'How it works'], ['/break?of=abc_1&change=3', 'Break it'], ['/contracts?q=held', 'your search for “held”'], ['/contracts?kind=values', 'the contracts you filtered'], ['/contracts', 'all contracts'], ['/catalogue', 'all components'], ['/#o=comp%3Aabc_1', 'the map']]) {
    assert.equal(safeBack(from), from);
    assert.equal(backWords(from), words);
  }
  for (const bad of ['//evil.example', '/coverage/x', '/#o=<x>', '/#javascript:x']) assert.equal(safeBack(bad), null, bad);
  for (const bad of ['//evil.example/x', 'https://evil.example/', 'javascript:alert(1)', '/proofs/x', '/components/../x', '/contracts\n', null, 7]) {
    assert.equal(safeBack(bad), null, String(bad));
  }
  assert.equal(contractHref('a_b', '/components/c#c-a_b'), '/contracts/a_b?from=%2Fcomponents%2Fc%23c-a_b');
});

test('recorded examples, postconditions and values read as the records hold them', () => {
  assert.deepEqual(exampleOf({ arguments: [0, 2], result: 2 }), { args: [0, 2], expected: 2 });
  assert.deepEqual(exampleOf([{ a: true }, false]), { args: { a: true }, expected: false });
  assert.equal(valueWords(true), 'true');
  assert.equal(valueWords(false), 'false');
  const text = 'fn f(a: u32) -> u32\n    ensures exact { result ≡ cond (a) {b} }\n    ensures bounds { a ≤ result }\n{\n}\n';
  assert.equal(ensuresClause(text, 'bounds'), 'a ≤ result');
  assert.equal(ensuresClause(text, 'exact'), 'result ≡ cond (a) {b}');
  assert.equal(ensuresClause(text, 'missing'), null);
});

test('every contract is listed once with its owner, shared hosts included', () => {
  const rows = indexRows({
    components: [{ organ_id: 'c1', title: 'One', classification: { family: 'f' }, rattle: { rule_names: ['x', 'y'], rule_kinds: ['decisions', 'values'] } },
      { organ_id: 'c2', title: 'Two', classification: { family: 'g' } }],
    rattle: { totals: { contracts: 3 } },
  }, 'r1');
  const all = allContracts(rows, { shared: [{ host_id: 'crown', label: 'Component harness', rules: [{ name: 'z', kind: 'protocol', symbol: 's', claim: 'c' }] }] });
  assert.deepEqual(all.map((c) => [c.name, c.kind, c.owner.type, c.owner.id]), [['x', 'decisions', 'component', 'c1'], ['y', 'values', 'component', 'c1'], ['z', 'protocol', 'shared', 'crown']]);
  assert.equal(rows.byId.get('c2').rattle, null, 'an index without Rattle records leaves the field empty');
});

test('the contracts list reads claims and Python functions from rule_index when the API has it', () => {
  const rows = indexRows({ components: [{ organ_id: 'c1', title: 'One', classification: { family: 'f' } }] }, 'r1');
  const all = allContracts(rows, {
    shared: [{ host_id: 'crown', label: 'Component harness' }],
    rule_index: [
      { name: 'recipe_round_up_token_groups', kind: 'values', owner_type: 'component', owner_id: 'c1', symbol: '_token_estimate', claim: 'Round the token estimate up to whole groups.', in_ordinary_replay: false },
      { name: 'z', kind: 'protocol', owner_type: 'shared', owner_id: 'crown', symbol: 's', claim: 'c', in_ordinary_replay: null },
    ],
  });
  assert.deepEqual(all.map((c) => [c.name, c.ownerTitle, c.family, c.in_ordinary_replay]), [['recipe_round_up_token_groups', 'One', 'f', false], ['z', 'Component harness', '', null]]);
  assert.ok(all[0].claim.includes('token estimate'));
});

test('a predicate input is tied to its Python field only when every recorded example agrees', () => {
  const rule = {
    kind: 'predicates', parameters: ['row'], input_order: ['v0', 'v1'],
    expression: "row.get('benchmark_score_claimed') is True or row.get('metric_claim_authorized') is True",
    cases: [{ arguments: [7, 0], result: true }, { arguments: [0, 7], result: true }, { arguments: [0, 0], result: false }, { arguments: [8, 12], result: false }],
    python_cases: [{ arguments: [{ benchmark_score_claimed: true }], result: true }, { arguments: [{ metric_claim_authorized: true }], result: true },
      { arguments: [{}], result: false }, { arguments: [{ benchmark_score_claimed: 1, metric_claim_authorized: 'true' }], result: false }],
  };
  assert.deepEqual(predicateSources(rule).map((s) => [s.input, s.field, s.mode]), [['v0', 'benchmark_score_claimed', 'category'], ['v1', 'metric_claim_authorized', 'category']]);
  // Examples stored once may come in any order.
  assert.ok(predicateSources({ ...rule, cases: [...rule.cases].reverse() }));
  // An example that contradicts the Python result breaks the match, so nothing is claimed.
  const contradicted = { ...rule, cases: [{ arguments: [7, 0], result: false }, ...rule.cases.slice(1)] };
  assert.equal(predicateSources(contradicted), null);
  // Python values outside the proof's inputs need no Rattle example.
  assert.ok(predicateSources({ ...rule, python_cases: [...rule.python_cases, { arguments: [[]], result: false }] }));
  const ranked = { kind: 'predicates', parameters: ['returncode'], input_order: ['v0'], expression: 'returncode == 0 or returncode == 1',
    cases: [{ arguments: [1], result: true }, { arguments: [0], result: false }, { arguments: [3], result: false }],
    python_cases: [{ arguments: [0], result: true }, { arguments: [-4], result: false }, { arguments: [2], result: false }] };
  assert.equal(predicateSources(ranked)[0].mode, 'rank');
});

test('house terms in a claim get a plain gloss, and example captions follow the records', () => {
  assert.equal(claimGlosses('The kernel adds the count, capped at the u32 maximum.').length, 2);
  assert.deepEqual(claimGlosses('Reject a replay row.'), []);
  assert.equal(casesCaption({ cases_note: 'Every combination of the seven inputs.' }), 'Every combination of the seven inputs.');
  assert.doesNotMatch(casesCaption({}), /fixture|seen to supply/);
});
