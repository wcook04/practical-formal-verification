// Every Python function of the 88 components as one thin stroke, in one bar.
// The ones that call a proved contract are lit, in the colours of the
// contracts they call, as their lines are on the map. No stroke stands for a
// proved function: none of these functions is itself proved, and the page
// says so beside the bar.
//
// The counts come with the overview, so the bar stands at once. The names,
// lines and contracts come from each component's own record, read quietly
// afterwards, a few at a time; until a record is there its strokes are lit in
// one plain colour.

import { apiPath, getEnvelope } from '../api.js';
import { segmented } from '../controls.js';
import { h, put } from '../dom.js';
import { EASE, reduced, tween, whenSeen } from '../motion.js';
import { KINDS, kindTitle } from '../rattle.js';
import { strokeAt, strokeOrder, strokePlaces } from '../stroke-layout.js';
import { familyWords, kindMark } from './listparts.js';

const number = (n) => Number(n ?? 0).toLocaleString('en-GB');

/**
 * `components` is [{ id, title, family, functions, calling }], `asked(name)`
 * the question a contract answers, `kindOf(name)` its kind and
 * `hrefOf(component)` the page a stroke leads to.
 */
export function functionBar({ components, families, asked, kindOf, hrefOf, memory = {}, signal }) {
  const byId = new Map(components.map((c) => [c.id, c]));
  const marks = strokeOrder(components, families), total = marks.length, lit = marks.filter((m) => m.calls).length;
  const records = new Map(), asking = new Map();
  let how = memory.bar === 'all' ? 'all' : 'family', layout = null, spot = [], now = -1, moving = null, keyed = false, inks = null, ratio = 1, sweep = 1;

  const canvas = h('canvas', { class: 'fbar__canvas', 'aria-hidden': 'true' });
  const go = h('a', { class: 'fbar__go', 'data-route': '', tabindex: '-1', 'aria-hidden': 'true', hidden: true });
  const plot = h('div', { class: 'fbar__plot', tabindex: '0', role: 'application', 'aria-roledescription': 'bar of functions',
    'aria-label': `All ${number(total)} Python functions, one stroke each. ${number(lit)} call a proved contract and ${number(total - lit)} call none. Arrow keys move from function to function, Enter opens the component.` }, canvas, go);
  const names = h('div', { class: 'fbar__names' });
  const line = h('div', { class: 'fbar__read', role: 'status', 'aria-live': 'polite' });
  const arrange = segmented({ value: how, label: 'Arrange the functions', options: [{ value: 'family', label: 'By family' }, { value: 'all', label: 'All together' }], onChange: (v) => { how = v; memory.bar = v; settle(true); } });
  const el = h('figure', { class: 'fbar', 'aria-label': 'The Python functions of the components' },
    h('figcaption', { class: 'fbar__top' },
      h('p', { class: 'fbar__sum' }, h('b', { class: 'figures' }, number(lit)), h('span', {}, 'functions call a proved contract')),
      h('p', { class: 'fbar__sum fbar__sum--none' }, h('b', { class: 'figures' }, number(total - lit)), h('span', {}, 'call none')),
      h('div', { class: 'fbar__sort' }, arrange)),
    plot, names, line);

  const order = [...marks.keys()];
  function groupsNow() {
    if (how === 'all') return [{ id: 'calls', marks: order.filter((i) => marks[i].calls) }, { id: 'none', marks: order.filter((i) => !marks[i].calls) }];
    return families.map((f) => ({ id: f, marks: order.filter((i) => marks[i].family === f) }));
  }
  function settle(walk = false) {
    const width = plot.clientWidth;
    if (!width) return;
    const phone = width < 700, wide = width > 1700;
    layout = strokePlaces(groupsNow(), width, { want: phone ? 3 : 3.4, tall: phone ? 7 : wide ? 18 : 13, gap: phone ? 4 : 10, least: how === 'family' && !phone ? 88 : 0 });
    el.dataset.strokes = String(layout.at.size);
    ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(layout.height * ratio);
    canvas.style.height = plot.style.height = `${layout.height}px`;
    hold(-1);
    headings(phone);
    moving?.cancel();
    moving = null;
    if (!walk || reduced() || spot.length !== total) { still(); paint(); return; }
    const from = spot.map((p) => ({ ...p })), far = Math.max(1, width);
    moving = tween((k) => {
      for (const [i, to] of layout.at) {
        const own = EASE.move(Math.max(0, Math.min(1, k * 1.5 - 0.5 * (to.x / far))));
        spot[i] = { x: from[i].x + (to.x - from[i].x) * own, y: from[i].y + (to.y - from[i].y) * own };
      }
      paint();
    }, { ms: 1000, ease: EASE.linear, done: () => { moving = null; still(); paint(); } });
  }
  const still = () => { for (const [i, p] of layout.at) spot[i] = { x: p.x, y: p.y }; };

  function headings(phone) {
    names.classList.toggle('is-list', phone);
    put(names, layout.groups.map((g) => {
      const own = how === 'all' ? null : components.filter((c) => c.family === g.id);
      const said = own ? [familyWords(g.id), ' ', h('span', { class: 'figures' }, `${number(own.reduce((n, c) => n + c.calling, 0))} of ${number(own.reduce((n, c) => n + c.functions, 0))}`)]
        : [g.id === 'calls' ? 'Call a proved contract ' : 'Call none ', h('span', { class: 'figures' }, `${number(g.id === 'calls' ? lit : total - lit)} of ${number(total)}`)];
      return h('span', { class: 'fbar__name', style: phone ? null : `left:${g.x.toFixed(1)}px;width:${g.w.toFixed(1)}px;--drawn:${g.drawn.toFixed(1)}px` }, said);
    }));
  }

  /* ---- Painting ------------------------------------------------------------ */
  const pen = canvas.getContext('2d');
  function colours() {
    const s = getComputedStyle(el), of = (v) => s.getPropertyValue(v).trim();
    inks = { ink: of('--ink'), page: of('--page'), plain: of('--ink-soft'), none: getComputedStyle(names).getPropertyValue('--fbar-none').trim() || of('--rule-control'), kinds: Object.fromEntries([...KINDS, 'shared'].map((k) => [k, of(`--kind-${k}`)])) };
  }
  /** The colours of one stroke: those of the contracts it calls, once their record is read. */
  function inksOf(i) {
    const m = marks[i];
    if (!m.calls) return [inks.none];
    const f = records.get(m.id)?.calls[m.k];
    return f ? f.kinds.map((k) => inks.kinds[k] || inks.kinds.shared) : [inks.plain];
  }
  function paint() {
    if (!layout) return;
    if (!inks) colours();
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, plot.clientWidth, layout.height);
    const w = Math.max(1 / ratio, Math.round(layout.pitch * 0.68 * ratio) / ratio), tall = layout.tall - (layout.tall > 9 ? 2 : 1.25);
    const mine = now >= 0 ? marks[now].id : null, edge = sweep * plot.clientWidth;
    for (let i = 0; i < total; i += 1) {
      const p = spot[i], x = Math.round(p.x * ratio) / ratio, on = mine === null || marks[i].id === mine;
      const list = marks[i].calls && p.x > edge ? [inks.none] : inksOf(i);
      pen.globalAlpha = on ? 1 : 0.42;
      list.forEach((c, j) => { pen.fillStyle = c; pen.fillRect(x, p.y + (tall * j) / list.length, w, tall / list.length); });
    }
    pen.globalAlpha = 1;
    if (now < 0 || moving) return;
    const p = spot[now], x = Math.round(p.x * ratio) / ratio;
    pen.lineWidth = 4; pen.strokeStyle = inks.page; pen.strokeRect(x - 2, p.y - 2, w + 4, tall + 4);
    pen.lineWidth = 2; pen.strokeStyle = inks.ink; pen.strokeRect(x - 2, p.y - 2, w + 4, tall + 4);
  }
  let asked1 = false;
  const again = () => { if (asked1 || moving) return; asked1 = true; requestAnimationFrame(() => { asked1 = false; paint(); }); };
  const themes = new MutationObserver(() => { inks = null; again(); });
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const scheme = window.matchMedia('(prefers-color-scheme: dark)'), onScheme = () => { inks = null; again(); };
  scheme.addEventListener('change', onScheme);

  /* ---- The components' records --------------------------------------------- */
  function read(id) {
    if (records.has(id)) return Promise.resolve(records.get(id));
    if (!asking.has(id)) asking.set(id, getEnvelope(apiPath('components', id), { signal }).then(({ data }) => {
      const all = (data.rattle?.functions || []).map((f) => ({ name: f.name, line: f.line, contracts: f.contracts || [], kinds: [...new Set((f.contracts || []).map(kindOf))].sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b)) }));
      const c = byId.get(id), one = { calls: all.filter((f) => f.contracts.length), none: all.filter((f) => !f.contracts.length) };
      // The record must say what the overview counted, or its names would stand on the wrong strokes.
      if (one.calls.length !== c.calling || all.length !== c.functions) throw new Error(`The record of ${id} counts other functions.`);
      records.set(id, one);
      again();
      return one;
    }).catch(() => { asking.delete(id); return null; }));
    return asking.get(id);
  }
  /** All of them, five at a time, when the page has nothing better to do. A phone reads only what is pressed. */
  async function readAll() {
    if (plot.clientWidth < 700 || navigator.connection?.saveData) return;
    const ids = marks.map((m) => m.id).filter((id, i, list) => list.indexOf(id) === i);
    const next = async () => { while (ids.length && !signal?.aborted) await read(ids.shift()); };
    await Promise.all(Array.from({ length: 5 }, next));
    el.dataset.read = String(records.size);
  }

  /* ---- Pointing, choosing, opening ------------------------------------------ */
  function rest() {
    if (plot.clientWidth < 700) { put(line, h('p', {}, 'One stroke, one function. The strong ones call a contract.'), h('p', { class: 'is-quiet' }, 'Press a stroke to read its function’s name.')); return; }
    put(line, h('p', {}, h('span', { class: 'fbar__lead' }, 'One stroke, one function, in the colour of the contract it calls:'), KINDS.map((k) => h('span', { class: `fbar__kind kind--${k}` }, kindMark(k), kindTitle(k).toLowerCase().replace(/s$/, '')))),
      h('p', { class: 'is-quiet' }, 'Point at a stroke to read its function’s name. Press it to open the component it belongs to.'));
  }
  function hold(i) {
    if (i === now && i >= 0) return;
    now = i;
    go.hidden = i < 0;
    if (i < 0) { rest(); return; }
    const m = marks[i], c = byId.get(m.id), p = layout.at.get(i), w = Math.max(10, layout.pitch);
    go.setAttribute('href', h('a', { href: hrefOf(c) }).getAttribute('href'));
    Object.assign(go.style, { left: `${p.x + layout.pitch / 2 - w / 2}px`, top: `${p.y}px`, width: `${w}px`, height: `${layout.tall}px` });
    tell();
    if (!records.has(m.id)) read(m.id).then(() => { if (now === i) tell(); });
  }
  function tell() {
    const m = marks[now], c = byId.get(m.id), f = records.get(m.id)?.[m.calls ? 'calls' : 'none'][m.k];
    const one = f?.contracts[0], more = (f?.contracts.length || 0) - 1;
    put(line, h('p', {}, f ? [h('code', {}, f.name), `, line ${number(f.line)}, `] : 'A function ', 'in ', h('strong', {}, c.title), h('span', { class: 'is-quiet' }, ` ${familyWords(c.family)}`)),
      h('p', {}, !m.calls ? 'It calls no proved contract.' : !f ? 'It calls a proved contract.'
        : ['It calls ', h('code', {}, one), asked(one) ? ':' : null, asked(one) ? h('span', { class: 'fbar__asks' }, ` ${asked(one)}`) : null, more > 0 ? h('span', { class: 'is-quiet' }, ` and ${more} more`) : null]));
  }
  const under = (e) => { const r = plot.getBoundingClientRect(); return layout ? strokeAt(layout, e.clientX - r.left, e.clientY - r.top) : -1; };
  plot.addEventListener('pointermove', (e) => { if (moving || e.pointerType === 'touch') return; keyed = false; const i = under(e); if (i !== now) { hold(i); paint(); } });
  plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !keyed && now >= 0) { hold(-1); paint(); } });
  // By touch the first press reads the stroke and the second, on the same one, opens it.
  plot.addEventListener('click', (e) => {
    if (e.pointerType !== 'touch') return;
    const i = under(e);
    if (i >= 0 && i === now) return;
    e.preventDefault(); e.stopPropagation();
    hold(i); paint();
  }, true);
  plot.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !layout) return;
    if (e.key === 'Escape') { if (now < 0) return; e.stopPropagation(); hold(-1); paint(); return; }
    if (e.key === 'Enter' && now >= 0) { e.preventDefault(); go.click(); return; }
    const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -layout.rows, ArrowRight: layout.rows }[e.key];
    if (!by && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    keyed = true;
    const list = groupsNow().flatMap((g) => g.marks), at = list.indexOf(now);
    hold(list[e.key === 'Home' || now < 0 ? 0 : e.key === 'End' ? total - 1 : Math.max(0, Math.min(total - 1, at + by))]);
    paint();
  });
  plot.addEventListener('blur', () => { if (keyed) { keyed = false; hold(-1); paint(); } });

  let size = 0, unseen = () => {};
  const watch = new ResizeObserver(() => { if (plot.clientWidth && plot.clientWidth !== size) { size = plot.clientWidth; settle(); } });
  return {
    el,
    start() {
      rest();
      settle();
      size = plot.clientWidth;
      watch.observe(plot);
      // Once, when first seen: the lit strokes light from left to right, as the lines of a program do on the map.
      unseen = whenSeen(plot, () => {
        if (!memory.barSeen && !reduced()) tween((k) => { sweep = k; if (!moving) paint(); }, { ms: 1100, ease: EASE.out, done: () => { sweep = 1; again(); } });
        memory.barSeen = true;
        (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => { readAll(); });
      }, { share: 0.3 });
    },
    destroy() { watch.disconnect(); themes.disconnect(); scheme.removeEventListener('change', onScheme); unseen(); moving?.cancel(); },
  };
}
