// What the three list pages share and a test can check without a browser:
// one order for families and their members, the search, the sorts, and the
// checks that tell one component from another. No DOM here.

import { FAMILY_ORDER } from './evidence.js';

/** The words of a search, each once, in lower case. */
export const searchWords = (q) => [...new Set(String(q || '').toLowerCase().split(/\s+/).filter(Boolean))];

/** Whether every word stands somewhere in the text. No words match everything. */
export function matches(text, words) {
  if (!words.length) return true;
  const low = String(text || '').toLowerCase();
  return words.every((w) => low.includes(w));
}

/** The text cut where a word of the search stands: [{ text, hit }], in order. */
export function pieces(text, words) {
  const s = String(text ?? ''), low = s.toLowerCase();
  // Lower case can change a string's length in a few scripts; then nothing is marked.
  if (!words.length || low.length !== s.length) return [{ text: s, hit: false }];
  const on = new Uint8Array(s.length);
  for (const w of words) for (let at = low.indexOf(w); at >= 0; at = low.indexOf(w, at + 1)) on.fill(1, at, at + w.length);
  const out = [];
  for (let i = 0; i < s.length;) {
    let j = i;
    while (j < s.length && on[j] === on[i]) j += 1;
    out.push({ text: s.slice(i, j), hit: on[i] === 1 });
    i = j;
  }
  return out.length ? out : [{ text: '', hit: false }];
}

const rank = (family) => { const i = FAMILY_ORDER.indexOf(family); return i < 0 ? FAMILY_ORDER.length : i; };
export const byFamily = (a, b) => rank(a) - rank(b) || String(a).localeCompare(String(b));

/**
 * The owners of contracts in the order every page lists them: families as the
 * map goes round, the component with most contracts first in each, then the
 * shared parts. Each owner: { id, title, family, shared, contracts: [...] },
 * its contracts by kind.
 */
export function ownersInOrder(contracts, kinds) {
  const by = new Map();
  for (const c of contracts) {
    const key = `${c.owner.type}:${c.owner.id}`;
    if (!by.has(key)) by.set(key, { id: c.owner.id, title: c.ownerTitle, family: c.owner.type === 'shared' ? 'shared' : c.family, shared: c.owner.type === 'shared', contracts: [] });
    by.get(key).contracts.push(c);
  }
  const at = (k) => { const i = kinds.indexOf(k); return i < 0 ? kinds.length : i; };
  const owners = [...by.values()];
  for (const o of owners) o.contracts = o.contracts.map((c, i) => [c, i]).sort((a, b) => at(a[0].kind) - at(b[0].kind) || a[1] - b[1]).map(([c]) => c);
  return owners.sort((a, b) => Number(a.shared) - Number(b.shared) || (a.shared ? 0 : byFamily(a.family, b.family))
    || b.contracts.length - a.contracts.length || a.title.localeCompare(b.title, 'en-GB'));
}

/** The contracts a state selects, in the order given. */
export function selectContracts(all, state) {
  const words = searchWords(state.q);
  return all.filter((c) => (!state.rule || c.shape === state.rule)
    && (!state.kind || c.kind === state.kind)
    && (!state.family || (state.family === 'shared' ? c.owner.type === 'shared' : c.family === state.family))
    && (!state.owner || c.owner.id === state.owner)
    && (!words.length || matches([c.name, c.symbol, c.claim, c.ownerTitle, c.owner.id].join('\n'), words)));
}

/* ---- Components ------------------------------------------------------------ */

// The checks that some components have and others do not. Those that every
// component has are said once, in words, and filter nothing.
export const CHECK_FILTERS = [
  { id: 'dafny', label: 'With a computation proved in Dafny', test: (c) => c.checks.proof === true },
  { id: 'lean', label: 'With a saved Lean run', test: (c) => c.checks.lean === true },
  { id: 'not-both', label: 'Not rerun with both Rattle versions', test: (c) => c.checks.backends === false },
];

const contractsOf = (c) => c.rattle?.contracts || 0;
/** The part of a component's Python functions that call a proved contract, 0 to 1. */
export const shareOf = (c) => (c.rattle?.functionBodies ? (c.rattle.withContract || 0) / c.rattle.functionBodies : 0);
const byTitle = (a, b) => a.title.localeCompare(b.title, 'en-GB');

