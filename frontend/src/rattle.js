// The Rattle proofs in words and data, shared by the component, contract,
// contracts and catalogue pages.
//
// Rattle is the second prover in the backend. Each contract states what one
// Python function in a component (or in the shared code every component uses)
// must return, and Rattle proves the contract's own code meets that statement
// for every value of its declared Boolean and unsigned 32-bit inputs, at
// Rattle's intermediate representation. Python supplies the observations.
// The API's records keep these facts apart; these helpers word them and
// never add them up into a score.

import { ApiError, apiPath, getEnvelope, loadTogether } from './api.js';

/** The four kinds, in the order the API lists a component's rules. */
export const KINDS = ['decisions', 'predicates', 'outcomes', 'values'];

// Plain words first, the exact term beside it once (on the contracts page
// and in each component's lead), then the term alone everywhere else.
const KIND = {
  decisions: {
    one: 'decision', many: 'decisions', title: 'Decisions',
    plain: 'which way the component goes at a branch: accept or reject, rerun or reuse',
  },
  predicates: {
    one: 'compiled predicate', many: 'compiled predicates', title: 'Compiled predicates',
    plain: 'a true-or-false test, compiled from the body of a Python function',
  },
  outcomes: {
    one: 'outcome rule', many: 'outcome rules', title: 'Outcome rules',
    plain: 'when the component\'s report passes, fails or reuses an earlier result',
  },
  values: {
    one: 'computed value', many: 'computed values', title: 'Computed values',
    plain: 'a number the component computes, with each property of the result stated as a postcondition',
  },
  // Kinds that occur only in the shared code every component uses.
  protocol: {
    one: 'effect protocol step', many: 'effect protocol steps', title: 'Effect protocol',
    plain: 'the next step of a receipt write, queue update, worker capture, JSON read or control-flow check',
  },
  priority: {
    one: 'replay priority', many: 'replay priorities', title: 'Replay priority',
    plain: 'the first failing check, in a fixed order, that decides a replay result',
  },
  projection: {
    one: 'input projection', many: 'input projections', title: 'Input projection',
    plain: 'how an observed Python field becomes the Boolean or unsigned 32-bit input a contract reads',
  },
  packing: {
    one: 'budget packing step', many: 'budget packing steps', title: 'Budget packing',
    plain: 'one step of the ordered budget packing loop',
  },
};
/** Every kind in reading order: the component kinds, then the shared-only kinds. */
export const ALL_KINDS = [...['decisions', 'predicates', 'outcomes', 'values'], 'protocol', 'priority', 'projection', 'packing'];

export const isKind = (kind) => Object.hasOwn(KIND, kind);
export const kindTitle = (kind) => KIND[kind]?.title || String(kind || 'Other');
/** The singular name, for one contract's own label: "Computed value". */
export const kindOne = (kind) => { const one = KIND[kind]?.one || String(kind || 'contract'); return one[0].toUpperCase() + one.slice(1); };
export const kindPlain = (kind) => KIND[kind]?.plain || '';
/** "1 decision", "3 compiled predicates". */
export function kindCount(kind, n) {
  const k = KIND[kind] || { one: String(kind), many: String(kind) };
  return `${Number(n).toLocaleString('en-GB')} ${n === 1 ? k.one : k.many}`;
}

export const PROOF_DOMAIN = 'Rattle proves each contract for every value of its declared Boolean and unsigned 32-bit inputs, at Rattle\'s intermediate representation (MIR). Python supplies those inputs when the component runs; the Python around the call is outside the proof.';

const TYPE_WORDS = { u32: 'unsigned 32-bit integer', bool: 'Boolean' };
/** A declared input type in words, with the exact type kept beside it. */
export const typeWords = (type) => TYPE_WORDS[type] || String(type);

/** Contracts of one component (or host) by kind, in the API's order. */
export function rulesByKind(rules) {
  const groups = new Map(KINDS.map((k) => [k, []]));
  for (const rule of rules || []) {
    if (!groups.has(rule.kind)) groups.set(rule.kind, []);
    groups.get(rule.kind).push(rule);
  }
  return [...groups].filter(([, list]) => list.length);
}

/** Pair rule_names with rule_kinds from an overview row. */
export function namedKinds(summary) {
  const names = summary?.rule_names || [];
  const kinds = summary?.rule_kinds || [];
  return names.map((name, i) => ({ name, kind: kinds[i] || '' }));
}

/** "8 proved contracts guard this component: 2 decisions, 3 compiled predicates, …" */
export function leadLine(summary, subject = 'this component') {
  const by = summary?.by_kind || {};
  const parts = KINDS.filter((k) => by[k]).map((k) => kindCount(k, by[k]));
  const total = summary?.contracts ?? parts.length;
  const head = `${Number(total).toLocaleString('en-GB')} proved ${total === 1 ? 'contract guards' : 'contracts guard'} ${subject}`;
  return parts.length ? `${head}: ${listWords(parts)}.` : `${head}.`;
}

