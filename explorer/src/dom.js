// Building DOM from data. Recorded text is always set as text, never parsed
// as HTML; commands and paths are shown, never interpreted.

import { at } from './base.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    // Page paths are written root-relative; at() places them under the mount point.
    else if (key === 'href') el.setAttribute(key, at(String(value)));
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * Detail a first reader doesn't need, under one closed line that names it.
 * `note` says at the right of the line how much there is ("4 runs").
 */
export function fold(title, { id = null, note = null, open = false, cls = '' } = {}, ...content) {
  return h('details', { class: `fold ${cls}`.trim(), id, open },
    h('summary', {}, h('span', { class: 'fold__name' }, title), note ? h('span', { class: 'fold__note' }, note) : null),
    h('div', { class: 'fold__body' }, ...content));
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

// The system map's five 12-unit marks (sites/microcosm/assets/system-map.js
// GLYPHS), built as elements so they share the canvas's shapes.
export function backingGlyph(backing, extraClass = '') {
  const root = svg('svg', { class: `glyph ${extraClass}`.trim(), viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true', focusable: 'false', fill: 'currentColor', stroke: 'currentColor', 'stroke-width': 0 });
  const ring = () => svg('circle', { cx: 6, cy: 6, r: 4.1, fill: 'none', 'stroke-width': 1.5 });
  switch (backing) {
    case 'tool': root.append(svg('circle', { cx: 6, cy: 6, r: 4.7 })); break;
    case 'bounded': root.append(ring(), svg('path', { d: 'M6 1.9a4.1 4.1 0 0 1 0 8.2z' })); break;
    case 'import': root.append(svg('rect', { x: 1.8, y: 1.8, width: 8.4, height: 8.4, rx: 1.1 })); break;
    case 'contract': root.append(ring(), svg('circle', { cx: 6, cy: 6, r: 1.8 })); break;
    case 'computes': root.append(ring()); break;
    default: root.append(svg('circle', { cx: 6, cy: 6, r: 2.2 }));
  }
  return root;
}

/** Small marks for the key: a saved record, an absent one, a kernel. */
export function keyGlyph(kind) {
  const root = svg('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true', focusable: 'false' });
  if (kind === 'record') root.append(svg('circle', { cx: 6, cy: 6, r: 2, fill: 'currentColor' }));
  if (kind === 'absent') root.append(svg('circle', { cx: 6, cy: 6, r: 2.8, fill: 'none', stroke: 'currentColor', 'stroke-dasharray': '1.2 1.3' }));
  if (kind === 'kernel') root.append(svg('circle', { cx: 6, cy: 6, r: 5, fill: 'none', stroke: 'var(--weave-red)', 'stroke-width': 1.1 }), svg('circle', { cx: 6, cy: 6, r: 2.6, fill: 'none', stroke: 'var(--weave-azure-glow)', 'stroke-width': 1 }), svg('circle', { cx: 6, cy: 6, r: 1, fill: 'var(--weave-red)' }));
  if (kind === 'task') root.append(svg('circle', { cx: 6, cy: 6, r: 1.6, fill: 'var(--home-ember)' }));
  if (kind === 'variant') root.append(svg('path', { d: 'M3.5 3.5l5 5M8.5 3.5l-5 5', stroke: 'currentColor', 'stroke-width': 1.2 }));
  if (kind === 'spoke') root.append(svg('path', { d: 'M1 6h10', stroke: 'var(--weave-azure-glow)', 'stroke-width': 0.9 }), svg('circle', { cx: 1.6, cy: 6, r: 1.3, fill: 'var(--weave-azure-glow)' }));
  if (kind === 'thread') root.append(svg('path', { d: 'M1 6h10', stroke: 'var(--home-ember)', 'stroke-width': 1.3 }));
  if (kind === 'wiring') root.append(svg('path', { d: 'M1 9 Q6 1 11 9', fill: 'none', stroke: 'var(--weave-azure-glow)', 'stroke-width': 1.2 }));
  if (kind === 'generated') root.append(svg('rect', { x: 3, y: 3, width: 6, height: 6, fill: 'none', stroke: 'var(--home-ember)', 'stroke-width': 1.2 }));
  if (kind === 'caller') root.append(svg('path', { d: 'M6 2.2L9.8 6 6 9.8 2.2 6z', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2 }));
  // A citation as the map draws it: round the rim, then down into a column.
  if (kind === 'cites') root.append(svg('path', { d: 'M1 2.5h9.5M8 2.5v8.5', fill: 'none', stroke: 'var(--m-doctrine)', 'stroke-width': 1.2 }), svg('circle', { cx: 8, cy: 2.5, r: 1.5, fill: 'var(--m-doctrine)' }));
  return root;
}

// The doctrine's three marks (system-map.js DOCTRINE_GLYPHS): an axiom a
// ringed dot, a principle a diamond, a failure mode a cross.
const RULE_MARKS = {
  axiom: () => [svg('circle', { cx: 6, cy: 6, r: 5, fill: 'none', 'stroke-width': 1 }), svg('circle', { cx: 6, cy: 6, r: 3.2 })],
  principle: () => [svg('path', { d: 'M6 1.3L10.7 6L6 10.7L1.3 6Z', fill: 'none', 'stroke-width': 1.6 })],
  anti_principle: () => [svg('path', { d: 'M2.4 2.4L9.6 9.6M9.6 2.4L2.4 9.6', fill: 'none', 'stroke-width': 1.8, 'stroke-linecap': 'round' })],
};
export function ruleGlyph(kind, extraClass = '') {
  const root = svg('svg', { class: `glyph rule-mark rule-mark--${kind} ${extraClass}`.trim(), viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true', focusable: 'false', fill: 'currentColor', stroke: 'currentColor', 'stroke-width': 0 });
  root.append(...(RULE_MARKS[kind] || RULE_MARKS.principle)());
  return root;
}

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

/** Replace an element's children, skipping null, undefined and false and
 * flattening arrays. Native replaceChildren would print "null" for them. */
export function put(el, ...children) { return append(clear(el), children); }
export function putIf(el, ...children) { return el ? put(el, ...children) : null; }

/** The CSS that gives an element a coverage ring's own colour (tokens.css --ring-*). */
export const ringStyle = (track) => (track.ink === 'unknown' ? '' : `--ink-fill: var(--ring-${track.id})`);

/** A swatch in a ring's colour: filled, empty, or hatched for unknown. */
export function ringSwatch(track, state = 'has', extraClass = '') {
  const cls = `swatch${track.ink === 'unknown' ? ' ink-unknown' : ''}${state === 'empty' ? ' is-empty' : ''}${extraClass ? ` ${extraClass}` : ''}`;
  return h('span', { class: cls, style: state === 'empty' ? null : ringStyle(track) || null, 'aria-hidden': 'true' });
}

/** A copy button for a declared command; it copies text and runs nothing. */
export function copyButton(text, label = 'Copy command') {
  const btn = h('button', { type: 'button', class: 'textbtn copy' }, label);
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Select the text to copy it';
    }
    setTimeout(() => { btn.textContent = label; }, 1600);
  });
  return btn;
}

export function announce(text) {
  const live = document.querySelector('[data-announce]');
  if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
}

/**
 * A proved computation as the map draws it: a proof dial. A red ring
 * graduated with N fine ticks, one per passed proof check (the exact count);
 * a blue inner ring (the written rules) round a red dot (the checked code),
 * or the count N as a numeral when `numeral` is set; and M small crosses, the
 * broken copies the prover rejected, on an arc outside the ring (×M when M
 * is more than 4).
 */
export function dialGlyph(n = 0, m = 0, size = 44, { numeral = size >= 36 } = {}) {
  const r = 15, c = 22;
  const root = svg('svg', { class: 'dial', viewBox: '0 0 44 44', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' });
  const N = Math.max(0, n | 0);
  const ticks = svg('g', { class: 'dial__ticks' });
  const tick = r * 0.26;
  if (N && (2 * Math.PI * (r - tick / 2)) / N >= 1.7) {
    for (let i = 0; i < N; i += 1) {
      const a = -Math.PI / 2 + (i / N) * 2 * Math.PI;
      ticks.append(svg('line', { x1: c + Math.cos(a) * (r - tick), y1: c + Math.sin(a) * (r - tick), x2: c + Math.cos(a) * r, y2: c + Math.sin(a) * r }));
    }
  } else if (N) {
    ticks.append(svg('circle', { class: 'dial__band', cx: c, cy: c, r: r - tick / 2, 'stroke-width': tick }));
  }
  const inner = numeral && N ? r * 0.58 : r * 0.46;
  root.append(svg('circle', { class: 'dial__face', cx: c, cy: c, r }), ticks,
    svg('circle', { class: 'dial__ring', cx: c, cy: c, r }),
    svg('circle', { class: 'dial__rules', cx: c, cy: c, r: inner }));
  if (numeral && N) {
    const t = svg('text', { class: 'dial__num', x: c, y: c + 0.3, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.min(10, inner * (String(N).length > 2 ? 1.0 : 1.2)) });
    t.textContent = String(N);
    root.append(t);
  } else {
    root.append(svg('circle', { class: 'dial__code', cx: c, cy: c, r: Math.max(1.6, inner * 0.42) }));
  }
  const M = Math.max(0, m | 0);
  const arm = 1.7, R = r + 4.2, step = 0.34;
  if (M > 4) {
    const t = svg('text', { class: 'dial__many', x: c, y: c + R + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 6 });
    t.textContent = `×${M}`;
    root.append(t);
  } else {
    for (let j = 0; j < M; j += 1) {
      const a = Math.PI / 2 + (j - (M - 1) / 2) * step;
      const x = c + Math.cos(a) * R, y = c + Math.sin(a) * R;
      root.append(svg('path', { class: 'dial__cross', d: `M${x - arm} ${y - arm}L${x + arm} ${y + arm}M${x + arm} ${y - arm}L${x - arm} ${y + arm}` }));
    }
  }
  return root;
}
/** The old name, kept for any caller not yet moved. */
export const flowerGlyph = dialGlyph;

// The project's two films as stills that open them on YouTube, in the
// family's .vid markup (wcook04.github.io maths.css, "Films as stills"). The
// still is hidden from the Tab order and from assistive technology; the title
// is the one link, and names the length in words for a screen reader.
const FILMS = [
  {
    size: 'mid', kind: 'Short video', title: 'Formal verification in brief',
    url: 'https://www.youtube.com/watch?v=pxpqpvvHNkQ', still: 'site-short-plectis-verification', seconds: 117,
    text: 'What the rings and the flower-shaped marks on the map stand for.',
  },
  {
    size: 'small', kind: 'Full video', title: 'What Dafny checked in the 88-component toolkit',
    url: 'https://www.youtube.com/watch?v=u3dad1v-o8c', still: 'site-plectis-verification', seconds: 312,
  },
];

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const spoken = (s) => {
  const m = Math.floor(s / 60); const r = s % 60;
  return [m ? `${m} minute${m === 1 ? '' : 's'}` : '', r ? `${r} second${r === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ');
};

export function filmFigure(film) {
  const still = (w) => at(`/assets/films/${film.still}-${w}.webp`);
  const link = { href: film.url, target: '_blank', rel: 'noopener noreferrer' };
  return h('figure', { class: `vid vid--${film.size}` },
    h('a', { class: 'vid__frame', ...link, 'aria-hidden': 'true', tabindex: '-1' },
      h('img', {
        src: still(640), srcset: `${still(640)} 640w, ${still(1280)} 1280w`,
        sizes: film.size === 'mid' ? '12.5rem' : '8.5rem',
        alt: '', width: 1280, height: 720, loading: 'lazy', decoding: 'async',
      }),
      h('span', { class: 'vid__play' }),
      h('span', { class: 'vid__time' }, clock(film.seconds))),
    h('figcaption', { class: 'vid__cap' },
      h('span', { class: 'vid__kind' }, film.kind),
      h('a', { class: 'vid__title', ...link }, film.title, h('span', { class: 'sr-only' }, `, video on YouTube, ${spoken(film.seconds)}`)),
      film.text ? h('span', { class: 'vid__text' }, film.text) : null));
}

/** Both films, the short one first and larger. */
export function filmsBlock(extraClass = '') {
  return h('div', { class: `films ${extraClass}`.trim() }, FILMS.map(filmFigure));
}

// The four kinds of Rattle contract, one 12-unit mark each, in the kind's
// own colour (contracts.css .kind--<id>, from the --kind-* tokens): a
// decision a diamond (a branch), a compiled predicate a square (a test that
// is true or false), an outcome rule a ringed dot (where the report lands),
// a computed value a triangle (a number produced).
const KIND_MARKS = {
  decisions: () => [svg('path', { d: 'M6 0.9L11.1 6L6 11.1L0.9 6Z' })],
  predicates: () => [svg('rect', { x: 1.6, y: 1.6, width: 8.8, height: 8.8, rx: 1.2 })],
  outcomes: () => [svg('circle', { cx: 6, cy: 6, r: 4.4, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }), svg('circle', { cx: 6, cy: 6, r: 2 })],
  values: () => [svg('path', { d: 'M6 1.2L11 10.6H1Z' })],
  // The shared-only kinds share one outlined family of marks.
  protocol: () => [svg('path', { d: 'M1.5 6h9M7.5 3l3 3-3 3', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 })],
  priority: () => [svg('path', { d: 'M2 3h8M2 6h6M2 9h4', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 })],
  projection: () => [svg('circle', { cx: 3, cy: 6, r: 1.8 }), svg('path', { d: 'M5 6h5', stroke: 'currentColor', 'stroke-width': 1.5 }), svg('rect', { x: 8.4, y: 4.2, width: 3, height: 3.6 })],
  packing: () => [svg('rect', { x: 1.5, y: 1.5, width: 9, height: 9, rx: 1, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2 }), svg('rect', { x: 3.2, y: 5.6, width: 5.6, height: 3.2 })],
};
export function contractGlyph(kind, extraClass = '') {
  const known = Object.hasOwn(KIND_MARKS, kind);
  const root = svg('svg', { class: `glyph kind-mark kind--${known ? kind : 'other'} ${extraClass}`.trim(), viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true', focusable: 'false', fill: 'currentColor' });
  root.append(...(known ? KIND_MARKS[kind]() : [svg('circle', { cx: 6, cy: 6, r: 2.4 })]));
  return root;
}

/**
 * "On this page": links to the page's sections, each with an optional
 * count, kept in view beside a long main column. Items whose target is
 * missing are left out. The link for the section in view is marked.
 */
export function pageToc(items, { label = 'On this page' } = {}) {
  const list = h('ol', { class: 'pg-toc__list' });
  const nav = h('nav', { class: 'pg-toc', 'aria-label': label }, h('p', { class: 'pg-toc__label' }, label), list);
  const links = [];
  for (const it of items) {
    if (!it) continue;
    const a = h('a', { href: `#${it.id}`, 'data-sid': it.id }, h('span', {}, it.title), it.n != null ? h('span', { class: 'pg-toc__n' }, String(it.n)) : null);
    a.addEventListener('click', (e) => {
      const el = document.getElementById(it.id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(history.state, '', `#${it.id}`);
    });
    links.push(a);
    list.append(h('li', {}, a));
  }
  // Mark the last section whose top has passed the upper third of the window.
  let frame = 0;
  const mark = () => {
    frame = 0;
    if (!nav.isConnected) { removeEventListener('scroll', onScroll); return; }
    let current = null;
    for (const a of links) {
      const el = document.getElementById(a.dataset.sid);
      if (el && el.getBoundingClientRect().top < innerHeight / 3) current = a;
    }
    for (const a of links) {
      if (a === current) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    }
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(mark); };
  addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(mark);
  return nav;
}
