// What the three list pages share and a test can check without a browser:
// one order for families and their members, the search, the sorts, and the
// checks that tell one component from another. No DOM here.

import { FAMILY_ORDER } from './evidence.js';
import { typed } from './rule-line.js';

/** The words of a search, each once, in lower case. */
export const searchWords = (q) => [...new Set(String(q || '').toLowerCase().split(/\s+/).filter(Boolean))];

/** Lower case, with both apostrophes read as one. */
const plainly = (text) => String(text ?? '').toLowerCase().replaceAll('’', "'");

/** Whether every word stands somewhere in the text. No words match everything. */
export function matches(text, words) {
  if (!words.length) return true;
  const low = plainly(text);
  return words.every((w) => low.includes(plainly(w)));
}

/** The text cut where a word of the search stands: [{ text, hit }], in order. */
export function pieces(text, words) {
  const s = String(text ?? ''), low = plainly(s);
  // Lower case can change a string's length in a few scripts; then nothing is marked.
  if (!words.length || low.length !== s.length) return [{ text: s, hit: false }];
  const on = new Uint8Array(s.length);
  for (const w of words.map(plainly)) for (let at = low.indexOf(w); at >= 0; at = low.indexOf(w, at + 1)) on.fill(1, at, at + w.length);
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

/** What a contract is asked, in one plain question; without one, the recorded sentence, or its name. */
export const asks = (c) => c.question || c.claim || c.name;

/** A sentence from a little before a word in it, so that the word shows on one line. */
export function around(text, word, before = 36) {
  const at = plainly(text).indexOf(plainly(word));
  if (at <= before) return text;
  const from = text.indexOf(' ', at - before) + 1;
  return from && from <= at ? `… ${text.slice(from)}` : `… ${text.slice(at)}`;
}

/**
 * While searching: the piece of a further rule or of the recorded sentence with the word, where
 * nothing else that the row shows has it. Null when the row needs no more.
 */
export function whyFound(c, words) {
  const shown = [asks(c), c.name, c.symbol, c.ownerTitle, c.rules?.[0]].join('\n');
  for (const text of [...(c.rules || []).slice(1), c.claim]) {
    const missing = words.find((w) => !matches(shown, [w]) && matches(text, [w]));
    if (missing) return around(text, missing);
  }
  return null;
}

/** The contracts a state selects, in the order given. */
export function selectContracts(all, state) {
  const words = searchWords(typed(state.q));
  return all.filter((c) => (!state.rule || c.shape === state.rule)
    && (!state.kind || c.kind === state.kind)
    && (!state.family || (state.family === 'shared' ? c.owner.type === 'shared' : c.family === state.family))
    && (!state.owner || c.owner.id === state.owner)
    && (!words.length || matches([c.question, c.name, ...(c.rules || []), c.symbol, c.claim, c.ownerTitle, c.owner.id].join('\n'), words)));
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
    && (!words.length || matches([c.title, c.id, c.does, c.summary, c.plain, ...(c.rattle?.rules || []).map((x) => x.name)].join('\n'), words)))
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
 * What a component's row shows: the one sentence of what it does and, for a
 * search, where the word stands when that sentence and the title do not have
 * it: a piece of a longer sentence, the name of one of its contracts, or its ID. A record without
 * the one sentence shows a sentence of its summary.
 */
export function rowText(c, words) {
  const one = c.does && c.does !== c.summary ? c.does : '';
  if (one) {
    const missing = words.find((w) => !matches(`${c.title}\n${one}`, [w]));
    if (!missing) return { said: one, found: null, id: false };
    const other = sentences(`${c.plain || ''} ${c.summary || ''}`).find((x) => matches(x, [missing]));
    const rule = other ? null : (c.rattle?.rules || []).find((x) => matches(x.name, [missing]));
    return { said: one, found: other ? around(other, missing) : null, id: !other && !rule, ...(rule ? { rule: rule.name } : {}) };
  }
  const seen = (text) => words.some((w) => matches(`${c.title}\n${text}`, [w]));
  const said = sentenceFor(c.plain || c.summary, words, c.title);
  if (!words.length || seen(said)) return { said, found: null, id: false };
  const other = sentences(c.summary).find((x) => seen(x));
  if (other) return { said: other, found: null, id: false };
  const rule = (c.rattle?.rules || []).find((x) => words.some((w) => matches(x.name, [w])));
  return { said, found: null, id: !rule, ...(rule ? { rule: rule.name } : {}) };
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