export const COMPONENT_SORTS = [
  { id: '', label: 'family', compare: (a, b) => byFamily(a.family, b.family) || contractsOf(b) - contractsOf(a) || byTitle(a, b) },
  { id: 'lines', label: 'length, longest first', compare: (a, b) => (b.lines || 0) - (a.lines || 0) || byTitle(a, b) },
  { id: 'contracts', label: 'number of contracts', compare: (a, b) => contractsOf(b) - contractsOf(a) || byTitle(a, b) },
  { id: 'share', label: 'share of functions that call one', compare: (a, b) => shareOf(b) - shareOf(a) || byTitle(a, b) },
  { id: 'name', label: 'name, A to Z', compare: byTitle },
];

/** The components a state selects, sorted as it asks. */
export function selectComponents(all, state) {
  const words = searchWords(state.q);
  const check = CHECK_FILTERS.find((f) => f.id === state.check);
  const sort = COMPONENT_SORTS.find((s) => s.id === (state.sort || '')) || COMPONENT_SORTS[0];
  return all.filter((c) => (!state.family || c.family === state.family)
    && (!state.evidence_class || c.evidenceClass === state.evidence_class)
    && (!check || check.test(c))
    && (!words.length || matches([c.title, c.id, c.summary, c.plain].join('\n'), words)))
    .sort(sort.compare);
}

/** A paragraph's sentences. */
export const sentences = (text) => String(text || '').trim().split(/(?<=[.?!])\s+(?=["“‘]?[A-Z])/).filter(Boolean);

/**
 * The sentence of a component's description that says what it does. The first
 * says why the job matters and the next what the component is given; the one
 * wanted follows those.
 */
export function workOf(text) {
  const rest = sentences(text).slice(1);
  return rest.find((s) => !/\b(?:is|are) given\b|\bcomes with\b|^(?:Its|The) input is\b|^(?:This|The|Each) \w+ (?:\w+ )?(?:reads|takes|loads|uses)\b|^It (?:reads|takes|loads)\b/.test(s)) || rest[0] || sentences(text)[0] || '';
}

/**
 * The one sentence a list row shows: what the component does, or while
 * searching the first sentence with a searched word in it, so the row shows
 * why it is there. Words found in the title need no other proof.
 */
export function sentenceFor(text, words, title = '') {
  const all = sentences(text), work = workOf(text);
  const missing = words.filter((w) => !matches(title, [w]));
  if (!missing.length || matches(work, missing)) return work;
  return all.find((s) => matches(s, missing)) || all.find((s) => missing.some((w) => matches(s, [w]))) || work;
}

/**
 * What a component's row shows for a search: its sentence, a sentence of the
 * longer summary where only that has the word, and whether the word stands
 * only in the component's ID, which the row then shows.
 */
export function rowText(c, words) {
  const seen = (text) => words.some((w) => matches(`${c.title}\n${text}`, [w]));
  const said = sentenceFor(c.plain || c.summary, words, c.title);
  if (!words.length || seen(said)) return { said, id: false };
  const other = sentences(c.summary).find((s) => seen(s));
  return other ? { said: other, id: false } : { said, id: true };
}

/**
 * The yes-or-no checks sorted by what they tell a reader: `same` hold for
 * every component, `unknown` for none that is known, and `differ` hold for
 * some, with checks that hold for exactly the same components kept together.
 */
export function sortChecks(components, tracks) {
  const out = { same: [], unknown: [], differ: [] };
  const groups = new Map();
  for (const t of tracks) {
    if (components.some((c) => c.checks[t.id] === null || c.checks[t.id] === undefined)) { out.unknown.push(t); continue; }
    const having = components.filter((c) => c.checks[t.id]);
    if (having.length === components.length) { out.same.push(t); continue; }
    const key = having.map((c) => c.id).join('\n');
    if (!groups.has(key)) { groups.set(key, { tracks: [], components: having }); out.differ.push(groups.get(key)); }
    groups.get(key).tracks.push(t);
  }
  return out;
}
