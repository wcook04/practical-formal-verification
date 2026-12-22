// Small parts the two long lists (contracts, components) share: text with the
// searched words marked, the sticky bar of filters, and the row a reader has
// just come back to.

import { contractGlyph, h, svg } from '../dom.js';
import { familyName } from '../evidence.js';
import { withTerms } from '../glossary.js';
import { pieces } from '../lists.js';
import { tokensOf } from '../rattle-eval.js';
import { KINDS } from '../rattle.js';

/** A sentence with its terms marked, in which a full stop or comma never starts a line without its word. */
export const sentence = (text) => withTerms(text).reduce((out, part) => {
  const stop = typeof part === 'string' && out.at(-1) instanceof Node ? /^[.,;:]/.exec(part)?.[0] : null;
  if (!stop) return [...out, part];
  return [...out.slice(0, -1), h('span', { class: 'nobr' }, out.at(-1), stop), part.slice(1)];
}, []);

/** The page's sticky parts stand under the header, which has two rows on a narrow window. Returns what stops it. */
export function underHeader(page) {
  const header = document.querySelector('.topbar');
  if (!header) return () => {};
  const watch = new ResizeObserver(() => page.style.setProperty('--topbar-h', `${getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0}px`));
  watch.observe(header);
  return () => watch.disconnect();
}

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
  /** Search for what stands in the box now, without the wait. */
  const now = () => { clearTimeout(wait); onSearch(input.value); };
  return { input, now, el: h('div', { class: 'lb-find' }, h('label', { class: 'sr-only', for: id }, label), input), stop: () => clearTimeout(wait) };
}

/**
 * On a narrow window the filters wait behind one button beside the search box.
 * `picks` are the listboxes; `mark(n)` says how many are set; `focus(key)`
 * gives the keyboard to one of them, or to the button while they are closed.
 */
export function filterButton(picks) {
  const n = h('span', { class: 'lb-more__n figures' });
  const el = h('button', { type: 'button', class: 'lb-more', 'aria-expanded': 'false', onclick: () => {
    const open = el.closest('.lb').classList.toggle('is-open');
    el.setAttribute('aria-expanded', String(open));
  } }, 'Filter', n);
  return {
    el,
    mark(set, any = set > 0) { n.textContent = set ? String(set) : ''; el.closest('.lb')?.classList.toggle('is-active', any); },
    focus(key) { const b = picks[key]?.querySelector('button'); (b?.getClientRects().length ? b : el).focus({ preventScroll: true }); },
  };
}

/** Mark the row a reader has come back to; the mark fades by itself. */
export function welcomeBack(row) {
  if (!row) return;
  row.classList.add('is-back');
  // The keyboard goes on from the row that was opened.
  (row.matches('a') ? row : row.querySelector('a'))?.focus({ preventScroll: true });
  row.addEventListener('animationend', () => row.classList.remove('is-back'), { once: true });
}

/**
 * A list by keyboard: Down from the search box goes to its first row, Up and
 * Down go from row to row and back to the box, and Enter in the box opens a
 * row that is the only one. Returns what stops it.
 */
export function rowKeys(search, page, selector) {
  const go = (el) => { el.focus({ preventScroll: true }); el.closest('li')?.scrollIntoView({ block: 'nearest' }); };
  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const inBox = e.target === search.input, by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!inBox && !(by && e.target.matches?.(selector))) return;
    if (inBox && e.key === 'Enter') { search.now(); const only = page.querySelectorAll(selector); if (only.length === 1) { e.preventDefault(); only[0].click(); } return; }
    if (!by || (inBox && by < 0)) return;
    if (inBox) search.now();
    const all = [...page.querySelectorAll(selector)], next = inBox ? all[0] : all[all.indexOf(e.target) + by];
    if (!next && !(by < 0 && !inBox)) return;
    e.preventDefault();
    if (next) go(next); else search.input.focus();
  }
  page.addEventListener('keydown', onKey);
  return () => page.removeEventListener('keydown', onKey);
}

/** The order of a list as last shown, kept for this tab, so that a page opened from it can step to the next. */
const ORDER = 'pfv-list-order';
export function keepList(at, names) { try { sessionStorage.setItem(ORDER, JSON.stringify({ at, names })); } catch { /* private mode: the page steps through its own component */ } }
export function keptList(from) { try { const o = JSON.parse(sessionStorage.getItem(ORDER) || 'null'); return o && from.split('#')[0] === o.at ? o.names : null; } catch { return null; } }

/** Change the page and leave the row the reader is on where it stands. */
export function keepPlace(selector, change) {
  const row = scrollY > 0 ? [...document.querySelectorAll(selector)].find((e) => e.getBoundingClientRect().bottom > 60) : null;
  const id = row?.getBoundingClientRect().top < innerHeight ? row?.id : '', top = id ? row.getBoundingClientRect().top : 0;
  // The rows are drawn anew; the keyboard stays on the one it was on.
  const held = document.activeElement?.closest?.(selector)?.id;
  change();
  if (held) document.getElementById(held)?.querySelector('a')?.focus({ preventScroll: true });
  const now = id && document.getElementById(id);
  if (now) window.scrollBy({ top: now.getBoundingClientRect().top - top, behavior: 'instant' });
}

/** After a filter: when the results' first row is above the window, bring it back just under the bar. */
export function backToResults(results, bar) {
  const under = bar.getBoundingClientRect().bottom, top = results.getBoundingClientRect().top;
  if (top < under - 1) window.scrollBy({ top: top - under - 12, behavior: 'instant' });
}
