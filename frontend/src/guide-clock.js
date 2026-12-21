// A 24-hour clock face with two hands to drag. Midnight is at the top and
// noon at the bottom. The first time's hand ends in a filled disc and the
// second's in a ring; the same two marks stand for them on the square, in the
// table and in the code. The arc between them is the answer.
//
// const clock = makeClock({ onSet, hands });  clock.place(box, margin); clock.draw(state)

import { append, svg } from './dom.js';
import { DAY, angleOf, apart, arcPath, hhmm, minuteAt, pointAt, shortWay, splay } from './guide-geometry.js';

/** The mark of the first time (a filled disc) or the second (a ring), as in the figure. */
export function handMark(which, size = 13) {
  return svg('svg', { class: `gd-hand gd-hand--${which}`, viewBox: '0 0 14 14', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' },
    svg('circle', { cx: 7, cy: 7, r: 4.8 }));
}

/** Arrow keys move one minute, Page Up and Down one hour, Home and End to the day's ends. */
export function stepTime(key, now, shift = false) {
  const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 60, PageDown: -60 }[key];
  if (by) return (now + (shift && Math.abs(by) === 1 ? by * 15 : by) + DAY) % DAY;
  return key === 'Home' ? 0 : key === 'End' ? DAY - 1 : null;
}

