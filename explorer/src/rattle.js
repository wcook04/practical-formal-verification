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

/** Rattle and a contract, in two plain sentences, where a reader first meets them. */
export const RATTLE_INTRO = 'Rattle is a program prover: a program that checks a stated rule holds for every allowed input, where a unit test checks only the inputs it tries. A contract is one such rule, written in Rattle\'s own language, for one small Python function: it states the result the function must return, and Rattle proves its version of the function returns it.';

export const PROOF_DOMAIN = 'Rattle proves the rule for every possible value of the inputs (true or false, or whole numbers from 0 to 4,294,967,295). It proves this for the Rattle version of the function, compiled to Rattle\'s intermediate representation (MIR), the form the prover checks. Python works out those inputs and runs the function; that Python code is tested, and it is not proved.';

/** One line keying the notation the contracts use. */
export const NOTATION = '≡ means equals; cond c a b means “if c then a, otherwise b”; leb x y means x ≤ y, ltb x y means x < y and eqb x y means x = y; → means “implies”.';

// Terms the records' claim sentences use without saying what they mean. The
// claim stays as recorded; a gloss line under it explains the term.
const GLOSSES = [
  [/\bkernel\b/i, '“Kernel” here means the small function the contract proves.'],
  [/\bu32 maximum\b|\bu32\b/i, 'The u32 maximum is 4,294,967,295, the largest unsigned 32-bit whole number.'],
  [/\bsaturat/i, 'Saturating means stopping at the largest value instead of wrapping round to zero.'],
  [/\bMIR\b/, 'MIR is Rattle\'s intermediate representation, the form the prover checks.'],
];
/** Plain glosses for the house terms a claim uses, or an empty list. */
export function claimGlosses(claim) {
  const text = String(claim || '');
  return GLOSSES.filter(([re]) => re.test(text)).map(([, words]) => words);
}

// How Python turns an observed value into a predicate's numbered input,
// as projection.rt states it (project_json_value): the value's family and
// whether it is empty.
const CATEGORY = [[0, 'missing or null'], [1, 'false'], [2, 'the integer 0'], [3, 'the float 0.0'], [4, 'an empty string'], [5, 'an empty list'],
  [6, 'an empty dict'], [7, 'true'], [8, 'a non-zero integer'], [9, 'a non-zero float'], [10, 'a non-empty list'], [11, 'a non-empty dict'],
  [12, 'a string the expression does not name']];
export const CATEGORY_WORDS = CATEGORY;
const MISSING = Symbol('missing');
function categoryOf(v) {
  if (v === MISSING || v === null || v === undefined) return 0;
  if (typeof v === 'boolean') return v ? 7 : 1;
  if (typeof v === 'number') return Number.isInteger(v) ? (v ? 8 : 2) : (v ? 9 : 3);
  if (typeof v === 'string') return v ? 12 : 4;
  if (Array.isArray(v)) return v.length ? 10 : 5;
  if (typeof v === 'object') return Object.keys(v).length ? 11 : 6;
  return null;
}
const rankOf = (v) => (typeof v === 'number' && Number.isInteger(v) ? (v < 0 ? 0 : Math.min(v + 1, 4294967295)) : null);
const lengthOf = (v) => (typeof v === 'string' || Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : null);
const MODES = { category: categoryOf, rank: rankOf, length: lengthOf };

/**
 * For a compiled predicate, which Python value each numbered input stands
 * for: the parameters and the dictionary fields the expression reads, in the
 * order it first reads them, each with how it is turned into a number. The
 * answer is kept only when every recorded Rattle example is a recorded
 * Python example turned into numbers that way, with the same result, and no
 * Python example turns into a Rattle example with a different result
 * (examples that give the same inputs are stored once); otherwise null.
 */
