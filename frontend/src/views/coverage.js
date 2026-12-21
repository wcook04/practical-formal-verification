// Coverage, one kind of check at a time: the map's rings, laid out as rows
// of squares, one square per component, grouped by family (after the Lean
// Exposition checks map, site/src/checks/CheckMap.tsx). Each row keeps its
// own count out of every component; the rows overlap and are never added.

import { getModel } from '../data.js';
import { backingGlyph, filmsBlock, h, ringStyle, ringSwatch } from '../dom.js';
import { BACKING_ORDER, CLASS_OF_BACKING, FAMILY_ORDER, KIND_ORDER, PROVED_WORDS, TRACK_GROUPS, TRACKS, classDescription, classWords, count, familyName, kindLabel, setLabels } from '../evidence.js';
import { failure } from './component.js';

const INK_CLASS = { ran: 'ink-ran', stated: 'ink-stated', saved: 'ink-saved', unknown: 'ink-unknown' };

export async function mountCoverage(root, { signal } = {}) {
  const page = h('div', { class: 'page' }, h('p', { class: 'muted', role: 'status' }, 'Loading…'));
  root.append(page);
  let model;
  try {
    model = await getModel({ signal });
    setLabels(model.filters);
  } catch (error) {
    if (signal?.aborted) return () => {};
    page.replaceChildren(failure(error, 'coverage'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Coverage · Practical formal verification';
  const families = [...new Set(model.components.map((c) => c.family))]
    .sort((a, b) => (FAMILY_ORDER.indexOf(a) + 1 || 99) - (FAMILY_ORDER.indexOf(b) + 1 || 99));
  const byFamily = new Map(families.map((f) => [f, model.components.filter((c) => c.family === f)
    .sort((a, b) => BACKING_ORDER.indexOf(a.backing) - BACKING_ORDER.indexOf(b.backing) || a.title.localeCompare(b.title))]));
  const total = model.components.length;

  const GROUP_NAMES = { rattle: 'Proved in Rattle', dafny: 'Proved in Dafny', runs: 'Runs and records' };
  const rows = [];
  let lastGroup = null;
  TRACKS.forEach((track) => {
    if (track.group !== lastGroup) { rows.push(h('h2', { class: 'measures__group' }, GROUP_NAMES[track.group] || track.group)); lastGroup = track.group; }
    rows.push(measureRow(track));
  });
  function measureRow(track) {
    const n = track.ink === 'unknown' ? null : model.components.filter((c) => c.checks[track.id]).length;
    const squares = h('div', { class: `squares ${INK_CLASS[track.ink]}`, style: ringStyle(track) || null }, families.map((f) => h('div', { class: 'squares__family', title: familyName(f) },
      byFamily.get(f).map((c) => {
        const on = track.ink === 'unknown' ? 'unknown' : c.checks[track.id] ? 'on' : 'off';
        return h('a', {
          class: `sq sq--${on}`, href: `/components/${encodeURIComponent(c.id)}`, 'data-route': '', tabindex: '-1',
          title: `${c.title}: ${on === 'on' ? 'yes' : on === 'off' ? 'no' : 'unknown'}`,
        });
      }))));
    return h('div', { class: 'measure' },
      h('div', { class: 'measure__head' },
        h('span', { class: 'measure__name' }, ringSwatch(track), ' ', track.title),
        h('span', { class: 'measure__count' }, n === null ? 'Unknown' : `${n} of ${total}`)),
      h('p', { class: 'measure__kind' }, `${track.words} Checked by: ${track.checker}${track.when ? `, ${track.when}` : ''}.`),
      squares);
  }

  // Proved contracts by family: one row per family, a bar of cells per kind.
  const rt = model.rattle;
  let kinds = null;
  if (rt) {
    const maxFam = Math.max(1, ...families.map((f) => byFamily.get(f).reduce((n, c) => n + (c.rattle?.contracts || 0), 0)));
    kinds = h('table', { class: 'table kinds-table' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Family'), ...KIND_ORDER.map((k) => h('th', { class: 'num' }, h('span', { class: 'key' }, h('span', { class: `kind-swatch kind-swatch--${k}`, 'aria-hidden': 'true' }), kindLabel(model, k)))), h('th', { class: 'num' }, 'Contracts'), h('th', {}, h('span', { class: 'sr-only' }, 'By kind')))),
      h('tbody', {}, families.map((f) => {
        const members = byFamily.get(f);
        const by = Object.fromEntries(KIND_ORDER.map((k) => [k, members.reduce((n, c) => n + (c.rattle?.byKind[k] || 0), 0)]));
        const all = KIND_ORDER.reduce((n, k) => n + by[k], 0);
        return h('tr', {},
          h('td', {}, familyName(f), h('div', { class: 'small muted' }, count(members.length, 'component'))),
          ...KIND_ORDER.map((k) => h('td', { class: 'num figures' }, String(by[k]))),
          h('td', { class: 'num figures' }, h('strong', {}, String(all))),
          h('td', { class: 'kinds-table__bar' }, h('span', { class: 'kind-bar', style: `--share:${all / maxFam}` },
            KIND_ORDER.filter((k) => by[k]).map((k) => h('span', { class: `kind-bar__part kind-swatch--${k}`, style: `flex:${by[k]}`, title: `${by[k]} ${kindLabel(model, k).toLowerCase()}` })))));
      })));
  }

  const classRows = h('table', { class: 'table', style: 'max-width:640px' },
    h('thead', {}, h('tr', {}, h('th', {}, 'What kind of component'), h('th', { class: 'num' }, 'How many'))),
    h('tbody', {}, BACKING_ORDER.map((b) => {
      const cls = CLASS_OF_BACKING[b];
      const n = model.components.filter((c) => c.evidenceClass === cls).length;
      return h('tr', {},
        h('td', {}, h('span', { class: 'key' }, backingGlyph(b, 'mark'), classWords('evidence_class', cls)),
          classDescription('evidence_class', cls) ? h('div', { class: 'small muted' }, classDescription('evidence_class', cls)) : null),
        h('td', { class: 'num' }, String(n)));
    })));

  page.replaceChildren(...[
    h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', {}, 'Coverage')),
    // The intro and the films share one band, films to the right on a wide
    // screen and under the intro on a phone, so the first ring group starts
    // on the first screen.
    h('div', { class: 'coverage-intro' },
      h('div', { class: 'coverage-intro__text' },
        h('h1', { class: 'page-title' }, 'What is checked, component by component'),
        h('p', { class: 'page-lede' }, `Each row below is one kind of check, and each square is one of the ${total} components, grouped by family. These are the same ${TRACKS.length} rings as on the map, laid out flat. The rows overlap, so their counts do not add up.`),
        h('p', { class: 'note figures' }, `Read from snapshot ${model.revision.slice(0, 12)}. Click a square to open that component.`)),
      filmsBlock('films--compact')),
    rt ? null : h('p', { class: 'note' }, 'This index has no Rattle records, so the three Rattle rows are unknown.'),
    h('div', { class: 'measures' }, rows),
    kinds ? h('h2', {}, 'Proved contracts by family') : null,
    kinds ? h('p', { class: 'prose' }, `${rt.totals.component_contracts ?? ''} contracts inside components, counted by kind. ${PROVED_WORDS.domain} ${PROVED_WORDS.limit}`) : null,
    kinds,
    h('h2', {}, 'Where these results come from'),
    h('p', { class: 'prose' }, 'Every result here was saved when it was last run.'),
    h('h2', {}, 'What kinds of component there are'),
    classRows].filter(Boolean));
  return () => {};
}
