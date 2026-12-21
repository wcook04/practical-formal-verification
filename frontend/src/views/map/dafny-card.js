// A chosen Dafny computation, inside a component or in the shared system,
// and a chosen piece of shared code.

import { copyButton, h, put } from '../../dom.js';
import { callerWords, count, proofShortName, sourceHref, stateWords } from '../../evidence.js';
import { term } from '../../glossary.js';
import { loadWriteup } from '../../markdown.js';
import { reworded } from '../../rattle.js';
import { ownershipFigure, specificationParts, variantsPart } from '../proofparts.js';
import { CORE_WORDS, coreName, kindCounts } from '../readout.js';
import { card, componentRows, contractList, fold, foot, goButton, head, pageButton, proofCounts } from './parts.js';
import { mapBack } from './state.js';

const state = (facet, value) => { const [text, caution] = stateWords(facet, value); return h('li', {}, reworded(text), caution ? ` ${reworded(caution)}` : ''); };
const checked = (p) => fold('What is checked, and what is not', '', () => h('ul', { class: 'mlist' }, state('proof_binding', p.binding), state('fresh_prover', p.freshProver), state('requirements_review', p.requirementsReview)));
const statement = (p) => [head('The rule Dafny proved'), h('p', { class: 'mc__statement' }, p.statement || 'No statement is recorded.')];
const covers = (p) => (p.limits ? h('p', { class: 'mc__small' }, h('strong', {}, 'Outside the proof. '), p.limits) : null);

export function kernelCard(page, o) {
  const { model } = page;
  const k = o.kernel;
  const comp = k.componentId ? model.byId.get(k.componentId) : null;
  const own = model.ownership && model.ownership.proof_id === k.id;
  const el = card(h('span', {}, 'Computation proved in ', term('dafny')), proofShortName(k),
    h('p', { class: 'mc__lead' }, comp ? ['Called in ', goButton(page, `comp:${comp.id}`, comp.title), '. The proof covers this one computation, and the rest of the component is outside it.'] : 'No component calls it.'),
    proofCounts(k), statement(k), covers(k),
    own ? [head('Why the rule had to change'), ownershipFigure(model.ownership, model.source)] : null,
    head('What else is recorded'),
    h('div', { class: 'mfolds' },
      fold('The rule in Dafny', count(k.excerpts.length, 'piece'), () => specificationParts(k, model.source)),
      fold('Broken copies Dafny rejected', String(k.mutants.length), () => variantsPart(k, model.source)),
      fold('Python files Dafny generated from it', String(k.generatedRefs.length), () => h('ul', { class: 'mlist' }, k.generatedRefs.map((ref) => { const href = sourceHref(model.source, ref); return h('li', {}, href ? h('a', { href, rel: 'noopener', target: '_blank' }, h('code', {}, ref.split('/').pop())) : h('code', {}, ref)); }))),
      checked(k),
      k.inputModel ? fold('What it takes in', '', () => h('p', { class: 'mc__small' }, k.inputModel)) : null,
      k.assumptions ? fold('What the proof assumes', '', () => h('p', { class: 'mc__small' }, k.assumptions)) : null),
    h('div', { class: 'mc__links' }, copyButton(window.location.href, 'Copy a link to this')));
  return { el, foot: foot(pageButton(`/proofs/${encodeURIComponent(k.id)}?${new URLSearchParams({ from: mapBack(o.key) })}`, 'Open its proof page')) };
}

export function coreCard(page, o) {
  const { model } = page;
  const c = o.core;
  const writeup = h('div', {}, h('p', { class: 'mc__note' }, 'Loading the write-up…'));
  const admitted = c.admitted.map((a) => model.byId.get(a.componentId)).filter(Boolean);
  const routes = new Map(c.admitted.map((a) => [a.componentId, a.route]));
  const el = card(h('span', {}, 'Computation proved in ', term('dafny')), coreName(c.id),
    h('p', { class: 'mc__lead' }, `It ${CORE_WORDS[c.id]?.[1] || 'is part of the shared system'}. It belongs to the system that runs the components, and to no single one of them.`),
    proofCounts(c), statement(c), covers(c),
    head('What else is recorded'),
    h('div', { class: 'mfolds' },
      admitted.length ? fold('Components with a rerun set up', `${admitted.length} of ${model.totals.components}`, () => componentRows(page, admitted, { sub: (x) => routes.get(x.id) }), { note: 'Each has its inputs, its command and what to compare written down. Nothing is rerun on this page.' }) : null,
      fold('Broken copies Dafny rejected', String(c.mutants.length), () => variantsPart(c, model.source)),
      fold('Where Python calls it', String(c.callers.length), () => h('ul', { class: 'mlist' }, c.callers.map((ref) => {
        const { api, fn } = callerWords(ref); const href = sourceHref(model.source, ref);
        const text = h('code', {}, fn ? `${api}.${fn}` : api);
        return h('li', {}, href ? h('a', { href, rel: 'noopener', target: '_blank' }, text) : text);
      }))),
      checked(c),
      c.assumptions ? fold('What the proof assumes', '', () => h('p', { class: 'mc__small' }, c.assumptions)) : null,
      fold('Full write-up', '', () => { loadWriteup('core', c.id, model.links, { signal: page.signal }).then((x) => put(writeup, x)).catch(() => put(writeup, h('p', { class: 'mc__note' }, 'The write-up could not be loaded.'))); return writeup; })),
    h('div', { class: 'mc__links' }, copyButton(window.location.href, 'Copy a link to this')));
  return { el, foot: foot(pageButton(`/proofs/${encodeURIComponent(c.proofId || c.id)}?${new URLSearchParams({ from: mapBack(o.key) })}`, 'Open its proof page')) };
}

export function hostCard(page, o) {
  const x = o.host;
  const list = h('div', {});
  const el = card(h('span', {}, 'Shared code'), x.label,
    h('p', { class: 'mc__lead' }, `It belongs to no single component. It calls ${count(x.contracts, 'proved contract')}: ${kindCounts(x.byKind)}.`),
    head('Its proved contracts', h('a', { href: `/contracts?owner=${encodeURIComponent(x.id)}`, 'data-route': '' }, `All ${x.contracts} in the list`)),
    list,
    x.flow.length + x.open.length ? [head('What else is recorded'), h('div', { class: 'mfolds' },
      x.flow.length ? fold('What the code does, step by step', count(x.flow.length, 'step'), () => h('ol', { class: 'mlist' }, x.flow.map((t) => h('li', {}, t)))) : null,
      x.open.length ? fold('Left to ordinary Python', String(x.open.length), () => h('ul', { class: 'mlist' }, x.open.map((t) => h('li', {}, t)))) : null)] : null,
    h('div', { class: 'mc__links' }, copyButton(window.location.href, 'Copy a link to this')));
  page.rules().then((all) => {
    const kinds = new Map(all.map((r) => [r.name, r.kind]));
    put(list, contractList(page, x.ruleNames.map((name) => ({ name, kind: kinds.get(name) || 'shared' })), { back: o.key }));
  }).catch(() => put(list, contractList(page, x.ruleNames.map((name) => ({ name, kind: 'shared' })), { back: o.key })));
  return { el, foot: foot(pageButton(`/contracts?owner=${encodeURIComponent(x.id)}`, 'Open them in the list')) };
}
