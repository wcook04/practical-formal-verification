// The square on the page: every pair of times in a day as one point, first
// time to the right and second time up. It holds four things, each shown
// only in the steps that speak of it: the worked examples as numbered dots,
// the pairs a changed function gets wrong, the answer the rule requires as a
// shade, and the reader's own pair.

import { append, h, svg } from './dom.js';
import { AXIS, DAY, hhmm, minutesOf, pairToXY, xyToPair } from './guide-geometry.js';
import { paintAnswers, paintMarks, ramp } from './guide-plane.js';
import { stepTime } from './guide-clock.js';

const canvas = (cls) => h('canvas', { class: cls, width: DAY, height: DAY, 'aria-hidden': 'true' });
/** A CSS colour from the tokens as [red, green, blue]. */
function inkOf(name) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'black';
  const hex = probe.fillStyle;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** The figure's inks: from the kind's colour, deepened, up to light; red for what a changed function gets wrong. */
function figureInks() {
  const night = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  const page = inkOf('--page'), ink = inkOf('--ink'), kind = inkOf('--kind-values'), red = inkOf('--weave-red-glow');
  const dark = night ? page : ink, light = night ? ink : page;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return { answers: ramp(mix(dark, kind, night ? 0.26 : 0.78), night ? mix(dark, kind, 0.9) : mix(kind, light, 0.36), mix(kind, light, night ? 0.86 : 0.9)), wrong: ramp(mix(dark, red, night ? 0.6 : 0.75), red, mix(red, light, 0.3)), page, red };
}

const HOURS = [0, 6, 12, 18, 24];

