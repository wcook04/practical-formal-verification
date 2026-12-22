// The figure beside the first four steps: the clock, the square and what the
// function returns for the reader's pair. One pair of times is shared by
// every part, so dragging a hand moves the point and dragging the point
// moves the hands.
//
//   makeLesson(rule)          the contract, its examples, the changed copy and the reader's pair
//   makeStage(lesson, step)   the figure; stage.show(step) moves it to another step

import { h, put } from './dom.js';
import { DAY, hhmm, shortWay, stageLayout, naturalHeight, wholeWidthKm } from './guide-geometry.js';
import { handMark, makeClock } from './guide-clock.js';
import { emptyDay, inSlices, rowRunner, sampleDay } from './guide-plane.js';
import { makeSquare } from './guide-square.js';
import { EASE, MS, tween } from './motion.js';
import { segmented } from './controls.js';
import { checkClauses, parseContract, runContract } from './rattle-eval.js';
import { judge, mutants } from './rattle-mutants.js';

export const STEPS = ['clock', 'tests', 'mistake', 'rule'];
/** The pair the page opens with: twenty past midnight and twenty to midnight. */
export const START = { a: 20, b: 1420 };
/** The pair it moves to, while the reader has not moved it, once the square is there: well inside the part that goes wrong. */
export const INSIDE = { a: 180, b: 1200 };
const n = (x) => x.toLocaleString('en-GB');

/** The one-symbol change the page tells of: the first subtraction on the line that every example reaching it reads with a first time of 0. */
export function missedChange(contract, examples) {
  const line = contract.lines.findIndex((l) => l.includes('return 1440 - (b - a)'));
  return mutants(contract).filter((m) => m.line === line && m.from === '-' && m.to === '+')
    .map((change) => ({ change, verdict: judge(contract, change, examples) }))
    .find(({ verdict }) => verdict.missed && verdict.counter) || null;
}

/** Everything the four steps share. `start` is the first line's number in the source file. */
export function makeLesson(rule) {
  const contract = parseContract(rule.contract_text.text);
  const examples = rule.cases.map((c, i) => ({ n: i + 1, a: c.arguments[0], b: c.arguments[1], result: c.result }));
  const missed = missedChange(contract, examples.map(({ a, b }) => ({ a, b })));
  if (!missed) throw new Error('The served contract no longer has the change this page describes.');
  const changed = missed.verdict.changed;
  const hear = new Set();
  let touched = false, gliding = null;
  let state = { ...START, version: 'written', rule: 'exact' };
  let day = null;
  const change = (next) => {
    const was = state;
    state = { ...state, ...next };
    if (Object.keys(next).some((k) => was[k] !== state[k])) for (const f of [...hear]) f(state, was);
  };
  const waiting = new Set();
  const out = emptyDay();
  const stop = inSlices(sampleDay(rowRunner(contract), rowRunner(changed), out), () => { day = out; for (const f of waiting) f(day); waiting.clear(); });
  return {
    contract, changed, examples, change: missed.change, start: rule.contract_text.line_start,
    get state() { return state; },
    /** True once the reader has moved a hand or the point. */
    get touched() { return touched; },
    set(next) {
      if ('a' in next || 'b' in next) { touched = true; gliding?.cancel(); }
      change(next);
    },
    /** Take the pair to `to`, unless the reader has already chosen one. */
    glide(to) {
      if (touched || (state.a === to.a && state.b === to.b)) return;
      gliding?.cancel();
      const { a, b } = state;
      gliding = tween((t) => change({ a: Math.round(a + (to.a - a) * t), b: Math.round(b + (to.b - b) * t) }), { ms: MS.step, ease: EASE.move });
    },
    hear(f) { hear.add(f); f(state, state); return () => hear.delete(f); },
    whenDay(f) { if (day) f(day); else waiting.add(f); return () => waiting.delete(f); },
    /** Both functions on the reader's pair. */
    results({ a, b } = state) {
      const one = (c) => { const r = runContract(c, { a, b }); return r.problem ? null : r.result; };
      return { written: one(contract), changed: one(changed) };
    },
    /** The sum each function worked out for the reader's pair: the text it returned, with the two numbers put in. */
    sums({ a, b } = state) {
      const one = (c) => {
        const last = runContract(c, { a, b }).steps.at(-1);
        const at = last?.kind === 'return' ? last.line : missed.change.line, text = c.lines[at];
        const sum = (/return (.*?);/.exec(text)?.[1] || text).trim();
        return sum.replace(/\b[ab]\b|\d+|-/g, (t) => (t === 'a' ? n(a) : t === 'b' ? n(b) : t === '-' ? '−' : n(Number(t))));
      };
      return { written: one(contract), changed: one(changed) };
    },
    /** The three rules on the reader's pair, for either version's answer. */
    rules({ a, b, version } = state) {
      const r = runContract(version === 'changed' ? changed : contract, { a, b });
      return r.problem ? contract.ensures.map((c) => ({ name: c.name, holds: null })) : checkClauses(contract, { a, b }, r.result);
    },
    destroy() { stop(); gliding?.cancel(); hear.clear(); waiting.clear(); },
  };
}

