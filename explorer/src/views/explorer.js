// The map page: the drawing takes the whole width. Over it stands a head (the
// heading and two doors at rest, the way back up further in) with the search;
// under it one strip that says what the marks mean. A card opens at the side
// only for things the drawing has no level for: a computation proved in
// Dafny, a piece of shared code, a principle, and the lists of them.
//
// This file holds the page together: what is chosen, what is lit, the
// address and the way back. The parts are modules in ./map/. A place on the
// map is addressable as /#o=<key>; the words searched for stand in ?q=.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { STATIC_EXPORT, at as sitePath } from '../base.js';
import { getModel } from '../data.js';
import { announce, h, put, svg } from '../dom.js';
import { count, setLabels } from '../evidence.js';
import { fullScreen } from '../frame.js';
import { createMap } from '../map/host.js';
import { createScene } from '../map/programs.js';
import { allContracts, contractHref } from '../rattle.js';
import { FAMILY_PLAIN, makeHead } from './map/head.js';
import { hoverLabel } from './map/hoverlabel.js';
import { searchBox } from './map/searchbox.js';
import { makeFold } from './map/fold.js';
import { makeLift } from './map/lift.js';
import { makeSheet } from './map/sheet.js';
import { SIDE_TYPES, addressFor, hashFor, keyInHash, lookup, mapBack, nextSide, placeFor, stepBack } from './map/state.js';
import { makeStrip } from './map/strip.js';
import { countsAt, kindTotals, label, relation } from './readout.js';

let revealPlayed = false;

// The side card's contents are read when first wanted, and fetched while the
// reader looks at the drawing, so the first one opens at once.
const CARDS = {
  kernel: () => import('./map/dafny-card.js').then((m) => m.kernelCard),
  core: () => import('./map/dafny-card.js').then((m) => m.coreCard),
  host: () => import('./map/dafny-card.js').then((m) => m.hostCard),
  rule: () => import('./map/principles.js').then((m) => m.ruleCard),
};
const VIEWS = {
  about: { name: 'About this map', load: () => import('./map/lists.js').then((m) => m.aboutView) },
  checks: { name: 'Kinds of check', load: () => import('./map/lists.js').then((m) => m.checksView) },
  dafny: { name: 'Proved in Dafny', load: () => import('./map/lists.js').then((m) => m.dafnyView) },
  shared: { name: 'Shared code', load: () => import('./map/lists.js').then((m) => m.sharedView) },
  principles: { name: 'Design rules', load: () => import('./map/principles.js').then((m) => m.principlesView) },
};
const isView = (entry) => entry?.startsWith('view:');
const idle = (run) => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 2500 }) : setTimeout(run, 600));
const cut = (text, n) => (text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text);

