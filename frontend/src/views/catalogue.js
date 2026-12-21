// The 88 components, one row each: what the program does, the program itself
// as a strip of its real lines on one scale for the whole page, with the
// lines that call a proved function and the pictures of those functions'
// rules, and its size and other checks in words. Everything is read once, so
// searching and sorting are immediate. Search, filters and order live in the
// URL.

import { apiPath, getEnvelope } from '../api.js';
import { getModel } from '../data.js';
import { listbox } from '../controls.js';
import { contractGlyph, h, put, svg } from '../dom.js';
import { BACKING_ORDER, CLASS_OF_BACKING, classWords, count, familyName, setLabels } from '../evidence.js';
import { withTerms } from '../glossary.js';
import { CHECK_FILTERS, COMPONENT_SORTS, byFamily, rowText, searchWords, selectComponents, sentences } from '../lists.js';
import { EASE, MS, reduced, tween } from '../motion.js';
import { KINDS, contractHref, kindCount, kindOne, kindTitle, listWords, loadRattle } from '../rattle.js';
import { programsById } from '../strip-layout.js';
import { thumbFor } from '../thumbs.js';
import { failure } from './component.js';
import { backToResults, marked, markedCode, searchBox, welcomeBack } from './listparts.js';
import { PER, programStrips } from './program-strips.js';

const KEYS = ['q', 'family', 'evidence_class', 'check', 'sort'];
// The records' names for the kinds of program are the project's own terms.
const PROGRAM = {
  algorithmic_projection: 'Computes a result from its inputs',
  bounded_runtime_computation: 'Computes within a time or size limit',
  external_subprocess_witness: 'Runs an outside program',
  semantic_validator: 'Checks its input against a format',
  verified_macro_body_import: 'Runs a copy of published code',
};
const programWords = (id) => PROGRAM[id] || classWords('evidence_class', id);
const ring = () => svg('svg', { class: 'cat-ring', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }, svg('circle', { cx: 6, cy: 6, r: 4.2 }));
const rowId = (id) => `cat-${String(id).replace(/[^A-Za-z0-9_.-]/g, '_')}`;