const TITLES = {
  tests: 'Every pair of times in a day',
  mistake: { changed: 'What the changed function returns', written: 'What the function returns, as written' },
  rule: { changed: 'What the changed function returns', written: { exact: 'The answer the first rule requires', bounded: 'Second rule: no answer above 720', coincidence: 'Third rule: 0 only here' } },
};

/** "as written" or "with the change": which copy of the function answers. */
export function versionSwitch(lesson) {
  const el = segmented({ value: lesson.state.version, label: 'Which copy of the function answers', className: 'gd-version', options: [{ value: 'written', label: 'As written' }, { value: 'changed', label: 'One symbol changed' }], onChange: (version) => lesson.set({ version }) });
  const off = lesson.hear((s) => { if (el.value !== s.version) el.set(s.version); });
  return { el, off };
}

export function makeStage(lesson, first = 'clock', { fixed = false, signature = null } = {}) {
  let step = first, box = { w: 0, h: 0 }, k = first === 'clock' ? 0 : 1, moving = null, fading = null;
  const offs = [];
  const clock = makeClock({ onSet: (next) => lesson.set(next) });
  const square = fixed && first === 'clock' ? null : makeSquare({ examples: lesson.examples, onSet: (next) => lesson.set(next), wants: fixed ? { answers: first !== 'tests', marks: first !== 'tests' } : undefined });
  const title = h('p', { class: 'gd-stage__title' });
  const version = versionSwitch(lesson);
  offs.push(version.off);
  const head = h('div', { class: 'gd-stage__head' }, title, version.el);
  const line = h('p', { class: 'gd-stage__line' });
  const under = h('div', { class: 'gd-stage__under' }, line, signature);
  const read = h('div', { class: 'gd-stage__read' });
  const clockBox = h('div', { class: 'gd-stage__clock' }, clock.el);
  const root = h('div', { class: 'gd-stage', role: 'group', 'aria-label': 'The clock and the square of every pair' }, clockBox, under, square ? [head, square.el, read] : null);

  // What stands under the clock: the pair, then what this step says of it.
  const cell = { ta: h('td', { class: 'gd-pair__time' }), ma: h('td', { class: 'gd-pair__n' }), tb: h('td', { class: 'gd-pair__time' }), mb: h('td', { class: 'gd-pair__n' }) };
  const says = h('div', { class: 'gd-says' });
  read.append(h('table', { class: 'gd-pair' }, h('thead', { class: 'sr-only' }, h('tr', {}, h('th', {}, 'Input'), h('th', {}, 'Time'), h('th', {}, 'Minutes after midnight'))),
    h('tbody', {}, h('tr', {}, h('th', { scope: 'row' }, handMark('a'), h('code', {}, 'a')), cell.ta, cell.ma), h('tr', {}, h('th', { scope: 'row' }, handMark('b'), h('code', {}, 'b')), cell.tb, cell.mb))), says);

  let tried = 0;
  const seen = new Set();
  function write(s) {
    const { written, changed } = lesson.results(s);
    const useChanged = s.version === 'changed' && (step === 'mistake' || step === 'rule');
    const result = useChanged ? changed : written, wrong = useChanged && changed !== written;
    clock.draw({ ...s, result, wrong });
    const way = shortWay(s.a, s.b);
    const more = Math.abs(s.b - s.a);
    put(line, h('span', {}, `Subtract: ${n(Math.max(s.a, s.b))} − ${n(Math.min(s.a, s.b))} = `, h('b', {}, n(more))),
      h('span', { class: more === way.minutes ? 'is-fine' : 'is-off' }, more === way.minutes ? 'the short way, as midnight is not crossed' : `the long way round; the short way crosses midnight in ${n(way.minutes)}`));
    if (!square) return;
    square.draw({ ...s, result, wrong });
    cell.ta.textContent = hhmm(s.a); cell.tb.textContent = hhmm(s.b);
    cell.ma.textContent = n(s.a); cell.mb.textContent = n(s.b);
    if (step === 'tests') {
      const hit = lesson.examples.find((e) => e.a === s.a && e.b === s.b);
      put(says, h('p', { class: 'gd-says__big' }, hit ? `This is worked example ${hit.n}.` : 'No worked example tries this pair.'),
        h('p', { class: 'gd-says__small' }, `Pairs you have tried: ${n(tried)} of 2,073,600`));
    } else {
      const sums = lesson.sums(s);
      const row = (name, value, state, current, sum) => h('tr', { class: `${state}${current ? ' is-current' : ''}` }, h('th', { scope: 'row' }, name, h('span', { class: 'gd-versus__sum' }, sum)), h('td', {}, value === null ? 'stops' : n(value)), h('td', {}, state === 'is-right' ? 'right' : value === null ? 'no answer' : 'wrong'));
      put(says, h('table', { class: 'gd-versus' }, h('thead', { class: 'sr-only' }, h('tr', {}, h('th', {}, 'Function'), h('th', {}, 'Minutes returned'), h('th', {}, 'Right or wrong'))),
        h('tbody', {}, row('As written', written, 'is-right', !useChanged, sums.written), row('Changed', changed, changed === written ? 'is-right' : 'is-wrong', useChanged, sums.changed))),
      h('div', { class: 'gd-shade', role: 'img', 'aria-label': 'Shade: dark for 0 minutes, light for 720 minutes' }, h('span', {}, '0'), h('i', {}), h('span', {}, '720 minutes')));
    }
    if (step === 'mistake' || step === 'rule') {
      const words = TITLES[step][s.version];
      title.textContent = words[s.rule] || words;
    }
  }

  // Layout: rectangles for the clock alone and for clock and square, and the way between.
  const mix = (a, b, t) => a + (b - a) * t;
  function lay() {
    const { w, h: hh } = box;
    if (!w) return;
    const split = stageLayout(w, hh, true, step !== 'tests'), alone = stageLayout(w, hh, false);
    const from = alone.clock, to = split.clock;
    clockBox.style.transform = `translate(${mix(from.x, to.x, k)}px, ${mix(from.y, to.y, k)}px)`;
    clock.place(Math.round(mix(from.box, to.box, k)), Math.round(mix(from.margin, to.margin, k)));
    under.style.transform = `translate(0, ${from.y + from.box + 6}px)`;
    under.style.opacity = Math.max(0, 1 - 3 * k);
    under.style.visibility = k > 0.34 ? 'hidden' : '';
    if (!square) { root.style.height = `${from.y + from.box + 20 + under.offsetHeight}px`; return; }
    const shown = Math.max(0, (k - 0.45) / 0.55);
    for (const el of [head, square.el, read]) { el.style.opacity = shown; el.style.visibility = shown ? '' : 'hidden'; }
    square.el.style.transform = `translate(${split.plane.x}px, ${split.plane.y}px)`;
    head.style.transform = `translate(${split.plane.x}px, ${split.plane.y - split.head + 4}px)`;
    head.style.width = `${58 + split.side}px`;
    read.style.transform = `translate(${split.read.x}px, ${split.read.y}px)`;
    read.style.width = `${split.read.w}px`;
    if (square.el.dataset.side !== String(split.side)) { square.el.dataset.side = split.side; square.place(split.side); root.dispatchEvent(new CustomEvent('gd:scale', { bubbles: true, detail: { km: wholeWidthKm(split.side) } })); }
    root.style.height = split.stacked || fixed ? `${split.height}px` : '';
  }

  // What the square shows: how strongly each layer stands, moved together.
  const LAYERS = ['corners', 'dots', 'trail', 'marks', 'answers', 'bounded', 'zero'];
  let now = Object.fromEntries(LAYERS.map((l) => [l, 0]));
  const target = (s) => {
    const changed = s.version === 'changed';
    return {
      corners: step === 'tests' ? 1 : 0, dots: step === 'rule' ? 0 : step === 'clock' ? 0 : 1, trail: step === 'tests' ? 1 : 0,
      marks: (step === 'mistake' || step === 'rule') && changed ? 1 : 0,
      answers: step === 'mistake' ? 1 : step === 'rule' ? (s.rule === 'exact' ? 1 : 0.6) : 0, bounded: step === 'rule' && s.rule === 'bounded' ? 1 : 0, zero: step === 'rule' && s.rule === 'coincidence' ? 1 : 0,
    };
  };
  function layers(animate) {
    if (!square) return;
    const to = target(lesson.state), from = { ...now };
    if (LAYERS.every((l) => to[l] === now[l])) return;
    fading?.cancel();
    // The corner breaks once the whole picture stands, so it is seen to break.
    const late = to.marks && !from.answers ? 0.45 : 0;
    const set = (t) => { for (const l of LAYERS) { now[l] = mix(from[l], to[l], l === 'marks' ? Math.max(0, (t - late) / (1 - late)) : t); square.el.style.setProperty(`--${l}`, now[l].toFixed(3)); } };
    square.el.dataset.dots = to.dots ? 'on' : 'off';
    if (animate) fading = tween(set, { ms: late ? 2100 : to.marks !== from.marks ? 900 : MS.reveal, ease: EASE.move }); else set(1);
  }

  function show(next, { animate = true } = {}) {
    if (next === step && now.ready) return;
    now.ready = true;
    step = next;
    root.dataset.step = step;
    version.el.style.display = step === 'mistake' || step === 'rule' ? '' : 'none';
    if (step === 'tests') title.textContent = TITLES.tests;
    write(lesson.state);
    layers(animate);
    const to = step === 'clock' ? 0 : 1;
    if (k === to) return;
    moving?.cancel();
    const from = k;
    if (animate) moving = tween((t) => { k = mix(from, to, t); lay(); }, { ms: MS.move + 160, ease: EASE.move }); else { k = to; lay(); }
  }

  offs.push(lesson.hear((s, was) => {
    if ((s.a !== was.a || s.b !== was.b) && step === 'tests' && square && lesson.touched) {
      const id = s.b * DAY + s.a;
      if (!seen.has(id)) { seen.add(id); tried += 1; square.leave(s.a, s.b); }
    }
    write(s);
    if (s.version !== was.version || s.rule !== was.rule) layers(true);
  }));
  if (square) offs.push(lesson.whenDay((day) => square.paint(day)));
  const themed = () => square?.paint();
  document.addEventListener('plectis:theme', themed);
  offs.push(() => document.removeEventListener('plectis:theme', themed));

  const sized = new ResizeObserver(() => {
    const r = root.parentElement?.getBoundingClientRect();
    if (!r || !r.width) return;
    const w = Math.round(r.width), next = { w, h: fixed ? naturalHeight(w, first !== 'clock', first !== 'tests') : Math.round(r.height) };
    if (next.w === box.w && next.h === box.h) return;
    box = next;
    lay();
  });
  return {
    el: root, show,
    start() { sized.observe(root.parentElement); show(step, { animate: false }); },
    destroy() { sized.disconnect(); moving?.cancel(); fading?.cancel(); offs.forEach((f) => f()); },
  };
}
