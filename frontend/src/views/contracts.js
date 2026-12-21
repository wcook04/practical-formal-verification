// Every proved Rattle contract: searchable, filtered by kind, by family or
// by owner (a component, or one of the shared hosts every component uses),
// with the totals stated and the state kept in the URL like the catalogue.
// Below the list, each shared host has its own block: its path through its
// contracts, the contracts themselves and what it leaves open.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, h } from '../dom.js';
import { count, familyName, setLabels } from '../evidence.js';
import {
  ALL_KINDS, RATTLE_INTRO, RATTLE_MISSING, allContracts, kindOne, contractHref, hostId, kindCount, kindPlain, kindTitle, loadRattle, overviewRows, rowId,
} from '../rattle.js';
import { contractGroups, figures, flowList, offRunTag } from './contractparts.js';
import { failure } from './component.js';

const PAGE = 50;
const KEYS = ['q', 'kind', 'family', 'owner'];

export function readState(url) {
  const out = {};
  for (const k of KEYS) out[k] = (url.searchParams.get(k) || '').slice(0, 160);
  return out;
}

export function writeState(url, state) {
  const next = new URL(url.href);
  for (const k of KEYS) {
    const v = (state[k] || '').trim();
    if (v) next.searchParams.set(k, v); else next.searchParams.delete(k);
  }
  next.hash = '';
  return next;
}

/** The contracts a state selects, in list order. Exported for tests. */
export function select(all, state) {
  const q = (state.q || '').trim().toLowerCase();
  return all.filter((c) => (!state.kind || c.kind === state.kind)
    && (!state.family || (state.family === 'shared' ? c.owner.type === 'shared' : c.family === state.family))
    && (!state.owner || c.owner.id === state.owner)
    && (!q || [c.name, c.symbol, c.claim, c.ownerTitle, c.owner.id].join('\n').toLowerCase().includes(q)));
}

