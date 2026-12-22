// Linked records as a drawing needs them: what each kind of link means from
// either end, what a record is called, and which side of the drawing a group
// of links stands on. Pure data in and out; views/graph.js draws it and
// tests/links.test.mjs covers it.

import { count, familyName, identifierWords, proofShortName } from './evidence.js';

// kind: [name in a list, heading at the end it leaves from, heading at the end it
// arrives at, words between two records, who or what wrote it, one plain sentence]
const KINDS = {
  calls_contract: ['Contracts', 'Contracts it calls', 'Components that call it', 'calls', 'proof', 'Small functions proved in Rattle for every input.'],
  uses_dafny_proof: ['Dafny computations', 'Its computation proved in Dafny', 'Component that uses it', 'uses', 'proof', ''],
  implemented_by_runner: ['Python files', 'Its Python file', 'Component written in this file', 'is written in', 'file', ''],
  asserts_claim: ['Claims', 'What it claims', 'Component that claims it', 'states', 'person', ''],
  has_retained_formal_proof: ['Dafny proofs', 'Its Dafny proof', 'What this proof is about', 'is proved by', 'proof', 'A saved Dafny proof. Its hashes were compared when this snapshot was made; the prover was not run again.'],
  has_formal_subclaim: ['Claims about one computation', 'Narrower claim, proved in Dafny', 'Part of this claim', 'has the narrower claim', 'proof', 'A claim about one small computation. It says nothing about the whole component.'],
  specified_by: ['Dafny specifications', 'Written rules', 'Claim these rules state', 'is stated by', 'proof', ''],
  establishes_model_contract: ['Rules a proof meets', 'Written rules it proves', 'Proof that meets these rules', 'proves', 'proof', ''],
  binds_generated_executable: ['Generated Python', 'Python generated from it', 'Proof this Python was generated from', 'was compiled into', 'proof', ''],
  relies_on_trusted_host: ['Trusted Python', 'Python it trusts without proof', 'Proofs that trust this file', 'trusts', 'file', ''],
  consumed_at_runtime_hook: ['Where proved code is called', 'Called at run time by', 'Proved code it calls', 'is called by', 'file', ''],
  challenged_by_test: ['Tests', 'Tests that try to break it', 'What this test tries to break', 'is tested by', 'file', ''],
  explained_by_primary_guide: ['Write-ups', 'Its write-up', 'What it explains', 'is explained in', 'person', ''],
  validated_by: ['Commands', 'Command that checks it', 'What this command checks', 'is checked by', 'file', ''],
  has_replay_configuration: ['Reruns set up', 'How a rerun is set up', 'Claim it would check again', 'can be rerun with', 'file', 'The program, inputs and output of a rerun, written down. It does not say that one was run.'],
  invokes_named_runner: ['Programs a rerun starts', 'Program it starts', 'Reruns that start it', 'starts', 'file', ''],
  uses_execution_input: ['Inputs of a rerun', 'Inputs it reads', 'Reruns that read it', 'reads', 'file', ''],
  configured_by: ['Settings of a rerun', 'Files that set it up', 'Reruns it sets up', 'is set up in', 'file', ''],
  emits_receipt: ['Saved results', 'Results it saved', 'Component that saved it', 'saved', 'file', ''],
  proven_by: ['Acceptance results', 'Saved result it cites as acceptance', 'Claim that cites it as acceptance', 'cites', 'file', 'A result saved by an earlier run. It is not a proof.'],
  has_historical_receipt: ['Older saved results', 'Older saved results', 'Claim it was saved for', 'has the older result', 'file', ''],
  grounded_in_doctrine: ['Design rules cited', 'Design rules it cites', 'Components that cite it', 'cites', 'person', 'A person listed the rule in the component’s record. Nothing checks that the component follows it.'],
  noted_in: ['Notes', 'Notes about it', 'What the note is about', 'is described in', 'person', ''],
  rests_on: ['Axioms behind a principle', 'Axioms it is based on', 'Principles based on it', 'is based on', 'person', ''],
  violates: ['Axioms a failure breaks', 'Axiom it breaks', 'Failures that break it', 'breaks', 'person', ''],
  wires_to: ['Declared connections', 'Says it works with', 'Components that say they work with it', 'says it works with', 'person', 'Declared in the source code. It does not show that one component calls the other.'],
  routes_to: ['Task types', 'Components listed for this task', 'Task types that list it', 'lists', 'person', 'A task type that includes the component. It says nothing about the order anything runs in.'],
  member_of_family: ['Families', 'Its family', 'Components in this family', 'belongs to', 'person', ''],
};
const ORDER = Object.keys(KINDS);
const fallback = (kind) => { const w = identifierWords(kind); return [w, w, `${w}, from`, w.toLowerCase(), 'file', '']; };
export function linkWords(kind) {
  const [name, out, into, between, by, plain] = KINDS[kind] || fallback(kind);
  return { name, out, into, between, by, plain };
}
export const linkKinds = (kinds) => [...kinds].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
const rank = (kind) => { const i = ORDER.indexOf(kind); return i < 0 ? ORDER.length : i; };

