// The picture of the walk's fourth and fifth stops: a forecast's dates and
// what the proved function returns for them, then the same with one word of
// the function typed wrongly. It is the picture of step 3 of "How it works"
// (forecast.js), standing still beside a card.
//
//   const it = makeDates(rule);     // the contract's own record
//   it.stand({ width, height });    // size of the lit part
//   it.show('written');             // the function as it is
//   it.show('changed');             // with the mistake: the dates it is wrong for in red

import { h } from './dom.js';
import { forecastAnswers, forecastPicture, makeForecast } from './forecast.js';

const PAD = 28;

export function makeDates(rule) {
  const model = makeForecast(rule), picture = forecastPicture(model, { still: true }), answers = forecastAnswers(model, { alone: true });
  const title = h('p', { class: 'tour-dates__title' }, 'What the function returns for an event that starts on 1 February');
  const el = h('div', { class: 'tour-dates gd', 'aria-hidden': 'true', inert: '' }, title, picture.el, answers);

  /** The picture as large as the lit part allows, with the two answers beside it, or under it where the part is narrow. */
  function stand({ width, height }) {
    const narrow = width < 600, beside = width >= 900, pad = narrow ? 12 : PAD, side = beside ? Math.round(Math.min(340, width * 0.22)) : 0;
    el.classList.toggle('is-narrow', narrow);
    el.classList.toggle('is-beside', beside);
    el.style.setProperty('--answers', `${side}px`);
    el.style.width = `${width - 2 * pad}px`;
    const most = width - 2 * pad - (beside ? side + PAD : 0), room = height - 2 * pad - (title.offsetHeight ? title.offsetHeight + 8 : 0) - (beside ? 0 : answers.offsetHeight + 8);
    let w = most;
    while (w > 240 && picture.heightFor(w) > room) w -= 4;
    // Too narrow for the answers in full words, it takes the size at which it says them in short ones.
    if (w >= 520 && w < 620) w = 519;
    picture.place(w);
    const all = w + (beside ? side + PAD : 0);
    el.style.width = `${all}px`;
    el.style.left = `${Math.round((width - all) / 2)}px`;
    el.style.top = `${Math.max(6, Math.round((height - el.offsetHeight) / 2))}px`;
  }
  return { el, ready: Promise.resolve(), stand, show(version) { el.dataset.look = version; model.set({ version }); }, destroy() { picture.destroy(); } };
}
