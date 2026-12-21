// The map's words, as plain functions of the model: what the label by the
// pointer says about a thing, how many combinations of inputs a proof
// covers, and what two chosen things have to do with each other. Every line
// is a count or a relation the overview already carries.

import { CORE_NAMES, KIND_ORDER, contractWords, count, familyName as familyLabel, kindLabel, membersOf, moduleWords, proofShortName, ruleKindWords } from '../evidence.js';
import { kindCount, kindOne, listWords } from '../rattle.js';
import { phrase } from '../map/programs-data.js';

/** A family's name as the drawing writes it: "Agent reliability and safety replays". */
export const familyName = (family) => phrase(familyLabel(family));

const nf = (n) => Number(n).toLocaleString('en-GB');
export const capital = (s) => { const t = String(s || ''); return t.slice(0, 1).toUpperCase() + t.slice(1); };

/** A contract's name in words, without its component's own name: "Cached bundle schema matches". */
export const contractTitle = (name, componentId = '') => capital(contractWords(name, componentId));

/** The plain question a contract answers, once the list of contracts has come: "How far apart are two times of day?" */
export const questionOf = (model, name) => model.questions?.get(name) || '';

// The four computations of the shared system: name, then what it works out.
export const CORE_WORDS = {
  replay_admission: ['Replay checker', 'works out whether a rerun of every component may be accepted'],
  repair: ['Repair planner', 'works out which saved results are still good after a change'],
  compatibility: ['Compatibility check', 'works out whether a replacement gives the same results as the original'],
  views: ['Public views', 'works out what a public report may show without private data'],
};
export const coreName = (id) => CORE_WORDS[id]?.[0] || CORE_NAMES[id]?.[0] || moduleWords(id);

/** "2 decisions, 3 compiled predicates and 1 computed value", from counts by kind. */
export function kindCounts(byKind) {
  const known = Object.keys(byKind || {}).filter((k) => byKind[k]);
  const order = [...KIND_ORDER, 'protocol', 'priority', 'projection', 'packing'];
  return listWords(known.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)).map((k) => kindCount(k, byKind[k])));
}

/** What owns a contract: { key, name } of its component, or of the shared code that calls it. */
export function ownerOf(o) {
  if (o?.comp) return { key: `comp:${o.comp.id}`, name: o.comp.title };
  if (o?.host) return { key: `host:${o.host.id}`, name: o.host.label };
  return null;
}

/**
 * The label by the pointer: { name, what, fact }. The name of the thing, the
 * kind of thing it is, and one fact about it.
 */
export function label(model, o) {
  if (!o) return null;
  if (o.type === 'component') {
    const c = o.comp;
    const r = c.rattle;
    const k = c.kernelId ? model.kernelById.get(c.kernelId) : null;
    const f = model.programs?.of?.(c.id);
    if (f) return { name: c.title, what: `A Python program of ${count(f.lines, 'line')}`, fact: `${count(f.lit, 'line')} ${f.lit === 1 ? 'uses' : 'use'} a proved contract${f.computations ? `, and ${count(f.computations, 'computation')} proved in Dafny` : ''}` };
    return { name: c.title, what: 'A Python program', fact: `${r ? `Calls ${count(r.contracts, 'proved contract')}` : 'No proved contract recorded'}${k ? ', and one computation proved in Dafny' : ''}` };
  }
  if (o.type === 'contract') {
    const owner = ownerOf(o);
    const at = model.programs?.line?.(o.contract.name);
    const asks = questionOf(model, o.contract.name), named = contractTitle(o.contract.name, o.comp?.id), kind = kindOne(o.contract.kind).toLowerCase();
    return { name: asks || named, what: asks ? `${named}, proved contract: ${kind}` : `Proved contract: ${kind}`,
      fact: at ? `${at.call ? `Called at line ${nf(at.line)} of ${at.file}` : `The helper at line ${nf(at.line)} of ${at.file} takes its answer from this contract`}${owner ? `, in ${owner.name}` : ''}` : owner ? `Called in ${owner.name}` : '' };
  }
  if (o.type === 'host') return { name: o.host.label, what: 'Shared code', fact: `Calls ${count(o.host.contracts, 'proved contract')}` };
  if (o.type === 'family') {
    const members = familyMembers(model, o);
    const contracts = members.reduce((n, c) => n + (c.rattle?.contracts || 0), 0);
    return { name: familyName(o.family ?? o.id), what: 'A group of programs', fact: `${count(members.length, 'program')}, ${count(contracts, 'proved contract')}` };
  }
  if (o.type === 'rule') {
    const r = o.rule;
    const total = model.totals.components;
    return { name: r.title, what: `${ruleKindWords(r.kind)} ${r.id}`,
      fact: r.kind === 'anti_principle' ? `${r.exposed.size} of ${total} programs are exposed to it` : `${r.citedBy.length} of ${total} programs cite it` };
  }
  const p = o.kernel || o.core;
  const comp = o.type === 'kernel' && p.componentId ? model.byId.get(p.componentId) : null;
  return { name: o.type === 'kernel' ? proofShortName(p) : coreName(p.id), what: 'Computation proved in Dafny', fact: o.type === 'core' ? 'Used by the system that runs the programs' : comp ? `Called in ${comp.title}` : 'Called by no program' };
}

/** A family object's components, in the model's order. */
export function familyMembers(model, o) {
  const id = o.family ?? o.id;
  return model.components.filter((c) => c.family === id);
}

/**
 * How many combinations of inputs a contract has: two for each Boolean,
 * 4,294,967,296 for each whole number. Returns a BigInt.
 */
