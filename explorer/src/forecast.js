// The guide's second example: three dates of a forecast, the function that
// says which of them are wrong, and a copy of it with one word changed that
// still passes every worked example. The walk of the map shows it too.
//
//   makeForecast(rule)       the contract, the changed copy, the examples and the reader's dates
//   forecastPicture(model)   the calendar, and under it every cutoff against every end, on one scale of days
//
// Both pictures count days from the day the event starts.

import { h, put, svg } from './dom.js';
import { parseContract, runContract } from './rattle-eval.js';
import { judge, mutants } from './rattle-mutants.js';

/** What each answer of the function means. */
export const ANSWERS = ['the dates are fine', 'the cutoff is too late', 'the event ends before it starts', 'the cutoff is too late, and the event ends before it starts'];
/** The start of the event in the project's own made-up forecasts (paired_loss_series.json, first row). */
export const EVENT_START = '2025-02-01';
const DAY_MS = 86400000, FIRST = Date.parse(EVENT_START);
/** Python's day number of that date, date.toordinal(). */
export const START_NUMBER = FIRST / DAY_MS + 719163;
export const dateOf = (days, options = { day: 'numeric', month: 'long' }) => new Date(FIRST + days * DAY_MS).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
const inDays = (iso) => (Date.parse(iso) - FIRST) / DAY_MS;

/** Days before and after the event's start that the picture covers. */
export const RANGE = { x: [-45, 75], y: [-17, 45] };
/** The first forecast in the project's data, and one made nine days after its event has ended. */
export const FAIR = { cutoff: inDays('2025-01-01'), end: inDays('2025-03-01') };
export const LATE = { cutoff: inDays('2025-03-10'), end: inDays('2025-03-01') };

/** The change of one word: on the line for a late cutoff, the end is compared with the cutoff instead of the start. */
export function missedWord(contract, examples) {
  const line = contract.lines.findIndex((l) => l.includes('return 3;'));
  return mutants(contract).filter((m) => m.line === line && m.from === 'start' && m.to === 'cutoff')
    .map((change) => ({ change, verdict: judge(contract, change, examples) })).find(({ verdict }) => verdict.missed && verdict.counter) || null;
}

export function makeForecast(rule) {
  const contract = parseContract(rule.contract_text.text);
  const examples = rule.cases.map((c, i) => ({ n: i + 1, inputs: Object.fromEntries(rule.input_order.map((k, j) => [k, c.arguments[j]])), result: c.result }));
  const missed = missedWord(contract, examples.map((e) => e.inputs));
  if (!missed) throw new Error('The served contract no longer has the change this page describes.');
  const { changed } = missed.verdict, hear = new Set();
  let state = { ...LATE, version: 'changed' };
  const inputsOf = ({ cutoff, end }) => ({ cutoff: START_NUMBER + cutoff, start: START_NUMBER, end: START_NUMBER + end });
  return {
    contract, changed, examples, change: missed.change, start: rule.contract_text.line_start,
    get state() { return state; },
    set(next) {
      const now = { ...state, ...next };
      for (const [k, [lo, hi]] of [['cutoff', RANGE.x], ['end', RANGE.y]]) now[k] = Math.max(lo, Math.min(hi, Math.round(now[k])));
      if (Object.keys(now).every((k) => now[k] === state[k])) return;
      state = now;
      for (const f of [...hear]) f(state);
    },
    hear(f) { hear.add(f); f(state); return () => hear.delete(f); },
    /** Both functions on a forecast's dates. */
    results(s = state) { const inputs = inputsOf(s); return { written: runContract(contract, inputs).result, changed: runContract(changed, inputs).result }; },
    /** The worked examples with three real dates near each other, as days from the start. */
    dots: examples.filter(({ inputs: i }) => i.cutoff && i.start && i.end && Math.abs(i.end - i.start) < 60).map((e) => ({ n: e.n, x: e.inputs.cutoff - e.inputs.start, y: e.inputs.end - e.inputs.start })),
  };
}

const EDGE = { left: 58, right: 16, top: 104, bottom: 48 };
const KEYS = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7 };

