// The map's search, as plain data: every component, contract, family, Dafny
// computation, piece of shared code and principle in one list, matched word
// by word. A word matches anywhere in a field; every word typed must match
// somewhere in the same entry. Adapted from the Frontier Essay Reader's
// search palette (web/src/SearchPalette.tsx, buildSearchIndex, findMatches).

import { classDescription, contractWords, count, proofShortName, ruleKindWords } from '../../evidence.js';
import { capital, contractTitle, coreName, familyName } from '../readout.js';

export const fold = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '');
const wordsOf = (text) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export const GROUPS = [
  { type: 'family', title: 'Families', show: 3 },
  { type: 'component', title: 'Programs', show: 5 },
  { type: 'contract', title: 'Contracts', show: 7 },
  { type: 'dafny', title: 'Computations proved in Dafny', show: 3 },
  { type: 'host', title: 'Shared code', show: 2 },
  { type: 'rule', title: 'Design rules', show: 3 },
];

const field = (text, weight) => { const folded = fold(text); return { folded, starts: new Set(wordsOf(text)), list: wordsOf(text), weight }; };

/**
 * Entries: { key, type, kind, title, sub, fields }. `rules` is the Rattle
 * overview's rule_index (name, question, claim, symbol, owner, kind) once it has
 * loaded; before that the contracts are found by name only.
 */
export function buildIndex(model, rules = null) {
  const out = [];
  const add = (key, type, title, sub, fields, extra = {}) => out.push({ key, type, title, sub, fields: fields.map(([t, w]) => field(t, w)), ...extra });
  const families = [...new Set(model.components.map((c) => c.family))];
  for (const f of families) {
    const n = model.components.filter((c) => c.family === f).length;
    add(`family:${f}`, 'family', familyName(f), count(n, 'program'), [[familyName(f), 8], [classDescription('family', f), 1]]);
  }
  for (const c of model.components) {
    add(`comp:${c.id}`, 'component', c.title, c.does, [[c.title, 8], [c.id, 6], [c.does, 4], [c.summary, 3], [c.plain, 1]], { comp: c });
  }
  const contract = (r, ownerTitle, componentId) => add(`contract:${r.name}`, 'contract', contractTitle(r.name, componentId), r.question || r.claim || `Called in ${ownerTitle}`,
    [[contractWords(r.name, componentId), 7], [r.name, 6], [r.symbol, 5], [r.question, 5], [r.claim, 3], [ownerTitle, 2]], { kind: r.kind, name: r.name, owner: ownerTitle });
  if (rules?.length) {
    const hosts = new Map((model.rattle?.shared || []).map((x) => [x.id, x.label]));
    for (const r of rules) {
      const shared = r.owner_type === 'shared';
      contract(r, shared ? hosts.get(r.owner_id) || r.owner_id : model.byId.get(r.owner_id)?.title || r.owner_id, shared ? '' : r.owner_id);
    }
  } else {
    for (const c of model.components) for (const r of c.rattle?.rules || []) contract(r, c.title, c.id);
    for (const x of model.rattle?.shared || []) for (const name of x.ruleNames) contract({ name, kind: 'shared' }, x.label, '');
  }
  for (const k of model.kernels) {
    const comp = k.componentId ? model.byId.get(k.componentId) : null;
    add(`kernel:${k.id}`, 'dafny', proofShortName(k), comp ? `Called in ${comp.title}` : 'Called by no program', [[proofShortName(k), 8], [k.module, 5], [k.statement, 3], [comp?.title, 2], ['Dafny', 2]]);
  }
  for (const c of model.cores) add(`core:${c.id}`, 'dafny', coreName(c.id), 'Used by the system that runs the programs', [[coreName(c.id), 8], [c.module, 5], [c.statement, 3], ['Dafny', 2]]);
  for (const x of model.rattle?.shared || []) add(`host:${x.id}`, 'host', x.label, count(x.contracts, 'contract'), [[x.label, 8], [x.id, 5], ['shared code', 3]]);
  for (const r of model.rules) add(`rule:${r.id}`, 'rule', r.title, `${ruleKindWords(r.kind)} ${r.id}`, [[r.title, 6], [r.id, 9], [ruleKindWords(r.kind, { plural: true }), 3], [r.reader?.plain || r.plain, 1]], { kind: r.kind });
  return out;
}

function scoreOf(entry, words, phrase) {
  let total = 0;
  for (const w of words) {
    let best = 0;
    for (const f of entry.fields) {
      if (!f.folded.includes(w)) continue;
      const how = f.starts.has(w) ? 3 : f.list.some((x) => x.startsWith(w)) ? 2 : 1;
      best = Math.max(best, f.weight * how);
    }
    if (!best) return 0;
    total += best;
  }
  const lead = entry.fields[0];
  if (lead.folded === phrase) total += 200; else if (lead.folded.startsWith(phrase)) total += 30; else if (words.length > 1 && lead.folded.includes(phrase)) total += 20;
  // A machine name typed or pasted whole goes straight to its thing.
  if (entry.name === phrase || entry.key.split(':').slice(1).join(':').toLowerCase() === phrase) total += 400;
  return total;
}

// Design rules stand last, unless one was typed by its name or number.
const aside = (g) => (g.type === 'rule' && g.hits[0].score < 200 ? 1 : 0);

/** Matching entries, best first within groups, and the groups in order of their best match. */
export function find(index, query) {
  const phrase = fold(query).trim().replace(/\s+/g, ' ');
  const words = phrase.split(' ').filter(Boolean);
  if (!words.length) return { groups: [], total: 0, keys: [] };
  const hits = [];
  index.forEach((entry, i) => { const score = scoreOf(entry, words, phrase); if (score) hits.push({ entry, score, i }); });
  hits.sort((a, b) => b.score - a.score || a.i - b.i);
  const groups = GROUPS.map((g) => ({ ...g, hits: hits.filter((x) => x.entry.type === g.type) })).filter((g) => g.hits.length)
    .sort((a, b) => aside(a) - aside(b) || b.hits[0].score - a.hits[0].score || GROUPS.findIndex((g) => g.type === a.type) - GROUPS.findIndex((g) => g.type === b.type));
  // A design rule has no place of its own: it lights the programs that cite it, and only when nothing else was found.
  const placed = hits.filter((x) => x.entry.type !== 'rule');
  return { groups, total: hits.length, keys: (placed.length ? placed : hits).map((x) => x.entry.key) };
}

/** Text cut into [part, isMatch] pairs, so a row can mark what was typed. */
export function marked(text, query) {
  const source = String(text || '');
  const words = fold(query).trim().split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\'’]?'));
  if (!words.length) return [[source, false]];
  const re = new RegExp(`(${words.sort((a, b) => b.length - a.length).join('|')})`, 'gi');
  return source.split(re).map((part, i) => [part, i % 2 === 1]).filter(([part]) => part);
}

/** A long sentence cut to the part that holds the first match. */
export function around(text, query, length = 120) {
  const source = String(text || '');
  if (source.length <= length) return source;
  const first = marked(source, query);
  const at = first.length > 1 ? first[0][1] ? 0 : first[0][0].length : 0;
  if (at < length - 24) return `${source.slice(0, length).replace(/\s+\S*$/, '')}…`;
  const from = source.indexOf(' ', Math.max(0, at - 40)) + 1;
  const cut = source.slice(from, from + length);
  return `…${from + length < source.length ? `${cut.replace(/\s+\S*$/, '')}…` : cut}`;
}
export { capital };