const TYPES = {
  organ: 'component', doctrine_ref: 'design rule', receipt: 'saved result', artifact: 'file', source_file: 'Python file', subclaim: 'claim about one computation', claim: 'claim',
  contract: 'contract', proof: 'Dafny proof', specification: 'Dafny specification', route: 'task type', family: 'family', guide: 'write-up', replay: 'rerun setup', validator_command: 'command',
};
const RULES = { axiom: 'axiom', principle: 'principle', anti_principle: 'failure to avoid', concept: 'concept', mechanism: 'mechanism', paper_module: 'write-up' };
export const typeWords = (type, refKind = null) => RULES[refKind] || TYPES[type] || identifierWords(type).toLowerCase();

const tail = (id) => String(id).split('::').pop();
const CAPITALS = { mcp: 'MCP', ai: 'AI', json: 'JSON', dag: 'DAG', lean: 'Lean', python: 'Python', api: 'API', cli: 'CLI', erdos: 'Erdős' };
const spoken = (words) => { const t = String(words).split(/[ _-]+/).filter(Boolean).map((w) => CAPITALS[w.toLowerCase()] ?? w.toLowerCase()).join(' '); return t.charAt(0).toUpperCase() + t.slice(1); };
/**
 * What a record is called on the page, the exact text under it, and whether
 * the name is code. A record without a title of its own goes by its ID.
 */
