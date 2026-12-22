// The page's one search box: as words are typed, matches stand below it in
// groups, the arrow keys move along them, and Enter chooses. A combobox with
// a list, after the Frontier Essay Reader's search palette
// (web/src/SearchPalette.tsx).

import { contractGlyph, h, keyGlyph, put, backingGlyph, ruleGlyph, svg } from '../../dom.js';
import { count } from '../../evidence.js';

const glyphOf = (e) => (e.type === 'contract' ? contractGlyph(e.kind) : e.type === 'component' ? backingGlyph(e.comp.backing, 'mark') : e.type === 'rule' ? ruleGlyph(e.kind)
  : e.type === 'dafny' ? keyGlyph('kernel') : svg('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }, svg('path', { d: e.type === 'family' ? 'M1.5 9.5A5.4 5.4 0 0 1 10.5 9.5' : 'M3 1.5v9M6 4v6.5M9 6.5v4', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' })));
const mark = ({ marked }, text, q) => marked(text, q).map(([part, on]) => (on ? h('mark', {}, part) : part));

/**
 * hooks: finder() the module find.js once it has been read, index() the entries now, onText(words) on every change, onFound({
 * query, keys }), onPreview(key|null), onPick(key), listLink(query) -> { href,
 * n } of the contracts' own page, or null.
 */
export function searchBox({ results, value = '', finder, index, onText, onFound, onPreview, onPick, onFocus, listLink }) {
  const input = h('input', { type: 'text', id: 'map-find', class: 'msearch__input', role: 'combobox', placeholder: 'Search programs and contracts', value, maxlength: '160', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search',
    'aria-label': 'Search the programs, contracts and families', 'aria-expanded': 'false', 'aria-controls': 'map-found', 'aria-autocomplete': 'list' });
  const wipe = h('button', { type: 'button', class: 'msearch__clear', 'aria-label': 'Clear the search', hidden: true, onclick: () => { set(''); input.focus(); } },
    svg('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }, svg('path', { d: 'M2.5 2.5l7 7M9.5 2.5l-7 7', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' })));
  const el = h('div', { class: 'msearch' },
    svg('svg', { class: 'msearch__icon', viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' }, svg('path', { d: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM10.7 10.7 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' })),
    input, h('kbd', { class: 'msearch__key', 'aria-hidden': 'true', title: 'Press / to search' }, '/'), wipe);
  let rows = [], at = -1, open = new Set(), shown = '';

  function draw() {
    const q = input.value.trim();
    wipe.hidden = !input.value;
    el.classList.toggle('has-text', Boolean(input.value));
    if (q !== shown) { open = new Set(); at = 0; }
    shown = q;
    input.setAttribute('aria-expanded', String(Boolean(q)));
    if (!q) { rows = []; at = -1; input.removeAttribute('aria-activedescendant'); put(results); onFound({ query: '', keys: null }); return; }
    const tools = finder(), list0 = index();
    if (!tools || !list0) { put(results, h('p', { class: 'mfound__count', role: 'status' }, 'Reading the names…')); return; }
    const found = tools.find(list0, q);
    rows = [];
    const link = listLink(q);
    const list = h('div', { id: 'map-found', role: 'listbox', 'aria-label': 'Matches' }, found.groups.map((g) => {
      const all = open.has(g.type), hits = all ? g.hits.slice(0, 200) : g.hits.slice(0, g.show);
      const id = `found-${g.type}`;
      return h('div', { class: 'mfound', role: 'group', 'aria-labelledby': id },
        h('p', { class: 'mfound__title', id }, h('span', {}, g.title), h('span', { class: 'figures' }, String(g.hits.length))),
        hits.map(({ entry }) => {
          const i = rows.length;
          const row = h('div', { class: 'mfound__row', role: 'option', id: `found-${i}`, 'aria-selected': 'false', 'data-key': entry.key, onclick: () => choose(i), onpointermove: () => { if (at !== i) point(i, false); } },
            h('span', { class: `mfound__mark${entry.type === 'contract' ? ` kind--${entry.kind}` : ''}` }, glyphOf(entry)),
            h('span', { class: 'mfound__text' }, h('span', { class: 'mfound__name' }, mark(tools, entry.title, q)), h('span', { class: 'mfound__sub' }, mark(tools, tools.around(entry.sub, q), q)), entry.owner && entry.type === 'contract' ? h('span', { class: 'mfound__owner' }, 'in ', mark(tools, entry.owner, q)) : null));
          rows.push({ key: entry.key, el: row });
          return row;
        }),
        g.hits.length > hits.length ? (() => {
          const more = Math.min(g.hits.length, 200);
          return h('button', { type: 'button', class: 'linkish mfound__more', onclick: () => { open.add(g.type); draw(); input.focus({ preventScroll: true }); } }, more === g.hits.length ? `Show all ${more}` : `Show the first ${more}`);
        })() : null);
    }));
    put(results,
      h('p', { class: 'mfound__count figures', role: 'status' }, found.total ? `${count(found.total, 'match', 'matches')}` : `Nothing here matches “${q}”.`),
      found.total ? list : h('p', { class: 'mc__small' }, 'Try a word from what a program does, such as cache, budget or replay.'),
      link ? h('p', { class: 'mfound__link' }, h('a', { href: link.href, 'data-route': '' }, `Open ${count(link.n, 'matching contract')} in the contracts list`)) : null);
    results.scrollTop = 0;
    onFound({ query: q, keys: found.keys });
    point(rows.length ? Math.max(0, Math.min(at, rows.length - 1)) : -1, false, false);
  }
  function point(i, scroll = true, preview = true) {
    rows[at]?.el.setAttribute('aria-selected', 'false');
    at = i;
    const row = rows[i];
    if (!row) { input.removeAttribute('aria-activedescendant'); return; }
    row.el.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.el.id);
    if (scroll) row.el.scrollIntoView({ block: 'nearest' });
    if (preview) onPreview(row.key);
  }
  function choose(i) { const row = rows[i]; if (row) { onPreview(null); onPick(row.key); } }
  function set(text) { input.value = text; onText(text); draw(); }

  results.addEventListener('pointerleave', () => onPreview(null));
  input.addEventListener('focus', () => onFocus?.());
  input.addEventListener('input', () => { onText(input.value); draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!rows.length) return;
      e.preventDefault();
      point((at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
    } else if (e.key === 'Enter') { if (rows.length) { e.preventDefault(); choose(Math.max(0, at)); } }
  });
  return { el, input, set, draw, focus: () => { input.focus(); input.select(); } };
}