export function predicateSources(rule) {
  const params = rule?.parameters || [];
  const order = Array.isArray(rule?.input_order) ? rule.input_order : [];
  const py = rule?.python_cases || [];
  const cases = (rule?.cases || []).filter((c) => Array.isArray(c?.arguments));
  if (!rule?.expression || !params.length || !order.length || !py.length || !cases.length) return null;
  const ops = [];
  const re = /\b([A-Za-z_]\w*)(?:\.get\(\s*['"]([^'"]+)['"]|\[\s*['"]([^'"]+)['"]\s*\])?/g;
  let m;
  while ((m = re.exec(rule.expression))) {
    if (!params.includes(m[1])) continue;
    const field = m[2] ?? m[3] ?? null;
    if (!ops.some((o) => o.param === m[1] && o.field === field)) ops.push({ param: m[1], field, via: m[2] != null ? 'get' : m[3] != null ? 'index' : null });
  }
  if (ops.length !== order.length) return null;
  const valueAt = (pyCase, op) => {
    // An example taken from a negative fixture carries its argument as Python
    // text; its value is the fixture's one field.
    const fx = pyCase.fixture;
    const held = fx && (fx.value_python === 'True' || fx.value_python === 'False') ? { [fx.field]: fx.value_python === 'True' } : undefined;
    const args = Object.fromEntries(params.map((p, i) => [p, fx ? held : (pyCase.arguments || [])[i]]));
    const base = Object.hasOwn(args, op.param) ? args[op.param] : MISSING;
    if (op.field == null) return base;
    return base && typeof base === 'object' && !Array.isArray(base) && Object.hasOwn(base, op.field) ? base[op.field] : MISSING;
  };
  const same = (mode, got, want) => got === want || (mode === 'category' && got === 12 && want >= 12);
  // Each input's mode: the first under which every Rattle example's value
  // for that input comes from some Python example with the same result.
  const modes = ops.map((op, i) => Object.keys(MODES).find((name) => cases.every((c) => py.some((pc) => {
    const got = MODES[name](valueAt(pc, op));
    return got != null && c.result === pc.result && same(name, got, c.arguments[i]);
  }))));
  if (modes.some((x) => !x)) return null;
  // Then every Rattle example must be one Python example turned into numbers,
  // and no Python example may turn into a Rattle example with another
  // result. Python values outside the proof's inputs have no Rattle example.
  const vectors = py.map((pc) => ({ vec: ops.map((op, i) => MODES[modes[i]](valueAt(pc, op))), result: pc.result }));
  const matches = (v, c) => v.vec.every((x, i) => x != null && same(modes[i], x, c.arguments[i]));
  // A non-empty string is category 12 or above (12 unless the expression
  // names it), so only an exact match can show a contradiction.
  const exactly = (v, c) => v.vec.every((x, i) => x != null && x === c.arguments[i] && !(modes[i] === 'category' && x === 12));
  if (!cases.every((c) => vectors.some((v) => v.result === c.result && matches(v, c)))) return null;
  if (vectors.some((v) => cases.some((c) => c.result !== v.result && exactly(v, c)))) return null;
  return ops.map((op, i) => ({ input: order[i], ...op, mode: modes[i] }));
}

/**
 * For a compiled predicate whose input mapping is known, the Rattle example
 * each Python example becomes: an index into rule.cases, or -1 when it gives
 * none (a value outside the proof's inputs). Null without a mapping. A pair
 * counts only when the numbers match exactly and the results agree.
 */
export function pythonToRattle(rule, sources = predicateSources(rule)) {
  if (!sources) return null;
  const params = rule.parameters || [];
  const cases = rule.cases || [];
  return (rule.python_cases || []).map((pc) => {
    const fx = pc.fixture;
    const held = fx && (fx.value_python === 'True' || fx.value_python === 'False') ? { [fx.field]: fx.value_python === 'True' } : undefined;
    const args = Object.fromEntries(params.map((p, i) => [p, fx ? held : (pc.arguments || [])[i]]));
    const vec = sources.map((s) => {
      const base = Object.hasOwn(args, s.param) ? args[s.param] : MISSING;
      const v = s.field == null ? base : base && typeof base === 'object' && !Array.isArray(base) && Object.hasOwn(base, s.field) ? base[s.field] : MISSING;
      return MODES[s.mode](v);
    });
    return cases.findIndex((c) => c.result === pc.result && Array.isArray(c.arguments)
      && vec.every((x, i) => x != null && (x === c.arguments[i] || (sources[i].mode === 'category' && x === 12 && c.arguments[i] >= 12))));
  });
}

/** What a numbered category stands for, or null. */
export const categoryWord = (n) => CATEGORY.find(([k]) => k === n)?.[1] ?? (Number.isInteger(n) && n > 12 ? 'a string the expression names' : null);

/** A recorded Python value written as Python: True, None, 'text', {'key': 1}. */
export function pyRepr(value) {
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'string') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (Array.isArray(value)) return `[${value.map(pyRepr).join(', ')}]`;
  if (typeof value === 'object') return `{${Object.entries(value).map(([k, v]) => `${pyRepr(k)}: ${pyRepr(v)}`).join(', ')}}`;
  return String(value);
}

/** How far the proof reaches, in three short lines: the one framed limit on a contract page. */
export const PROOF_REACH = [
  'Proved for every value of the inputs: true or false, or whole numbers from 0 to 4,294,967,295.',
  'The proof covers the Rattle version of the function, at Rattle\'s intermediate representation (MIR).',
  'The Python that works out the inputs and runs the function is tested and not proved, and the component is not proved end to end.',
];

/** The Python an input stands for, as code: row.get('field'), row['field'] or the parameter. */
export const sourceCode = (s) => (s.field == null ? s.param : s.via === 'index' ? `${s.param}['${s.field}']` : `${s.param}.get('${s.field}')`);
export const MODE_WORDS = { category: 'its kind of value, as a numbered category', rank: 'its integer rank: 0 for a negative number, otherwise the number plus one', length: 'its length' };