export function makeClock({ onSet = () => {}, hands = ['a', 'b'], names = { a: 'First time', b: 'Second time' }, label = 'A 24-hour clock with two hands' } = {}) {
  const root = svg('svg', { class: 'gd-clock', role: 'group', 'aria-label': label });
  const face = svg('circle', { class: 'gd-clock__face' });
  const night = svg('path', { class: 'gd-clock__night' });
  const ticks = [];
  const tickLayer = svg('g', { class: 'gd-clock__ticks' });
  for (let i = 0; i < 96; i += 1) {
    const t = svg('line', { class: i % 24 === 0 ? 'is-quarter' : i % 4 === 0 ? 'is-hour' : null });
    ticks.push(t);
    tickLayer.append(t);
  }
  const hours = Array.from({ length: 8 }, (_, i) => svg('text', { class: 'gd-clock__hour' }, String(i * 3).padStart(2, '0')));
  const words = ['midnight', 'noon'].map((w) => svg('text', { class: 'gd-clock__word' }, w));
  const track = svg('circle', { class: 'gd-clock__track' });
  const arc = svg('path', { class: 'gd-clock__arc' });
  const wrongArc = svg('path', { class: 'gd-clock__arc gd-clock__arc--wrong' });
  const seam = svg('line', { class: 'gd-clock__seam' });
  const centre = svg('circle', { class: 'gd-clock__centre' });
  const number = svg('text', { class: 'gd-clock__number' });
  const unit = svg('text', { class: 'gd-clock__unit' });
  const under = svg('text', { class: 'gd-clock__under' });
  const tags = { a: svg('g', { class: 'gd-clock__tag' }), b: svg('g', { class: 'gd-clock__tag' }) };
  const make = (which) => {
    const free = hands.includes(which);
    const g = svg('g', { class: `gd-clock__hand gd-clock__hand--${which}${free ? '' : ' is-fixed'}`, ...(free ? { role: 'slider', tabindex: 0, 'aria-label': names[which], 'aria-valuemin': 0, 'aria-valuemax': DAY - 1, 'data-hand': which } : {}) });
    const line = svg('line', { class: 'gd-clock__line' });
    const halo = svg('circle', { class: 'gd-clock__halo' }), hit = svg('circle', { class: 'gd-clock__hit' }), knob = svg('circle', { class: 'gd-clock__knob' });
    append(g, [line, halo, knob, hit]);
    return { g, line, halo, hit, knob, free };
  };
  const hand = { a: make('a'), b: make('b') };
  append(root, [face, night, tickLayer, track, wrongArc, arc, seam, hours, words, centre, number, unit, under, tags.a, tags.b, hand.a.g, hand.b.g]);

  let box = 0, margin = 0, now = null;
  const geo = {};

  /** Lay the face out in a square of `size` pixels, with `edge` left round it for labels. */
  function place(size, edge) {
    box = size; margin = edge;
    const c = size / 2, R = c - edge;
    Object.assign(geo, { c, R });
    root.setAttribute('viewBox', `0 0 ${size} ${size}`);
    root.setAttribute('width', size);
    root.setAttribute('height', size);
    const at = (el, r) => { el.setAttribute('cx', c); el.setAttribute('cy', c); el.setAttribute('r', r); };
    at(face, R); at(track, R * 0.63); at(centre, R * 0.46);
    // The night half: 18:00 round through midnight to 06:00.
    night.setAttribute('d', `M${c - R} ${c}A${R} ${R} 0 0 1 ${c + R} ${c}Z`);
    const thick = Math.max(8, R * 0.075);
    for (const el of [track, arc]) el.style.strokeWidth = `${thick}px`;
    wrongArc.style.strokeWidth = `${Math.max(4, thick * 0.5)}px`;
    ticks.forEach((t, i) => {
      const long = i % 24 === 0 ? 0.09 : i % 4 === 0 ? 0.055 : 0.028;
      const [x1, y1] = pointAt(c, R * (1 - long), i * 15), [x2, y2] = pointAt(c, R, i * 15);
      t.setAttribute('x1', x1); t.setAttribute('y1', y1); t.setAttribute('x2', x2); t.setAttribute('y2', y2);
    });
    const small = R < 130;
    hours.forEach((t, i) => {
      const [x, y] = pointAt(c, R * 0.83, i * 180);
      t.setAttribute('x', x); t.setAttribute('y', y);
      t.style.fontSize = `${Math.max(11, Math.min(22, R * 0.062))}px`;
      t.style.display = small && i % 2 ? 'none' : '';
    });
    words.forEach((t, i) => {
      t.setAttribute('x', c); t.setAttribute('y', c + (i ? 1 : -1) * R * 0.39);   // inside the centre, where no hand reaches
      t.style.fontSize = `${Math.max(11, Math.min(18, R * 0.05))}px`;
      t.style.display = R < 170 ? 'none' : '';
    });
    const [sx, sy] = pointAt(c, R * 0.63 - thick / 2 - 3, 0), [ex, ey] = pointAt(c, R * 0.63 + thick / 2 + 3, 0);
    seam.setAttribute('x1', sx); seam.setAttribute('y1', sy); seam.setAttribute('x2', ex); seam.setAttribute('y2', ey);
    number.style.fontSize = `${R * 0.36}px`;
    unit.style.fontSize = `${Math.max(12, Math.min(22, R * 0.055), Math.min(17, R * 0.07))}px`;
    under.style.fontSize = `${Math.max(12, Math.min(20, R * 0.05), Math.min(15, R * 0.06))}px`;
    for (const t of [number, unit, under]) t.setAttribute('x', c);
    for (const which of ['a', 'b']) {
      hand[which].knob.setAttribute('r', small ? 7 : R > 420 ? 12 : 9);
      hand[which].halo.setAttribute('r', small ? 11 : R > 420 ? 18 : 14);
      hand[which].hit.setAttribute('r', small ? 18 : 24);
    }
    geo.f = Math.max(1, Math.min(1.4, R / 330));   // the hands' labels grow with a large face
    for (const k of ['a', 'b']) tags[k].style.setProperty('--f', geo.f.toFixed(3));
    if (now) draw(now);
  }

  /**
   * state: { a, b, result, wrong }. `result` is a number of minutes or null
   * when the function gives no answer; `wrong` is true when it is not the
   * short way, and then the right arc is drawn thin beside it.
   */
  function draw(state) {
    now = state;
    if (!box) return;
    const { a, b, result, wrong } = state, { c, R, f } = geo;
    const way = shortWay(a, b);
    arc.setAttribute('d', arcPath(c, R * 0.63, a, way.minutes * way.turn));
    wrongArc.setAttribute('d', wrong && result ? arcPath(c, R * 0.535, a, Math.min(result, DAY - 1) * way.turn) : '');
    root.classList.toggle('is-wrong', Boolean(wrong));
    number.textContent = result === null ? 'none' : result.toLocaleString('en-GB');
    unit.textContent = result === null ? 'no answer' : result === 1 ? 'minute' : 'minutes';
    under.textContent = wrong ? `should be ${way.minutes.toLocaleString('en-GB')}` : '';
    number.style.display = result === null ? 'none' : '';
    // A small face has room for the number alone.
    const tiny = R < 74;
    unit.style.display = tiny && result !== null ? 'none' : '';
    under.style.display = tiny ? 'none' : '';
    number.setAttribute('y', c + R * (tiny ? 0.13 : wrong ? 0.03 : 0.08));
    unit.setAttribute('y', c + R * (result === null ? 0 : wrong ? 0.16 : 0.22));
    under.setAttribute('y', c + R * (result === null ? 0.14 : 0.3));
    // An hour steps aside while a hand lies over it; the hand carries its own time.
    hours.forEach((t, i) => { t.style.opacity = Math.min(apart(a, i * 180), apart(b, i * 180)) * (Math.PI / 720) * R * 0.83 < 15 ? 0 : ''; });
    // Labels outside the rim, pushed apart when the hands are close.
    const roomy = margin >= 30;
    const [la, lb] = splay(a, b, ((108 * f) / (R + 26)) * (DAY / (2 * Math.PI)));
    for (const which of ['a', 'b']) {
      const m = state[which], el = hand[which];
      const [x0, y0] = pointAt(c, R * 0.46, m), [x1, y1] = pointAt(c, R, m);
      el.line.setAttribute('x1', x0); el.line.setAttribute('y1', y0); el.line.setAttribute('x2', x1); el.line.setAttribute('y2', y1);
      for (const k of [el.knob, el.halo, el.hit]) { k.setAttribute('cx', x1); k.setAttribute('cy', y1); }
      if (el.free) { el.g.setAttribute('aria-valuenow', m); el.g.setAttribute('aria-valuetext', hhmm(m)); }
      const tag = tags[which];
      tag.style.display = roomy ? '' : 'none';
      if (!roomy) continue;
      const to = which === 'a' ? la : lb, s = Math.sin(angleOf(to)), k = Math.cos(angleOf(to));
      const [x, y] = pointAt(c, R + 19 * f, to);
      const anchor = s > 0.35 ? 'start' : s < -0.35 ? 'end' : 'middle';
      if (tag.childNodes.length !== 2) tag.append(svg('text', { class: 'gd-clock__name' }, names[which].toLowerCase()), svg('text', { class: 'gd-clock__time' }));
      const [name, time] = tag.childNodes;
      // The two lines stand clear of the rim: above it at the top, below at the foot.
      const base = y - k * 16 * f + 5;
      name.setAttribute('x', x); name.setAttribute('y', base - 9 * f); name.setAttribute('text-anchor', anchor);
      time.setAttribute('x', x); time.setAttribute('y', base + 10 * f); time.setAttribute('text-anchor', anchor);
      time.textContent = hhmm(m);
    }
  }

  // Dragging: a press on the face takes the nearer hand; a touch must start on one, so the page still scrolls.
  let held = null;
  const minuteOf = (e) => { const r = root.getBoundingClientRect(); const k = box / r.width; return minuteAt((e.clientX - r.left) * k - geo.c, (e.clientY - r.top) * k - geo.c); };
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !now) return;
    const own = e.target.closest?.('[data-hand]')?.dataset.hand;
    if (!own && e.pointerType === 'touch') return;
    const r = root.getBoundingClientRect();
    if (!own && Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) > (geo.R / box) * r.width + 24) return;
    const m = minuteOf(e);
    held = own || (hands.length === 1 ? hands[0] : apart(m, now.a) <= apart(m, now.b) ? 'a' : 'b');
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    root.classList.add('is-held');
    hand[held].g.focus({ preventScroll: true });
    onSet({ [held]: m });
  });
  root.addEventListener('pointermove', (e) => { if (held) onSet({ [held]: minuteOf(e) }); });
  const drop = () => { held = null; root.classList.remove('is-held'); };
  root.addEventListener('pointerup', drop);
  root.addEventListener('pointercancel', drop);
  root.addEventListener('lostpointercapture', drop);
  root.addEventListener('keydown', (e) => {
    const which = e.target.closest?.('[data-hand]')?.dataset.hand;
    if (!which || e.metaKey || e.ctrlKey || e.altKey) return;
    const to = stepTime(e.key, now[which], e.shiftKey);
    if (to === null) return;
    e.preventDefault();
    onSet({ [which]: to });
  });
  return { el: root, place, draw };
}
