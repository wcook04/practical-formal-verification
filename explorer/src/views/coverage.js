// Coverage, one kind of check at a time: the map's rings, laid out as rows
// of squares, one square per component, grouped by family (after the Lean
// Exposition checks map, site/src/checks/CheckMap.tsx). Each row keeps its
// own count out of every component; the rows overlap and are never added.

import { getModel } from '../data.js';
import { backingGlyph, filmsBlock, h, pageToc, put, putIf, ringStyle, ringSwatch } from '../dom.js';
import { BACKING_ORDER, CLASS_OF_BACKING, FAMILY_ORDER, KIND_ORDER, PROVED_WORDS, TRACK_GROUPS, TRACKS, classDescription, classWords, count, familyName, kindLabel, setLabels } from '../evidence.js';
import { failure } from './component.js';

const INK_CLASS = { ran: 'ink-ran', stated: 'ink-stated', saved: 'ink-saved', unknown: 'ink-unknown' };

export async function mountCoverage(root, { signal } = {}) {
  const page = h('div', { class: 'page cov' }, h('p', { class: 'muted', role: 'status' }, 'Loading…'));
  root.append(page);
  let model;
  try {
    model = await getModel({ signal });
    setLabels(model.filters);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, 'coverage'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Coverage · Practical formal verification';
  const families = [...new Set(model.components.map((c) => c.family))]
    .sort((a, b) => (FAMILY_ORDER.indexOf(a) + 1 || 99) - (FAMILY_ORDER.indexOf(b) + 1 || 99));
  const byFamily = new Map(families.map((f) => [f, model.components.filter((c) => c.family === f)
    .sort((a, b) => BACKING_ORDER.indexOf(a.backing) - BACKING_ORDER.indexOf(b.backing) || a.title.localeCompare(b.title))]));
  const total = model.components.length;

  const GROUP_NAMES = Object.fromEntries(TRACK_GROUPS.map((g) => [g.id, g.name]));
  const famNo = new Map(families.map((f, i) => [f, i + 1]));
  // The columns of every strip: one per family, as wide as its share of the components.
  const famCols = (cell) => families.map((f) => h('div', { class: 'squares__family', style: `--n:${byFamily.get(f).length}`, title: familyName(f) }, cell(f)));
  const rows = [];
  let lastGroup = null;
  TRACKS.forEach((track) => {
    if (track.group !== lastGroup) { rows.push(h('h3', { class: 'measures__group' }, GROUP_NAMES[track.group] || track.group)); lastGroup = track.group; }
    rows.push(measureRow(track));
  });
  function measureRow(track) {
    const n = track.ink === 'unknown' ? null : model.components.filter((c) => c.checks[track.id]).length;
    const squares = h('div', { class: `squares ${INK_CLASS[track.ink]}`, style: ringStyle(track) || null }, famCols((f) =>
      byFamily.get(f).map((c) => {
        const on = track.ink === 'unknown' ? 'unknown' : c.checks[track.id] ? 'on' : 'off';
        return h('a', {
          class: `sq sq--${on}`, href: `/components/${encodeURIComponent(c.id)}`, 'data-route': '', tabindex: '-1',
          title: `${c.title}: ${on === 'on' ? 'yes' : on === 'off' ? 'no' : 'unknown'}`,
        });
      })));
    return h('div', { class: 'measure' },
      h('div', { class: 'measure__head' },
        h('span', { class: 'measure__name' }, ringSwatch(track), ' ', track.title),
        h('p', { class: 'measure__kind' }, `${track.words} Checked by: ${track.checker}${track.when ? `, ${track.when}` : ''}.`)),
      h('span', { class: 'measure__count figures' }, n === null ? 'Unknown' : h('span', {}, h('strong', {}, String(n)), ` of ${total}`)),
      squares);
  }
  // The strips are one chart: its axes are named in its header row, and the
  // families are numbered along the bottom with their names in the key.
  const famAxis = h('div', { class: 'measures__axis', 'aria-hidden': 'true' },
    h('div', { class: 'squares squares--axis' }, famCols((f) => h('span', { class: 'axis-no figures' }, String(famNo.get(f))))));
  const chart = h('figure', { class: 'measures-chart' },
    h('figcaption', { class: 'chart-title' }, `Which of the ${total} components have each kind of check`),
    h('div', { class: 'measures__header' },
      h('span', { class: 'axis-label' }, 'Kind of check, with one square per component beneath'),
      h('span', { class: 'axis-label axis-label--num' }, `Components with it, of ${total}`)),
    h('div', { class: 'measures' }, rows),
    famAxis,
    h('p', { class: 'axis-label axis-label--x' }, `Components, one square each (${total} in all), grouped by family; families numbered left to right`),
    h('p', { class: 'axis-label axis-label--x axis-label--phone' }, `Components, one square each (${total} in all), grouped by family in the order below, families divided by thin rules`),
    h('ol', { class: 'fam-key' }, families.map((f) => h('li', {}, h('span', { class: 'axis-no figures' }, String(famNo.get(f))), `${familyName(f)} (${byFamily.get(f).length})`))));

  // Proved contracts by family: one row per family, a bar of cells per kind.
  const rt = model.rattle;
  let kinds = null;
  if (rt) {
    const maxFam = Math.max(1, ...families.map((f) => byFamily.get(f).reduce((n, c) => n + (c.rattle?.contracts || 0), 0)));
    kinds = h('div', { class: 'table-frame', tabindex: '0', role: 'region', 'aria-label': 'Proved contracts by family' }, h('table', { class: 'table kinds-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Family'), ...KIND_ORDER.map((k) => h('th', { scope: 'col', class: 'num' }, h('span', { class: 'key' }, h('span', { class: `kind-swatch kind-swatch--${k}`, 'aria-hidden': 'true' }), kindLabel(model, k)))), h('th', { scope: 'col', class: 'num' }, 'All contracts'),
        h('th', { scope: 'col', class: 'kinds-table__bar' }, 'Contracts by kind', h('span', { class: 'th-sub' }, `bar length: 0 to ${maxFam} contracts`)))),
      h('tbody', {}, families.map((f) => {
        const members = byFamily.get(f);
        const by = Object.fromEntries(KIND_ORDER.map((k) => [k, members.reduce((n, c) => n + (c.rattle?.byKind[k] || 0), 0)]));
        const all = KIND_ORDER.reduce((n, k) => n + by[k], 0);
        return h('tr', {},
          h('td', {}, familyName(f), h('span', { class: 'cell-sub' }, count(members.length, 'component'))),
          ...KIND_ORDER.map((k) => h('td', { class: 'num figures' }, String(by[k]))),
          h('td', { class: 'num figures' }, h('strong', {}, String(all))),
          h('td', { class: 'kinds-table__bar' }, h('span', { class: 'kind-bar', style: `--share:${all / maxFam}` },
            KIND_ORDER.filter((k) => by[k]).map((k) => h('span', { class: `kind-bar__part kind-swatch--${k}`, style: `flex:${by[k]}`, title: `${by[k]} ${kindLabel(model, k).toLowerCase()}` })))));
      }))));
  }

  const classRows = h('div', { class: 'table-frame', tabindex: '0', role: 'region', 'aria-label': 'Kinds of component' }, h('table', { class: 'table' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'What kind of component'), h('th', { scope: 'col', class: 'num' }, 'How many'))),
    h('tbody', {}, BACKING_ORDER.map((b) => {
      const cls = CLASS_OF_BACKING[b];
      const n = model.components.filter((c) => c.evidenceClass === cls).length;
      return h('tr', {},
        h('td', {}, h('span', { class: 'key' }, backingGlyph(b, 'mark'), classWords('evidence_class', cls)),
          classDescription('evidence_class', cls) ? h('span', { class: 'cell-sub' }, classDescription('evidence_class', cls)) : null),
        h('td', { class: 'num figures' }, String(n)));
    }))));

  const item = (label, value, sub, cls = '') => h('div', { class: `facts__item${cls ? ` ${cls}` : ''}` }, h('dt', {}, label), h('dd', {}, value, sub ? h('span', { class: 'facts__sub' }, sub) : null));
  const kernels = model.components.filter((c) => c.kernelId).length;
  const side = h('aside', { class: 'pg-side pg-side--flow', 'aria-label': 'Totals and films' },
    h('dl', { class: 'facts' },
      item('Components', String(total), `in ${families.length} families`, 'facts__item--key'),
      rt?.totals?.component_contracts != null ? item('Proved contracts inside them', String(rt.totals.component_contracts), 'checked by Rattle') : null,
      item('With a Dafny-proved computation', `${kernels} of ${total}`),
      item('Proved end to end', 'None', null, 'facts__item--no')),
    h('div', { class: 'limit' }, h('span', { class: 'limit__label' }, 'What is not proved'), PROVED_WORDS.limit),
    h('section', { class: 'pg-section pg-late cov-classes', id: 's-classes' }, h('h2', { class: 'pg-h' }, 'What kinds of component there are'), classRows),
    // Kept in view beside the chart and the table: the sections, then the films.
    h('div', { class: 'pg-stick pg-late' },
      h('div', { class: 'pg-toc-wide' }, pageToc([
        { id: 's-checks', title: 'Checks, kind by kind', n: TRACKS.length },
        kinds ? { id: 's-kinds', title: 'Proved contracts by family', n: families.length } : null,
        { id: 's-classes', title: 'What kinds of component there are', n: BACKING_ORDER.length },
      ])),
      h('section', { class: 'pg-section' }, h('h2', { class: 'pg-h' }, 'Films'), filmsBlock('films--compact'))));

  put(page, [
    h('div', { class: 'pg-top' }, h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, 'Coverage'))),
    h('div', { class: 'pg-grid pg-grid--head' },
      h('header', { class: 'pg-head' },
        h('h1', { class: 'page-title' }, 'What is checked, component by component'),
        h('p', { class: 'page-lede' }, `Each row below is one kind of check, and each square is one of the ${total} components, grouped by family. These are the same ${TRACKS.length} rings as on the map, laid out flat. The rows overlap, so their counts do not add up.`),
        h('p', { class: 'pg-note figures' }, `Every result here was saved when it was last run. Read from snapshot ${model.revision.slice(0, 12)}. Click a square to open that component.`)),
      side,
      h('div', { class: 'pg-main' },
        rt ? null : h('p', { class: 'pg-note' }, 'This index has no Rattle records, so the three Rattle rows are unknown.'),
        h('section', { class: 'pg-section', id: 's-checks' }, h('h2', { class: 'pg-h' }, 'Checks, kind by kind'), chart),
        kinds ? h('section', { class: 'pg-section cov-kinds', id: 's-kinds' }, h('h2', { class: 'pg-h' }, 'Proved contracts by family'),
          h('p', { class: 'pg-note' }, `${rt.totals.component_contracts ?? ''} contracts inside components, counted by kind. ${PROVED_WORDS.domain}`),
          kinds) : null)),
  ].filter(Boolean));
  return () => {};
}
