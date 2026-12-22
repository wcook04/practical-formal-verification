// One call, followed through the real files: the component's Python, the
// Python it calls, and the proved Rattle function that Python was generated
// from. Bands join each proved line to the lines generated from it; the two
// arrows are the calls. The reader sets the time and steps the call.

import { append, h, put, svg } from './dom.js';
import { playerBar } from './controls.js';
import { hhmm } from './guide-geometry.js';
import { codePane, linesOf } from './guide-code.js';
import { makeClock } from './guide-clock.js';
import { BECAME, EXCERPTS, GENERATED_FILE, PYTHON_FILE, ranAs } from './guide-source.js';
import { makePlayer } from './motion.js';
import { runContract } from './rattle-eval.js';

const n = (x) => x.toLocaleString('en-GB');
const CLOSE = 16 * 60;

/** How each file stands: proved, generated from what is proved, or ordinary Python. */
export function standMark(which) {
  const root = svg('svg', { class: `gd-stand gd-stand--${which}`, viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true', focusable: 'false' });
  root.append(svg('circle', { cx: 7, cy: 7, r: 5.2, class: 'is-ring' }));
  if (which === 'proved') root.append(svg('circle', { cx: 7, cy: 7, r: 5.2, class: 'is-fill' }));
  if (which === 'generated') root.append(svg('path', { d: 'M7 1.8a5.2 5.2 0 0 1 0 10.4z', class: 'is-fill' }));
  return root;
}

/** The frames of one call: which lines are lit in each file, the values shown beside them, and a sentence. */
export function callFrames(contract, start, time) {
  const run = runContract(contract, { a: time, b: CLOSE });
  const frames = [
    { python: [453], notes: { 453: `${time}` }, words: `The saved run started at ${hhmm(time)} in New York. That is minute ${n(time)} of the day.` },
    { python: [454], notes: { 453: `${time}` }, words: `How far is that from 16:00, when the market closes? 16 × 60 is minute ${CLOSE}.` },
    { python: [398], notes: { 398: 'true' }, words: 'Both numbers are times of day, so the function with the proved rule can answer.' },
    { python: [399], notes: { 399: `a = ${time}, b = ${CLOSE}` }, words: 'Python calls it by the contract’s name.' },
  ];
  const passed = [];
  for (const s of run.steps) {
    const line = start + s.line, to = ranAs(line, s.kind);
    passed.push(to);
    frames.push({
      generated: [to], rattle: [line], past: passed.slice(0, -1), notes: { [to]: s.kind === 'if' ? String(s.value) : `returns ${s.value}` },
      words: s.kind === 'if' ? `Line ${to} is ${s.value}. It was generated from line ${line} of the proved function.` : `Line ${to} returns ${n(s.value)}. It was generated from line ${line} of the proved function.`,
    });
  }
  frames.push({ python: [454], past: passed, notes: { 454: `= ${run.result}` }, words: `The answer, ${n(run.result)} minutes, is back in the component.` });
  frames.push({ python: [470], past: passed, notes: { 454: `= ${run.result}` }, words: run.result < 120 ? 'Under 120 minutes: the run’s score goes up, more the nearer it is.' : 'At 120 minutes or more, the run’s score gets nothing for being near the close.' });
  return { frames, result: run.result };
}

export function makePath({ contract, start, sourceUrl, intro }) {
  const shift = 4;
  const python = codePane({
    lang: 'python', label: 'The component’s Python', rows: [
      ...linesOf(EXCERPTS.caller.lines, 453, 453, 454, shift), { fold: true, words: 'other parts of the score' }, ...linesOf(EXCERPTS.used.lines, 470, 470, 470, shift), { fold: true, words: 'earlier in the same file' },
      ...linesOf(EXCERPTS.head.lines, 391), { fold: true, words: 'a note on what it does, lines 392 to 397' }, ...linesOf(EXCERPTS.body.lines, 398)],
  });
  const generated = codePane({ lang: 'python', label: 'The generated Python', rows: linesOf(EXCERPTS.generated.lines, 1087) });
  const rattle = codePane({
    label: 'The proved Rattle function', rows: [...linesOf(contract.lines, start, start + 1, start + 1), { fold: true, words: 'the three rules, lines 46 to 54' }, ...linesOf(contract.lines, start, start + 11)],
  });
  const pane = (which, file, lines, state, code) => {
    const href = sourceUrl(file, lines);
    return h('figure', { class: `gd-pane gd-pane--${which}` },
      h('figcaption', { class: 'gd-pane__head' }, standMark(which), h('span', { class: 'gd-pane__state' }, state),
        href ? h('a', { class: 'gd-pane__file', href, target: '_blank', rel: 'noopener' }, file.split('/').pop(), h('span', { 'aria-hidden': 'true' }, ' ↗')) : h('span', { class: 'gd-pane__file' }, file.split('/').pop())),
      code.el);
  };
  const left = pane('proved', 'formal/rattle/values.rt', [start + 1, start + 19], 'Proved by Rattle for every pair', rattle);
  const top = pane('ordinary', PYTHON_FILE, [391, 401], 'Ordinary Python: tested, not proved', python);
  const right = pane('generated', GENERATED_FILE, [1087, 1096], 'Generated from the proved function: tested, not proved', generated);

  // The reader's time. The second hand stays at 16:00: the component fixes it.
  let time = 120;
  const clock = makeClock({ hands: ['a'], names: { a: 'Run started', b: 'Market closes' }, label: 'The time a saved run started, on a 24-hour clock', onSet: ({ a }) => { if (a !== undefined && a !== time) { time = a; retell(player.state.at); } } });
  const says = h('p', { class: 'gd-path__says', 'aria-live': 'polite' });
  let told = callFrames(contract, start, time);
  const player = makePlayer({ count: told.frames.length, ms: 2300, show: (i) => draw(i), onState: (s) => bar?.sync(s) });
  const bar = playerBar(player, { label: 'the call' });
  const clockBox = h('div', { class: 'gd-path__clock' }, clock.el);
  const words = h('div', { class: 'gd-path__words' }, intro, h('div', { class: 'gd-path__try' }, clockBox, h('div', { class: 'gd-path__tell' }, bar, says)));
  const joins = svg('svg', { class: 'gd-path__joins', 'aria-hidden': 'true', focusable: 'false' });
  const root = h('div', { class: 'gd-path' }, words, top, left, right, joins);

  let bands = new Map(), at = 0;
  function draw(i) {
    at = i;
    const f = told.frames[i];
    python.light(f.python || []); generated.light(f.generated || []); rattle.light(f.rattle || []);
    generated.ran(f.past || []);
    for (const p of [python, generated]) p.clearNotes();
    for (const [no, words1] of Object.entries(f.notes || {})) (Number(no) > 1000 ? generated : python).note(Number(no), words1);
    put(says, f.words);
    for (const [line, b] of bands) b.classList.toggle('is-on', Boolean(f.rattle?.includes(line)));
    joins.dataset.call = f.python?.includes(399) ? 'in' : '';
  }
  function retell(i) {
    told = callFrames(contract, start, time);
    player.recount(told.frames.length, Math.min(i, told.frames.length - 1));
    clock.draw({ a: time, b: CLOSE, result: told.result, wrong: false });
  }

  // Bands and arrows follow where the lines stand, so they are measured.
  function join() {
    const o = root.getBoundingClientRect();
    joins.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
    const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }; };
    const L = box(left), R = box(right), T = box(top);
    bands = new Map();
    joins.replaceChildren();
    if (R.l - L.r > 16 && R.l - L.r < 200) {
      for (const [from, to] of Object.entries(BECAME)) {
        const a = box(rattle.row(Number(from))), b0 = box(generated.row(to[0])), b1 = box(generated.row(to.at(-1)));
        const m = (L.r + R.l) / 2;
        const band = svg('path', { class: 'gd-band', d: `M${L.r} ${a.t + 2}C${m} ${a.t + 2} ${m} ${b0.t + 2} ${R.l} ${b0.t + 2}V${b1.b - 2}C${m} ${b1.b - 2} ${m} ${a.b - 2} ${L.r} ${a.b - 2}Z` });
        bands.set(Number(from), band);
        joins.append(band);
      }
    }
    // From the call on line 399 down to the function it reaches.
    const call = box(python.text(399)), def = box(generated.text(1087));
    if (R.t > T.b) {
      // Down the clear space to the right of the code, where it crosses no text.
      const tail = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right - o.left; };
      const clear = Math.max(...[399, 400, 401].map((no) => tail(python.text(no))), tail(generated.text(1087)), tail(right.querySelector('.gd-pane__state'))) + 26;
      const x = Math.min(clear, R.r - 14), y0 = (call.t + call.b) / 2, y1 = (def.t + def.b) / 2, x0 = tail(python.text(399)) + 8, x1 = tail(generated.text(1087)) + 8;
      append(joins, [svg('path', { class: 'gd-callway', d: `M${x0} ${y0}H${x - 8}Q${x} ${y0} ${x} ${y0 + 8}V${y1 - 8}Q${x} ${y1} ${x - 8} ${y1}H${x1 + 2}` }), svg('path', { class: 'gd-callway__tip', d: `M${x1 + 7} ${y1 - 4.5}L${x1 + 1} ${y1}L${x1 + 7} ${y1 + 4.5}` })]);
    }
    draw(at);
  }
  // A proved line and the lines made from it light together under the pointer.
  const pair = (from) => { for (const [line, b] of bands) b.classList.toggle('is-near', line === from); for (const [f, to] of Object.entries(BECAME)) { rattle.row(Number(f))?.classList.toggle('is-near', Number(f) === from); for (const t of to) generated.row(t).classList.toggle('is-near', Number(f) === from); } };
  const over = (code, find) => {
    code.el.addEventListener('pointerover', (e) => { const no = Number(e.target.closest?.('[data-no]')?.dataset.no); pair(no ? find(no) : null); });
    code.el.addEventListener('pointerleave', () => pair(null));
  };
  over(rattle, (no) => (BECAME[no] ? no : null));
  over(generated, (no) => Number(Object.entries(BECAME).find(([, to]) => to.includes(no))?.[0]) || null);

  const sized = new ResizeObserver(() => { const w = Math.min(230, Math.max(168, clockBox.clientWidth)); clock.place(w, 14); join(); });
  return {
    el: root,
    start() { sized.observe(root); clock.place(200, 14); retell(0); },
    setTime(m) { if (m !== time) { time = m; retell(player.state.at); } },
    destroy() { sized.disconnect(); player.destroy(); },
  };
}