export function makeSquare({ examples, onSet = () => {}, wants = { answers: true, marks: true } }) {
  const answers = wants.answers ? canvas('gd-sq__answers') : null, marks = wants.marks ? canvas('gd-sq__marks') : null;
  const trail = canvas('gd-sq__trail');
  const over = svg('svg', { class: 'gd-sq__over', 'aria-hidden': 'true', focusable: 'false' });
  const point = h('button', { type: 'button', class: 'gd-sq__point', role: 'slider', 'aria-label': 'The pair on the square. Left and right change the first time, up and down the second' });
  const field = h('div', { class: 'gd-sq__field' }, answers, marks, trail);
  const root = h('div', { class: 'gd-sq' }, field, over, point);

  const frame = svg('rect', { class: 'gd-sq__frame' });
  const grid = svg('g', { class: 'gd-sq__grid' });
  const corners = svg('g', { class: 'gd-sq__corners' });
  const lines = { bounded: svg('g', { class: 'gd-sq__mark gd-sq__mark--bounded' }), coincidence: svg('g', { class: 'gd-sq__mark gd-sq__mark--zero' }) };
  const regions = svg('g', { class: 'gd-sq__regions' });
  const dots = svg('g', { class: 'gd-sq__dots' });
  const guides = svg('path', { class: 'gd-sq__guides' });
  const axes = svg('g', { class: 'gd-sq__axes' });
  const ends = svg('g', { class: 'gd-sq__ends' });
  append(over, [grid, corners, lines.bounded, lines.coincidence, frame, guides, regions, dots, axes, ends]);

  let side = 0, now = null, lit = null;
  const X = (x) => AXIS.left + x, Y = (y) => AXIS.top + y;
  const text = (cls, x, y, words, extra = {}) => svg('text', { class: cls, x, y, ...extra }, words);

  /** Draw everything that depends only on the size. */
  function place(size) {
    side = size;
    root.style.width = `${AXIS.left + size + AXIS.right}px`;
    root.style.height = `${AXIS.top + size + AXIS.bottom}px`;
    Object.assign(field.style, { left: `${AXIS.left}px`, top: `${AXIS.top}px`, width: `${size}px`, height: `${size}px` });
    over.setAttribute('viewBox', `0 0 ${AXIS.left + size + AXIS.right} ${AXIS.top + size + AXIS.bottom}`);
    for (const [k, v] of Object.entries({ x: X(0), y: Y(0), width: size, height: size })) frame.setAttribute(k, v);
    const at = (a, b) => { const [x, y] = [(a / DAY) * size, size - (b / DAY) * size]; return [X(x), Y(y)]; };
    const path = (...points) => points.map(([a, b], i) => `${i ? 'L' : 'M'}${at(a, b).map((n) => n.toFixed(1)).join(' ')}`).join('');
    const small = size < 400;
    grid.replaceChildren(...[6, 12, 18].flatMap((hour) => [svg('path', { d: path([hour * 60, 0], [hour * 60, DAY]) }), svg('path', { d: path([0, hour * 60], [DAY, hour * 60]) })]));
    axes.replaceChildren(
      ...HOURS.map((hour) => text('gd-sq__tick', at(hour * 60, 0)[0], Y(size) + 17, `${String(hour).padStart(2, '0')}:00`, { 'text-anchor': hour === 24 && small ? 'end' : 'middle', 'data-hour': hour, 'data-axis': 'a' })),
      ...HOURS.map((hour) => text('gd-sq__tick', X(0) - 8, at(0, hour * 60)[1] + (hour === 24 ? 9 : 4), `${String(hour).padStart(2, '0')}:00`, { 'text-anchor': 'end', 'data-hour': hour, 'data-axis': 'b' })),
      text('gd-sq__axis', X(size / 2), Y(size) + 38, 'First time (hours and minutes)', { 'text-anchor': 'middle' }),
      text('gd-sq__axis', 0, 0, 'Second time (hours and minutes)', { 'text-anchor': 'middle', transform: `translate(11 ${Y(size / 2)}) rotate(-90)` }));
    // Above b = a + 720 and below b = a − 720 the short way crosses midnight.
    const [cx, cy] = at(small ? 390 : 330, 1372), [dx, dy] = at(small ? 1050 : 1110, 68), way = small ? ['short way', 'crosses', 'midnight'] : ['short way crosses midnight'];
    corners.replaceChildren(
      svg('path', { d: `${path([0, 720], [720, DAY], [0, DAY])}Z` }), svg('path', { d: `${path([720, 0], [DAY, 720], [DAY, 0])}Z` }),
      ...way.map((w, i) => text('gd-sq__note', cx, cy + 4 + i * 15, w, { 'text-anchor': 'middle' })),
      ...way.map((w, i) => text('gd-sq__note', dx, dy + 4 - (way.length - 1 - i) * 15, w, { 'text-anchor': 'middle' })));
    // The two parts a changed line 59 gets wrong, split where b + a passes 1,440.
    const z = size > 800 ? 1.23 : 1;
    regions.style.fontSize = `${13 * z}px`;
    const [wx, wy] = at(small ? 125 : 112, 1000), [nx, ny] = at(372, 1345);
    regions.replaceChildren(
      svg('path', { d: `${path([0, 720], [720, DAY], [0, DAY])}Z` }), svg('path', { class: 'is-split', d: path([0, DAY], [360, 1080]) }),
      // Each name on its own clear ground, so neither the shade nor the hatching runs through the letters.
      svg('rect', { class: 'gd-sq__plate', x: wx - 27 * z, y: wy - 15 * z, width: 54 * z, height: 36 * z, rx: 4 }), svg('rect', { class: 'gd-sq__plate', x: nx - 38 * z, y: ny - 11 * z, width: 76 * z, height: 22 * z, rx: 4 }),
      text('gd-sq__region', wx, wy, 'wrong', { 'text-anchor': 'middle' }), text('gd-sq__region', wx, wy + 15 * z, 'answer', { 'text-anchor': 'middle' }),
      text('gd-sq__region', nx, ny + 4.5 * z, 'no answer', { 'text-anchor': 'middle' }));
    const [r1x, r1y] = at(1080, 360), [zx, zy] = at(1080, 1080);
    lines.bounded.replaceChildren(svg('path', { d: path([0, 720], [720, DAY]) }), svg('path', { d: path([720, 0], [DAY, 720]) }),
      text('gd-sq__call', r1x, r1y - 9, '720, the longest answer', { 'text-anchor': 'middle', transform: `rotate(-45 ${r1x} ${r1y})` }));
    lines.coincidence.replaceChildren(svg('path', { d: path([0, 0], [DAY, DAY]) }), text('gd-sq__call', zx, zy - 9, '0, the same time twice', { 'text-anchor': 'middle', transform: `rotate(-45 ${zx} ${zy})` }));
    dots.replaceChildren(...examples.filter((e) => e.a < DAY && e.b < DAY).map((e) => {
      const [x, y] = pairToXY(e.a, e.b, size);
      // Two examples a minute apart fall on one spot: their numbers stand side by side.
      const twin = examples.find((o) => o !== e && Math.abs(o.a - e.a) + Math.abs(o.b - e.b) === 1);
      const inside = x > size - 30 ? -1 : 1, up = y < 24 ? 1 : -1;
      const g = svg('g', { class: 'gd-sq__dot', 'data-n': e.n }, svg('circle', { cx: X(x), cy: Y(y), r: 5.5 }));
      if (!twin || twin.n > e.n) g.append(text('gd-sq__n', X(x) + inside * 10, Y(y) + (up === 1 ? 17 : -9), twin ? `${e.n}, ${twin.n}` : String(e.n), { 'text-anchor': inside === 1 ? 'start' : 'end' }));
      return g;
    }));
    if (now) draw(now);
  }

  /** The reader's pair, its two guides to the axes and the times there. */
  function draw(state) {
    now = state;
    if (!side) return;
    const { a, b, result, wrong } = state;
    const [x, y] = pairToXY(a, b, side);
    guides.setAttribute('d', `M${X(x)} ${Math.min(Y(side), Y(y) + 9)}V${Y(side)}M${Math.max(X(0), X(x) - 9)} ${Y(y)}H${X(0)}`);
    point.style.transform = `translate(${X(x)}px, ${Y(y)}px)`;
    point.setAttribute('aria-valuenow', a);
    point.setAttribute('aria-valuetext', `first time ${hhmm(a)}, second time ${hhmm(b)}, ${result === null ? 'no answer' : minutesOf(result)}`);
    point.classList.toggle('is-wrong', Boolean(wrong));
    const tx = Math.max(X(0) + 20, Math.min(X(side) - 14, X(x))), ty = Math.max(Y(0) + 8, Math.min(Y(side) - 6, Y(y)));
    ends.replaceChildren(
      svg('circle', { class: 'gd-sq__end gd-sq__end--a', cx: X(x), cy: Y(side), r: 5 }), svg('circle', { class: 'gd-sq__end gd-sq__end--b', cx: X(0), cy: Y(y), r: 5 }),
      text('gd-sq__at', tx, Y(side) + 18, hhmm(a), { 'text-anchor': 'middle' }), text('gd-sq__at', X(0) - 9, ty + 4, hhmm(b), { 'text-anchor': 'end' }));
    for (const t of axes.querySelectorAll('.gd-sq__tick')) {
      const own = t.dataset.axis === 'a' ? tx : ty, tick = (t.dataset.hour * 60 / DAY) * side;
      const place1 = t.dataset.axis === 'a' ? X(tick) : Y(side - tick);
      t.style.opacity = Math.abs(place1 - own) < (t.dataset.axis === 'a' ? 42 : 18) ? 0 : '';
    }
    const here = examples.find((e) => e.a === a && e.b === b)?.n ?? null;
    if (here !== lit) { lit = here; for (const d of dots.children) d.classList.toggle('is-lit', Number(d.dataset.n) === lit); }
  }

  // Pressing the square puts the pair there; within a few pixels of a worked example it takes that example.
  let held = false;
  const put = (e, snap) => {
    const r = field.getBoundingClientRect(), k = side / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    if (snap) {
      const near = examples.filter((o) => o.a < DAY && o.b < DAY).map((o) => { const [ox, oy] = pairToXY(o.a, o.b, side); return { o, d: Math.hypot(ox - x, oy - y) }; }).sort((p, q) => p.d - q.d)[0];
      if (near && near.d < 9 && root.dataset.dots === 'on') { onSet({ a: near.o.a, b: near.o.b }); return; }
    }
    const [a, b] = xyToPair(x, y, side);
    onSet({ a, b });
  };
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch' && !e.target.closest('.gd-sq__point')) return;
    e.preventDefault();
    held = true;
    root.setPointerCapture(e.pointerId);
    root.classList.add('is-held');
    point.focus({ preventScroll: true });
    if (!e.target.closest('.gd-sq__point')) put(e, true);
  });
  root.addEventListener('pointermove', (e) => { if (held) put(e, false); });
  const drop = () => { held = false; root.classList.remove('is-held'); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, drop);
  // A tap on a touch screen: the drag there belongs to scrolling the page.
  root.addEventListener('click', (e) => { if (e.pointerType === 'touch' && !e.target.closest('.gd-sq__point')) put(e, true); });
  point.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const axis = /Left|Right|Home|End/.test(e.key) ? 'a' : /Up|Down/.test(e.key) ? 'b' : null;
    if (!axis || !now) return;
    e.preventDefault();
    onSet({ [axis]: stepTime(e.key, now[axis], e.shiftKey) });
  });

  /** Mark a pair the reader has tried. */
  const trailInk = () => { const [r, g, b] = inkOf('--ink'); return `rgba(${r}, ${g}, ${b}, 0.75)`; };
  let brush = null;
  function leave(a, b) { brush ??= trailInk(); const c = trail.getContext('2d'); c.fillStyle = brush; c.fillRect(a - 1, DAY - 2 - b, 3, 3); }

  let day = null;
  /** Paint the two pictures in the theme's inks; again when the theme changes. */
  function paint(next = day) {
    day = next;
    brush = null;
    if (!day) return;
    const inks = figureInks();
    const jobs = [[marks, (px) => paintMarks(px, day, inks.wrong, inks.page, inks.red)], [answers, (px) => paintAnswers(px, day, inks.answers)]].filter(([el]) => el);
    // One picture to a turn, so neither holds the page up.
    const next1 = () => {
      const job = jobs.shift();
      if (!job) { root.dataset.painted = ''; return; }
      const [el, fill] = job;
      const c = el.getContext('2d'), image = c.createImageData(DAY, DAY);
      fill(new Int32Array(image.data.buffer));
      c.putImageData(image, 0, 0);
      setTimeout(next1, 0);
    };
    next1();
  }
  return { el: root, place, draw, paint, leave };
}
