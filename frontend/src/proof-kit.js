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
