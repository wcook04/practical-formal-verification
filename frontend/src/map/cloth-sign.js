// The sign for shared code in the key and in lists: one loop of the plait,
// two cables that cross, run apart and cross again. Drawn once from the
// plait's own path; its colours are the page's tokens, so it follows the theme.

import { svg } from '../dom.js';

/** The two paths of the sign in a box w by h: [red, blue], and where red passes over. */
export function signPaths(w = 34, h = 14) {
  const mid = h / 2, reach = mid - 1.6, a = w * 0.17, b = w * 0.83, turn = w * 0.085, n = 34;
  const side = (x) => Math.tanh((x - a) / turn) * Math.tanh((b - x) / turn);
  const path = (k, from = 0, to = w) => Array.from({ length: n + 1 }, (_, i) => { const x = from + ((to - from) * i) / n; return `${i ? 'L' : 'M'}${x.toFixed(2)} ${(mid - k * reach * side(x)).toFixed(2)}`; }).join('');
  return { red: path(1), blue: path(-1), over: path(1, 0, w * 0.34) };
}

/** The sign as an <svg>, hidden from screen readers: the words stand beside it. */
export function plaitSign({ width = 34, height = 14, className = 'plait-sign' } = {}) {
  const { red, blue, over } = signPaths(width, height);
  const line = (d, colour, wide) => svg('path', { d, fill: 'none', style: `stroke: ${colour}`, 'stroke-width': wide, 'stroke-linecap': 'butt' });
  const cable = (d, colour, core) => [line(d, 'var(--page)', 5), line(d, colour, 3), line(d, 'var(--page)', 1.3), line(d, core, 0.7)];
  const warm = 'var(--weave-red-glow)', cool = 'var(--weave-azure-glow)';
  return svg('svg', { class: className, width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true', focusable: 'false' },
    cable(red, warm, cool), cable(blue, cool, warm), cable(over, warm, cool));
}