export function recordName(type, id, model, refKind = null) {
  // paper_modules/<id>.md, concept.<words>, mechanism.<id>.<words>: the component's title, or the last words.
  const titled = (text) => { const last = text.replace(/\.md$/, '').split(/[./]/).pop(), c = model?.byId?.get(last); return c ? `The write-up of ${c.title}` : last === text && /[A-Z]/.test(text) ? text : spoken(last); };
  const at = String(id), component = model?.byId?.get(type === 'organ' ? at : tail(at));
  if (type === 'organ' && component) return { name: component.title, exact: at, code: false };
  if (type === 'doctrine_ref') { const r = model?.ruleById?.get(at) || model?.doctrine?.get(at); return r?.title ? { name: r.title, exact: at, code: false } : { name: titled(at), exact: at, code: false }; }
  if (type === 'family') return { name: familyName(at), exact: at, code: false };
  if (type === 'proof') { const k = model?.kernelById?.get(at); return { name: k ? proofShortName(k) : identifierWords(tail(at)), exact: at, code: false }; }
  if (type === 'route') return { name: spoken(at), exact: at, code: false };
  if (['claim', 'replay', 'subclaim', 'specification'].includes(type)) { const of = component ? component.title : spoken(tail(at)); return { name: type === 'claim' ? `The claim of ${of}` : type === 'replay' ? `The rerun of ${of}` : of, exact: at, code: false }; }
  if (type === 'guide') return { name: titled(at), exact: at, code: false };
  if (type === 'validator_command') return { name: at, exact: '', code: true };
  const [path, inside] = at.split(/#|::/), parts = path.split('/'), file = parts.pop() || parts.pop();
  return { name: inside ? `${file} ${inside}` : file, exact: at, code: true };
}

const key = (type, id) => `${type}|${id}`;
/** The kinds of link that come from a component's own record and are not in the server's graph. */
export const OWN_KINDS = ['calls_contract', 'uses_dafny_proof'];
const RULE_KINDS = ['axiom', 'principle', 'anti_principle'];
/** What a component calls that is proved, from its own record: its contracts, each by its question, and its Dafny proof with the tests of it. */
export function provedLinks(id, detail) {
  const link = (kind, to_type, to, more) => ({ kind, from_type: 'organ', from: id, to_type, to, ...more });
  const tests = (detail?.subclaims || []).flatMap((s) => (s.component_bindings || []).filter((b) => b.organ_id === id).flatMap((b) => b.test_refs || []));
  return [...(detail?.rattle?.rules || []).map((r) => link('calls_contract', 'contract', r.name, { name: r.question || r.claim || r.name, contract: r.kind })),
    ...(detail?.proofs || []).map((p) => link('uses_dafny_proof', 'proof', p.proof?.proof_id || p.proof?.id || p.proof_id, { name: p.question || '', tests: [...new Set(tests)] }))];
}

/**
 * The links of one answer: `groups` are those at the starting record, one
 * group per kind and direction, in reading order; `further` are the rest,
 * by kind. Every link is in exactly one group.
 */
export function linkGroups(graph) {
  const root = key(graph.root.type, graph.root.id), near = new Map(), far = new Map();
  for (const e of graph.edges || []) {
    const from = key(e.from_type, e.from), to = key(e.to_type, e.to), out = from === root;
    if (out || to === root) {
      // A component's record lists its write-up and concepts beside the design rules it cites; they are not rules.
      const kind = e.kind === 'grounded_in_doctrine' && out && e.ref_kind && !RULE_KINDS.includes(e.ref_kind) ? 'noted_in' : e.kind;
      const id = `${kind}|${out ? 'out' : 'in'}`;
      if (!near.has(id)) near.set(id, { kind, out, title: linkWords(kind)[out ? 'out' : 'into'], links: [] });
      near.get(id).links.push({ type: out ? e.to_type : e.from_type, id: out ? e.to : e.from, refKind: e.ref_kind || null, role: e.role || null, ...(e.name ? { name: e.name } : {}), ...(e.contract ? { contract: e.contract } : {}), ...(e.tests?.length ? { tests: e.tests } : {}) });
    } else {
      if (!far.has(e.kind)) far.set(e.kind, { kind: e.kind, title: linkWords(e.kind).name, links: [] });
      far.get(e.kind).links.push(e);
    }
  }
  const sorted = (m) => [...m.values()].sort((a, b) => rank(a.kind) - rank(b.kind) || a.kind.localeCompare(b.kind) || Number(b.out) - Number(a.out));
  return { groups: sorted(near), further: sorted(far) };
}

/**
 * The links of one kind, gathered under the record they leave from when a
 * few records hold them all; otherwise null, and each link names both ends.
 */
export function bySource(links) {
  const from = new Map();
  for (const e of links) { const k = key(e.from_type, e.from); if (!from.has(k)) from.set(k, []); from.get(k).push(e); }
  return from.size * 2 <= links.length ? [...from.values()] : null;
}

/** Two sides of about the same height, each in reading order. `tall` gives a group's height. */
export function twoSides(groups, tall = (g) => 2 + g.links.length) {
  const left = [], right = [];
  let a = 0, b = 0;
  for (const g of [...groups].sort((x, y) => tall(y) - tall(x))) { if (a <= b) { left.push(g); a += tall(g); } else { right.push(g); b += tall(g); } }
  const order = (list) => groups.filter((g) => list.includes(g));
  // The side that holds the first group in reading order is read first.
  return left.includes(groups[0]) || !right.length ? [order(left), order(right)] : [order(right), order(left)];
}

/** One component's links by who wrote them, from the overview: what a list of all of them draws. */
export function componentLinks(c, model) {
  const wires = (c.wires || []).length + model.components.filter((o) => (o.wires || []).includes(c.id)).length;
  const cited = (c.ruleIds || []).length;
  const parts = [['contracts', c.rattle?.contracts || 0, 'contract', 'contracts'], ['proofs', c.kernelId ? 1 : 0, 'Dafny proof', 'Dafny proofs'], ['rules', cited, 'design rule', 'design rules'], ['notes', c.doctrineIds.length - cited, 'note about it', 'notes about it'], ['connections', wires, 'declared connection', 'declared connections'], ['tasks', c.routeIds.length, 'task type', 'task types'],
    ['results', c.linkedResults, 'saved result', 'saved results'], ['own', 3, 'link to its claim, file and family', 'links to its claim, file and family']];
  return { total: parts.reduce((n, p) => n + p[1], 0), parts: parts.filter((p) => p[1]).map(([id, n, one, many]) => ({ id, n, words: count(n, one, many) })) };
}

/** A way back to another linked-records page, without the way back it carried itself. */
export function backToLinks(value) {
  return typeof value === 'string' && value.length < 700 && /^\/graph\?[^#\s]*$/.test(value) ? value : null;
}
