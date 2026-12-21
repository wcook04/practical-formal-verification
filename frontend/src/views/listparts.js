// Small parts the two long lists (contracts, components) share: text with the
// searched words marked, the sticky bar of filters, and the row a reader has
// just come back to.

import { h } from '../dom.js';
import { pieces } from '../lists.js';

/** Text with the searched words marked. */
export const marked = (text, words) => pieces(text, words).map((p) => (p.hit ? h('mark', { class: 'hit' }, p.text) : p.text));

/** A code name with the searched words marked, breaking only after an underscore or a slash. */
export function markedCode(name, words, cls = '') {
  const broken = (s) => s.split(/(?<=[_/])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
  return h('code', { class: `ct-wbr${cls ? ` ${cls}` : ''}` }, pieces(name, words).map((p) => (p.hit ? h('mark', { class: 'hit' }, broken(p.text)) : broken(p.text))));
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

/** After a filter: when the results' first row is above the window, bring it back just under the bar. */
export function backToResults(results, bar) {
  const under = bar.getBoundingClientRect().bottom, top = results.getBoundingClientRect().top;
  if (top < under - 1) window.scrollBy({ top: top - under - 12, behavior: 'instant' });
}
