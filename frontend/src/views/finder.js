// The search on every page but the map, which has its own: the same box and
// the same matches, in a panel. A match opens its page, and what has no page
// of its own opens on the map.

import { apiPath, getEnvelope } from '../api.js';
import { getModel } from '../data.js';
import { h } from '../dom.js';
import { setLabels } from '../evidence.js';
import { contractHref } from '../rattle.js';
import * as find from './map/find.js';
import { searchBox } from './map/searchbox.js';
import { hashFor } from './map/state.js';
import { openPanel } from './panel.js';

let index = null;

/** Where a match leads. */
export function hrefOf(key, model) {
  const at = key.indexOf(':'), kind = key.slice(0, at), id = key.slice(at + 1), page = encodeURIComponent(id);
  if (kind === 'comp') return `/components/${page}`;
  if (kind === 'contract') return contractHref(id);
  if (kind === 'kernel') return `/proofs/${page}`;
  if (kind === 'core') return `/proofs/${encodeURIComponent(model?.cores.find((c) => c.id === id)?.proofId || id)}`;
  if (kind === 'family') return `/catalogue?family=${page}`;
  return `/${hashFor(key)}`;
}

export function openFinder({ navigate }) {
  let model = null, open = true;
  const results = h('div', { class: 'finder__results' });
  const search = searchBox({
    results, finder: () => find, index: () => index?.entries,
    onText() {}, onFound() {}, onPreview() {},
    onPick: (key) => { const to = hrefOf(key, index.model); el.close(); navigate(to); },
    listLink: () => null,
  });
  const note = h('p', { class: 'finder__note' }, 'Type part of a name, or a word from what a program does, such as cache, budget or replay.');
  const el = openPanel('find', { title: 'Search programs and contracts', cls: 'panel--find', content: [search.el, note, results], onClose: () => { open = false; } });
  // A link in the matches leaves the page, so the panel closes with it.
  results.addEventListener('click', (e) => { if (e.target.closest('a[data-route]')) el.close(); });
  search.focus();
  if (index?.full) return;
  getModel().then((m) => {
    model = m; setLabels(m.filters);
    index ??= { model, entries: find.buildIndex(model), full: false };
    if (open) search.draw();
    return getEnvelope(apiPath('rattle'));
  }).then((env) => {
    index = { model, entries: find.buildIndex(model, env.data.rule_index), full: true };
    if (open) search.draw();
  }).catch(() => { if (open && !index) note.textContent = 'The names did not arrive. Close this and try again.'; });
}
