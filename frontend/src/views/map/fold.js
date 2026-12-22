// On a phone the head and the key stand over the drawing and leave with it as
// it is scrolled, the way a page's own head does. Once they are gone one row
// stays: up a level, the name of the place, the search. The drawing is told
// how much of it is covered only when the finger is up and nothing moves, and
// it is put back where it was, so nothing under the reader's eye changes place.

import { h } from '../../dom.js';
import { PHONE } from '../../map/place.js';
import { liftRoom } from './lift.js';

const BAR = 52;

export function makeFold(explorer, { cover, engine, onUp, onFind, busy }) {
  const narrow = matchMedia('(max-width: 699px)');
  const up = h('button', { type: 'button', class: 'mstep', onclick: onUp }, '↑');
  const name = h('p', { class: 'mbar__name' });
  const find = h('button', { type: 'button', class: 'mfindbtn', 'aria-label': 'Search programs and contracts', onclick: onFind });
  const bar = h('div', { class: 'mbar', hidden: true }, up, name, find);
  explorer.append(bar);
  let folded = false, top = 0, bottom = 0, left = 0, timer = 0, y = 0;

  const down = new Set();    // the fingers on the page
  let lifted = -1e9;
  // After a finger the drawing comes to rest within 180 ms; told of a new
  // size before that, it would go back to where the touch began.
  const REST = 260;

  const tall = () => Math.round(cover.reduce((n, el) => n + el.offsetHeight, 0));
  /** Tell the drawing what covers it, and keep the same thing under the same place on the screen. */
  function inset(next, low = bottom) {
    const map = engine();
    const beside = liftRoom();
    if (!map || (next === top && low === bottom && beside === left)) return;
    const { cam, fitted } = map.view(), by = next - top;
    top = next; bottom = low; left = beside;
    map.setInsets({ top, right: 0, bottom, left });
    if (cam.y > 0) map.setView({ cam: { ...cam, y: Math.max(0, cam.y + by) }, fitted }, { animate: false });
  }
  function place() {
    if (!narrow.matches) return;
    const full = tall(), gone = folded ? full : Math.min(full, Math.max(0, y));
    explorer.style.setProperty('--gone', `${-gone}px`);
    const bare = gone >= full - BAR;
    bar.hidden = !bare;
    explorer.classList.toggle('is-folded', bare);
  }
  function settle() {
    if (!narrow.matches || down.size || busy()) return;
    const full = tall();
    if (!folded && y >= full - BAR) { folded = true; inset(BAR); }
    else if (y <= 0) { folded = false; inset(full); }
    else if (!folded) inset(full);
    place();
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(settle, REST); };
  const press = (e) => { down.add(e.pointerId); }, lift = (e) => { if (down.delete(e.pointerId)) { lifted = performance.now(); soon(); } };
  const heights = new ResizeObserver(() => { if (narrow.matches && !folded && y <= 0) { if (down.size || performance.now() - lifted < REST) soon(); else inset(tall()); } place(); });
  cover.forEach((el) => heights.observe(el));
  const again = () => {
    folded = false; y = 0;
    explorer.classList.toggle('is-over', narrow.matches);
    if (!narrow.matches) { bar.hidden = true; explorer.classList.remove('is-folded'); inset(0); } else { inset(tall()); place(); }
  };
  narrow.addEventListener('change', again);
  const wide = matchMedia('(min-width: 2000px)'), phone = matchMedia(PHONE);
  for (const m of [wide, phone]) m.addEventListener('change', again);
  explorer.addEventListener('pointerdown', press, { passive: true });
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  explorer.classList.toggle('is-over', narrow.matches);

  return {
    find,
    /** The drawing is ready, or has moved. */
    start: again,
    moved(cam) { if (!narrow.matches) return; y = cam.y || 0; place(); soon(); },
    /** A new place: its own head comes back when the drawing stands at its top. */
    show(words, upTo) { name.textContent = words; up.setAttribute('aria-label', upTo); up.title = upTo; },
    covered(low) { inset(narrow.matches ? top : 0, low); },
    destroy() { clearTimeout(timer); heights.disconnect(); for (const m of [narrow, wide, phone]) m.removeEventListener('change', again); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); },
  };
}
