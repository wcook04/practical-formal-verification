// Every proved Rattle contract. First the whole set as one figure, the picture
// of every rule sorted by what the rule says, which is also a filter; then
// five to open first; then the list, by
// component, searched and filtered from one slim bar that stays in view; then
// the shared code, one part at a time. The filters live in the URL. How many
// rows were showing and which one was opened live in ctx.memory, so Back
// returns to the same row.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { listbox } from '../controls.js';
import { contractGlyph, h, put } from '../dom.js';
import { count, familyName, setLabels } from '../evidence.js';
import { withTerms } from '../glossary.js';
import { byFamily, ownersInOrder, searchWords, selectContracts } from '../lists.js';
import { SHAPE, SHAPES, shapesOf } from '../rule-shape.js';
import * as thumbs from '../thumbs.js';
import {
  ALL_KINDS, KINDS, RATTLE_MISSING, allContracts, kindOne, contractHref, hostId, kindPlain, kindTitle, loadRattle, overviewRows, rowId,
} from '../rattle.js';
import { flowList } from './contractparts.js';
import { contractField } from './contract-field.js';
import { contractPicks } from './contract-picks.js';
import { failure } from './component.js';
import { backToResults, marked, markedCode, searchBox, welcomeBack } from './listparts.js';

const PAGE = 60;
const KEYS = ['q', 'rule', 'kind', 'family', 'owner'];

// What each part of the shared code is for. The names are the records' own.
const PARTS = {
  crown: 'The steps many components have in common: load the stored inputs, check them against their list of files, run the component’s own tests and write the results. A component gets these checks only if it uses this harness.',
  replay: 'Reruns a component on its stored inputs and checks the new result against the saved one before accepting it.',
  priority: 'When several checks of a rerun fail at once, picks the one to report. The order is fixed.',
  worker: 'Runs a component in a separate Python process with a time limit, and keeps a limited amount of what it prints.',
  writes: 'Saves a result by writing a new file first and swapping it for the old one once the new one is complete.',
  queue: 'Keeps a list of jobs in a small SQLite database: which job is next, who has it, and whether it finished.',
  json: 'Reads JSON files strictly. A file that gives the same key twice is refused.',
  projection: 'Turns a Python value, such as a field of a dictionary, into the true-or-false or whole-number input a contract takes.',
  trace: 'An optional audit that records each jump a Python function makes as it runs, and checks that the compiled code allows it.',
  budget: 'Adds sections to a list in order and skips any that would go over a size limit.',
};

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

const queryOf = (state) => {
  const params = new URLSearchParams();
  for (const k of KEYS) if ((state[k] || '').trim()) params.set(k, state[k].trim());
  const s = params.toString();
  return s ? `?${s}` : '';
};
const number = (n) => Number(n ?? 0).toLocaleString('en-GB');

// The pictures and the sorting read the same texts; one request serves both.
const textsOf = async (signal) => (thumbs.contractTexts ? await thumbs.contractTexts() : (await getEnvelope(apiPath('rattle', 'texts'), { signal })).data).contracts;