export async function mountExplorer(root, { url, navigate: goPage, signal, pushPlace = null }) {
  const at = new URL(url || window.location.href);
  const S = { query: at.searchParams.get('q') || '', side: [], kind: null, check: null, place: placeFor(null), chosen: '', fitted: true, found: null, rows: null };
  let model = null, map = null, walk = null, waiting = false, walkReady = null, modelIs = null;
  const modelReady = new Promise((done) => { modelIs = done; });
  let destroyed = false, run = 0, finder = null, lists = null, index = null, indexed = false, moving = 0, returning = false;

  /* ---- The page ------------------------------------------------------------- */
  const status = h('div', { class: 'explorer__status', role: 'status' }, 'Loading the map…');
  const canvas = h('canvas', { tabindex: '0', role: 'application', 'aria-roledescription': 'map', 'aria-label': 'Map of 88 Python programs and the proved contracts they call' });
  const stage = h('div', { class: 'explorer__stage' }, canvas, status);
  const head = makeHead({
    onWalk: startWalk, onWarm: () => loadWalk().then((w) => w?.warm?.()), onGo: (key) => go(key), onWhole: () => goWhole(),
    onStep: (by) => map?.step(by),
  });
  const strip = makeStrip({
    onKind: (id) => setKind(S.kind === id ? null : id),
    onHint: (id, el) => (id && model ? hover.over(strip.hint(id), el.getBoundingClientRect()) : hover.hide()),
    onZoom: (d) => map?.zoomBy(d > 0 ? 1.5 : 1 / 1.5),
    onWhole: () => goWhole(),
    onFull: () => screen.toggle(),
    onView: (id) => (S.side.at(-1) === `view:${id}` ? closeSide() : openView(id, 'map')),
  });
  const results = h('div', { class: 'mresults', hidden: true });
  const search = searchBox({
    results, value: S.query,
    finder: () => finder, index: () => index,
    onText: (text) => { S.query = text; if (text) wantIndex(); },
    onFound: ({ keys: found }) => { S.found = found; if (model) { draw(); relight(); address(); } },
    onPreview: (key) => preview(key),
    onPick: (key) => { finding(false); clearSearch(); go(key, { from: 'search' }); canvas.focus({ preventScroll: true }); },
    onFocus: wantIndex,
    listLink: (q) => {
      if (!S.rows || !lists) return null;
      const n = lists.selectContracts(S.rows, { q }).length;
      return n ? { n, href: `/contracts?${new URLSearchParams({ q })}` } : null;
    },
  });
  // On a phone the search waits behind its button, so the drawing keeps the height.
  const finding = (on) => { explorer.classList.toggle('is-finding', on); findBtn.setAttribute('aria-expanded', String(on)); if (on) search.focus(); else clearSearch(); };
  const lens = () => svg('svg', { viewBox: '0 0 16 16', width: 18, height: 18, 'aria-hidden': 'true' }, svg('path', { d: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM10.7 10.7 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' }));
  const findBtn = h('button', { type: 'button', class: 'mfindbtn', 'aria-label': 'Search programs and contracts', 'aria-expanded': String(Boolean(S.query)), onclick: () => finding(!explorer.classList.contains('is-finding')) }, lens());
  const back = h('button', { type: 'button', class: 'mback', onclick: () => sideBack() }, h('span', { 'aria-hidden': 'true' }, '←'), h('span', { class: 'mback__to' }));
  const body = h('div', { class: 'mside__body mv', tabindex: '-1' });
  const footBar = h('div', { class: 'mfoot', hidden: true });
  const side = h('aside', { class: 'mside', 'aria-label': 'Details', hidden: true },
    h('div', { class: 'mside__head' }, back, h('button', { type: 'button', class: 'mside__close', 'aria-label': 'Close this card', title: 'Close (Esc)', onclick: () => closeSide() }, '×')), body, footBar);
  const top = h('header', { class: 'mhead' }, head.words, h('div', { class: 'mhead__side' }, findBtn, h('div', { class: 'mfind' }, search.el, results), head.acts), head.line, strip.tools);
  const explorer = h('div', { class: `explorer${S.query ? ' is-finding' : ''}` },
    top,
    stage, side, strip.el);
  root.append(explorer);
  const hover = hoverLabel();
  const lift = makeLift(stage, {
    engine: () => map, nameOf: (key) => label(model, lookup(model, key))?.name || '', total: () => model?.components.length ?? 88,
    onHold: (on) => { explorer.classList.toggle('is-lifting', on); hover.hide(); announce(on ? 'The wheel now moves the lift' : 'The wheel is back with the map'); },
  });
  const fold = makeFold(explorer, {
    cover: [top, strip.el], engine: () => map, busy: () => Boolean(walk?.running),
    onUp: () => (S.place.level === 'whole' ? map?.fit() : map?.up()),
    onFind: () => finding(!explorer.classList.contains('is-finding')),
  });
  put(fold.find, lens());
  const sheet = makeSheet(explorer, side, { onChange: (_, { covered }) => fold.covered(covered) });
  const screen = fullScreen(explorer, (on) => { strip.screen(on); requestAnimationFrame(resize); });
  const resize = () => { if (!destroyed) map?.resize(); };
  const watch = new ResizeObserver(resize);

  const dispose = () => {
    if (destroyed) return;
    destroyed = true;
    walk?.destroy();
    map?.destroy();
    watch.disconnect();
    screen.destroy();
    sheet.destroy();
    fold.destroy();
    hover.destroy();
    lift.destroy();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('plectis:find', onFind);
    window.removeEventListener('plectis:place', onReturn);
  };
  signal?.addEventListener('abort', dispose, { once: true });
  if (signal?.aborted) { dispose(); return dispose; }
  document.addEventListener('keydown', onKey);
  window.addEventListener('plectis:find', onFind);
  window.addEventListener('plectis:place', onReturn);

  /* ---- What the parts read ---------------------------------------------------- */
  const kept = new Map();
  const once = (key, load) => {
    if (!kept.has(key)) kept.set(key, load().catch((error) => { kept.delete(key); throw error; }));
    return kept.get(key);
  };
  const same = (env, what) => {
    if (env.revision && env.revision !== model.revision) throw new ApiError('revision', `The index changed. Reload the map to read this ${what}.`);
    return env.data;
  };
  const rattle = () => once('rattle', () => getEnvelope(apiPath('rattle'), { signal }).then((env) => same(env, 'list')));
  const page = {
    signal, snapshot: '',
    get model() { return model; },
    go, hover: (key) => preview(key),
    lookup: (key) => lookup(model, key),
    beside: (by) => map?.beside(by) || null,
    // The way back to this program at the line now read.
    here: (id) => (S.place.level === 'lines' && S.place.comp === id && S.place.line ? `/#o=${encodeURIComponent(`comp:${id}`)}&at=lines&line=${S.place.line}` : ''),
    rule: (name) => once(`rule:${name}`, () => getEnvelope(apiPath('rattle', 'rules', name), { signal }).then((env) => same(env, 'contract'))),
    rules: () => rattle().then((d) => d.rule_index || []),
    view: (name) => openView(name),
    about: (key) => { openSide(key, 'map'); draw(); relight(); },
    showCheck(id, was = null) { if (id || S.check === was) { S.check = id; relight(); } },
  };

  /* ---- Search ------------------------------------------------------------------ */
  // The names of the programs first, so that a search answers at once; every
  // contract's sentence as soon as the list of contracts has come.
  function wantIndex() {
    if (indexed || !model) return;
    indexed = true;
    const names = import('./map/find.js').then((m) => {
      finder = m;
      if (destroyed) return;
      index ??= m.buildIndex(model);
      if (S.query.trim()) search.draw();
    });
    Promise.all([rattle(), import('../lists.js'), names]).then(([data, m]) => {
      if (destroyed) return;
      lists = m;
      model.questions = new Map((data.rule_index || []).filter((r) => r.question).map((r) => [r.name, r.question]));
      if (S.place.level === 'contract') { head.show(page, S.place); draw(); }
      index = finder.buildIndex(model, data.rule_index);
      S.rows = allContracts({ byId: new Map(model.components.map((c) => [c.id, { title: c.title, family: c.family }])) }, data);
      if (S.query.trim()) search.draw();
    }).catch(() => { indexed = false; });
  }
  function clearSearch() { if (S.query) search.set(''); }

  /* ---- Going to a thing --------------------------------------------------------- */
  // Everything goes through here: a crumb, a match, a row in a card, an address.
  function go(key, { from = 'panel', camera = true } = {}) {
    const o = lookup(model, key);
    if (!o) return false;
    if (SIDE_TYPES.has(o.type)) openSide(o.key, from === 'search' ? 'map' : from);
    else if (sheet.narrow && S.side.length) closeSide({ keep: true });
    S.kind = null;
    if (o.type !== 'rule') { moving += 1; map?.select(o.key, { emit: false, camera }); moving -= 1; }
    arrive(o);
    return true;
  }
  /** Something on the drawing was chosen, by the pointer, the keys or go(). */
  function arrive(o, { say = true } = {}) {
    S.chosen = SIDE_TYPES.has(o.type) && o.type !== 'kernel' ? S.chosen : o.key;
    draw(); relight(); hover.hide();
    if (say) announce(`${label(model, o)?.name || ''} chosen`);
  }
  function goWhole({ back = false } = {}) {
    closeSide({ keep: true });
    S.chosen = '';
    S.kind = null;
    moving += 1; map?.select(null, { emit: false, camera: false }); moving -= 1;
    if (back) map?.home(); else map?.fit();
    draw(); relight();
  }
  // Travel by the wheel or the lift is one step in the history, however many
  // levels it crosses, so Back returns to where the reader set off.
  let went = -1e9, stood = keyInHash(window.location.hash) && !/&at=whole/.test(window.location.hash) ? '' : 'whole ';
  function setsOff(place) {
    const now = performance.now(), at = `${place.level} ${place.comp || place.family || ''}`, moved = at !== stood, first = now - went > 1500;
    if (moved && !returning) went = now;
    const known = stood !== '';
    stood = at;
    return moved && first && known;
  }
  /** The drawing stands somewhere new. `step` when the reader went there, not while scrolling. */
  function moveTo(place, step) {
    S.place = place;
    const top = S.side.at(-1);
    if (step && top?.startsWith('kernel:')) { const k = model.kernelById.get(top.slice(7)); if (k?.componentId && place.comp && place.comp !== k.componentId) closeSide({ keep: true }); }
    explorer.dataset.level = place.level;
    head.show(page, place);
    strip.fill(countsAt(model, place));
    address({ push: step || setsOff(place) });
  }

  /* ---- The card at the side -------------------------------------------------------- */
  function openView(name, from = 'panel') { openSide(`view:${name}`, from); draw(); relight(); }
  function openSide(entry, from) {
    S.side = nextSide(S.side, entry, from);
    S.check = null;
    drawSide();
    address({ push: true });
  }
  function sideBack() {
    S.side = S.side.slice(0, -1);
    S.check = null;
    if (S.side.length) { drawSide(); draw(); relight(); address(); } else closeSide();
  }
  function closeSide({ keep = false } = {}) {
    if (!S.side.length && side.hidden) return;
    const inside = side.contains(document.activeElement);
    S.side = [];
    S.check = null;
    run += 1;
    side.hidden = true;
    put(body); put(footBar);
    explorer.classList.remove('has-side');
    sheet.close();
    if (keep) return;
    if (inside) canvas.focus({ preventScroll: true });
    draw(); relight(); address();
  }
  async function drawSide() {
    const mine = ++run, entry = S.side.at(-1);
    const opened = side.hidden;
    side.hidden = false;
    explorer.classList.add('has-side');
    back.hidden = S.side.length < 2;
    if (S.side.length > 1) { const to = S.side.at(-2); const name = isView(to) ? VIEWS[to.slice(5)].name : label(model, lookup(model, to))?.name || ''; put(back.querySelector('.mback__to'), cut(name, 34)); back.setAttribute('aria-label', `Back to ${name}`); }
    if (opened) sheet.go('half');
    const late = setTimeout(() => put(body, h('p', { class: 'mc__notice', role: 'status' }, 'Loading…')), 150);
    try {
      const o = isView(entry) ? null : lookup(model, entry);
      const make = await (o ? CARDS[o.type]() : VIEWS[entry.slice(5)].load());
      if (mine !== run || destroyed) { clearTimeout(late); return; }
      const made = make(page, o);
      clearTimeout(late);
      put(body, o ? made.el : made);
      footBar.hidden = !(o && made.foot);
      put(footBar, o ? made.foot : null);
    } catch (error) {
      clearTimeout(late);
      if (mine !== run || destroyed) return;
      put(body, h('p', { class: 'mc__notice', role: 'alert' }, 'This card could not be loaded. ', error.message || ''));
    }
    body.scrollTop = 0;
    if (!returning) body.querySelector('#mc-title, .mv__title')?.focus({ preventScroll: true });
  }

  /* ---- Lighting --------------------------------------------------------------------- */
  function setKind(id) {
    if (id && S.place.level === 'contract') map?.up();
    if (id) closeSide({ keep: true });
    S.kind = id;
    draw(); relight(); address();
    if (!id) announce('All marks shown');
  }
  function relight() {
    if (!map) return;
    const top = S.side.at(-1) || '';
    map.setLayer('connections', S.place.level === 'program');
    const rule = top.startsWith('rule:') ? model.ruleById.get(top.slice(5)) : null;
    if (S.query.trim() && S.found) map.light(S.found);
    else if (S.kind) map.light([['shared', 'dafny'].includes(S.kind) ? S.kind : `kind:${S.kind}`]);
    else if (S.check) map.light([`check:${S.check}`]);
    else if (S.place.level === 'whole' && rule) map.light((rule.kind === 'anti_principle' ? [...rule.exposed.keys()] : rule.citedBy).map((id) => `comp:${id}`));
    else if (S.place.level === 'whole' && (top === 'view:shared' || top === 'view:dafny')) map.light([top.slice(5)]);
    else if (S.place.level === 'whole' && /^(host|core):/.test(top)) map.light([top]);
    else map.clear();
  }
  /** The label by the pointer. A family's says in a sentence what its programs do, with the counts of the head and the key. */
  function wordsFor(o) {
    const l = label(model, o), id = o?.type === 'family' ? o.family ?? o.id : '';
    if (!l || !FAMILY_PLAIN[id]) return l;
    const n = model.components.filter((c) => c.family === id).length;
    return { ...l, what: FAMILY_PLAIN[id], fact: `${n} programs, ${countsAt(model, { level: 'family', family: id, trail: [] }).contracts} proved contracts` };
  }
  /** A row in a card or a match lights its thing on the drawing, with its name beside it there. */
  function preview(key) {
    if (!map) return;
    map.hoverKey(key);
    if (!key || sheet.narrow) { hover.hide(); return; }
    const box = map.boxOf(key), r = stage.getBoundingClientRect();
    const words = wordsFor(lookup(model, key));
    if (!box || !words || box.left > r.right || box.left + box.width < r.left || box.top > r.bottom || box.top + box.height < r.top) { hover.hide(); return; }
    hover.over(words, box);
  }
  // Near a family every program has its name, its length and its number of contracts written at it.
  // In a narrow window the names have no room, and the label by the pointer gives them.
  const written = (key) => S.place.level === 'family' && key.startsWith('comp:') && (map?.boxOf(key)?.width || 0) >= 50;
  // What the arrow keys reached is named beside it. Beside a program its name
  // is the heading and every contract has its question next to it already.
  let keyed = '';
  function nameKeyed() {
    if (!keyed) return;
    const box = ['whole', 'family'].includes(S.place.level) && !written(keyed) && document.activeElement === canvas ? map?.boxOf(keyed) : null, words = box && wordsFor(lookup(model, keyed));
    // To the right of it, clear of its own threads.
    if (words) hover.at(words, box.left + box.width + 56, box.top - 16); else hover.hide();
  }
  canvas.addEventListener('blur', () => { if (keyed) { keyed = ''; hover.hide(); } });
  const pointer = { x: 0, y: 0 };
  function onHover(o, info) {
    if (!o || info?.source === 'key' || walk?.running || matchMedia('(pointer: coarse)').matches) { if (info?.source !== 'api') hover.hide(); return; }
    // Beside the text everything is named already, and the lift names itself.
    if (info?.source === 'api') return;
    if (S.place.level === 'lines' || lift.on) { hover.hide(); return; }
    const thing = o.type === 'component' && info?.cell ? lookup(model, `contract:${info.cell.name || o.comp.rattle.rules[info.cell.index]?.name}`) || o : o;
    const words = wordsFor(thing);
    if (!words) return;
    const line = Number.isFinite(info?.line) && thing.type !== 'contract' ? ` Line ${info.line.toLocaleString('en-GB')}.` : '';
    const top = S.side.at(-1);
    const chosen = top && !isView(top) ? lookup(model, top) : lookup(model, S.chosen);
    const tie = relation(model, thing, chosen);
    if (o.type === 'component' && thing === o && !tie && written(`comp:${o.id}`)) { hover.hide(); return; }
    hover.at({ ...words, fact: `${words.fact}${line && words.fact && !/\.$/.test(words.fact) ? '.' : ''}${line}`, relation: tie }, Number.isFinite(info?.x) ? info.x : pointer.x, Number.isFinite(info?.y) ? info.y : pointer.y);
  }
  stage.addEventListener('pointermove', (e) => { keyed = ''; pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  stage.addEventListener('pointerleave', () => hover.hide());

  /* ---- The address, and going back ------------------------------------------------------ */
  function hashNow() {
    const top = S.side.at(-1);
    if (top && !isView(top)) return hashFor(top);
    return map?.address() || '';
  }
  function address({ push = false } = {}) {
    if (!model || returning) return;
    const next = addressFor(window.location.href, { query: S.query, hash: hashNow() });
    if (next.href === window.location.href) return;
    if (push && pushPlace) pushPlace(next.href); else history.replaceState(history.state, '', next.href);
  }
  /** Put the page where an address says, without adding to the history. */
  function goToAddress(hash) {
    returning = true;
    const key = keyInHash(hash);
    const o = key ? lookup(model, key) : null;
    if (!o || !SIDE_TYPES.has(o.type)) closeSide({ keep: true });
    if (!o) goWhole({ back: true });
    else if (/&at=/.test(hash)) map.goTo(hash);
    else go(key, { from: 'map' });
    returning = false;
    went = -1e9;   // the next journey, however soon, is a step of its own
  }
  function onReturn(e) { if (!model || !map) return; e.preventDefault(); goToAddress(window.location.hash); }
  // The search asked for from anywhere is this page's own box.
  function onFind(e) { e.preventDefault(); if (!walk?.running) finding(true); }
  function onKey(e) {
    if (e.defaultPrevented || walk?.running || document.querySelector('dialog[open]')) return;
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    // With nothing else in hand the arrows belong to the map, wherever the last press was.
    if (/^Arrow/.test(e.key) && [document.body, root].includes(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
      return;
    }
    if (e.key !== 'Escape') return;
    if (lift.on) { e.preventDefault(); lift.hold(false); return; }
    const what = stepBack(S);
    if (typing && !S.query) { e.target.blur(); if (explorer.classList.contains('is-finding')) { finding(false); findBtn.focus(); e.preventDefault(); return; } }
    if (!what) return;
    e.preventDefault();
    if (what === 'query') clearSearch();
    if (what === 'side') sideBack();
    if (what === 'kind') setKind(null);
    if (what === 'up' && !map.up()) goWhole();
    if (what === 'camera') map?.fit();
  }

  /* ---- Drawing what the page shows --------------------------------------------------------- */
  function draw() {
    const q = Boolean(S.query.trim());
    lift.show();   // a program chosen on the whole map moves nothing, and is where the lift goes down
    results.hidden = !q;
    explorer.classList.toggle('is-searching', q);
    explorer.classList.toggle('has-lit', Boolean(S.kind));
    strip.view(isView(S.side.at(-1)) ? S.side.at(-1).slice(5) : S.side.at(-1)?.startsWith('rule:') ? 'principles' : null);
    strip.light(S.kind, (n) => {
      if (S.kind === 'dafny') return h('button', { type: 'button', class: 'linkish', onclick: () => openView('dafny') }, `List all ${model.totals.kernels + model.totals.cores}`);
      if (S.kind === 'shared') return h('a', { href: '/contracts?family=shared', 'data-route': '' }, `List all ${model.rattle.totals.shared_contracts}`);
      const { comp, family } = S.place;
      const to = new URLSearchParams({ kind: S.kind, ...(comp ? { owner: comp } : family ? { family } : {}) });
      // The full list counts the shared code's own decisions and values with the rest.
      const more = comp || family ? 0 : kindTotals(model)[S.kind] - n;
      return h('a', { href: `/contracts?${to}`, 'data-route': '' }, more ? `List them, with ${more} in shared code` : `List all ${n}`);
    });
    strip.fitted(S.fitted && S.place.level === 'whole');
    fold.show(S.place.level === 'whole' ? count(model?.components.length ?? 88, 'Python program') : head.title.textContent, S.place.level === 'whole' ? 'Back to the top' : 'Up one level');
  }
  /** The walk, read once: with the picture up, or sooner when its door is reached for. Null when it cannot run. */
  function loadWalk() {
    walkReady ??= Promise.all([import('../tour.js'), modelReady]).then(async ([m, drawn]) => {
      if (destroyed || !drawn) return null;
      await map.ready;
      if (destroyed) return null;
      walk = m.mountTour(explorer, { engine: map, data: model, onStart: () => hover.hide(), onEnd: ({ left }) => { if (!left) relight(); } });
      return walk;
    }).catch(() => null);
    return walkReady;
  }
  async function startWalk() {
    closeSide({ keep: true });
    clearSearch();
    S.kind = null;
    draw(); relight(); hover.hide();
    // Pressed before the walk or the drawing has loaded, the button waits.
    // "How it works" opens only when the walk cannot run at all.
    if (waiting) return;
    waiting = true;
    head.waiting(true);
    const ready = await loadWalk();
    waiting = false;
    if (destroyed) return;
    head.waiting(false);
    if (!ready?.running && !ready?.start()) goPage('/guide');
  }

  /* ---- Reading the data, then the drawing ----------------------------------------------------- */
  // Asked for together with the overview, so the drawing does not wait for one after the other.
  const programs = getEnvelope(apiPath('programs'), { signal });
  programs.catch(() => {});
  // A phone held upright has a drawing of its own, and only a phone reads it.
  const drawing = matchMedia('(max-width: 699px)').matches ? import('../map/cloth-phone.js').then((m) => m.createPhoneScene) : createScene;
  let scene = null;
  try {
    model = await getModel({ signal });
    scene = await drawing;
    setLabels(model.filters);
  } catch (error) {
    if (destroyed) return () => {};
    modelIs(false);
    put(status, errorBlock(error, () => goPage(window.location.href, { replace: true })));
    return dispose;
  }
  if (destroyed) return () => {};
  const src = model.source ? `, built from commit ${model.source.commit.slice(0, 10)}` : '';
  page.snapshot = `Snapshot ${model.revision.slice(0, 12)}${src}. ${STATIC_EXPORT?.exported_at ? `A static copy, exported ${STATIC_EXPORT.exported_at.slice(0, 10)}. ` : ''}Opening this page runs no proof and no component.`;
  status.hidden = true;
  put(status);
  strip.fill(countsAt(model, S.place));
  explorer.dataset.level = 'whole';
  head.show(page, S.place);

  map = createMap(canvas, model, {
    scene, programs, rattle,
    skipReveal: revealPlayed,
    layerNames: !sheet.narrow,
    onHover,
    onSelect: (o, how = {}) => {
      if (moving || how.source === 'api') return;
      if (!o) { S.chosen = ''; draw(); relight(); address(); return; }
      const mine = lookup(model, o.key) || o;
      if (S.kind) S.kind = null;
      if (SIDE_TYPES.has(mine.type)) openSide(mine.key, 'map');
      // The drawing itself says what the keyboard reached.
      arrive(mine, { say: how.source !== 'key' && how.source !== 'up' });
      keyed = how.source === 'key' ? o.key : ''; nameKeyed();
      // The address follows a choice that leaves the view where it is. A choice that moves it says so itself, first.
      queueMicrotask(() => { if (!destroyed) address(); });
    },
    onPlace: (place, { step = false } = {}) => { if (destroyed) return; moveTo(place, step && !returning); draw(); relight(); },
    onOpen: (o, { aside = false } = {}) => {
      const navigate = aside ? (href) => window.open(sitePath(href), '_blank', 'noopener') : goPage;
      const from = new URLSearchParams({ from: mapBack(o.key) });
      if (o.type === 'component') navigate(`/components/${encodeURIComponent(o.id)}?${from}`);
      if (o.type === 'contract') navigate(contractHref(o.id, mapBack(o.key)));
      if (o.type === 'kernel') navigate(`/proofs/${encodeURIComponent(o.id)}?${from}`);
      if (o.type === 'core') navigate(`/proofs/${encodeURIComponent(o.core.proofId || o.id)}?${from}`);
    },
    onView: ({ fitted, k, cam }) => { fold.moved(cam); lift.show(); S.fitted = fitted !== false; strip.fitted(S.fitted && S.place.level === 'whole'); if (S.zoom !== k) { S.zoom = k; hover.hide(); } nameKeyed(); },
  });
  revealPlayed = true;
  modelIs(true);
  Promise.resolve(map.ready).then(() => { if (!destroyed) { head.show(page, S.place); strip.fill(countsAt(model, S.place)); draw(); } }).catch((error) => { if (!destroyed) { put(status, errorBlock(error, () => goPage(window.location.href, { replace: true }))); status.hidden = false; } });
  watch.observe(stage);
  fold.start();
  Promise.resolve(map.ready).then(() => { if (!destroyed) lift.show(); }).catch(() => {});
  if (S.query.trim()) { wantIndex(); search.draw(); }
  // An older address named a family among filters; it opens that family's place.
  const family = at.searchParams.get('family');
  if (at.hash) goToAddress(at.hash);
  else if (family && lookup(model, `family:${family}`)) { goToAddress(hashFor(`family:${family}`)); address(); }
  draw(); relight();
  if (S.place.level === 'contract') wantIndex();
  // Everything the first picture can do without is read once it stands.
  Promise.resolve(map.ready).then(() => requestAnimationFrame(() => idle(() => {
    if (destroyed) return;
    loadWalk(); wantIndex(); CARDS.kernel().catch(() => {}); VIEWS.principles.load().catch(() => {});
  }))).catch(() => {});
  return dispose;
}

export function errorBlock(error, retry) {
  const box = h('div', { class: 'state state--error', role: 'alert', style: 'max-width:46ch;text-align:left' });
  if (error.kind === 'network') {
    if (STATIC_EXPORT) box.append(h('strong', {}, 'The data for the map did not arrive. '), 'Check your internet connection and reload.');
    else box.append(h('strong', {}, 'The data server is not running. '), 'From the repository, start the explorer with ', h('code', {}, 'make explorer'), ' and reload.');
  } else if (error.kind === 'schema') {
    box.append(h('strong', {}, 'The data server sent a format this explorer cannot read. '), error.message);
  } else if (error.kind === 'not_found') {
    box.append(h('strong', {}, 'This data server is older than the explorer. '), 'Start both from this repository with ', h('code', {}, 'make explorer'), '.');
  } else if (error.kind === 'revision') {
    box.append(h('strong', {}, 'The data changed twice while the map was loading. '), 'Nothing from the two versions was combined.');
  } else {
    box.append(h('strong', {}, 'The map could not be loaded. '), error.message);
  }
  box.append(' ', h('button', { type: 'button', class: 'textbtn', onclick: retry }, 'Try again'));
  return box;
}
