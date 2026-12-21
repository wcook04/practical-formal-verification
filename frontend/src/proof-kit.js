// What the pictures of the proof pages share: a drawing that is redrawn at
// the size it has, controls inside a drawing that work by mouse, touch and
// keyboard, and moves that go through the one clock in motion.js.

import { h, svg } from './dom.js';
import { EASE, MS, tween } from './motion.js';

/** An svg filling `host`, drawn again whenever the host changes size. */
export function canvas(host, label) {
  const el = svg('svg', { class: 'pfx', role: 'group', 'aria-label': label });
  host.append(el);
  const at = { el, w: 0, h: 0, k: 1, tall: false, draw: null };
  const size = () => {
    const box = host.getBoundingClientRect(), w = Math.round(box.width), ht = Math.round(box.height);
    if (!w || !ht || (w === at.w && ht === at.h)) return;
    at.w = w; at.h = ht; at.tall = w < 540;
    at.k = at.tall ? 1 : Math.max(1, Math.min(1.5, w / 690, ht / 400));
    el.style.setProperty('--k', at.k);
    el.setAttribute('viewBox', `0 0 ${w} ${ht}`);
    at.draw?.(false);
  };
  const watch = new ResizeObserver(size);
  watch.observe(host);
  at.measure = size;
  at.stop = () => watch.disconnect();
  return at;
}

/** Make an svg element a button: click, Enter and Space. */
export function press(el, label, act, { pressed = null } = {}) {
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.classList.add('pfx-btn');
  name(el, label, pressed);
  el.addEventListener('click', act);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } });
  return el;
}
export function name(el, label, pressed = null) {
  el.setAttribute('aria-label', label);
  if (pressed !== null) el.setAttribute('aria-pressed', String(pressed));
}

/** Make an svg element a slider: drag it, or use the arrow keys. `value` reads, `set` writes, `from` turns a pointer into a value. */
export function slider(el, { label, value, set, from, min, max, step = 1, big = 10, say = String }) {
  el.setAttribute('role', 'slider');
  el.setAttribute('tabindex', '0');
  el.classList.add('pfx-slide');
  const clip = (v) => Math.max(min, Math.min(max, Math.round(v / step) * step));
  const show = () => { el.setAttribute('aria-label', label()); el.setAttribute('aria-valuemin', min); el.setAttribute('aria-valuemax', max); el.setAttribute('aria-valuenow', value()); el.setAttribute('aria-valuetext', say(value())); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); el.focus({ preventScroll: true });
    try { el.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer has */ }
    el.classList.add('is-held');
    const move = (ev) => { const v = clip(from(ev)); if (v !== value()) set(v); };
    const up = () => { el.classList.remove('is-held'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  el.addEventListener('keydown', (e) => {
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big }[e.key];
    const to = by !== undefined ? value() + by : e.key === 'Home' ? min : e.key === 'End' ? max : null;
    if (to === null) return;
    e.preventDefault();
    if (clip(to) !== value()) set(clip(to));
  });
  show();
  return show;
}

/** Where a pointer is in the drawing's own units. */
export function pointAt(el, e) { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }

/** Moves a set of numbered things from where they are to where they should be. */
export function mover(place) {
  let now = null, going = null;
  return {
    to(next, animate = true, ms = MS.move) {
      going?.cancel();
      const from = now;
      if (!from || !animate) { now = next; place(now); return; }
      going = tween((k) => { now = next.map((p, i) => ({ ...p, x: from[i].x + (p.x - from[i].x) * k, y: from[i].y + (p.y - from[i].y) * k })); place(now); }, { ms, ease: EASE.move });
    },
    get now() { return now; },
    stop() { going?.cancel(); },
  };
}

/** Runs `show(i)` for i = 0, 1, … with a pause between; the last call always comes. */
export function inTurn(n, show, ms = 260) {
  let last = -1;
  return tween((k) => { const i = Math.min(n - 1, Math.floor(k * n)); while (last < i) { last += 1; show(last); } }, { ms: ms * n, ease: EASE.linear });
}

export const num = (n) => n.toLocaleString('en-GB');
export const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
export const key = (cls, text) => h('span', { class: `pfx-key ${cls}` }, h('i', { 'aria-hidden': 'true' }), text);
export const text = (x, y, words, cls = '', attrs = {}) => svg('text', { x, y, class: cls, ...attrs }, words);

/** Elements kept by key between drawings, so a control keeps its focus. */
export function pool(layer) {
  const kept = new Map(); let used = new Set();
  return {
    begin() { used = new Set(); },
    get(id, make) { used.add(id); if (!kept.has(id)) { const el = make(); kept.set(id, el); layer.append(el); } return kept.get(id); },
    end() { for (const [id, el] of kept) if (!used.has(id)) { el.remove(); kept.delete(id); } },
  };
}
/** A box with words, placed by its middle. With `act` it is a button. */
export const box = (act = null) => { const g = svg('g', {}, svg('rect', { rx: 6 }), svg('text', { 'text-anchor': 'middle' })); return act ? press(g, '', act) : g; };
export function setBox(g, { x, y, w, h: ht, words, cls = '', label = null, pressed = null, left = false, k = 1 }) {
  const [r, t] = g.children, button = g.getAttribute('role') === 'button';
  r.setAttribute('x', x - w / 2); r.setAttribute('y', y - ht / 2); r.setAttribute('width', w); r.setAttribute('height', ht);
  // Words too long for the box go on two lines, broken at the space nearest their middle.
  const gaps = [...words].flatMap((c, i) => (c === ' ' ? [i] : [])), two = gaps.length && ht >= 32 * k && words.length * 6.6 * k > w - 6, cut = two ? gaps.reduce((a, b) => (Math.abs(b - words.length / 2) < Math.abs(a - words.length / 2) ? b : a)) : 0;
  const px = left ? x - w / 2 + 9 * k : x;
  if (two) t.replaceChildren(svg('tspan', { x: px, y: y - 2.6 * k }, words.slice(0, cut)), svg('tspan', { x: px, y: y + 11.8 * k }, words.slice(cut + 1))); else t.textContent = words;
  t.setAttribute('x', px); t.setAttribute('y', y + 4.6 * k); t.setAttribute('text-anchor', left ? 'start' : 'middle');
  g.setAttribute('class', `px-box${button ? ' pfx-btn' : ''} ${cls}`);
  if (button) name(g, label || words, pressed);
  return g;
}
export const wire = (x1, y1, x2, y2) => { const m = (x1 + x2) / 2; return `M${x1} ${y1}C${m} ${y1},${m} ${y2},${x2} ${y2}`; };
export const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** For a picture made of HTML: --k grows its type with the room it has. */
export function grown(host) {
  const watch = new ResizeObserver(() => { const b = host.getBoundingClientRect(); host.style.setProperty('--k', b.width < 540 ? 1 : Math.max(1, Math.min(1.5, b.width / 690, b.height / 400))); });
  watch.observe(host);
  return () => watch.disconnect();
}