export async function mountContracts(root, { url, signal, memory = {} }) {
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
  if (!rattle) {
    put(page, h('h1', { class: 'page-title' }, 'Contracts'), h('p', { class: 'state' }, RATTLE_MISSING));
    return () => {};
  }

  const t = rattle.totals || {};
  const state = readState(url);
  const kindsHere = ALL_KINDS.filter((k) => rattle.rule_index?.some((r) => r.kind === k) ?? true);
  // One order everywhere: the figure's columns, the list and the shared parts.
  const owners = ownersInOrder(allContracts(rows, rattle), ALL_KINDS);
  const all = owners.flatMap((o) => o.contracts);
  const ownerOf = new Map(owners.map((o) => [o.id, o]));
  const families = [...new Set(owners.filter((o) => !o.shared).map((o) => o.family))].sort(byFamily);
  const groupName = (f) => (f === 'shared' ? 'Shared code' : familyName(f));
  const active = () => KEYS.some((k) => (state[k] || '').trim());

  let anchor = '';
  try { anchor = decodeURIComponent((url.hash || '').slice(1)); } catch { /* not a row */ }
  let shown = Math.max(PAGE, Number(memory.shown) || 0);
  const cameTo = anchor || (memory.last ? rowId(memory.last) : '');

  const hrefOf = (c) => contractHref(c.name, `/contracts${queryOf(state)}#${rowId(c.name)}`);
  const hrefPlain = (c) => contractHref(c.name, `/contracts${queryOf(state)}`);

  /* ---- What each rule says ----------------------------------------------------- */
  // Read off the rules' own texts, which arrive a moment after the page. Until
  // then nothing is sorted by rule; a page opened with that filter waits.
  let shapes = null;
  const sorting = textsOf(signal).then((texts) => shapesOf(texts, { signal })).then((found) => {
    if (signal?.aborted) return;
    shapes = found;
    for (const c of all) c.shape = found.get(c.name)?.shape || '';
  });
  if (state.rule && !SHAPE[state.rule]) state.rule = '';
  if (state.rule) { try { await sorting; } catch { state.rule = ''; } if (signal?.aborted) return () => {}; }

  /* ---- The figure ------------------------------------------------------------ */
  const others = (c, same) => (same === null || same === undefined ? null : h('p', { class: 'fld__cardsame figures' }, same ? `${count(same, 'other contract')} ${same === 1 ? 'has' : 'have'} the same picture.` : 'No other contract has this picture.'));
  const field = contractField({
    total: all.length, memory, hrefOf: hrefPlain,
    ways: [
      { id: 'rule', label: 'What the rule says', axis: 'What the rule says', groups: SHAPES.map(({ id, short, label, says }) => ({ id, label: short, full: label, says })) },
      { id: 'kind', label: 'Kind', axis: 'What the function’s answer is used for', groups: kindsHere.map((id) => ({ id, label: kindTitle(id), mark: () => h('span', { class: `lb-mark kind--${id}` }, contractGlyph(id)) })) },
      { id: 'family', label: 'Family', axis: 'Family of the component that calls it', groups: [...families, 'shared'].map((id) => ({ id, label: groupName(id) })) },
    ],
    how: [thumbs.thumbFor('accept_audio_clamp_reference', { size: 76, label: false }), h('p', {}, h('strong', {}, 'Reading a picture. '),
      'Each place in the square is one combination of inputs. Light threads across: the answer there is yes, or a high number. Coloured threads down: no, or a low number. The rule shown says yes in one corner, where both its conditions hold.')],
    card: (c, same) => [
      h('div', { class: 'fld__cardtop' }, thumbs.thumbFor(c.name, { size: 88, label: false }), h('div', {},
        h('p', { class: 'fld__cardrule' }, c.claim || c.name),
        h('p', { class: `fld__cardkind kind--${c.kind}` }, contractGlyph(c.kind), h('span', {}, kindOne(c.kind)), h('span', { class: 'fld__cardowner' }, c.owner.type === 'shared' ? `shared code, ${c.ownerTitle}` : c.ownerTitle)))),
      h('p', { class: 'fld__cardname' }, h('code', {}, c.name)),
      others(c, same),
    ],
    onGroup: (key, id) => { state[key] = id; if (key === 'family') state.owner = ''; commit(); },
  });
  const kindButton = (k, words) => h('button', { type: 'button', class: `kk kind--${k}${words ? '' : ' kk--small'}`, 'data-kind': k, 'aria-pressed': 'false', onclick: () => { state.kind = state.kind === k ? '' : k; commit(); } },
    contractGlyph(k), h('span', { class: 'kk__name' }, kindTitle(k)), ' ', h('span', { class: 'kk__n figures' }), words ? h('span', { class: 'kk__plain' }, words) : null);
  const sharedOnly = kindsHere.filter((k) => !KINDS.includes(k));
  const kindKey = h('div', { class: 'kindkey', role: 'group', 'aria-label': 'Kinds of contract, press one to show only it' },
    KINDS.filter((k) => kindsHere.includes(k)).map((k) => kindButton(k, `${kindPlain(k).replace(/^./, (s) => s.toUpperCase())}.`)),
    sharedOnly.length ? h('div', { class: 'kindkey__rest' }, h('p', { class: 'kindkey__resthead' }, 'Only in shared code'), h('div', { class: 'kindkey__restlist' }, sharedOnly.map((k) => kindButton(k)))) : null);

  /* ---- The bar --------------------------------------------------------------- */
  const search = searchBox({ id: 'ct-find', value: state.q, label: 'Search contracts', placeholder: 'Search: a word, a function, a component', onSearch: (q) => { state.q = q; commit(); } });
  const kindOptions = [{ value: '', label: 'every kind' }, ...kindsHere.map((k) => ({ value: k, label: kindTitle(k), mark: () => h('span', { class: `lb-mark kind--${k}` }, contractGlyph(k)) }))];
  const familyOptions = [{ value: '', label: 'every family' }, ...[...families, 'shared'].map((f) => ({ value: f, label: groupName(f) }))];
  const ownerOptions = [{ value: '', label: 'every component' },
    ...owners.filter((o) => !o.shared).sort((a, b) => a.title.localeCompare(b.title, 'en-GB')).map((o) => ({ value: o.id, label: o.title })),
    ...owners.filter((o) => o.shared).map((o) => ({ value: o.id, label: `Shared code: ${o.title}` }))];
  const ruleOptions = [{ value: '', label: 'any' }, ...SHAPES.map((x) => ({ value: x.id, label: x.short }))];
  const pick = (key, options, label, prefix) => listbox({ value: state[key], options, label, prefix, className: `lb-pick lb-pick--${key}`, onChange: (v) => { state[key] = v; commit(); } });
  const picks = { rule: pick('rule', ruleOptions, 'What the rule says', 'Rule:'), kind: pick('kind', kindOptions, 'Kind', 'Kind:'), family: pick('family', familyOptions, 'Family', 'Family:'), owner: pick('owner', ownerOptions, 'Component', 'In:') };
  const status = h('p', { class: 'lb-count figures', role: 'status', 'aria-live': 'polite' });
  const resetButton = h('button', { type: 'button', class: 'lb-reset', 'aria-label': 'Reset search and filters', onclick: reset }, 'Reset');
  const bar = h('section', { class: 'lb', 'aria-label': 'Search and filters' }, search.el, picks.rule, picks.kind, picks.family, picks.owner, status, resetButton);

  /* ---- The list -------------------------------------------------------------- */
  const list = h('div', { class: 'ct-list', id: 'ct-list' });
  const more = h('div', { class: 'more ctl-more' });
  let hits = [], drawn = 0, words = [];

  function listRow(c) {
    return h('li', { class: `row ctl-row kind--${c.kind}`, id: rowId(c.name) }, h('a', { href: hrefOf(c), 'data-route': '', onclick: () => { memory.last = c.name; } },
      thumbs.thumbFor(c.name, { size: 40, label: false }),
      h('span', { class: 'row__title' }, c.claim ? marked(c.claim, words) : markedCode(c.name, words)),
      h('span', { class: 'row__sub ctl-meta' },
        c.claim ? markedCode(c.name, words, 'ctl-meta__name') : null,
        h('span', { class: 'ctl-meta__fn' }, contractGlyph(c.kind), kindOne(c.kind), c.symbol ? [', called in ', markedCode(c.symbol, words)] : null),
        c.in_ordinary_replay === false ? h('span', { class: 'ctl-meta__off' }, 'Not called in the standard rerun') : null)));
  }
  /** Draw the rows from `drawn` up to `shown`, joining the last component's group where it goes on. */
  function drawRows() {
    const upto = Math.min(shown, hits.length);
    let group = drawn ? list.lastElementChild : null;
    for (; drawn < upto; drawn += 1) {
      const c = hits[drawn], o = ownerOf.get(c.owner.id);
      if (group?.dataset.owner !== c.owner.id) {
        const n = hits.filter((x) => x.owner.id === c.owner.id).length;
        group = h('section', { class: 'lg', 'data-owner': c.owner.id, 'aria-label': `${o.shared ? 'Shared code, ' : ''}${o.title}` },
          h('div', { class: 'lg__head' }, h('h3', { class: 'lg__title' }, o.shared ? h('a', { href: `#${hostId(o.id)}` }, marked(o.title, words)) : h('a', { href: `/components/${encodeURIComponent(o.id)}`, 'data-route': '' }, marked(o.title, words))),
            h('p', { class: 'lg__sub figures' }, groupName(o.family), h('span', { class: 'lg__n' }, n === o.contracts.length ? count(n, 'contract') : `${n} of its ${count(o.contracts.length, 'contract')}`))),
          h('ul', { class: 'rows lg__rows' }));
        list.append(group);
      }
      group.querySelector('ul').append(listRow(c));
    }
  }
  function renderMore() {
    const left = hits.length - drawn;
    if (!hits.length) return put(more, nothing());
    if (!left) return put(more);
    return put(more, h('button', { type: 'button', class: 'btn', onclick: () => {
      const first = drawn;
      shown = Math.min(hits.length, drawn + PAGE);
      memory.shown = shown;
      drawRows();
      renderMore();
      document.getElementById(rowId(hits[first].name))?.querySelector('a')?.focus({ preventScroll: true });
    } }, `Show ${Math.min(PAGE, left)} more`), h('span', { class: 'ctl-more__left figures' }, `${number(drawn)} of ${number(hits.length)} shown`));
  }
  function nothing() {
    const q = state.q.trim(), narrowed = state.rule || state.kind || state.family || state.owner;
    const loose = q && narrowed ? selectContracts(all, { q }) : [];
    return h('div', { class: 'ctl-empty' },
      h('h2', { class: 'ctl-empty__title' }, q ? `No contract matches “${q}”${narrowed ? ' with these filters' : ''}` : 'No contract has this combination of filters'),
      h('p', {}, loose.length ? `${count(loose.length, 'contract')} ${loose.length === 1 ? 'matches' : 'match'} the search without them.`
        : 'The search reads the sentence that says what each contract checks, its name, the Python function that calls it and its component. Try one word, such as “token” or “deadline”.'),
      h('div', { class: 'pg-actions' },
        loose.length ? h('button', { type: 'button', class: 'btn btn--ink', onclick: () => { state.rule = state.kind = state.family = state.owner = ''; commit(); search.input.focus(); } }, 'Keep the search, clear the filters') : null,
        h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset search and filters')));
  }

  /* ---- Drawing after a change --------------------------------------------------- */
  const first = contractPicks({ all, hrefOf: hrefPlain });
  const listHead = h('h2', { class: 'pg-h', id: 'h-list' });
  const listSection = h('section', { class: 'ctl-listing', 'aria-labelledby': 'h-list' }, listHead, list, more);

  function draw() {
    words = searchWords(state.q);
    hits = selectContracts(all, state);
    // Each filter counts what it would keep, given the others.
    const tally = (key, of) => { const n = new Map(); for (const c of selectContracts(all, { ...state, [key]: '' })) n.set(of(c), (n.get(of(c)) || 0) + 1); return n; };
    const byRule = shapes ? tally('rule', (c) => c.shape) : null, byKind = tally('kind', (c) => c.kind), byFam = tally('family', (c) => (c.owner.type === 'shared' ? 'shared' : c.family)), byOwner = tally('owner', (c) => c.owner.id);
    for (const [options, n] of [...(byRule ? [[ruleOptions, byRule]] : []), [kindOptions, byKind], [familyOptions, byFam], [ownerOptions, byOwner]]) for (const o of options) o.count = o.value ? n.get(o.value) || 0 : [...n.values()].reduce((a, b) => a + b, 0);
    for (const b of kindKey.querySelectorAll('[data-kind]')) {
      const n = byKind.get(b.dataset.kind) || 0;
      b.querySelector('.kk__n').textContent = String(n);
      b.setAttribute('aria-pressed', String(state.kind === b.dataset.kind));
      b.classList.toggle('is-empty', !n);
    }
    for (const k of ['rule', 'kind', 'family', 'owner']) { picks[k].set(state[k]); picks[k].classList.toggle('is-set', Boolean(state[k])); }
    status.textContent = active() ? `${number(hits.length)} of ${number(all.length)} match` : `${number(all.length)} contracts`;
    resetButton.disabled = !active();
    put(listHead, active() ? `${count(hits.length, 'contract')} that ${hits.length === 1 ? 'matches' : 'match'}` : 'Every contract, by component');
    listHead.hidden = !hits.length;
    if (first) first.hidden = active();
    field.update(active() ? new Set(hits) : null, { ...state });
    if (anchor) { const at = hits.findIndex((c) => rowId(c.name) === anchor); if (at >= shown) shown = Math.ceil((at + 1) / PAGE) * PAGE; }
    put(list);
    drawn = 0;
    drawRows();
    renderMore();
  }
  function commit() {
    anchor = '';
    shown = PAGE;
    memory.shown = shown;
    memory.last = '';
    history.replaceState(history.state, '', writeState(new URL(window.location.href), state).href);
    const deep = listSection.getBoundingClientRect().top < bar.getBoundingClientRect().bottom;
    draw();
    if (deep) backToResults(listSection, bar);
  }
  function reset() {
    for (const k of KEYS) state[k] = '';
    search.input.value = '';
    commit();
    search.input.focus({ preventScroll: true });
  }

  const hosts = owners.filter((o) => o.shared).map((o) => hostBlock(rattle.shared.find((s) => s.host_id === o.id), o, state.owner === o.id, hrefPlain));
  const parts = t.component_contracts ?? all.filter((c) => c.owner.type !== 'shared').length, sharedN = t.shared_contracts ?? all.length - parts;
  const term = (n, label, cls = '') => h('span', { class: `sum__term${cls}` }, h('span', { class: 'ct-figure__n figures' }, number(n)), h('span', { class: 'sum__label' }, label));
  put(page,
    h('header', { class: 'ctl-head' },
      h('h1', { class: 'page-title' }, `${number(t.contracts ?? all.length)} contracts, each proved for every possible input`),
      h('p', { class: 'page-lede ctl-lede' }, withTerms('A {contract} is a small function and a rule that says what it must return. The {prover} {rattle|Rattle} has proved that each function here follows its rule, whatever inputs it is given.')),
      h('div', { class: 'ctl-sums' },
        h('p', { class: 'sum' }, term(t.contracts ?? all.length, 'contracts', ' sum__term--total'), h('span', { class: 'sum__op' }, '='), term(parts, `in the ${t.components ?? rows.byId.size} components`), h('span', { class: 'sum__op' }, '+'), term(sharedN, 'in shared code')),
        t.values != null ? h('p', { class: 'sum__note' }, `${number(t.values)} of the ${number(t.contracts ?? all.length)} compute a number, such as a total. Most of the others answer yes or no.`) : null,
        t.bodies_with_contract != null ? h('p', { class: 'sum__note' }, withTerms(`{function|Python functions} that call a proved contract: ${number(t.bodies_with_contract)} of ${number(t.function_bodies)}. No Python function body is itself proved.`)) : null)),
    h('div', { class: 'ctl-main' }, bar, field.el, kindKey, first, listSection),
    hosts.length ? h('section', { class: 'pg-section ctl-hosts', id: 's-shared', 'aria-labelledby': 'h-shared' },
      h('h2', { id: 'h-shared' }, 'What the shared code is for'),
      h('p', { class: 'pg-note' }, `${count(hosts.length, 'part')} of the program belong to no single component. Open one for its contracts, the order they are used in and what is not proved about it.`),
      h('div', { class: 'ctl-hosts__list' }, hosts)) : null);
  draw();
  picks.rule.hidden = !shapes;
  sorting.then(() => {
    if (signal?.aborted) return;
    picks.rule.hidden = false;
    draw();
    const n = (id) => all.filter((c) => c.shape === id).length;
    field.start(all.map((c) => ({
      c, group: { rule: c.shape, kind: c.kind, family: c.owner.type === 'shared' ? 'shared' : c.family }, run: shapes.get(c.name).conditions,
    })), withTerms(`${number(n('every'))} of them say the same thing: answer yes only when every condition holds. ${number(all.length - n('every'))} say something else.`));
  }).catch((error) => { if (!signal?.aborted) field.fail(error); });
  if (cameTo) welcomeBack(document.getElementById(cameTo)?.closest('.ctl-row'));
  return () => { search.stop(); field.destroy(); };
}

/** One part of the shared code: what it is for, then what is inside, which opens. */
function hostBlock(host, owner, open, hrefOf) {
  const steps = flowList(host.flow);
  return h('details', { class: 'ctl-host', id: hostId(host.host_id), open: open || null },
    h('summary', {},
      h('span', { class: 'ctl-host__label' }, owner.title),
      h('span', { class: 'ctl-host__what' }, PARTS[host.host_id] || ''),
      h('span', { class: 'ctl-host__marks', 'aria-hidden': 'true' }, owner.contracts.map((c) => h('span', { class: `kind--${c.kind}` }, contractGlyph(c.kind)))),
      h('span', { class: 'ctl-host__n figures' }, count(owner.contracts.length, 'contract'))),
    h('div', { class: `ctl-host__body${steps || host.open?.length ? '' : ' ctl-host__body--one'}` },
      h('div', {}, h('h3', {}, 'Its contracts'), h('ul', { class: 'ctl-host__rules' }, owner.contracts.map((c) => h('li', { class: `kind--${c.kind}` }, h('a', { href: hrefOf(c), 'data-route': '' }, contractGlyph(c.kind), h('span', {}, c.claim || c.name)))))),
      steps || host.open?.length ? h('div', {},
        steps ? [h('h3', {}, 'How it works, step by step'), steps] : null,
        host.open?.length ? [h('h3', {}, 'Not proved here'), h('ul', { class: 'ctl-host__open' }, host.open.map((o) => h('li', {}, o)))] : null) : null));
}
