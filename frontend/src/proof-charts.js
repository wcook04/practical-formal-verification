// The picture of budget packing: the sections of a prompt in order, each bar
// starting where the included ones before it end, against the byte budget.

import { put, svg } from './dom.js';
import { budgetPacking } from './proof-calc.js';
import { canvas, num, pointAt, slider, text } from './proof-kit.js';

const SECTIONS = ['statement', 'declared imports', 'retrieved premises', 'skill card', 'shape routes', 'failure class', 'known strategies'];
const PACK = { sizes: [720, 320, 8200, 6400, 5600, 480, 900], budget: 16384 };
const MIN = -2000, MAX = 24000;
function packMount(host, api) {
  const art = canvas(host, 'Sections of a prompt against a byte budget');
  const axis = svg('g', {}), rows = svg('g', {}), cap = svg('g', { class: 'bp-cap' });
  art.el.append(axis, rows, cap);
  let state = null, x0 = 0, x1 = 0;
  const X = (v) => x0 + ((v - MIN) / (MAX - MIN)) * (x1 - x0), back = (px) => MIN + ((px - x0) / (x1 - x0)) * (MAX - MIN);
  const shows = [];
  const bars = SECTIONS.map((words, i) => {
    const lane = svg('rect', { class: 'bp-lane', x: 0 }), drop = svg('line', { class: 'bp-drop' }), bar = svg('rect', { class: 'bp-bar', rx: 3 }), over = svg('rect', { class: 'bp-over', rx: 3 });
    const label = text(0, 0, words, 'bp-label'), size = text(0, 0, '', 'bp-size'), grip = svg('g', { class: 'bp-grip' }, svg('rect', { x: -12, y: -14, width: 24, height: 28, class: 'pfx-hit' }), svg('rect', { x: -2.5, y: -9, width: 5, height: 18, rx: 2.5 }));
    rows.append(lane, drop, bar, over, label, size, grip);
    shows.push(slider(grip, { label: () => `Size of ${words}`, value: () => api.input.sizes[i], min: 0, max: 12000, step: 20, big: 500, say: (v) => `${num(v)} bytes`,
      set: (v) => api.set({ sizes: api.input.sizes.map((s, j) => (j === i ? v : s)) }), from: (e) => back(pointAt(art.el, e).x) - state.out.before[i] }));
    return { lane, drop, bar, over, label, size, grip };
  });
  const line = svg('line', {}), knob = svg('g', { class: 'bp-knob' }, svg('rect', { x: -62, y: -13, width: 124, height: 26, rx: 13 }), text(0, 4.5, '', '', { 'text-anchor': 'middle' }));
  const hold = svg('g', {}, svg('rect', { class: 'pfx-hit', x: -10, y: 0, width: 20 }), line, knob);
  cap.append(hold);
  shows.push(slider(hold, { label: () => 'Budget', value: () => api.input.budget, min: MIN, max: MAX, step: 4, big: 1000, say: (v) => `${num(v)} bytes`, set: (budget) => api.set({ budget }), from: (e) => back(pointAt(art.el, e).x) }));
  art.draw = () => {
    if (!state || !art.w) return;
    const { input, out } = state, { k, tall: small } = art, top = small ? 46 : 42 * k, foot = 46 * k, left = small ? 12 : 148 * k;
    x0 = left; x1 = art.w - (small ? 14 : 22);
    const rh = (art.h - top - foot) / SECTIONS.length, bh = Math.min(small ? 18 : 46, rh * 0.62);
    const ticks = small ? [0, 8000, 16000, 24000] : [0, 4000, 8000, 12000, 16000, 20000, 24000];
    put(axis, ticks.map((v) => [svg('line', { class: `bp-tick${v ? '' : ' is-zero'}`, x1: X(v), x2: X(v), y1: top, y2: art.h - foot + 4 }), text(X(v), art.h - foot + 18 * k, num(v), 'pfx-tick', { 'text-anchor': v === 24000 ? 'end' : 'middle' })]),
      text((X(0) + x1) / 2, art.h - 9 * k, 'bytes used so far', 'pfx-axis', { 'text-anchor': 'middle' }), small ? null : text(left - 14, 25 * k, 'section, in order', 'pfx-axis', { 'text-anchor': 'end' }));
    let run = 0;
    bars.forEach((b, i) => {
      const s = input.sizes[i], y = top + rh * i + (rh - bh) / 2 + (small ? 7 : 0), from = out.before[i], end = from + s, on = out.decisions[i], limit = Math.max(input.budget, from);
      const px = X(from), w = Math.max(1.5, X(Math.min(end, limit)) - px), past = Math.max(0, X(end) - X(Math.max(limit, from)));
      b.lane.setAttribute('y', top + rh * i); b.lane.setAttribute('width', art.w); b.lane.setAttribute('height', rh); b.lane.classList.toggle('is-odd', i % 2 === 1);
      for (const r of [b.bar, b.over]) { r.setAttribute('y', y); r.setAttribute('height', bh); }
      b.bar.setAttribute('x', px); b.bar.setAttribute('width', w); b.bar.setAttribute('class', `bp-bar${on ? ' is-in' : ''}`);
      b.over.setAttribute('x', X(Math.max(limit, from))); b.over.setAttribute('width', past); b.over.setAttribute('class', `bp-over${on ? ' is-in' : ''}`); b.over.style.display = past > 0.4 ? '' : 'none';
      const done = on ? end : from;
      b.drop.setAttribute('x1', X(done)); b.drop.setAttribute('x2', X(done)); b.drop.setAttribute('y1', on ? y + bh : y); b.drop.setAttribute('y2', i + 1 < bars.length ? top + rh * (i + 1) + (rh - bh) / 2 + (small ? 7 : 0) : y + bh); 
      b.label.setAttribute('x', small ? left : left - 14); b.label.setAttribute('y', small ? y - 4 : y + bh / 2 + 4.5 * k); b.label.setAttribute('text-anchor', small ? 'start' : 'end'); b.label.setAttribute('class', `bp-label${on ? ' is-in' : ''}`);
      const words = `${num(s)}${on ? '' : ' left out'}`.replace(' left out', ', not included'), bud = X(input.budget), wide = words.length * 7.2 * k, near = X(end) + 12, clash = near - 6 < bud && bud < near + wide + 4, spot = clash ? bud + 10 : near, room = spot + wide < art.w - 4;
      b.size.textContent = words; b.size.setAttribute('x', room ? spot : px - 10); b.size.setAttribute('text-anchor', room ? 'start' : 'end'); b.size.setAttribute('y', y + bh / 2 + 4.5 * k); b.size.setAttribute('class', `bp-size${on ? ' is-in' : ''}`);
      b.grip.setAttribute('transform', `translate(${X(end)} ${y + bh / 2})`);
      run = done;
    });
    const bx = X(input.budget);
    hold.setAttribute('transform', `translate(${bx} 0)`);
    line.setAttribute('y1', 30); line.setAttribute('y2', art.h - foot + 4); hold.firstChild.setAttribute('height', art.h - foot);
    const kx = Math.max(66, Math.min(art.w - 66, bx)) - bx;
    knob.setAttribute('transform', `translate(${kx} 20)`); knob.lastChild.textContent = `budget ${num(input.budget)}`;
    shows.forEach((s) => s());
  };
  return { update(next) { state = next; art.measure(); art.draw(); }, destroy: () => art.stop() };
}
export const packLab = {
  title: 'Which sections fit in the budget', hint: 'Sections of a prompt, taken in order. Drag the budget line, or the end of a bar to change its size.',
  initial: PACK, ...budgetPacking, mount: packMount, expose: { FullBudgetPerItem: PACK },
  say({ input, out, right, copy }) {
    const n = out.decisions.filter(Boolean).length;
    if (copy && out.total !== right.total) return `The broken copy includes ${n} sections, ${num(out.total)} bytes: ${num(out.total - input.budget)} bytes over the budget.`;
    const later = out.decisions.findIndex((d, i) => d && out.decisions.slice(0, i).includes(false));
    return `${n} of ${input.sizes.length} sections included, ${num(out.total)} bytes in all${later > 0 ? `. ${SECTIONS[later][0].toUpperCase()}${SECTIONS[later].slice(1)} still fits after a larger section did not` : ''}.`;
  },
};
