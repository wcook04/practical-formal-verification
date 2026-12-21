// The catalogue page: search and combined filters, the matching total and
// further pages, all kept in the URL so a reload returns the same list.

import { backingGlyph, contractGlyph, h, put } from '../dom.js';
import { BACKING_OF, classWords, count, familyName } from '../evidence.js';
import { KINDS, RATTLE_INTRO, kindTitle, overviewRows } from '../rattle.js';
import { kindTally } from './contractparts.js';
import { FACETS, FACET_TITLES, componentRow, createCatalogue, filterSentence, loadFacets, readQuery, writeQuery } from './catalogue-core.js';

// Plain words for the classification values whose API labels are the
// project's own terms; the exact label stays in the chip's title.
const PLAIN = {
  evidence_class: {
    algorithmic_projection: 'Reshapes records into a fixed form',
    bounded_runtime_computation: 'Computes a result while it runs',
    external_subprocess_witness: 'Runs an outside tool',
    semantic_validator: 'Checks records against a declared format',
    verified_macro_body_import: 'Copied from another project\'s code',
  },
  truth_accounting_bucket: {
    copied_non_secret_macro_body: 'Copied from another project\'s code',
    real_import_validation: 'Checks of imported records',
    real_runtime_receipt: 'Saved results of real runs',
    source_faithful_refactor: 'Rewritten from its source, kept faithful to it',
  },
};
const plainWords = (facet, value) => PLAIN[facet]?.[value] || classWords(facet, value);