export async function mountContracts(root, { url, signal }) {
  const page = h('div', { class: 'page page--wide ctl' }, h('p', { class: 'muted', role: 'status' }, 'Loading the contracts…'));
  root.append(page);
  let rows, rattleEnv;
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let meta;
      [rows, rattleEnv, meta] = await Promise.all([overviewRows({ signal }), loadRattle({ signal }), getEnvelope(apiPath(), { signal })]);
      setLabels(meta.data.component_filters);
      if (!rattleEnv || rattleEnv.revision === rows.revision) break;
      if (attempt === 1) throw new ApiError('revision', 'The index changed while loading.');
    }
  } catch (error) {
    if (signal?.aborted) return () => {};
    page.replaceChildren(failure(error, 'contracts'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Contracts · Practical formal verification';
  const rattle = rattleEnv?.data || rows.rattle;
  const trail = h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', {}, 'Contracts'));
  if (!rattle) {
    page.replaceChildren(trail, h('h1', { class: 'page-title' }, 'Contracts'), h('p', { class: 'state' }, RATTLE_MISSING));
    return () => {};
  }
  const all = allContracts(rows, rattle);
  const t = rattle.totals || {};
  const state = readState(url);
  let shown = PAGE;
  const anchor = decodeURIComponent((url.hash || '').slice(1));

  const searchable = all.some((c) => c.claim);
  const search = h('input', { type: 'search', id: 'ct-find', value: state.q, maxlength: '160', placeholder: searchable ? 'Search by what a contract checks, its Python function or its name…' : 'Search contract names and their owners…', autocomplete: 'off', spellcheck: 'false' });
  const sentence = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const status = h('p', { class: 'small muted figures', role: 'status', 'aria-live': 'polite' });
  const list = h('ul', { class: 'rows ct-list', 'aria-label': 'Contracts' });
  const more = h('div', { class: 'more' });
  const facets = h('div', {});

  const families = [...new Set([...rows.byId.values()].map((r) => r.family).filter(Boolean))];
  const owners = [...rows.byId.values()].sort((a, b) => a.title.localeCompare(b.title, 'en-GB'));
  const ownerTitle = (id) => rows.byId.get(id)?.title || rattle.shared?.find((s) => s.host_id === id)?.label || id;

  function listRow(c) {
    const back = `/contracts${queryOf(state)}`;
    return h('li', { class: 'row', id: rowId(c.name) }, h('a', { href: contractHref(c.name, `${back}#${rowId(c.name)}`), 'data-route': '' },
      contractGlyph(c.kind),
      h('span', { class: 'row__title' }, c.claim || h('code', { class: 'ct-list__name' }, c.name)),
      h('span', { class: 'row__sub' },
        c.symbol ? [h('code', {}, c.symbol), ' · '] : null,
        c.claim ? [h('code', {}, c.name), ' · '] : null,
        `${kindOne(c.kind)} · ${c.owner.type === 'shared' ? 'shared code: ' : ''}${c.ownerTitle}`,
        offRunTag(c))));
  }

  function chip(key, value, label, n, glyph = null) {
    return h('button', {
      type: 'button', class: 'chip', 'aria-pressed': state[key] === value ? 'true' : 'false',
      onclick: () => { state[key] = state[key] === value ? '' : value; shown = PAGE; commit(); },
    }, glyph, label, h('span', { class: 'chip__n' }, String(n)));
  }

  function renderFacets() {
    const base = (omit) => select(all, { ...state, [omit]: '' });
    const kindBase = base('kind');
    const famBase = base('family');
    const ownerSelect = h('select', { id: 'ct-owner', class: 'ct-select', onchange: (e) => { state.owner = e.target.value; shown = PAGE; commit(); } },
      h('option', { value: '' }, 'All components and shared code'),
      h('optgroup', { label: 'Shared code' }, (rattle.shared || []).map((s) => h('option', { value: s.host_id, selected: state.owner === s.host_id || null }, `${s.label || s.host_id} (${s.contracts})`))),
      h('optgroup', { label: 'Components' }, owners.map((o) => h('option', { value: o.id, selected: state.owner === o.id || null }, `${o.title} (${o.rattle?.contracts ?? 0})`))));
    facets.replaceChildren(
      h('div', { class: 'facet', role: 'group', 'aria-label': 'Kind' }, h('h3', {}, 'Kind'),
        h('p', { class: 'small muted facet__note' }, `One kind at a time. Counts include the ${t.shared_contracts ?? 0} contracts in shared code.`),
        h('div', { class: 'facet__choices' }, ALL_KINDS.filter((k) => all.some((c) => c.kind === k)).map((k) => chip('kind', k, kindTitle(k), kindBase.filter((c) => c.kind === k).length, contractGlyph(k))))),
      h('div', { class: 'facet', role: 'group', 'aria-label': 'Family' }, h('h3', {}, 'Family'),
        h('div', { class: 'facet__choices' },
          families.map((f) => chip('family', f, familyName(f), famBase.filter((c) => c.family === f).length)),
          chip('family', 'shared', 'Shared code', famBase.filter((c) => c.owner.type === 'shared').length))),
      h('div', { class: 'facet' }, h('h3', {}, h('label', { for: 'ct-owner' }, 'Owner')), ownerSelect),
      h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset search and filters'));
  }

  function renderList() {
    const hits = select(all, state);
    if (anchor) {
      const at = hits.findIndex((c) => rowId(c.name) === anchor);
      if (at >= shown) shown = Math.ceil((at + 1) / PAGE) * PAGE;
    }
    list.replaceChildren(...hits.slice(0, shown).map(listRow));
    status.textContent = hits.length ? `${count(hits.length, 'contract')} ${hits.length === 1 ? 'matches' : 'match'}; showing ${Math.min(shown, hits.length)}.` : 'No contract matches.';
    more.replaceChildren();
    if (hits.length > shown) more.append(h('button', { type: 'button', class: 'btn', onclick: () => { shown += PAGE; renderList(); } }, `Show ${Math.min(PAGE, hits.length - shown)} more`));
    if (!hits.length) more.append(h('div', { class: 'state' }, 'Nothing in this snapshot matches. ', h('button', { type: 'button', class: 'textbtn', onclick: reset }, 'Reset search and filters')));
    const parts = [];
    if (state.q.trim()) parts.push(`matching “${state.q.trim()}”`);
    if (state.kind) parts.push(`kind: ${kindTitle(state.kind).toLowerCase()}`);
    if (state.family) parts.push(`family: ${state.family === 'shared' ? 'shared code' : familyName(state.family)}`);
    if (state.owner) parts.push(`owner: ${ownerTitle(state.owner)}`);
    sentence.textContent = parts.length ? `Showing contracts ${parts.join('; ')}.` : 'Showing every contract.';
  }

  function commit() {
    history.replaceState(null, '', writeState(new URL(window.location.href), state).href);
    renderFacets();
    renderList();
  }
  function reset() {
    for (const k of KEYS) state[k] = '';
    search.value = '';
    shown = PAGE;
    commit();
  }
  let debounce = 0;
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.q = search.value; shown = PAGE; commit(); }, 200);
  });

  const kindsBox = h('dl', { class: 'ct-kinds' }, (rattle.kinds?.length ? rattle.kinds : ALL_KINDS.slice(0, 4).map((id) => ({ id }))).map((k) => h('div', { class: `ct-kinds__row kind--${k.id}` },
    h('dt', {}, contractGlyph(k.id), kindTitle(k.id), k.count != null ? h('span', { class: 'chip__n figures' }, ` ${k.count}`) : null),
    h('dd', {}, kindPlain(k.id) ? `${kindPlain(k.id).replace(/^./, (s) => s.toUpperCase())}.` : (k.description || '')))));

  const hosts = (rattle.shared || []).map((s) => hostBlock(s, rows.source, state.owner === s.host_id));
  page.replaceChildren(...[
    trail,
    h('header', { class: 'ctl-head' },
      h('h1', { class: 'page-title' }, 'Contracts'),
      h('div', { class: 'ctl-head__grid' },
        h('div', {},
          h('p', { class: 'page-lede' }, RATTLE_INTRO),
          h('p', { class: 'small' }, `This page lists every contract Rattle has proved in the backend: ${count(t.contracts ?? all.length, 'contract')}, ${count(t.component_contracts ?? 0, 'contract')} inside the ${t.components ?? rows.byId.size} components and ${t.shared_contracts ?? 0} in the shared code they all use.`)),
        figures([
          { label: 'Proved contracts', value: String(t.contracts ?? all.length), note: 'checked by Rattle', tone: 'proved' },
          { label: 'Components with contracts', value: `${[...rows.byId.values()].filter((r) => r.rattle?.contracts).length} of ${rows.byId.size}`, note: `${t.component_contracts ?? ''} contracts` },
          { label: 'Computed values', value: String(t.values ?? ''), note: sharedValues(rattle, t) },
          { label: 'Python functions with a contract', value: `${(t.bodies_with_contract ?? 0).toLocaleString('en-GB')} of ${(t.function_bodies ?? 0).toLocaleString('en-GB')}`, note: 'the rest run unproved' },
          { label: 'Components proved end to end', value: String(t.components_proved_end_to_end ?? 0), note: `of ${t.components ?? rows.byId.size}`, tone: 'limit' },
        ]))),
    h('div', { class: 'ctl-grid' },
      h('section', { class: 'ctl-find', 'aria-label': 'Search and filters' },
        h('div', { class: 'find', style: 'margin-top:0' }, h('label', { class: 'sr-only', for: 'ct-find' }, 'Search contracts'), search),
        h('details', { class: 'ctl-filters', open: matchMedia('(min-width: 1000px)').matches || state.kind || state.family || state.owner ? '' : null }, h('summary', { class: 'ctl-side__title' }, 'Filters'), facets)),
      h('div', { class: 'ctl-main' }, sentence, status, list, more),
      h('aside', { class: 'ctl-side', 'aria-label': 'About the contracts' },
        (rattle.shared || []).length ? [h('h2', { class: 'ctl-side__title' }, 'Shared code'),
          h('p', { class: 'small muted', style: 'margin:0 0 0.4rem' }, `${count(t.shared_contracts ?? 0, 'contract')} in code every component uses, in ${count(rattle.shared.length, 'part')}. Each part opens below the list.`),
          h('ul', { class: 'ctl-hostlinks' }, rattle.shared.map((s) => h('li', {}, h('a', { href: `#${hostId(s.host_id)}`, onclick: (e) => { e.preventDefault(); openHost(s.host_id); } }, s.label || s.host_id), h('span', { class: 'chip__n figures' }, ` ${s.contracts}`))))] : null,
        h('h2', { class: 'ctl-side__title' }, 'The four kinds in the components'), kindsBox,
        h('p', { class: 'note' }, 'The shared code also has effect protocol steps, replay priorities, input projections and budget packing steps; each shared part below lists which.'),
        rattle.anti_claim ? h('div', { class: 'limit ct-limit' }, h('span', { class: 'limit__label' }, 'Not proved by any of them'), rattle.anti_claim) : null)),
    hosts.length ? h('section', { class: 'ctl-hosts', id: 's-shared', 'aria-labelledby': 'h-shared' },
      h('h2', { id: 'h-shared' }, `Shared code (${count(hosts.length, 'part')}, ${count(t.shared_contracts ?? 0, 'contract')})`),
      h('p', { class: 'small muted ctl-hosts__lede' }, 'Code every component uses: the harness, replay, input projection, JSON, queues, traces, workers, receipt writes, SQLite updates, budgets and priority. Each part is listed with its path through its contracts and what it leaves open.'),
      h('div', { class: 'ctl-hosts__grid' }, hosts)) : null].filter(Boolean));
  function openHost(id) {
    const el = document.getElementById(hostId(id));
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.querySelector('summary')?.focus({ preventScroll: true });
  }
  commit();
  return () => { clearTimeout(debounce); };
}