export async function mountCatalogue(root, { url, signal, memory = {} }) {
  const page = h('div', { class: 'page page--wide cat' }, h('p', { class: 'muted', role: 'status' }, 'Loading the components…'));
  root.append(page);
  let model, programs = new Map();
  try {
    // An older index serves no source files: the rows then stand without strips.
    const [m, served] = await Promise.all([getModel({ signal }), getEnvelope(apiPath('programs'), { signal }).catch(() => null)]);
    model = m;
    programs = programsById(served?.data);
    setLabels(model.filters);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, 'components'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Components · Practical formal verification';

  const all = model.components.map((c) => ({ ...c, lines: programs.get(c.id)?.lines || 0 })), total = all.length, totals = model.rattle?.totals || {};
  const kernelById = model.kernelById;
  const state = Object.fromEntries(KEYS.map((k) => [k, (url.searchParams.get(k) || '').slice(0, 160)]));
  const active = () => ['q', 'family', 'evidence_class', 'check'].some((k) => state[k].trim());
  let words = [];

  /* ---- The bar ----------------------------------------------------------------- */
  const search = searchBox({ id: 'cat-find', value: state.q, label: 'Search components', placeholder: 'Search names and descriptions', onSearch: (q) => { state.q = q; commit(); } });
  const present = (get) => new Set(all.map(get));
  const familyOptions = [{ value: '', label: 'every family' }, ...[...present((c) => c.family)].sort(byFamily).map((f) => ({ value: f, label: familyName(f) }))];
  const classes = BACKING_ORDER.map((b) => CLASS_OF_BACKING[b]).filter((id) => present((c) => c.evidenceClass).has(id));
  const classOptions = [{ value: '', label: 'any' }, ...classes.map((id) => ({ value: id, label: programWords(id) }))];
  const checkOptions = [{ value: '', label: 'any' }, ...CHECK_FILTERS.map((f) => ({ value: f.id, label: f.label }))];
  const pick = (key, options, label, prefix, move = false) => listbox({ value: state[key], options, label, prefix, className: `lb-pick lb-pick--${key}`, onChange: (v) => { state[key] = v; commit({ move }); } });
  const picks = {
    family: pick('family', familyOptions, 'Family', 'Family:'),
    evidence_class: pick('evidence_class', classOptions, 'What the program does', 'Does:'),
    check: pick('check', checkOptions, 'Other checks', 'Other checks:'),
    sort: pick('sort', COMPONENT_SORTS.map((s) => ({ value: s.id, label: s.label })), 'Sorted by', 'Sorted by:', true),
  };
  const status = h('p', { class: 'lb-count figures', role: 'status', 'aria-live': 'polite' });
  const resetButton = h('button', { type: 'button', class: 'lb-reset', 'aria-label': 'Reset search and filters', onclick: reset }, 'Reset');
  const bar = h('section', { class: 'lb', 'aria-label': 'Search, filters and order' }, search.el, picks.family, picks.evidence_class, picks.check, picks.sort, status, resetButton);

  /* ---- One row ------------------------------------------------------------------- */
  const kinds = new Map(all.flatMap((c) => (c.rattle?.rules || []).map((x) => [x.name, x.kind])));
  const strips = programStrips({ programs, kindOf: (name) => kinds.get(name), sizes: () => (window.innerWidth >= 1900 ? { strip: 36, size: 24, gap: 3, tie: 11 } : { strip: 27, size: window.innerWidth < 480 ? 14 : 17, gap: 2, tie: 9 }) });
  // Another size of picture: every row is made again.
  const wide = window.matchMedia('(min-width: 1900px)');
  const resize = () => draw();
  wide.addEventListener('change', resize);
  const num = (n) => Number(n || 0).toLocaleString('en-GB');
  function strip(c) {
    if (!c.lines) return h('span', { class: 'cat-strip cat-strip--none' }, 'Its source is missing from this index.');
    const by = c.rattle?.byKind || {}, n = c.rattle?.contracts || 0;
    return strips.strip(c.id, `${num(c.lines)} lines of Python with ${count(n, 'proved contract')}: ${listWords(KINDS.filter((k) => by[k]).map((k) => kindCount(k, by[k])))}`);
  }
  function others(c) {
    return [
      c.kernelId ? h('span', { class: 'cat-also cat-also--dafny' }, ring(), 'One proof in Dafny too') : null,
      c.checks.lean ? h('span', { class: 'cat-also' }, 'A saved run of Lean') : null,
      c.checks.backends === false ? h('span', { class: 'cat-also cat-also--not' }, 'No rerun with both Rattle versions') : null,
    ].filter(Boolean);
  }
  const query = () => { const p = new URLSearchParams(); for (const k of KEYS) if (state[k].trim()) p.set(k, state[k].trim()); const s = p.toString(); return s ? `?${s}` : ''; };
  const here = (c) => `/catalogue${query()}#${rowId(c.id)}`;
  function row(c) {
    const why = sentences(c.plain || c.summary)[0], { said, id } = rowText(c, words);
    const bodies = c.rattle?.functionBodies || 0, withOne = c.rattle?.withContract || 0, also = others(c);
    return h('li', { class: 'row cat-row', id: rowId(c.id), 'data-id': c.id },
      h('div', { class: 'cat-row__what' },
        h('a', { class: 'row__title', href: `/components/${encodeURIComponent(c.id)}?${new URLSearchParams({ from: here(c) })}`, 'data-route': '', onclick: () => { memory.last = c.id; } }, marked(c.title, words)),
        h('span', { class: 'row__sub' }, why && why !== said ? h('span', { class: 'cat-why' }, marked(why, words), ' ') : null, marked(said, words), id ? [' ', markedCode(c.id, words)] : null)),
      strip(c),
      h('p', { class: 'cat-row__facts figures' },
        h('span', { class: 'cat-facts__main' }, h('b', { class: 'cat-n' }, String(c.rattle?.contracts || 0)), ` ${count(c.rattle?.contracts || 0, 'contract').replace(/^\S+ /, '')}, `, h('b', {}, num(c.lines)), ' lines'),
        h('span', {}, `${withOne} of ${count(bodies, 'function')} ${bodies && withOne === 1 ? 'calls' : 'call'} one`), also));
  }

  /* ---- The list ------------------------------------------------------------------- */
  const list = h('ul', { class: 'rows cat-rows', 'aria-label': 'Components' });
  const empty = h('div', { class: 'ctl-empty', hidden: true });
  const ticks = Array.from({ length: Math.floor(PER / 1000) + 1 }, (_, i) => i * 1000);
  const columns = h('div', { class: 'cat-columns' },
    h('span', { class: 'cat-columns__what' }, 'What it does'),
    h('div', { class: 'cat-columns__strip' },
      h('div', { class: 'cat-columns__says' }, h('p', {}, h('b', {}, 'Its Python, first line to last.'), ' Coloured lines call proved functions. Below, the pictures of their rules.'),
        h('p', { class: 'cat-key' }, KINDS.map((k) => h('span', { class: `cat-key__kind kind--${k}` }, h('i', { 'aria-hidden': 'true' }), kindTitle(k).toLowerCase())), h('span', { class: 'cat-key__kind' }, ring(), 'proved in Dafny'))),
      h('div', { class: 'cat-axis figures', 'aria-label': `Scale: lines of Python, 0 to ${num(PER)}` }, ticks.map((t, i) => h('span', { style: `left:${(t / PER) * 100}%` }, i === ticks.length - 1 ? `${num(t)} lines` : num(t))))),
    h('span', { class: 'cat-columns__facts' }, 'Size and checks'));
  const results = h('section', { class: 'cat-list', 'aria-label': 'Components' }, columns, list, empty);

  /* ---- Reading one line of a strip ------------------------------------------------ */
  // The rule whose picture is under the pointer, in words, and a link to it.
  const card = h('div', { class: 'fld__card cat-card', hidden: true });
  const go = h('a', { class: 'fld__go', 'data-route': '', tabindex: '-1', 'aria-hidden': 'true', hidden: true });
  results.append(card, go);
  let read = null, claims = null;
  function rest() {
    if (read) strips.light(read.el, null);
    read = null;
    card.hidden = go.hidden = true;
  }
  function tell() {
    const { mark } = read, kind = kinds.get(mark.name);
    const claim = mark.dafny ? 'A larger computation of this program, proved in Dafny.' : claims?.get(mark.name) || '';
    put(card, h('div', { class: mark.dafny ? '' : 'fld__cardtop' }, mark.dafny ? null : thumbFor(mark.name, { size: 88 }),
      h('div', {}, claim ? h('p', { class: 'fld__cardrule' }, claim) : null,
        mark.dafny ? null : h('p', { class: `fld__cardkind kind--${kind}` }, contractGlyph(kind), kindOne(kind)),
        h('p', { class: 'fld__cardsame' }, `Line ${num(mark.fileLine)} of ${mark.file}`))));
  }
  function point(e) {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest?.('.cat-row')?.querySelector('canvas.cat-strip');
    const at = el ? strips.find(el, e.clientX, e.clientY) : null;
    if (!at) { rest(); return; }
    if (read?.mark === at.mark) return;
    rest();
    read = { el, mark: at.mark };
    strips.light(el, at.mark);
    if (!claims) {
      claims = new Map();
      loadRattle({ signal }).then((reply) => { claims = new Map((reply?.data?.rule_index || []).map((x) => [x.name, x.claim])); if (read) { tell(); place(at); } }).catch(() => {});
    }
    tell();
    place(at);
  }
  function place(at) {
    const frame = results.getBoundingClientRect(), box = read.el.getBoundingClientRect(), s = read.el.sizes.size;
    const x = box.left - frame.left + at.x, top = box.top - frame.top;
    card.hidden = false;
    const w = card.offsetWidth, tall = card.offsetHeight, below = box.top + at.foot + tall + 16 < window.innerHeight;
    card.style.left = `${Math.max(0, Math.min(frame.width - w, x - w / 2)).toFixed(1)}px`;
    card.style.top = `${(below ? top + at.foot + 8 : top + at.top - tall - 8).toFixed(1)}px`;
    if (read.mark.dafny) return;
    const c = programs.has(read.el.program) && read.el.program;
    go.href = contractHref(read.mark.name, here({ id: c }));
    Object.assign(go.style, { left: `${x - s / 2}px`, top: `${top + at.foot - s}px`, width: `${s}px`, height: `${s}px` });
    go.hidden = false;
  }
  results.addEventListener('pointermove', (e) => { if (e.target !== go) point(e); });
  results.addEventListener('pointerleave', rest);
  go.addEventListener('click', () => { memory.last = read?.el.program || ''; });

  function draw() {
    rest();
    words = searchWords(state.q);
    const hits = selectComponents(all, state);
    const tally = (key, of) => { const n = new Map(); for (const c of selectComponents(all, { ...state, [key]: '' })) n.set(of(c), (n.get(of(c)) || 0) + 1); return n; };
    for (const [options, n] of [[familyOptions, tally('family', (c) => c.family)], [classOptions, tally('evidence_class', (c) => c.evidenceClass)]]) for (const o of options) o.count = o.value ? n.get(o.value) || 0 : null;
    for (const f of checkOptions) f.count = f.value ? selectComponents(all, { ...state, check: f.value }).length : null;
    for (const [k, el] of Object.entries(picks)) { el.set(state[k]); el.classList.toggle('is-set', Boolean(state[k]) && k !== 'sort'); }
    status.textContent = active() ? (hits.length ? `${hits.length} of ${total} match` : 'No component matches') : `${total} components`;
    resetButton.disabled = !active() && !state.sort;
    const grouped = !state.sort;
    const parts = [];
    let last = null;
    for (const c of hits) {
      if (grouped && c.family !== last) {
        const mine = hits.filter((x) => x.family === c.family);
        parts.push(h('li', { class: 'cat-family', 'data-family': c.family }, h('span', { class: 'cat-family__name' }, familyName(c.family)),
          h('span', { class: 'cat-family__n figures' }, `${count(mine.length, 'component')}, ${count(mine.reduce((n, x) => n + (x.rattle?.contracts || 0), 0), 'contract')}`)));
        last = c.family;
      }
      parts.push(row(c));
    }
    put(list, parts);
    columns.hidden = !hits.length;
    empty.hidden = Boolean(hits.length);
    if (!hits.length) {
      const q = state.q.trim();
      put(empty, h('h2', { class: 'ctl-empty__title' }, q ? `No component matches “${q}”` : 'No component has this combination of filters'),
        h('p', {}, 'The search reads each component’s name and description. Try one word, such as “memory” or “proof”.'),
        h('div', { class: 'pg-actions' }, h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset search and filters')));
    }
  }

  let gliding = null;
  /** Redraw, and let the rows that stay in view travel to their new places. */
  function glide(change) {
    gliding?.cancel();
    if (reduced()) { change(); return; }
    const tops = new Map([...list.querySelectorAll('.cat-row')].map((el) => [el.id, el.getBoundingClientRect().top]));
    change();
    const moved = [...list.querySelectorAll('.cat-row')].map((el) => { const now = el.getBoundingClientRect().top; return { el, now, by: Math.max(-innerHeight, Math.min(innerHeight, (tops.get(el.id) ?? now) - now)) }; })
      .filter((m) => m.by && m.now < innerHeight && m.now > 0);
    for (const m of moved) m.el.style.transform = `translateY(${m.by}px)`;
    gliding = tween((k) => { for (const m of moved) m.el.style.transform = k < 1 ? `translateY(${(m.by * (1 - k)).toFixed(1)}px)` : ''; }, { ms: MS.move, ease: EASE.move, done: () => { gliding = null; } });
  }

  function commit({ move = false } = {}) {
    memory.last = '';
    const next = new URL(window.location.href);
    for (const k of KEYS) if (state[k].trim()) next.searchParams.set(k, state[k].trim()); else next.searchParams.delete(k);
    next.hash = '';
    history.replaceState(history.state, '', next.href);
    const deep = results.getBoundingClientRect().top < bar.getBoundingClientRect().bottom;
    const change = () => { draw(); if (deep) backToResults(results, bar); };
    if (move) glide(change); else change();
  }
  function reset() {
    for (const k of KEYS) state[k] = '';
    search.input.value = '';
    commit();
    search.input.focus({ preventScroll: true });
  }

  put(page,
    h('header', { class: 'cat-head' },
      h('h1', { class: 'page-title' }, `${total} Python programs, each with one job`),
      h('p', { class: 'page-lede' }, withTerms(`Each program, or {component}, calls small functions whose {contract|contracts} are {proved} in {rattle|Rattle}: ${num(totals.component_contracts)} contracts in all. No program is proved {endtoend|end to end}.`))),
    bar, results);
  draw();
  let anchor = '';
  try { anchor = decodeURIComponent((url.hash || '').slice(1)); } catch { /* not a row */ }
  if (anchor || memory.last) welcomeBack(document.getElementById(anchor || rowId(memory.last))?.closest('.cat-row'));
  return () => { search.stop(); gliding?.cancel(); strips.destroy(); wide.removeEventListener('change', resize); };
}