export async function mountCatalogue(root, { url, signal }) {
  const state = readQuery(url);
  const search = h('input', { type: 'search', id: 'cat-find', value: state.q, maxlength: '160', placeholder: 'Search component IDs, titles and summaries…', autocomplete: 'off', spellcheck: 'false' });
  const facetsHost = h('div', {}, h('p', { class: 'muted small' }, 'Loading the filters…'));
  const sentence = h('p', { class: 'pg-note cat-sentence', 'aria-live': 'polite' });
  const listHost = h('div', { class: 'cat-list' });
  const tallyNote = h('p', { class: 'pg-note cat-note' });
  const limitHost = h('div', { class: 'limit cat-limit', hidden: true });
  const markKey = h('ul', { class: 'cat-key' }, Object.entries(BACKING_OF).map(([cls, backing]) => h('li', { class: 'cat-mark' }, backingGlyph(backing, 'mark'), h('span', {}, plainWords('evidence_class', cls)))));
  const page = h('div', { class: 'page cat' },
    h('div', { class: 'pg-top' },
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, 'Components'))),
    h('div', { class: 'pg-grid pg-grid--head' },
      h('header', { class: 'pg-head' },
        h('h1', { class: 'page-title' }, 'Components'),
        h('p', { class: 'page-lede' }, 'Every component in the system. Search by name or by words from its description, and narrow the list with the filters.')),
      h('aside', { class: 'pg-side pg-side--flow cat-side', 'aria-label': 'Filters' },
        limitHost,
        h('details', { class: 'pg-section cat-filters', open: window.matchMedia('(min-width: 1200px)').matches || null },
          h('summary', {}, h('h2', { class: 'pg-h' }, 'Filters')), facetsHost),
        h('section', { class: 'pg-section pg-late' }, h('h2', { class: 'pg-h' }, 'How to read a row'),
          h('p', { class: 'pg-note' }, 'Each row starts with a mark for its kind of component:'), markKey, tallyNote,
          h('p', { class: 'pg-note ct-intro' }, RATTLE_INTRO))),
      h('div', { class: 'pg-main' },
        h('div', { class: 'cat-search' },
          h('div', { class: 'find' }, h('label', { class: 'sr-only', for: 'cat-find' }, 'Search components'), search),
          sentence),
        listHost)));
  root.append(page);

  const catalogue = createCatalogue(listHost, {
    row: (item) => componentRow(item, {
      href: `/components/${encodeURIComponent(item.organ_id)}?${new URLSearchParams({ from: `/catalogue${window.location.search}#cat-${String(item.organ_id).replace(/[^A-Za-z0-9_.-]/g, '_')}` })}`,
      tally: kindTally(item.rattle || tallies?.get(item.organ_id)?.rattle),
      family: 'kicker',
    }),
    groupLabel: (item) => (item.classification?.family ? familyName(item.classification.family) : 'No family'),
    onReset: () => reset(),
  });
  let facets = null;
  let destroyed = false;
  // Each row's contract tally comes from the overview rows, read after the
  // list has drawn so the list itself never waits for them.
  let tallies = null;
  let rattle = null;
  function updateSentence() {
    const s = filterSentence(state);
    sentence.textContent = s ? `Showing components ${s}.` : 'Showing every component.';
  }
  function commit() {
    history.replaceState(history.state, '', writeQuery(new URL(window.location.href), state).href);
    updateSentence();
    catalogue.load(state);
    renderFacets();
  }
  function reset() {
    state.q = ''; search.value = '';
    for (const f of FACETS) state[f] = '';
    commit();
  }
  function renderFacets() {
    if (!facets) return;
    put(facetsHost, );
    for (const f of FACETS) {
      const values = facets.filters[f] || [];
      // A group with one value covers every component and narrows nothing.
      if (values.length < 2 && !state[f]) continue;
      const choices = h('div', { class: 'facet__choices' });
      for (const v of values) {
        choices.append(h('button', {
          type: 'button', class: 'chip', 'aria-pressed': state[f] === v.value ? 'true' : 'false',
          onclick: () => { state[f] = state[f] === v.value ? '' : v.value; commit(); },
          title: plainWords(f, v.value) !== classWords(f, v.value) ? classWords(f, v.value) : null,
        }, plainWords(f, v.value), h('span', { class: 'chip__n' }, String(v.component_count))));
      }
      facetsHost.append(h('div', { class: 'facet', role: 'group', 'aria-label': FACET_TITLES[f] }, h('h3', {}, FACET_TITLES[f]), choices));
    }
    facetsHost.append(h('button', { type: 'button', class: 'btn cat-reset', onclick: reset }, 'Reset search and filters'));
    if (rattle) {
      const by = Object.fromEntries((rattle.kinds || []).map((k) => [k.id, k.count]));
      facetsHost.append(h('div', { class: 'facet', role: 'group', 'aria-label': 'Proved contracts by kind' },
        h('h3', {}, 'Proved contracts by kind'),
        h('p', { class: 'pg-note' }, `Contracts inside the ${rattle.totals?.components ?? 88} components. Shared code has ${rattle.totals?.shared_contracts ?? 0} more, listed on the Contracts page. Each kind opens the contracts list, filtered.`),
        h('div', { class: 'facet__choices' }, KINDS.map((k) => h('a', { class: 'chip', href: `/contracts?kind=${k}`, 'data-route': '' }, contractGlyph(k), kindTitle(k), by[k] != null ? h('span', { class: 'chip__n' }, String(by[k])) : null)))));
    }
  }
  let debounce = 0;
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.q = search.value; commit(); }, 220);
  });
  loadFacets({ signal }).then((f) => {
    if (destroyed || signal?.aborted) return;
    facets = f;
    updateSentence();
    renderFacets();
    catalogue.refreshLabels();
  }).catch(() => {
    if (destroyed || signal?.aborted) return;
    put(facetsHost, h('p', { class: 'state state--error' }, 'The filter values could not be loaded; search still works.'));
  });
  overviewRows({ signal }).then((rows) => {
    if (destroyed || signal?.aborted) return;
    tallies = rows.byId;
    rattle = rows.rattle;
    if (rattle?.totals) {
      const t = rattle.totals;
      put(tallyNote, `Each row ends with its count of proved contracts, then the count of each kind: `,
        ...KINDS.flatMap((k, i) => [i ? (i === KINDS.length - 1 ? ' and ' : ', ') : '', contractGlyph(k), ` ${kindTitle(k).toLowerCase()}`]), '.');
      limitHost.hidden = false;
      put(limitHost, h('span', { class: 'limit__label' }, 'What is not proved'),
        `${count(t.component_contracts ?? 0, 'contract')} in ${t.components ?? 0} components; none of the components is proved end to end.`);
    }
    renderFacets();
    catalogue.refreshLabels();
  }).catch(() => { /* the list still works without the tallies */ });
  commit();
  return () => { destroyed = true; clearTimeout(debounce); catalogue.destroy(); };
}