/** How a contract's examples came to be, in the records' own words when they give them. */
export function casesCaption(rule) {
  if (rule?.cases_note) return rule.cases_note;
  return 'Example inputs stored with the contract, each with the result the contract requires. The proof covers every input; the prover also checks that each example gives its result.';
}
export function pythonCasesCaption(rule) {
  if (rule?.python_cases_note) return rule.python_cases_note;
  return 'The same inputs as Python values, with what the original Python expression returned. These are checked against the compiled code; they are not part of the proof.';
}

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

/** "8 proved contracts check functions in this component: 2 decisions, 3 compiled predicates, …" */
export function leadLine(summary, subject = 'this component') {
  const by = summary?.by_kind || {};
  const parts = KINDS.filter((k) => by[k]).map((k) => kindCount(k, by[k]));
  const total = summary?.contracts ?? parts.length;
  const head = `${Number(total).toLocaleString('en-GB')} proved ${total === 1 ? 'contract checks a function' : 'contracts check functions'} in ${subject}`;
  return parts.length ? `${head}: ${listWords(parts)}.` : `${head}.`;
}

export function listWords(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The replay line, as the records state it. */
export function replayWords(replay) {
  if (replay === 'admitted_both_backends') return 'Its public replay was admitted on both Rattle backends, native and portable Python.';
  if (replay === 'metadata_or_build_witness_only') return 'Its replay was not rerun on the Rattle versions; only its metadata and build were checked.';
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
 * a root-relative path to a component, the contracts list or the catalogue, never another
 * origin, a protocol-relative URL or a script.
 */
export function safeBack(value) {
  if (typeof value !== 'string' || value.length > 600) return null;
  // The map, with the reader's choice: /#o=comp%3A<id> (or host:, kernel:).
  if (/^\/(\?[^#\s]*)?(#o=[A-Za-z0-9_~.%:-]+)?$/.test(value)) return value;
  if (!/^\/(components\/[a-z][a-z0-9_]*|contracts|catalogue)(\?[^#\s]*)?(#[A-Za-z0-9_~.-]*)?$/.test(value)) return null;
  return value;
}
/** The words a back pill uses for where the reader came from. */
export function backWords(from, fallback = 'where you were') {
  if (/^\/(\?|#|$)/.test(from)) return 'the map';
  if (from.startsWith('/catalogue')) return 'all components';
  if (from.startsWith('/contracts')) return 'all contracts';
  return fallback;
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

/**
 * Every contract with its owner. With the API's rule_index each row also
 * carries its claim and Python function, so the list can search them;
 * an older index lists names and kinds from the overview rows.
 */
export function allContracts(rows, rattle) {
  const out = [];
  if (Array.isArray(rattle?.rule_index) && rattle.rule_index.length) {
    const hosts = new Map((rattle.shared || []).map((s) => [s.host_id, s.label || s.host_id]));
    for (const r of rattle.rule_index) {
      const shared = r.owner_type === 'shared';
      const row = shared ? null : rows.byId.get(r.owner_id);
      out.push({ name: r.name, kind: r.kind || '', symbol: r.symbol || '', claim: r.claim || '', in_ordinary_replay: r.in_ordinary_replay ?? null,
        owner: { type: shared ? 'shared' : 'component', id: r.owner_id }, ownerTitle: shared ? hosts.get(r.owner_id) || r.owner_id : row?.title || r.owner_id, family: row?.family || '' });
    }
    return out;
  }
  for (const row of rows.byId.values()) {
    for (const { name, kind } of namedKinds(row.rattle)) {
      out.push({ name, kind, owner: { type: 'component', id: row.id }, ownerTitle: row.title, family: row.family });
    }
  }
  for (const host of rattle?.shared || []) {
    const rules = host.rules || namedKinds(host).map((r) => ({ ...r }));
    for (const rule of rules) {
      out.push({ name: rule.name, kind: rule.kind || '', symbol: rule.symbol || '', claim: rule.claim || '', in_ordinary_replay: rule.in_ordinary_replay ?? null, owner: { type: 'shared', id: host.host_id }, ownerTitle: host.label || host.host_id, family: '' });
    }
  }
  return out;
}

// Two state sentences from evidence.js give a speaking role to things that
// cannot speak; the pages this module serves show them reworded.
const REWORD = new Map([
  ['Nobody has recorded a check that the written rules say the right thing.', 'No review of the written specification against what the component is meant to do is recorded.'],
  ['So it cannot say the two still match.', 'Whether the two still match is unknown.'],
]);
export const reworded = (text) => (typeof text === 'string' && REWORD.has(text) ? REWORD.get(text) : text);

export { loadTogether };
