// The lift: a cabin on a rail down the left of the map, from the whole map at
// the top to the last line of one program at the foot. Where the cabin stands
// says how close the view is; dragged, it takes the view with it.
//
// A wheel over code scrolls the code. Pressed, the cabin lights up and takes
// the wheel instead, wherever the pointer is, so a turn travels in or out;
// pressed again, or with Escape, it gives the wheel back.
//
// The drawing owns the sums: engine.lift() says where the view stands on the
// rail, 0 to 1, and engine.travel(v) goes to a place on it.

import { h, put, svg } from '../../dom.js';
import { PHONE } from '../../map/place.js';
import { nf } from '../readout.js';

/** Width of the strip the rail stands in; the drawing keeps clear of it. */
export const liftRoom = () => (matchMedia(PHONE).matches ? 0 : matchMedia('(min-width: 2000px)').matches ? 58 : 42);

const TURN = 0.00024;    // of the rail, for one pixel of the wheel
const NEAR = 0.022;      // this close to a stop, the cabin lets go onto it
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// What the cabin's window shows at each level, on a grid of 18.
const bar = (x, y, w, hgt, cls = '') => svg('rect', { x, y, width: w, height: hgt, class: cls });
const VIEWS = {
  whole: () => [[1, 7], [4, 3], [7, 6], [10, 9], [13, 5], [16, 8]].map(([x, y], i) => [bar(x, y, 1.6, 17 - y), i % 2 ? bar(x, y + 4, 1.6, 1.6, `is-lit is-lit--${i}`) : null]),
  family: () => [[1.5, 3], [7, 6], [12.5, 1]].map(([x, y], i) => [bar(x, y, 4, 17 - y), bar(x, y + 4 + i, 4, 1.8, `is-lit is-lit--${i * 2 + 1}`)]),
  program: () => [bar(4, 1, 10, 16), bar(4, 4, 10, 1.8, 'is-lit is-lit--1'), bar(4, 9, 10, 1.8, 'is-lit is-lit--3'), bar(4, 12.5, 10, 1.8, 'is-lit is-lit--5')],
  lines: () => [bar(1, 2, 9, 1.6), bar(4, 5.2, 12, 1.6), bar(1, 8.4, 16, 1.8, 'is-lit is-lit--3'), bar(4, 11.6, 8, 1.6), bar(4, 14.8, 11, 1.6)],
  contract: () => [bar(1.5, 1.5, 15, 15, 'is-lit is-lit--3'), bar(7, 1.5, 4, 15), bar(1.5, 7, 15, 4)],
};
const STOPS = [['whole', 'Whole map'], ['family', 'Family'], ['program', 'Program'], ['lines', 'Code']];

/**
 * `engine()` gives the map, `nameOf(key)` the name of a thing, and
 * `onHold(on)` hears when the cabin takes the wheel or gives it back.
 */