export function listWords(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The replay line, as the records state it. */
export function replayWords(replay) {
  if (replay === 'admitted_both_backends') return 'Its public replay was admitted on both Rattle backends, native and portable Python.';
  if (replay === 'metadata_or_build_witness_only') return 'Its public replay runner was limited to metadata or build-witness checks on the Rattle backends; the replay itself was not admitted.';
  return 'No replay result is recorded for it.';
}

/**
 * One postcondition's own text from the contract's Rattle source:
 * `ensures <name> { ... }`, braces balanced. Null when it is not found.
 */
export function ensuresClause(text, name) {
  const source = String(text || '');
  const re = new RegExp(`ensures\\s+${String(name).replace(/[^a-z0-9_]/gi, '')}\\s*\\{`);
  const m = re.exec(source);
  if (!m) return null;
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') { depth -= 1; if (depth === 0) return source.slice(m.index + m[0].length, i).replace(/\s+/g, ' ').trim(); }
  }
  return null;
}

/**
 * A recorded example as {args, expected}. The records keep each example as
 * [arguments, expected]; an object with named fields is read the same way.
 */
export function exampleOf(entry) {
  if (Array.isArray(entry)) {
    if (entry.length >= 2) return { args: entry[0], expected: entry[entry.length - 1] };
    return { args: entry[0], expected: undefined };
  }
  if (entry && typeof entry === 'object') {
    const args = entry.arguments ?? entry.args ?? entry.inputs ?? entry.input ?? {};
    const expected = 'expected' in entry ? entry.expected : 'result' in entry ? entry.result : entry.output;
    return { args, expected };
  }
  return { args: {}, expected: entry };
}

/** A recorded value in words: true and false spelled out, null named. */
export function valueWords(value) {
  if (value === true) return 'true';
  if (value === false) return 'false';
  if (value === null) return 'null';
  if (value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * A page path to return to, or null. Only a page of this explorer qualifies:
 * a root-relative path to a component or the contracts list, never another
 * origin, a protocol-relative URL or a script.
 */
export function safeBack(value) {
  if (typeof value !== 'string' || value.length > 600) return null;
  if (!/^\/(components\/[a-z][a-z0-9_]*|contracts)(\?[^#\s]*)?(#[A-Za-z0-9_~.-]*)?$/.test(value)) return null;
  return value;
}

/** The anchor id of a contract's row on a component page or the list. */
export const rowId = (name) => `c-${String(name).replace(/[^A-Za-z0-9_.-]/g, '_')}`;
export const hostId = (id) => `host-${String(id).replace(/[^A-Za-z0-9_.-]/g, '_')}`;

/** The contract page path, carrying where the reader came from. */
export function contractHref(name, back = null) {
  const path = `/contracts/${encodeURIComponent(name)}`;
  return back ? `${path}?${new URLSearchParams({ from: back })}` : path;
}

export const RATTLE_MISSING = 'This snapshot of the index carries no Rattle records: it was built before the API reported them (API contract before 1.7.0). Rebuild the index from a current checkout to see the proved contracts here.';

/** GET /api/v1/rattle, or null when the API predates it. */
export async function loadRattle(options = {}) {
  try {
    return await getEnvelope(apiPath('rattle'), options);
  } catch (error) {
    if (error.kind === 'not_found') return null;
    throw error;
  }
}

// The overview's component rows, for pages that list every component's
// contracts. One request per snapshot; a later visit revalidates first.
let rowsCache = null;
export async function overviewRows(options = {}) {
  if (rowsCache) {
    const meta = await getEnvelope(apiPath(), options);
    if (meta.revision === rowsCache.revision) return rowsCache;
  }
  const envelope = await getEnvelope(`${apiPath('overview')}?view=map`, options);
  if (!Array.isArray(envelope.data?.components)) throw new ApiError('schema', 'The overview response has no component list.');
  rowsCache = indexRows(envelope.data, envelope.revision);
  return rowsCache;
}

/** Overview rows by id, with the overview's own `rattle` block. Exported for tests. */
export function indexRows(data, revision) {
  const byId = new Map();
  for (const row of data.components) {
    const c = row.claim?.card || {};
    byId.set(row.organ_id, {
      id: row.organ_id,
      title: row.title || c.title || row.organ_id,
      family: row.classification?.family || row.family || c.family || '',
      rattle: row.rattle || null,
    });
  }
  return { revision, byId, rattle: data.rattle || null, source: sourceOf(data.explorer?.source_revision) };
}

/** The recorded source revision, when it permits exact links to GitHub. */
export function sourceOf(source) {
  return source && source.status === 'recorded' && source.exact_source_links && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(source.repository || '')
    && /^[0-9a-f]{40}$/.test(source.commit || '') ? { repository: source.repository, commit: source.commit } : null;
}

/** Every contract with its owner, from the overview rows and the shared hosts. */
export function allContracts(rows, rattle) {
  const out = [];
  for (const row of rows.byId.values()) {
    for (const { name, kind } of namedKinds(row.rattle)) {
      out.push({ name, kind, owner: { type: 'component', id: row.id }, ownerTitle: row.title, family: row.family });
    }
  }
  for (const host of rattle?.shared || []) {
    const rules = host.rules || namedKinds(host).map((r) => ({ ...r }));
    for (const rule of rules) {
      out.push({ name: rule.name, kind: rule.kind || '', symbol: rule.symbol || '', claim: rule.claim || '', owner: { type: 'shared', id: host.host_id }, ownerTitle: host.label || host.host_id, family: '' });
    }
  }
  return out;
}

export { loadTogether };