export function combinations(inputs) {
  return Object.values(inputs || {}).reduce((n, type) => n * (type === 'bool' ? 2n : 4294967296n), 1n);
}
/** That number in words: exact up to fifteen digits, then to one decimal place. */
export function combinationWords(inputs) {
  const n = combinations(inputs);
  const digits = String(n);
  if (digits.length <= 15) return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sup = String(digits.length - 1).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  // Rounded down, so the page never states more than there are.
  return `more than ${digits[0]}.${digits[1]} × 10${sup}`;
}

/** The first sentences of a component's own description, and the rest. */
export function splitPlain(text, sentences = 2) {
  const parts = String(text || '').match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [];
  return [parts.slice(0, sentences).join('').trim(), parts.slice(sentences).join('').trim()];
}

/**
 * One thing said against the chosen one, as a plain sentence, or null when
 * they are the same or nothing useful joins them.
 */
export function relation(model, hovered, chosen) {
  if (!hovered || !chosen || hovered.key === chosen.key) return null;
  const rule = hovered.type === 'rule' ? hovered.rule : chosen.type === 'rule' ? chosen.rule : null;
  const comp = hovered.type === 'component' ? hovered.comp : chosen.type === 'component' ? chosen.comp : null;
  if (rule && comp) {
    const subject = hovered.type === 'component' ? 'Its record' : 'The chosen program’s record';
    if (rule.kind === 'anti_principle') {
      // A failure mode is never cited; a component is exposed to it through
      // the axioms it would break that the component's record cites.
      const via = rule.threatens.filter((id) => (comp.ruleIds || []).includes(id));
      return via.length
        ? `${subject} cites ${via.join(' and ')}, which ${rule.id} would break.`
        : `${subject} cites none of ${rule.threatens.join(', ') || 'the axioms it would break'}.`;
    }
    return `${subject} ${(comp.ruleIds || []).includes(rule.id) ? 'cites' : 'does not cite'} ${rule.id}.`;
  }
  if (hovered.type === 'rule' && chosen.type === 'rule') {
    const a = hovered.rule, b = chosen.rule;
    for (const [p, q] of [[a, b], [b, a]]) {
      if (p.restsOn.includes(q.id)) return `${p.id} follows from ${q.id}.`;
      if (p.threatens.includes(q.id)) return `${p.id} would break ${q.id}.`;
    }
    const bm = new Set(membersOf(b));
    const shared = membersOf(a).filter((id) => bm.has(id)).length;
    const verb = (r, one) => (r.kind === 'anti_principle' ? `${one ? 'is' : 'are'} exposed to ${r.id}` : `${one ? 'cites' : 'cite'} ${r.id}`);
    return shared ? `${count(shared, 'program')} ${verb(a, shared === 1)} and ${verb(b, shared === 1)}.` : `No program ${verb(a, true)} and ${verb(b, true)}.`;
  }
  if (hovered.type === 'component' && chosen.type === 'component') {
    const a = hovered.comp, b = chosen.comp;
    return model.wires.some(([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id))
      ? 'A connection between the two is declared in the source code.' : null;
  }
  return null;
}

/**
 * What the key counts at a place: the whole map, one family, one program, or
 * a piece of shared code. Shared contracts called in a program's own file
 * count with that program, as they are drawn.
 */
export function countsAt(model, place) {
  const byKind = (list) => { const t = {}; for (const c of list) for (const r of c.rattle?.rules || []) t[r.kind] = (t[r.kind] || 0) + 1; return t; };
  const host = place.comp ? null : place.trail.find((t) => t.key.startsWith('host:')), core = place.comp ? null : place.trail.find((t) => t.key.startsWith('core:'));
  if (core) return { kinds: { dafny: 1 }, contracts: 0, href: '/contracts', where: 'in this file' };
  if (host) {
    const s = model.rattle.shared.find((x) => `host:${x.id}` === host.key);
    return { kinds: { shared: s?.contracts || 0 }, contracts: s?.contracts || 0, href: '/contracts?family=shared', where: 'in this shared code' };
  }
  if (place.level === 'whole' || !(place.comp || place.family)) {
    return { kinds: { ...byKind(model.components), shared: model.rattle?.totals.shared_contracts || 0, dafny: model.totals.kernels + model.totals.cores },
      contracts: model.rattle?.totals.contracts || 0, href: '/contracts', where: 'each for every possible input' };
  }
  const list = place.comp ? [model.byId.get(place.comp)] : model.components.filter((c) => c.family === place.family);
  const own = list.reduce((n, c) => n + (c.rattle?.contracts || 0), 0);
  const used = list.reduce((n, c) => n + (model.programs?.of?.(c.id)?.contracts ?? c.rattle?.contracts ?? 0), 0);
  return { kinds: { ...byKind(list), shared: used - own, dafny: list.filter((c) => c.kernelId).length }, contracts: used,
    shared: used - own, href: place.comp ? `/contracts?owner=${encodeURIComponent(place.comp)}` : `/contracts?family=${encodeURIComponent(place.family)}`, where: place.comp ? 'used by this program' : 'used by this family' };
}

/** "195 decisions", "111 computed values": all the contracts of a kind, shared ones included. */
export function kindTotals(model) {
  const totals = {};
  if (!model.rattle) return totals;
  for (const c of model.components) for (const r of c.rattle?.rules || []) totals[r.kind] = (totals[r.kind] || 0) + 1;
  for (const host of model.rattle.shared) for (const [k, n] of Object.entries(host.byKind)) totals[k] = (totals[k] || 0) + n;
  return totals;
}
export { kindLabel, nf };
