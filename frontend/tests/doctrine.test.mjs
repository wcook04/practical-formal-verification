// The doctrine joined to the components, its halo, and the words for every
// state it can be in, from a controlled overview.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../src/data.js';
import { DOCTRINE_KINDS, obligationWords, ruleKindWords, supportWords } from '../src/evidence.js';
import { label, relation } from '../src/views/readout.js';

const component = (id, family, extra = {}) => ({
  organ_id: id, title: `${id} title`, summary: '', claim_id: `claim::${id}`,
  classification: { family, evidence_class: 'semantic_validator', truth_accounting_bucket: 'x' },
  formal_subclaim_ids: [], proof_ids: [], receipt_refs: [], wires_to: [], doctrine_ref_ids: [], route_ids: [], ...extra,
});
const obligation = (id, computed, declared = 'pending_cover_evaluator') => ({ obligation_id: id, predicate: `${id} holds`, required: true, declared_status: declared, computed_status: computed });
const overview = () => ({
  components: [
    component('a', 'formal_math_and_proof', { doctrine_ref_ids: ['AX-1', 'P-1', 'P-2', 'concept.x', 'paper_modules/a.md'] }),
    component('b', 'formal_math_and_proof', { doctrine_ref_ids: ['P-2'] }),
    component('c', 'entry_and_reveal'),
  ],
  kernels: [], cores: [], coverage: { component_presence: {} },
  explorer: {
    doctrine: {
      schema_version: 'plectis_explorer_doctrine_v2',
      nodes: [
        { id: 'AX-1', kind: 'axiom', title: 'Derivation before assertion', plain: 'plain', source_ref: 'AXIOMS.md::AX-1', statement: '## AX-1 Derivation before assertion\n\nBody.', axiom: {
          formal_clause: 'phi', lineage: ['x'], anti_axiom: 'asserted_label_is_truth',
          routing: { basis: 'authored_routing_registry', witness_strength: 'strong', witness_component_ids: ['a', 'c', 'ghost'] },
          obligations: [obligation('AX-1.O1', 'resolved_strength_uncomputable'), obligation('AX-1.O2', 'layer_debt', 'layer_debt'), obligation('AX-1.O3', 'blocked_binding_unresolved')],
          support: { basis: 'index_time_computed', verdict: 'partial_capped_by_layer_debt', hand_stamped_witness_strength: 'strong', hand_stamped_strong_not_certifiable: true, strong_blocked_reasons: [] },
        } },
        { id: 'AX-5', kind: 'axiom', title: 'Fail-closed monotone lattice' },
        { id: 'P-1', kind: 'principle', title: 'Recompute, do not echo' },
        { id: 'P-2', kind: 'principle', title: 'Lower claim strength to checker strength' },
        { id: 'AP-1', kind: 'anti_principle', title: 'Fixture-label echo' },
        { id: 'X-1', kind: 'mystery', title: 'Not a rule' },
      ],
      edges: [
        { from_id: 'P-1', to_id: 'AX-1', kind: 'rests_on' }, { from_id: 'P-2', to_id: 'AX-1', kind: 'rests_on' }, { from_id: 'P-2', to_id: 'AX-5', kind: 'rests_on' },
        { from_id: 'AP-1', to_id: 'AX-1', kind: 'violates' }, { from_id: 'AP-1', to_id: 'AX-5', kind: 'violates' },
        { from_id: 'P-1', to_id: 'P-2', kind: 'rests_on' },
      ],
    },
  },
});
const comp = (m, id) => ({ type: 'component', key: `comp:${id}`, comp: m.byId.get(id) });
const rule = (m, id) => ({ type: 'rule', key: `rule:${id}`, rule: m.ruleById.get(id) });

test('the doctrine joins its rules to each other and to the components that cite them', () => {
  const m = build(overview(), 'rev');
  assert.deepEqual(m.rules.map((r) => r.id), ['P-1', 'P-2', 'AX-1', 'AX-5', 'AP-1'], 'principles, axioms, failure modes; an unknown kind is left out');
  const r = (id) => m.ruleById.get(id);
  assert.deepEqual(r('P-2').restsOn, ['AX-1', 'AX-5']);
  assert.deepEqual(r('P-1').restsOn, ['AX-1'], 'a principle rests on axioms only');
  assert.deepEqual(r('AX-1').principles, ['P-1', 'P-2']);
  assert.deepEqual(r('AX-1').failures, ['AP-1']);
  assert.deepEqual(r('AP-1').threatens, ['AX-1', 'AX-5']);
  // Exposure is derived: the components citing an axiom it would break, with the axioms it runs through.
  assert.deepEqual([...r('AP-1').exposed], [['a', ['AX-1']]]);
  assert.equal(r('AX-1').exposed.size, 0);
  assert.deepEqual(m.byId.get('a').ruleIds, ['AX-1', 'P-1', 'P-2'], 'concepts and paper modules are not rules');
  assert.deepEqual(r('P-2').citedBy, ['a', 'b']);
  assert.deepEqual(r('AX-1').witnesses, ['a', 'c'], 'a witness that is not a component is dropped');
  assert.equal(r('AX-1').statement, 'Body.', 'the card names the rule, so its heading is dropped');
  assert.equal(r('AX-1').support.verdict, 'partial_capped_by_layer_debt');
  assert.equal(r('AX-5').support, null, 'no verdict is recorded for it, so none is invented');
  assert.deepEqual([m.totals.rules, m.totals.axioms, m.totals.principles, m.totals.failures, m.totals.citations], [5, 2, 2, 1, 4]);
  const old = overview();
  delete old.explorer.doctrine;
  const bare = build(old, 'rev');
  assert.equal(bare.rules.length, 0);
});

