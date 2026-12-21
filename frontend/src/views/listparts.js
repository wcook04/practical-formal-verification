// Small parts the two long lists (contracts, components) share: text with the
// searched words marked, the sticky bar of filters, and the row a reader has
// just come back to.

import { contractGlyph, h, svg } from '../dom.js';
import { familyName } from '../evidence.js';
import { pieces } from '../lists.js';
import { tokensOf } from '../rattle-eval.js';
import { KINDS } from '../rattle.js';

/** A family's name as the map writes it: "Entry and reveal". */
export const familyWords = familyName;

/** A kind's mark as in the map's key: a square in its colour. The kinds found only in shared code keep a sign of their own. */
export const kindMark = (kind) => (KINDS.includes(kind) ? h('i', { class: 'kmark', 'aria-hidden': 'true' }) : contractGlyph(kind));

/** The double ring by which the map marks a computation proved in Dafny. */
export const dafnyRing = (size = 14) => svg('svg', { class: 'dring', viewBox: '0 0 18 18', width: size, height: size, 'aria-hidden': 'true' },
  svg('circle', { cx: 9, cy: 9, r: 6.9, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), svg('circle', { cx: 9, cy: 9, r: 2.3, fill: 'currentColor' }));

/** Text with the searched words marked. */
export const marked = (text, words) => pieces(text, words).map((p) => (p.hit ? h('mark', { class: 'hit' }, p.text) : p.text));

/** A code name with the searched words marked, breaking only after an underscore or a slash. */
export function markedCode(name, words, cls = '') {
  const broken = (s) => s.split(/(?<=[_/])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
  return h('code', { class: `ct-wbr${cls ? ` ${cls}` : ''}` }, pieces(name, words).map((p) => (p.hit ? h('mark', { class: 'hit' }, broken(p.text)) : broken(p.text))));
}

const WORDS = new Set(['fn', 'ensures', 'cond', 'not', 'true', 'false']);
/** Rattle text on one line in the site's code colours, with the searched words marked. */
export function rattleCode(text, words = [], cls = '') {
  const tokens = tokensOf(text), out = [];
  let at = 0;
  tokens.forEach((k, i) => {
    if (k.at > at) out.push(text.slice(at, k.at));
    const { t } = k, name = /^[A-Za-z_]/.test(t);
    const paint = WORDS.has(t) ? 'k' : t === 'u32' || t === 'bool' ? 't' : /^\d/.test(t) ? 'n' : /^(leb|ltb|eqb|min)$/.test(t) || tokens[i - 1]?.t === 'fn' || (name && tokens[i + 1]?.t === '(') ? 'f' : name ? 'v' : 'o';
    out.push(h('span', { class: `rl-${paint}` }, marked(t, words)));
    at = k.at + t.length;
  });
  return h('code', { class: `rl ${cls}`.trim() }, out);
}

/** The search box of a list. `onSearch` runs a moment after the typing stops. */
export function searchBox({ id, value, label, placeholder, onSearch }) {
  const input = h('input', { type: 'search', id, value, maxlength: '160', placeholder, autocomplete: 'off', spellcheck: 'false', class: 'lb-find__input' });
  let wait = 0;
  input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => onSearch(input.value), 160); });
  return { input, el: h('div', { class: 'lb-find' }, h('label', { class: 'sr-only', for: id }, label), input), stop: () => clearTimeout(wait) };
}

/** Mark the row a reader has come back to; the mark fades by itself. */
export function welcomeBack(row) {
  if (!row) return;
  row.classList.add('is-back');
  row.addEventListener('animationend', () => row.classList.remove('is-back'), { once: true });
}

/** Change the page and leave the row the reader is on where it stands. */
export function keepPlace(selector, change) {
  const row = scrollY > 0 ? [...document.querySelectorAll(selector)].find((e) => e.getBoundingClientRect().bottom > 60) : null;
  const id = row?.getBoundingClientRect().top < innerHeight ? row?.id : '', top = id ? row.getBoundingClientRect().top : 0;
  change();
  const now = id && document.getElementById(id);
  if (now) window.scrollBy({ top: now.getBoundingClientRect().top - top, behavior: 'instant' });
}

/** After a filter: when the results' first row is above the window, bring it back just under the bar. */
export function backToResults(results, bar) {
  const under = bar.getBoundingClientRect().bottom, top = results.getBoundingClientRect().top;
  if (top < under - 1) window.scrollBy({ top: top - under - 12, behavior: 'instant' });
}