/** `still` leaves out the handles: a picture and nothing to press. */
export function forecastPicture(model, { still = false } = {}) {
  const root = svg('svg', { class: `fc${still ? ' is-still' : ''}`, role: 'group', 'aria-label': 'The dates of one forecast, and what the function returns for every cutoff and every end of the event' });
  const field = svg('g', {}), axes = svg('g', { class: 'fc__axes' }), dots = svg('g', { class: 'fc__dots' }), calendar = svg('g', {}), guides = svg('path', { class: 'fc__guides' });
  const point = svg('g', { class: 'fc__point' }, svg('circle', { r: 20, class: 'fc__hit' }), svg('circle', { r: 7, class: 'fc__ring' }), svg('circle', { r: 2.5, class: 'fc__pip' }));
  const handle = (name, label) => {
    const it = { bar: svg('path', { class: 'fc__stem' }), hit: svg('rect', { class: 'fc__hit', width: 40, height: 44 }), knob: svg('circle', { r: 8, class: 'fc__knob' }), g: null };
    it.g = svg('g', { class: `fc__handle fc__handle--${name}`, 'data-handle': name, ...(still ? {} : { role: 'slider', tabindex: '0', 'aria-label': label }) }, it.bar, it.hit, it.knob);
    return it;
  };
  const cut = handle('cutoff', 'The forecast’s cutoff date'), end = handle('end', 'The date the event ends');
  const event = svg('rect', { class: 'fc__event', rx: 3 }), eventWord = svg('text', { class: 'fc__word', 'text-anchor': 'middle' }), cutWord = svg('text', { class: 'fc__word fc__word--cut' });
  root.append(field, axes, guides, dots, calendar, event, end.g, cut.g, eventWord, cutWord, point);
  let k = 1, W = 0, H = 0, held = null;
  const X = (d) => EDGE.left + (d - RANGE.x[0]) * k, Y = (d) => EDGE.top + (RANGE.y[1] - d) * k;

  /** The height the picture needs at a width: a day is as long across as up. */
  const heightFor = (w) => EDGE.top + EDGE.bottom + ((w - EDGE.left - EDGE.right) / (RANGE.x[1] - RANGE.x[0])) * (RANGE.y[1] - RANGE.y[0]);

  function place(width) {
    if (width < 200) return;
    W = width; H = Math.round(heightFor(width));
    k = (W - EDGE.left - EDGE.right) / (RANGE.x[1] - RANGE.x[0]);
    root.setAttribute('viewBox', `0 0 ${W} ${H}`); root.setAttribute('width', W); root.setAttribute('height', H);
    const [x0, x1] = RANGE.x, [y0, y1] = RANGE.y, narrow = W < 520, lead = W > 900 ? 21 : 17;
    const area = (l, r, b, t, cls) => svg('rect', { x: X(l), y: Y(t), width: (r - l) * k, height: (t - b) * k, class: `fc__area ${cls}` });
    const say = (x, y, lines, cls = '') => lines.map((words, i) => svg('text', { x, y: y + i * lead, class: `fc__say ${cls} ${i ? '' : 'is-first'}` }, words));
    // The two answers differ where the end is on or after the start and before the cutoff.
    const wrong = svg('g', { class: 'fc__wrong' }, svg('path', { d: `M${X(0)} ${Y(0)}H${X(x1)}V${Y(y1)}H${X(y1)}Z` }),
      say(X(x1) - 12, Y(0) - (narrow ? 30 : 50), narrow ? ['Wrong here'] : ['With the mistake: wrong here', 'It returns 3; the right answer is 1']).map((t) => { t.setAttribute('text-anchor', 'end'); return t; }));
    field.replaceChildren(area(x0, 0, 0, y1, 'fc__area--0'), area(0, x1, 0, y1, 'fc__area--1'), area(x0, 0, y0, 0, 'fc__area--2'), area(0, x1, y0, 0, 'fc__area--3'), wrong,
      ...say(X(x0) + 12, Y(y1) + 24, narrow ? ['0: fine'] : ['0: the dates are fine']), ...say(X(0) + 12, Y(y1) + 24, narrow ? ['1: cutoff late'] : ['1: the cutoff is too late']),
      ...say(X(x0) + 12, Y(y0) - 12, narrow ? ['2: ends early'] : ['2: the event ends before it starts']), ...say(X(0) + 12, Y(y0) - 12, narrow ? ['3: both'] : ['3: both are wrong']));
    const tick = (d, on) => (on === 'x' ? svg('text', { x: X(d), y: Y(y0) + 18, 'text-anchor': 'middle' }, String(d).replace('-', '−')) : svg('text', { x: X(x0) - 8, y: Y(d) + 4, 'text-anchor': 'end' }, String(d).replace('-', '−')));
    axes.replaceChildren(svg('path', { class: 'fc__cross', d: `M${X(x0)} ${Y(0)}H${X(x1)}M${X(0)} ${Y(y1)}V${Y(y0)}` }), ...[-30, 0, 30, 60].map((d) => tick(d, 'x')), ...[0, 15, 30, 45].map((d) => tick(d, 'y')),
      svg('text', { class: 'fc__axis', x: X((x0 + x1) / 2), y: Y(y0) + 39, 'text-anchor': 'middle' }, 'Cutoff, in days after the event starts'),
      svg('text', { class: 'fc__axis', x: 0, y: 0, 'text-anchor': 'middle', transform: `translate(${narrow ? 14 : 16} ${Y((y0 + y1) / 2)}) rotate(-90)` }, 'Event’s end, in days after its start'));
    // The examples all stand within a day of the corner: a line leads from them to their name.
    const nx = X(narrow ? -7 : -9), ny = Y(narrow ? 15 : 11);
    dots.replaceChildren(svg('path', { d: `M${nx} ${ny + 6}L${X(-1)} ${Y(1.4)}` }), ...model.dots.map((d) => svg('circle', { cx: X(d.x), cy: Y(d.y), r: Math.max(2.2, k * 0.46) })),
      ...(narrow ? ['Examples', '1 to 4'] : ['Worked examples', '1 to 4']).map((words, i, all) => svg('text', { x: nx + 4, y: ny - (all.length - 1 - i) * (lead - 1), 'text-anchor': 'end' }, words)));
    const months = [[-31, '1 Jan'], [0, '1 Feb'], [28, '1 Mar'], [59, '1 Apr']];
    calendar.replaceChildren(svg('path', { class: 'fc__line', d: `M${X(x0)} 66H${X(x1)}` }), ...months.flatMap(([d, words]) => [svg('path', { class: 'fc__line', d: `M${X(d)} 62V70` }), svg('text', { class: 'fc__month', x: X(d), y: 88, 'text-anchor': 'middle' }, words)]));
    draw(model.state);
  }

  function draw(s) {
    if (!W) return;
    const cx = X(s.cutoff), ex = X(s.end), sx = X(0), answers = model.results(s), backwards = s.end < 0;
    root.dataset.version = s.version;
    root.classList.toggle('is-wrong', s.version === 'changed' && answers.changed !== answers.written);
    event.setAttribute('x', Math.min(sx, ex)); event.setAttribute('width', Math.max(3, Math.abs(ex - sx))); event.setAttribute('y', 58); event.setAttribute('height', 16);
    event.classList.toggle('is-backwards', backwards);
    end.g.setAttribute('transform', `translate(${ex} 66)`); end.hit.setAttribute('x', -20); end.hit.setAttribute('y', -14); end.hit.setAttribute('height', 34);
    cut.g.setAttribute('transform', `translate(${cx} 0)`); cut.bar.setAttribute('d', 'M0 26V74'); cut.knob.setAttribute('cy', 26); cut.hit.setAttribute('x', -20); cut.hit.setAttribute('y', 4);
    eventWord.textContent = `Event: ${dateOf(0, { day: 'numeric', month: 'short' })} to ${dateOf(s.end, { day: 'numeric', month: 'short' })}`;
    // The name of the event keeps clear of the cutoff's line, on whichever side has room.
    const half = eventWord.getComputedTextLength?.() / 2 || 70, mid = (sx + ex) / 2, near = Math.abs(cx - mid) < half + 10;
    const ey = near ? (cx < mid ? cx + half + 12 : cx - half - 12) : mid;
    eventWord.setAttribute('x', Math.max(half + 2, Math.min(W - half - 2, ey))); eventWord.setAttribute('y', 50);
    const right = cx > W * 0.62;
    cutWord.textContent = `Forecast’s cutoff: ${dateOf(s.cutoff, { day: 'numeric', month: 'short' })}`;
    cutWord.setAttribute('x', cx + (right ? -14 : 14)); cutWord.setAttribute('y', 24); cutWord.setAttribute('text-anchor', right ? 'end' : 'start');
    point.setAttribute('transform', `translate(${cx} ${Y(s.end)})`);
    guides.setAttribute('d', `M${cx} 96V${Y(s.end) - 9}M${X(RANGE.x[0])} ${Y(s.end)}H${cx - 9}`);
    if (!still) for (const [g, v] of [[cut.g, s.cutoff], [end.g, s.end]]) {
      const [lo, hi] = g === cut.g ? RANGE.x : RANGE.y;
      g.setAttribute('aria-valuemin', lo); g.setAttribute('aria-valuemax', hi); g.setAttribute('aria-valuenow', v); g.setAttribute('aria-valuetext', dateOf(v, { day: 'numeric', month: 'long', year: 'numeric' }));
    }
  }

  if (!still) {
    // A press on the field takes the point; a touch must start on a handle or the point, so the page still scrolls.
    const at = (e) => { const r = root.getBoundingClientRect(), f = W / r.width; return { x: (e.clientX - r.left) * f, y: (e.clientY - r.top) * f }; };
    const move = (e) => { const p = at(e), cutoff = (p.x - EDGE.left) / k + RANGE.x[0], up = RANGE.y[1] - (p.y - EDGE.top) / k; model.set(held === 'cutoff' ? { cutoff } : held === 'end' ? { end: cutoff } : { cutoff, end: up }); };
    root.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const p = at(e), own = e.target.closest('[data-handle]')?.dataset.handle || (e.target.closest('.fc__point') ? 'point' : null);
      const inside = p.x > EDGE.left && p.x < W - EDGE.right && p.y > EDGE.top && p.y < H - EDGE.bottom;
      if (!own && (e.pointerType === 'touch' || !inside)) return;
      held = own || 'point';
      e.preventDefault(); root.setPointerCapture(e.pointerId); root.classList.add('is-held');
      if (held !== 'point') (held === 'cutoff' ? cut : end).g.focus({ preventScroll: true });
      move(e);
    });
    root.addEventListener('pointermove', (e) => { if (held) move(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, () => { held = null; root.classList.remove('is-held'); });
    root.addEventListener('keydown', (e) => {
      const which = e.target.closest('[data-handle]')?.dataset.handle;
      if (!which || !KEYS[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      model.set({ [which]: model.state[which] + KEYS[e.key] });
    });
  }
  const off = model.hear(draw);
  return { el: root, place, heightFor, draw, destroy: off };
}

/** What both functions answer for the dates shown, side by side. `alone`: the first is shown by itself until there is a mistake. */
export function forecastAnswers(model, { alone = false } = {}) {
  const body = h('tbody', {}), el = h('table', { class: 'fc-answers' }, h('caption', { class: 'sr-only' }, 'What each version of the function returns for these dates'), body);
  model.hear((s) => {
    const { written, changed } = model.results(s), ok = written === changed;
    const row = (name, v, right, on) => h('tr', { class: `${right ? 'is-right' : 'is-wrong'}${on ? ' is-current' : ''}` }, h('th', { scope: 'row' }, name), h('td', { class: 'fc-answers__n' }, String(v)), h('td', {}, ANSWERS[v]), h('td', { class: 'fc-answers__verdict' }, right ? 'right' : 'wrong'));
    put(body, row(alone && s.version === 'written' ? 'The function returns' : 'As written', written, true, s.version === 'written'), row('With the mistake', changed, ok, s.version === 'changed'));
  });
  return el;
}
