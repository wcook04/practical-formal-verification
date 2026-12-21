// Every proved Rattle contract: searchable, filtered by kind, by family or
// by owner (a component, or one of the shared hosts every component uses),
// with the totals stated and the state kept in the URL like the catalogue.
// Below the list, each shared host has its own block: its path through its
// contracts, the contracts themselves and what it leaves open.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, h, put } from '../dom.js';
import { count, familyName, setLabels } from '../evidence.js';
import {
  ALL_KINDS, RATTLE_INTRO, RATTLE_MISSING, allContracts, kindOne, contractHref, hostId, kindCount, kindPlain, kindTitle, loadRattle, overviewRows, rowId,
} from '../rattle.js';
import { codeName, contractGroups, flowList, offRunTag } from './contractparts.js';
import { failure } from './component.js';

const PAGE = 60;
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
    put(page, failure(error, 'contracts'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Contracts · Practical formal verification';
  const rattle = rattleEnv?.data || rows.rattle;
  const trail = h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, 'Contracts'));
  if (!rattle) {
    put(page, trail, h('h1', { class: 'page-title' }, 'Contracts'), h('p', { class: 'state' }, RATTLE_MISSING));
    return () => {};
  }
  const all = allContracts(rows, rattle);
  const t = rattle.totals || {};
  const state = readState(url);
  let shown = PAGE;
  const anchor = decodeURIComponent((url.hash || '').slice(1));

  const searchable = all.some((c) => c.claim);
  const search = h('input', { type: 'search', id: 'ct-find', value: state.q, maxlength: '160', placeholder: searchable ? 'Search by sentence, Python function or name' : 'Search contract names and their owners', autocomplete: 'off', spellcheck: 'false' });
  const sentence = h('p', { class: 'ctl-sentence', 'aria-live': 'polite' });
  const status = h('p', { class: 'ctl-status figures', role: 'status', 'aria-live': 'polite' });
  const list = h('ul', { class: 'rows ct-list', 'aria-label': 'Contracts' });
  const more = h('div', { class: 'more ctl-more' });
  const kindChips = h('div', { class: 'ctl-kinds', role: 'group', 'aria-label': 'Kind' });
  const selects = h('div', { class: 'ctl-selects' });

  const families = [...new Set([...rows.byId.values()].map((r) => r.family).filter(Boolean))];
  const owners = [...rows.byId.values()].sort((a, b) => a.title.localeCompare(b.title, 'en-GB'));
  const ownerTitle = (id) => rows.byId.get(id)?.title || rattle.shared?.find((s) => s.host_id === id)?.label || id;

  function listRow(c) {
    const back = `/contracts${queryOf(state)}`;
    return h('li', { class: `row ctl-row kind--${c.kind}`, id: rowId(c.name) }, h('a', { href: contractHref(c.name, `${back}#${rowId(c.name)}`), 'data-route': '' },
      contractGlyph(c.kind),
      h('span', { class: 'row__title' }, c.claim || codeName(c.name, 'ct-list__name')),
      h('span', { class: 'row__sub ctl-meta' },
        c.symbol ? codeName(c.symbol, 'ctl-meta__fn') : null,
        c.claim ? codeName(c.name, 'ctl-meta__name') : null,
        h('span', { class: 'ctl-meta__owner' }, h('span', { class: 'ctl-meta__kind' }, kindOne(c.kind)), ' in ', c.owner.type === 'shared' ? 'shared code, ' : '', c.ownerTitle),
        offRunTag(c))));
  }

  function chip(key, value, label, n, glyph = null) {
    return h('button', {
      type: 'button', class: `chip ctl-chip kind--${value}`, 'aria-pressed': state[key] === value ? 'true' : 'false', disabled: n === 0 && state[key] !== value ? true : null,
      onclick: () => { state[key] = state[key] === value ? '' : value; shown = PAGE; commit(); },
    }, glyph, label, h('span', { class: 'chip__n' }, String(n)));
  }

  function renderFacets() {
    const base = (omit) => select(all, { ...state, [omit]: '' });
    const kindBase = base('kind');
    const famBase = base('family');
    const ownerBase = base('owner');
    put(kindChips, h('span', { class: 'ctl-label', title: 'The counts include the contracts in shared code' }, 'Kind'),
      ALL_KINDS.filter((k) => all.some((c) => c.kind === k)).map((k) => chip('kind', k, kindTitle(k), kindBase.filter((c) => c.kind === k).length, contractGlyph(k))));
    const familySelect = h('select', { id: 'ct-family', class: 'ct-select', onchange: (e) => { state.family = e.target.value; shown = PAGE; commit(); } },
      h('option', { value: '' }, `Family: every family (${famBase.length})`),
      families.map((f) => h('option', { value: f, selected: state.family === f || null }, `${familyName(f)} (${famBase.filter((c) => c.family === f).length})`)),
      h('option', { value: 'shared', selected: state.family === 'shared' || null }, `Shared code (${famBase.filter((c) => c.owner.type === 'shared').length})`));
    const n = (id) => ownerBase.filter((c) => c.owner.id === id).length;
    const ownerSelect = h('select', { id: 'ct-owner', class: 'ct-select', onchange: (e) => { state.owner = e.target.value; shown = PAGE; commit(); } },
      h('option', { value: '' }, 'Owner: every component and shared part'),
      h('optgroup', { label: 'Shared code' }, (rattle.shared || []).map((s) => h('option', { value: s.host_id, selected: state.owner === s.host_id || null }, `${s.label || s.host_id} (${n(s.host_id)})`))),
      h('optgroup', { label: 'Components' }, owners.map((o) => h('option', { value: o.id, selected: state.owner === o.id || null }, `${o.title} (${n(o.id)})`))));
    const active = KEYS.some((k) => (state[k] || '').trim());
    put(selects,
      h('label', { class: 'ctl-field' }, h('span', { class: 'sr-only' }, 'Family'), familySelect),
      h('label', { class: 'ctl-field' }, h('span', { class: 'sr-only' }, 'Owner'), ownerSelect),
      h('button', { type: 'button', class: 'btn ctl-reset', onclick: reset, disabled: active ? null : true }, 'Reset search and filters'));
  }

  function renderList() {
    const hits = select(all, state);
    if (anchor) {
      const at = hits.findIndex((c) => rowId(c.name) === anchor);
      if (at >= shown) shown = Math.ceil((at + 1) / PAGE) * PAGE;
    }
    put(list, ...hits.slice(0, shown).map(listRow));
    list.hidden = !hits.length;
    status.textContent = hits.length ? `${count(hits.length, 'contract')} ${hits.length === 1 ? 'matches' : 'match'}; showing ${Math.min(shown, hits.length).toLocaleString('en-GB')}.` : 'No contract matches.';
    put(more);
    if (hits.length > shown) more.append(h('button', { type: 'button', class: 'btn', onclick: () => { shown += PAGE; renderList(); } }, `Show ${Math.min(PAGE, hits.length - shown)} more`), h('span', { class: 'ctl-more__left figures' }, `${(hits.length - shown).toLocaleString('en-GB')} not yet shown`));
    const parts = [];
    if (state.q.trim()) parts.push(`matching “${state.q.trim()}”`);
    if (state.kind) parts.push(`kind: ${kindTitle(state.kind).toLowerCase()}`);
    if (state.family) parts.push(`family: ${state.family === 'shared' ? 'shared code' : familyName(state.family)}`);
    if (state.owner) parts.push(`owner: ${ownerTitle(state.owner)}`);
    sentence.textContent = parts.length ? `Contracts ${parts.join('; ')}.` : 'Every contract, listed by component.';
    if (!hits.length) {
      const loose = state.q.trim() ? select(all, { q: state.q }) : [];
      more.append(h('div', { class: 'ctl-empty' },
        h('h2', { class: 'ctl-empty__title' }, state.q.trim() ? `No contract matches “${state.q.trim()}”${parts.length > 1 ? ' with these filters' : ''}` : 'No contract has this combination of filters'),
        h('p', {}, loose.length && parts.length > 1
          ? `${count(loose.length, 'contract')} ${loose.length === 1 ? 'matches' : 'match'} the search on its own; the kind, family or owner filter leaves none.`
          : 'The search reads the sentence saying what each contract checks, its Python function, its name and its owner. Try one word, such as a field name or a function name.'),
        h('div', { class: 'pg-actions' },
          loose.length && parts.length > 1 ? h('button', { type: 'button', class: 'btn btn--ink', onclick: () => { state.kind = ''; state.family = ''; state.owner = ''; shown = PAGE; commit(); } }, 'Keep the search, clear the filters') : null,
          h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset search and filters'))));
    }
  }

  function commit() {
    history.replaceState(history.state, '', writeState(new URL(window.location.href), state).href);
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
    h('dt', {}, contractGlyph(k.id), kindTitle(k.id), k.count != null ? h('span', { class: 'chip__n figures' }, String(k.count)) : null),
    h('dd', {}, kindPlain(k.id) ? `${kindPlain(k.id).replace(/^./, (s) => s.toUpperCase())}.` : (k.description || '')))));

  const stat = (label, value, sub = null, cls = '') => h('div', { class: `facts__item ct-figure${cls ? ` ${cls}` : ''}` }, h('dt', { class: 'ct-figure__label' }, label), h('dd', {}, h('span', { class: 'ct-figure__n figures' }, value), sub ? h('span', { class: 'facts__sub' }, sub) : null));
  const hosts = (rattle.shared || []).map((s) => hostBlock(s, rows.source, state.owner === s.host_id));
  put(page, [
    h('div', { class: 'pg-top' }, trail),
    h('div', { class: 'ctl-top ctl-head' },
      h('header', { class: 'pg-head ctl-intro' },
        h('h1', { class: 'page-title' }, 'Every contract Rattle has proved'),
        h('p', { class: 'page-lede ctl-head__note' }, `${count(t.contracts ?? all.length, 'contract')}: ${count(t.component_contracts ?? 0, 'contract')} inside the ${t.components ?? rows.byId.size} components and ${t.shared_contracts ?? 0} in the shared code they all use. Each checks one small Python function. `,
          hosts.length ? h('a', { href: '#s-shared' }, `The ${count(hosts.length, 'shared part')} are listed after the contracts.`) : null)),
      h('p', { class: 'pg-text ctl-lede' }, RATTLE_INTRO),
      rattle.anti_claim ? h('div', { class: 'limit ct-limit ctl-limit' }, h('span', { class: 'limit__label' }, 'Not proved by any of them'), rattle.anti_claim) : null,
      h('aside', { class: 'pg-side ctl-side', 'aria-label': 'The contracts in numbers' },
        h('dl', { class: 'facts ct-figures ctl-stats' },
          stat('Proved contracts', String(t.contracts ?? all.length), 'checked by Rattle', 'facts__item--key ct-figure--proved'),
          stat('Components with contracts', `${[...rows.byId.values()].filter((r) => r.rattle?.contracts).length} of ${rows.byId.size}`, `${t.component_contracts ?? ''} contracts`),
          stat('Computed values', String(t.values ?? ''), sharedValues(rattle, t)),
          stat('Python functions with a contract', `${(t.bodies_with_contract ?? 0).toLocaleString('en-GB')} of ${(t.function_bodies ?? 0).toLocaleString('en-GB')}`, 'the rest run unproved'),
          stat('Components proved end to end', String(t.components_proved_end_to_end ?? 0), `of ${t.components ?? rows.byId.size}`, 'facts__item--no')))),
    h('div', { class: 'ctl-main' },
      h('section', { class: 'ctl-bar', 'aria-label': 'Search and filters' },
        h('div', { class: 'ctl-bar__row' },
          h('div', { class: 'find ctl-find' }, h('label', { class: 'sr-only', for: 'ct-find' }, 'Search contracts'), search),
          selects),
        kindChips,
        h('div', { class: 'ctl-bar__status' }, status, sentence)),
      list, more,
      h('section', { class: 'pg-section ctl-kindkey', 'aria-labelledby': 'h-kinds' },
        h('h2', { id: 'h-kinds', class: 'pg-h' }, 'The four kinds in the components'), kindsBox)),
    hosts.length ? h('section', { class: 'pg-section ctl-hosts', id: 's-shared', 'aria-labelledby': 'h-shared' },
      h('h2', { id: 'h-shared' }, 'Shared code', h('span', { class: 'pg-h__n' }, `${count(hosts.length, 'part')}, ${count(t.shared_contracts ?? 0, 'contract')}`)),
      h('p', { class: 'pg-note' }, 'Code every component uses: the harness, replay, input projection, JSON, queues, traces, workers, receipt writes, SQLite updates, budgets and priority. Besides the four kinds, the shared code has effect protocol steps, replay priorities, input projections and budget packing steps. Each part is listed with its path through its contracts and what it leaves open.'),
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
      host.open?.length ? h('div', { class: 'ctl-host__open' }, h('h3', { class: 'pg-sub' }, 'Not proved here'), h('ul', {}, host.open.map((o) => h('li', {}, o)))) : null));
}