test('every doctrine state has its own words, and none of them is worded as a pass', () => {
  const verdicts = ['bound_resolved_strength_uncomputable', 'partial_capped_by_layer_debt', 'blocked', 'blocked_conflict_detected', 'unknown'];
  const seen = new Set();
  for (const v of verdicts) {
    const [sentence, , short, known] = supportWords(v);
    assert.equal(known, true, v);
    assert.doesNotMatch(short, /\bpass(es|ed)?\b/i, v);
    assert.doesNotMatch(sentence, /\b(passes|passed|verified|proved)\b/i, v);
    seen.add(short);
  }
  assert.equal(seen.size, 4, 'each verdict reads differently, the two blocked ones alike');
  assert.equal(supportWords('certified_strong')[3], false);
  assert.match(supportWords('certified_strong')[0], /Unrecognised/);
  assert.equal(supportWords(null)[2], 'Not recorded');
  assert.deepEqual(['resolved_strength_uncomputable', 'layer_debt', 'blocked_binding_unresolved', 'pending'].map((s) => obligationWords(s)[1]), ['stated', 'debt', 'blocked', 'unknown']);
  assert.match(obligationWords('pending')[0], /Unrecognised/);
  assert.deepEqual(DOCTRINE_KINDS.map((k) => ruleKindWords(k)), ['Principle', 'Axiom', 'Failure mode']);
  assert.deepEqual(DOCTRINE_KINDS.map((k) => ruleKindWords(k, { glyph: true })), ['principle', 'axiom', 'failure']);
});

test('a pointed object is named, and said against the chosen one', () => {
  const m = build(overview(), 'rev');
  for (const o of [comp(m, 'a'), comp(m, 'b'), comp(m, 'c'), ...m.rules.map((r) => rule(m, r.id))]) {
    const l = label(m, o);
    assert.ok(l.name && l.what && l.fact, o.key);
  }
  assert.match(label(m, rule(m, 'P-2')).fact, /^2 of 3 programs cite it$/);
  assert.equal(label(m, null), null);
  assert.equal(relation(m, comp(m, 'b'), rule(m, 'P-1')), 'Its record does not cite P-1.');
  assert.equal(relation(m, rule(m, 'P-2'), comp(m, 'a')), 'The chosen program’s record cites P-2.');
  assert.match(relation(m, rule(m, 'AX-1'), comp(m, 'a')), /^The chosen program’s record cites AX-1\.$/);
  assert.match(relation(m, comp(m, 'a'), rule(m, 'AP-1')), /^Its record cites AX-1, which AP-1 would break\.$/);
  assert.match(relation(m, comp(m, 'b'), rule(m, 'AP-1')), /cites none of AX-1, AX-5\./);
  assert.equal(relation(m, rule(m, 'P-2'), rule(m, 'AX-5')), 'P-2 follows from AX-5.');
  assert.match(relation(m, comp(m, 'a'), comp(m, 'b')) || '', /^$|declared in the source code/);
  assert.equal(relation(m, comp(m, 'a'), comp(m, 'a')), null);
  // Two rules with no direct tie: the shared citers.
  const shared = m.rules.filter((r) => r.kind !== 'anti_principle');
  for (const a of shared) for (const b of shared) {
    if (a === b || a.restsOn.includes(b.id) || b.restsOn.includes(a.id)) continue;
    const n = a.citedBy.filter((id) => b.citedBy.includes(id)).length;
    assert.equal(relation(m, rule(m, a.id), rule(m, b.id)), n ? `${n} program${n === 1 ? ' cites' : 's cite'} ${a.id} and ${n === 1 ? 'cites' : 'cite'} ${b.id}.` : `No program cites ${a.id} and cites ${b.id}.`);
  }
});