/** "99 in components, 12 in shared code", from the shared parts' own counts. */
function sharedValues(rattle, t) {
  const shared = (rattle.shared || []).reduce((n, s) => n + (s.values || 0), 0);
  if (!shared || t.values == null) return `${t.value_postconditions ?? ''} postconditions`;
  return `${t.values - shared} in components, ${shared} in shared code; ${t.value_postconditions ?? ''} postconditions`;
}

const queryOf = (state) => {
  const params = new URLSearchParams();
  for (const k of KEYS) if ((state[k] || '').trim()) params.set(k, state[k].trim());
  const s = params.toString();
  return s ? `?${s}` : '';
};

function hostBlock(host, source, open) {
  const back = `/contracts?${new URLSearchParams({ owner: host.host_id })}`;
  const rules = host.rules || (host.rule_names || []).map((name) => ({ name, kind: '' }));
  return h('details', { class: 'ctl-host', id: hostId(host.host_id), open: open || null },
    h('summary', {},
      h('span', { class: 'ctl-host__label' }, host.label || host.host_id),
      h('span', { class: 'ctl-host__n figures' }, count(host.contracts ?? rules.length, 'contract'), host.values ? `, ${kindCount('values', host.values)}` : '')),
    h('div', { class: 'ctl-host__body' },
      host.flow?.length ? [h('h3', {}, 'The path through its contracts'), flowList(host.flow)] : null,
      host.rules ? contractGroups(rules, { source, back }) : h('ul', { class: 'ref-list' }, rules.map((r) => h('li', {}, h('a', { href: contractHref(r.name, `${back}#${hostId(host.host_id)}`), 'data-route': '' }, h('code', {}, r.name))))),
      host.open?.length ? h('div', { class: 'limit ct-limit' }, h('span', { class: 'limit__label' }, 'Not proved here'), h('ul', {}, host.open.map((o) => h('li', {}, o)))) : null));
}
