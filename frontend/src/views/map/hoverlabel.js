// The small label by the pointer: a name, what kind of thing it is, and one
// fact. It appears at once, never takes the pointer, and turns to the other
// side at the window's edges.

import { h, put } from '../../dom.js';

const GAP = 16, EDGE = 8;

export function hoverLabel() {
  const el = h('div', { class: 'mlabel', 'aria-hidden': 'true', hidden: true });
  document.body.append(el);
  let words = '';
  function show(l) {
    const next = JSON.stringify(l);
    if (next !== words) {
      words = next;
      put(el, h('p', { class: 'mlabel__name' }, l.name), h('p', { class: 'mlabel__what' }, l.what), l.fact ? h('p', { class: 'mlabel__fact figures' }, l.fact) : null, l.relation ? h('p', { class: 'mlabel__relation' }, l.relation) : null);
    }
    el.hidden = false;
  }
  const put2 = (x, y) => { el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };
  return {
    el,
    /** Beside a point: below and to the right of it where there is room. */
    at(l, x, y) {
      show(l);
      const w = el.offsetWidth, k = el.offsetHeight;
      const left = x + GAP + w + EDGE > innerWidth ? x - GAP - w : x + GAP;
      const top = y + GAP + k + EDGE > innerHeight ? y - GAP - k : y + GAP;
      put2(Math.max(EDGE, left), Math.max(EDGE, top));
    },
    /** Above a box (a control, or a thing on the map lit from the panel), or below it. */
    over(l, box) {
      show(l);
      const w = el.offsetWidth, k = el.offsetHeight;
      const left = Math.min(Math.max(EDGE, box.left + box.width / 2 - w / 2), innerWidth - w - EDGE);
      const top = box.top - 10 - k < EDGE ? box.top + box.height + 10 : box.top - 10 - k;
      put2(left, Math.min(top, innerHeight - k - EDGE));
    },
    hide() { el.hidden = true; },
    destroy() { el.remove(); },
  };
}
