// On a phone the side card is a sheet over the foot of the drawing, at one of
// three heights. It follows a finger, lands on the nearest height, and one
// tap on its handle opens it a step.

import { h } from '../../dom.js';
import { EASE, tweenTo } from '../../motion.js';

export const STOPS = ['peek', 'half', 'full'];
/** The height each stop has in a page of this height. */
export const heightsFor = (room, peek) => ({ peek: Math.min(peek, room), half: Math.round(Math.max(peek + 80, room * 0.55)), full: Math.round(room - 28) });
/** Where a drag lands: the way it was thrown, or the nearest stop. */
export function landing(height, speed, heights) {
  const list = STOPS.map((s) => heights[s]);
  if (Math.abs(speed) > 0.45) {
    const next = speed > 0 ? list.findIndex((x) => x > height + 4) : list.length - 1 - [...list].reverse().findIndex((x) => x < height - 4);
    return STOPS[next < 0 ? (speed > 0 ? 2 : 0) : Math.min(2, Math.max(0, next))];
  }
  return STOPS[list.reduce((best, x, i) => (Math.abs(x - height) < Math.abs(list[best] - height) ? i : best), 0)];
}

export function makeSheet(root, panel, { onChange }) {
  const narrow = matchMedia('(max-width: 899px)');
  const WORDS = { peek: 'Open the card further', half: 'Open the card fully', full: 'Make the card smaller' };
  const grip = h('button', { type: 'button', class: 'msheet__grip', 'aria-expanded': 'false', 'aria-label': WORDS.peek }, h('span', { 'aria-hidden': 'true' }));
  panel.prepend(grip);
  let stop = null, moving = null, drag = null, height = 0, eaten = false;
  const heights = () => heightsFor(root.clientHeight, 216);
  const setHeight = (px) => { height = px; panel.style.height = `${Math.round(px)}px`; };
  const clear = () => { panel.style.height = ''; root.removeAttribute('data-sheet'); };
  function go(next, { animate = true } = {}) {
    stop = next;
    if (!narrow.matches) { clear(); return; }
    const hs = heights();
    root.setAttribute('data-sheet', next);
    grip.setAttribute('aria-expanded', String(next !== 'peek'));
    grip.setAttribute('aria-label', WORDS[next]);
    moving?.cancel();
    if (animate) moving = tweenTo(height, hs[next], setHeight, { ms: 260, ease: EASE.out }); else setHeight(hs[next]);
    if (next !== 'full') onChange(next, { covered: hs[next] });
  }
  function close() {
    if (!stop) return;
    stop = null;
    moving?.cancel();
    clear();
    height = 0;
    if (narrow.matches) onChange(null, { covered: 0 });
  }
  grip.addEventListener('click', () => { if (eaten) { eaten = false; return; } go(STOPS[(STOPS.indexOf(stop) + 1) % 3]); });
  grip.addEventListener('keydown', (e) => {
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    go(STOPS[Math.min(2, Math.max(0, STOPS.indexOf(stop) + by))]);
  });
  // A drag starts on the sheet's head, or anywhere on it while it only peeps
  // over the edge, when there is nothing to scroll.
  panel.addEventListener('pointerdown', (e) => {
    if (!narrow.matches || !stop || e.button) return;
    if (stop !== 'peek' && !e.target.closest('.msheet__grip, .mside__head')) return;
    drag = { id: e.pointerId, y: e.clientY, from: height, at: [[e.timeStamp, e.clientY]], on: false };
  });
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.abs(dy) < 6) return; drag.on = true; moving?.cancel(); panel.setPointerCapture?.(e.pointerId); root.classList.add('is-dragging'); }
    drag.at.push([e.timeStamp, e.clientY]);
    if (drag.at.length > 6) drag.at.shift();
    const hs = heights();
    setHeight(Math.min(hs.full, Math.max(60, drag.from - dy)));
  };
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.on) return;
    root.classList.remove('is-dragging');
    eaten = true;
    setTimeout(() => { eaten = false; }, 60);
    const [t0, y0] = d.at[0], [t1, y1] = d.at[d.at.length - 1];
    go(landing(height, t1 > t0 ? (y0 - y1) / (t1 - t0) : 0, heights()));
  };
  // A press that turned into a drag never presses the button it began on.
  panel.addEventListener('click', (e) => { if (eaten && !e.target.closest('.msheet__grip')) { e.preventDefault(); e.stopPropagation(); } }, true);
  panel.addEventListener('pointermove', move);
  panel.addEventListener('pointerup', end);
  panel.addEventListener('pointercancel', end);
  const again = () => { if (stop) go(stop, { animate: false }); };
  narrow.addEventListener('change', again);
  addEventListener('resize', again);
  return { go, close, get stop() { return stop; }, get narrow() { return narrow.matches; }, destroy() { moving?.cancel(); narrow.removeEventListener('change', again); removeEventListener('resize', again); } };
}
