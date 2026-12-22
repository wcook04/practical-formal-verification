// The picture of the walk's fifth stop: the same rule's picture as the stop
// before, now of the copy with one symbol changed. The square, the clock and
// the sums are those of "How it works" (guide-square.js, guide-clock.js,
// guide-stage.js); here they only stand still beside a card. The square opens
// out of the day's own part of the map's picture, then the part the change
// gets wrong breaks away.
//
//   const it = makeMistake(rule);   // the contract's own record
//   await it.ready;                 // every pair of times worked out and painted
//   it.stand(size, picture);        // size of the lit part; the map's picture in it, or null
//   it.play();                      // from the function as proved to the changed copy

import { h, put } from './dom.js';
import { makeClock } from './guide-clock.js';
import { AXIS, DAY, hhmm } from './guide-geometry.js';
import { makeSquare } from './guide-square.js';
import { makeLesson } from './guide-stage.js';
import { EASE, MS, reduced, tween } from './motion.js';

const nf = (v) => v.toLocaleString('en-GB');
const TITLE = 34, GAP = 40;

export function makeMistake(rule) {
  const lesson = makeLesson(rule), pair = { a: lesson.state.a, b: lesson.state.b }, answers = lesson.results(pair);
  const square = makeSquare({ examples: lesson.examples }), clock = makeClock();
  const title = h('p', { class: 'tour-mistake__title' }, 'What the changed copy returns');
  const row = (name, value, right) => h('tr', { class: right ? 'is-right' : 'is-wrong' }, h('th', { scope: 'row' }, name), h('td', {}, value === null ? 'none' : nf(value)), h('td', {}, right ? 'right' : 'wrong'));
  const table = h('table', { class: 'gd-versus is-current' }, h('caption', {}, `Minutes between ${hhmm(pair.a)} and ${hhmm(pair.b)}`),
    h('tbody', {}, row('Proved function', answers.written, true), row('Changed copy', answers.changed, answers.changed === answers.written)));
  const question = rule.question ? h('p', { class: 'tour-mistake__question' }, rule.question) : null;
  const panel = h('div', { class: 'tour-mistake__panel' }, question, clock.el, table);
  const el = h('div', { class: 'tour-mistake gd', 'aria-hidden': 'true', inert: '' }, title, square.el, panel);
  square.el.dataset.dots = 'on';

  let run = null, from = null;
  const layers = (marks) => { square.el.style.setProperty('--answers', '1'); square.el.style.setProperty('--dots', '1'); square.el.style.setProperty('--marks', marks.toFixed(3)); };
  function tell(changed) {
    const state = { ...pair, result: changed ? answers.changed : answers.written, wrong: changed && answers.changed !== answers.written };
    square.draw(state); clock.draw(state);
  }

  const ready = new Promise((ok) => {
    lesson.whenDay((day) => {
      square.paint(day);
      const seen = () => ('painted' in square.el.dataset ? ok() : setTimeout(seen, 16));
      seen();
    });
  });

  /** `picture` is the map's own: its corner, its side, and how many minutes one side of it covers. */
  function stand({ width, height }, picture) {
    const narrow = width < 600;
    el.classList.toggle('is-narrow', narrow);
    let side, x, y;
    if (narrow) {
      panel.style.width = `${width - 32}px`;
      clock.el.style.display = 'none'; if (question) question.style.display = 'none';
      side = Math.round(Math.min(width - AXIS.left - AXIS.right - 16, height - TITLE - AXIS.top - AXIS.bottom - table.offsetHeight - 14));
      x = Math.round((width - side + AXIS.left - AXIS.right) / 2); y = TITLE + AXIS.top;
      put(title, 'What the changed copy returns');
      Object.assign(panel.style, { left: '16px', top: `${y + side + AXIS.bottom + 4}px` });
    } else {
      side = picture ? picture.side : Math.round(Math.min(height - TITLE - AXIS.top - AXIS.bottom - 16, width * 0.52));
      x = picture ? picture.x : AXIS.left + 24; y = picture ? picture.y : TITLE + AXIS.top;
      const left = x + side + GAP, w = Math.min(width - left - 28, 620), top = y - 30, low = Math.min(height - 16, y + side + AXIS.bottom);
      Object.assign(panel.style, { left: `${left}px`, top: `${top}px`, width: `${w}px` });
      clock.el.style.display = 'none';
      const free = low - top - panel.offsetHeight - 26, size = Math.round(Math.min(w, free, side * 0.72));
      clock.el.style.display = size < 130 ? 'none' : '';
      if (size >= 130) clock.place(size, size > 300 ? 44 : 34);
    }
    title.style.left = `${x}px`; title.style.top = `${y - 30}px`;
    square.place(side);
    Object.assign(square.el.style, { left: `${x - AXIS.left}px`, top: `${y - AXIS.top}px`, transformOrigin: `${AXIS.left}px ${AXIS.top + side}px` });
    const day = picture ? (picture.side * DAY) / picture.covers : side;
    from = picture ? { x: picture.x - x, y: picture.y + picture.side - y - side, k: day / side } : null;
    square.el.style.transform = '';
    layers(1); tell(true);
  }

  function play() {
    run?.cancel();
    if (reduced()) return;
    layers(0); tell(false);
    const open = (t) => { square.el.style.transform = t >= 1 || !from ? '' : `translate(${from.x * (1 - t)}px, ${from.y * (1 - t)}px) scale(${from.k + (1 - from.k) * t})`; };
    const breaks = () => { tell(true); run = tween((t) => layers(t), { ms: 900, ease: EASE.move, done: () => layers(1) }); };
    open(0);
    run = tween(open, { ms: MS.move, ease: EASE.move, done: breaks });
  }
  return { el, ready, stand, play, destroy() { run?.cancel(); } };
}