export function makeLift(stage, { engine, nameOf, total = () => 88, onHold = () => {} }) {
  const view = svg('svg', { viewBox: '0 0 18 18', 'aria-hidden': 'true', focusable: 'false' });
  const cabin = h('div', { class: 'lift__cabin', role: 'slider', tabindex: '0', 'aria-label': 'How close the map is', 'aria-orientation': 'vertical', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, view);
  const done = h('i', { class: 'lift__done', 'aria-hidden': 'true' });
  const lit = h('div', { class: 'lift__lit', 'aria-hidden': 'true' });
  const says = h('p', { class: 'lift__says', 'aria-hidden': 'true' });
  const stops = STOPS.map(([level, name]) => h('button', { type: 'button', class: 'lift__stop', tabindex: '-1', 'data-level': level, onclick: () => go(at?.stops[level], { snap: true }) }, h('i', { 'aria-hidden': 'true' }), h('span', {}, name)));
  const rail = h('div', { class: 'lift__rail' }, done, lit, stops, cabin, says);
  const el = h('div', { class: 'lift', hidden: true }, rail);
  stage.append(el);

  let at = null, drag = null, on = false, shown = '', marked = '', level = '', wheelAt = -1e9, want = 0;

  // On a first visit the cabin says once what it is for, until the view moves.
  const SEEN = 'pfv-lift';
  const seen = () => { try { return localStorage.getItem(SEEN); } catch { return '1'; } };
  let isNew = !seen(), tip = 0;
  function known() { isNew = false; clearTimeout(tip); el.classList.remove('is-new'); try { localStorage.setItem(SEEN, '1'); } catch { /* it is said again next time */ } }
  if (isNew) { el.classList.add('is-new'); tip = setTimeout(() => { el.classList.remove('is-new'); isNew = false; show(); }, 12000); }

  /* ---- What it shows --------------------------------------------------------------- */
  const words = () => {
    const title = nameOf(at.key);
    return { whole: isNew ? ['Drag down', 'to go closer'] : ['Whole map', `${nf(total())} programs`], family: [nameOf(at.family) || 'Family', 'one family'], program: [title, `${nf(at.lines)} lines`], lines: [`Line ${nf(at.line)}`, `of ${nf(at.lines)}`], contract: ['One contract', `used at line ${nf(at.line)}`] }[at.level];
  };
  /** Stand the cabin where the view is; while it is dragged it stays under the pointer. */
  function show() {
    const map = engine();
    at = map?.lift?.() || null;
    el.hidden = !at;
    if (!at) return;
    const v = drag ? drag.v : at.v;
    el.style.setProperty('--at', v.toFixed(4));
    if (level !== at.level) { level = at.level; el.dataset.level = level; put(view, VIEWS[level]()); }
    if (isNew && at.level !== 'whole') known();
    const said = words().join('|') + on;
    if (said !== shown) {
      shown = said;
      const [first, then] = words();
      put(says, h('b', {}, first), ' ', h('span', {}, then), on ? h('span', { class: 'lift__how' }, 'Scroll to travel. Esc to stop.') : null);
      cabin.setAttribute('aria-valuetext', `${first}, ${then}`);
    }
    cabin.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    for (const s of stops) { s.style.setProperty('--stop', at.stops[s.dataset.level].toFixed(4)); s.hidden = s.dataset.level === 'family' && !at.family; }
    // The rail's long part is the program itself, with its lit lines on it.
    const key = at.level === 'whole' || at.level === 'family' ? '' : at.key;
    if (key !== marked) {
      marked = key;
      const from = at.stops.lines;
      put(lit, key ? at.marks.map((m) => h('i', { class: `kind--${m.kind}`, style: `--mark:${(from + m.at * (1 - from)).toFixed(4)}` })) : null);
    }
  }

  /* ---- Moving it -------------------------------------------------------------------- */
  function go(v, { snap = false, animate = snap } = {}) {
    if (v === undefined) return;
    engine().travel(clamp(v, 0, 1), { key: drag?.key ?? at.key, animate, step: snap });
  }
  /** The stop beside this place on the rail, or the place itself. */
  const nearest = (v) => Object.values(at.stops).find((s) => Math.abs(s - v) < NEAR) ?? v;
  const under = (e) => { const r = rail.getBoundingClientRect(); return (e.clientY - r.top) / r.height; };

  function hold(state) {
    if (on === state) return;
    on = state;
    el.classList.toggle('is-on', on);
    cabin.setAttribute('aria-description', on ? 'The wheel moves it. Press again to give the wheel back to the map.' : '');
    show();
    onHold(on);
  }
  cabin.addEventListener('pointerdown', (e) => {
    if (e.button || !at) return;
    if (isNew) known();
    e.preventDefault(); e.stopPropagation();
    el.classList.add('by-hand');   // focus from a press shows no ring and no stop names
    cabin.focus({ preventScroll: true });
    cabin.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, off: under(e) - at.v, v: at.v, key: at.key, moved: false };
  });
  cabin.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientY - drag.y) < 4) return;
    if (!drag.moved) { drag.moved = true; el.classList.add('is-dragged'); }
    drag.v = clamp(under(e) - drag.off, 0, 1);
    go(drag.v);
    show();
  });
  const drop = (e) => {
    if (!drag) return;
    const { moved, v } = drag;
    if (moved) { const to = nearest(v); go(to, { snap: true, animate: to !== v }); }
    drag = null;
    el.classList.remove('is-dragged');
    if (!moved && e.type === 'pointerup') hold(!on);
    show();
  };
  cabin.addEventListener('pointerup', drop);
  cabin.addEventListener('pointercancel', drop);
  // A press on the rail sends the cabin there.
  rail.addEventListener('pointerdown', (e) => { if (e.button || !at || e.target.closest('.lift__cabin, .lift__stop')) return; e.preventDefault(); go(nearest(clamp(under(e), 0, 1)), { snap: true }); });

  function turned(e) {
    if (!at || (!on && !el.contains(e.target)) || e.ctrlKey || e.metaKey) return;
    if (on && e.target.closest?.('.mside, .mresults')) return;
    e.preventDefault(); e.stopPropagation();
    const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    // One run of the wheel adds up on the rail, whatever the view rounds to.
    if (now - wheelAt > 400) want = at.v;
    wheelAt = now;
    want = clamp(want + clamp(dy, -240, 240) * TURN, 0, 1);
    go(want);
  }
  stage.addEventListener('wheel', turned, { capture: true, passive: false });
  // A press anywhere else on the map gives the wheel back.
  const away = (e) => { if (on && !el.contains(e.target)) hold(false); };
  stage.addEventListener('pointerdown', away, { capture: true });

  cabin.addEventListener('blur', () => el.classList.remove('by-hand'));
  cabin.addEventListener('keydown', (e) => {
    el.classList.remove('by-hand');
    if (!at || e.altKey || e.ctrlKey || e.metaKey) return;
    const order = STOPS.map(([k]) => at.stops[k]).filter((v, i) => i !== 1 || at.family), page = (1 - at.stops.lines) * clamp(30 / at.lines, 0.005, 1);
    const inCode = at.v > at.stops.lines + 1e-4;
    const down = () => (inCode || at.v >= at.stops.lines - 1e-4 ? at.v + page : order.find((v) => v > at.v + 1e-3)), up = () => (inCode ? Math.max(at.stops.lines, at.v - page) : order.findLast((v) => v < at.v - 1e-3) ?? 0);
    const to = { ArrowDown: down, ArrowRight: down, ArrowUp: up, ArrowLeft: up, PageDown: () => order.find((v) => v > at.v + 1e-3) ?? 1, PageUp: () => order.findLast((v) => v < at.v - 1e-3) ?? 0, Home: () => 0, End: () => 1 }[e.key];
    if (to) { e.preventDefault(); e.stopPropagation(); go(clamp(to(), 0, 1), { snap: true, animate: false }); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); hold(!on); }
  });

  return {
    el, show, hold,
    get on() { return on; },
    destroy() { clearTimeout(tip); stage.removeEventListener('wheel', turned, { capture: true }); stage.removeEventListener('pointerdown', away, { capture: true }); el.remove(); },
  };
}
