// The pieces every card on the map page is made of. `page` is the page's
// own handle (explorer.js): { model, map, go, hover, detail, rules, rule }.

import { contractGlyph, dialGlyph, h } from '../../dom.js';
import { KIND_ORDER, count } from '../../evidence.js';
import { contractHref, kindCount, kindTitle } from '../../rattle.js';
import { contractTitle } from '../readout.js';
import { picture } from './picture.js';
import { mapBack } from './state.js';

/** The card's frame: what kind of thing it is, its name, then its parts. */
export function card(kind, title, ...parts) {
  return h('article', { class: 'mc', 'aria-labelledby': 'mc-title' },
    h('p', { class: 'mc__kind' }, kind),
    h('h2', { class: 'mc__title', id: 'mc-title', tabindex: '-1' }, title),
    ...parts);
}
/** A heading inside a card, with an optional link or note at its right. */
export const head = (text, aside = null) => h('div', { class: 'mc__head' }, h('h3', {}, text), aside);

/** A thing on the map named in a sentence: pressing it chooses it there. */
export function goButton(page, key, text, cls = 'linkish') {
  return h('button', { type: 'button', class: cls, onclick: () => page.go(key), ...hoverOn(page, key) }, text);
}
/** A row's pointer and focus light its thing on the drawing. */
export function hoverOn(page, key) {
  const on = () => page.hover(key), off = () => page.hover(null);
  return { onpointerenter: on, onpointerleave: off, onfocus: on, onblur: off };
}

/** Something recorded, folded behind its name and its count. */
export function fold(title, value, fill, { open = false, note = '' } = {}) {
  const body = h('div', { class: 'mfold__body' });
  const el = h('details', { class: 'mfold' }, h('summary', {}, h('span', { class: 'mfold__name' }, title), h('span', { class: 'mfold__value figures' }, value)), body);
  let filled = false;
  const draw = () => {
    if (filled || !el.open) return;
    filled = true;
    body.append(...[note ? h('p', { class: 'mc__note' }, note) : null, typeof fill === 'function' ? fill() : fill].flat(Infinity).filter(Boolean));
  };
  el.addEventListener('toggle', draw);
  if (open) { el.open = true; draw(); }
  return el;
}

/** A contract as a link to its page: the picture of its rule, the question it answers, and its name. */
export function contractLink(page, rule, { owner = '', back }) {
  const key = `contract:${rule.name}`;
  return h('li', {}, h('a', { class: `mrow kind--${rule.kind}`, href: contractHref(rule.name, mapBack(back)), 'data-route': '', 'data-contract': rule.name, ...hoverOn(page, key) },
    picture(rule.name, rule.kind, 44),
    h('span', { class: 'mrow__text' }, h('span', { class: 'mrow__name', 'data-asks': rule.name }, contractTitle(rule.name, owner)), h('span', { class: 'mrow__claim' }))));
}

/** Contracts under their kinds, in the drawing's order; the questions arrive after. */
export function contractList(page, rules, { owner = '', back } = {}) {
  const kinds = [...new Set([...KIND_ORDER, ...rules.map((r) => r.kind)])];
  const wrap = h('div', { class: 'mgroups' }, kinds.map((kind) => {
    const list = rules.filter((r) => r.kind === kind);
    if (!list.length) return null;
    return h('section', { class: 'mgroup', 'aria-label': kindTitle(kind) },
      h('h4', { class: `mgroup__title kind--${kind}` }, contractGlyph(kind), h('span', {}, kindCount(kind, list.length))),
      h('ul', { class: 'mrows' }, list.map((r) => contractLink(page, r, { owner, back }))));
  }));
  page.rules().then((all) => {
    const said = new Map(all.map((r) => [r.name, r]));
    for (const el of wrap.querySelectorAll('[data-asks]')) {
      const { question, claim } = said.get(el.dataset.asks) || {};
      el.nextSibling.textContent = question ? el.textContent : claim || '';
      if (question) el.textContent = question;
    }
  }).catch(() => {});
  return wrap;
}

/** Components as rows that choose them on the map. */
export function componentRows(page, components, { sub = null } = {}) {
  return h('ul', { class: 'mrows' }, components.map((c) => h('li', {}, h('button', { type: 'button', class: 'mrow mrow--plain', onclick: () => page.go(`comp:${c.id}`), ...hoverOn(page, `comp:${c.id}`) },
    h('span', { class: 'mrow__text' }, h('span', { class: 'mrow__name' }, c.title), sub ? h('span', { class: 'mrow__sub' }, sub(c)) : null)))));
}

/** What Dafny recorded for a computation, with its dial. */
export function proofCounts(p) {
  return h('div', { class: 'mproof' }, dialGlyph(p.verifiedTasks || 0, p.mutants.length, 52),
    h('p', { class: 'figures' }, `Dafny passed all ${count(p.verifiedTasks || 0, 'proof check')} and rejected ${p.mutants.length === 1 ? 'the 1 broken copy' : `all ${count(p.mutants.length, 'broken copy', 'broken copies')}`} it was given.`,
      p.dafnyVersion ? h('span', { class: 'mc__note' }, `Saved results from Dafny ${p.dafnyVersion.split('+')[0]}`) : null));
}

/** The buttons under a card, kept in view while it scrolls. */
export const foot = (...items) => h('div', { class: 'mfoot__actions' }, items);
export const pageButton = (href, text) => h('a', { class: 'btn btn--ink', href, 'data-route': '' }, text, h('span', { 'aria-hidden': 'true' }, ' →'));
