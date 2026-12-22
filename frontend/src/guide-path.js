// One call, followed through the real files: the program's Python, the
// Python it calls, and the proved Rattle function that Python was generated
// from. Bands join each proved line to the lines generated from it; the
// arrow is the call. The reader's report decides which lines run.

import { append, h, put, svg } from './dom.js';
import { playerBar } from './controls.js';
import { codePane, linesOf } from './guide-code.js';
import { callValues } from './guide-route.js';
import { BECAME, EXCERPTS, GENERATED_FILE, PYTHON_FILE, RATTLE_FILE, ranAs } from './guide-source.js';
import { makePlayer } from './motion.js';
import { factSwitches, verdictOf } from './report.js';

/** How each file stands: proved, generated from what is proved, or ordinary Python. */
export function standMark(which) {
  const root = svg('svg', { class: `gd-stand gd-stand--${which}`, viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true', focusable: 'false' });
  root.append(svg('circle', { cx: 7, cy: 7, r: 5.2, class: 'is-ring' }));
  if (which === 'proved') root.append(svg('circle', { cx: 7, cy: 7, r: 5.2, class: 'is-fill' }));
  if (which === 'generated') root.append(svg('path', { d: 'M7 1.8a5.2 5.2 0 0 1 0 10.4z', class: 'is-fill' }));
  return root;
}

/** The frames of one call: which lines are lit in each file, the values shown beside them, and a sentence. */
export function callFrames(report, s = report.state) {
  const values = callValues(s), checked = s.node_matches && s.status_checked, run = report.run({ ...s, status_checked: checked }), { flagged } = verdictOf(report, s);
  const facts = { 300: values[314], 301: values[315] };
  const frames = [
    { python: [300], notes: { 300: facts[300] }, words: `The program compares the name of the test in the report with the name it expects. ${s.node_matches ? 'They are the same.' : 'They are different.'}` },
    { python: [301], notes: facts, words: checked ? 'The report also says that the test’s result was looked at.' : s.node_matches ? 'The report doesn’t say that the test’s result was looked at.' : 'The report names a different test, so status_checked is False as well.' },
    { python: [311, 312, 313, 314, 315, 316, 317], notes: { ...facts, ...values }, words: 'The program calls the function by its name, flag_unchecked_test_pass, and passes it the four values.' },
  ];
  const passed = [];
  for (const step of run.steps) {
    const line = report.start + step.line, to = ranAs(line, step.kind), py = step.value ? 'True' : 'False';
    passed.push(to);
    frames.push({ generated: [to], rattle: [line], past: passed.slice(0, -1), notes: { [to]: step.kind === 'if' ? py : `returns ${py}` }, words: `${step.kind === 'if' ? `The condition on line ${to} is` : `Line ${to} returns`} ${py}. This line is the Python copy of line ${line} of the proved function.` });
  }
  frames.push(flagged
    ? { python: [318, 319, 320], past: passed, notes: facts, words: 'The function returned True, so the program adds a problem to its list.' }
    : { python: [311, 317], past: passed, notes: facts, words: 'The function returned False, so the lines that add a problem to the list don’t run.' });
  return { frames, flagged };
}

export function makePath({ report, sourceUrl, intro }) {
  const { contract, start } = report, open = contract.lines.indexOf('{');
  const python = codePane({ lang: 'python', label: 'The program’s Python', rows: [...linesOf(EXCERPTS.facts.lines, 300, 300, 301, 12), { fold: true, words: 'lines 302 to 310 can add a different problem to the list' }, ...linesOf(EXCERPTS.call.lines, 311, 311, 320, 12)] });
  const generated = codePane({ lang: 'python', label: 'The generated Python', rows: linesOf(EXCERPTS.generated.lines, 4809) });
  const rattle = codePane({ label: 'The proved Rattle function', wrap: true, rows: linesOf(contract.lines, start, start + 1, start + contract.lines.lastIndexOf('}')) });
  const pane = (which, file, lines, state, code) => {
    const href = sourceUrl(file, lines);
    return h('figure', { class: `gd-pane gd-pane--${which}` },
      h('figcaption', { class: 'gd-pane__head' }, standMark(which), h('span', { class: 'gd-pane__state' }, state),
        href ? h('a', { class: 'gd-pane__file', href, target: '_blank', rel: 'noopener' }, file.split('/').pop(), h('span', { 'aria-hidden': 'true' }, ' ↗')) : h('span', { class: 'gd-pane__file' }, file.split('/').pop())),
      code.el);
  };
  const left = pane('proved', RATTLE_FILE, [start + 1, start + open + 4], 'The function in Rattle: proved for every input', rattle);
  const top = pane('ordinary', PYTHON_FILE, [300, 321], 'The program in Python: tested, not proved', python);
  const right = pane('generated', GENERATED_FILE, [4809, 4819], 'The Python copy of the function: tested, not proved', generated);

  const says = h('p', { class: 'gd-path__says', 'aria-live': 'polite' });
  let told = callFrames(report);
  const player = makePlayer({ count: told.frames.length, ms: 2600, show: (i) => draw(i), onState: (s) => bar?.sync(s) });
  const bar = playerBar(player, { label: 'the call' });
  const words = h('div', { class: 'gd-path__words' }, intro, factSwitches(report), h('div', { class: 'gd-path__tell' }, bar, says));
  const joins = svg('svg', { class: 'gd-path__joins', 'aria-hidden': 'true', focusable: 'false' });
  const root = h('div', { class: 'gd-path' }, words, top, left, right, joins);

  let bands = new Map(), at = 0;
  function draw(i) {
    at = i;
    const f = told.frames[i];
    python.light(f.python || []); generated.light(f.generated || []); rattle.light(f.rattle || []);
    generated.ran(f.past || []);
    for (const p of [python, generated]) p.clearNotes();
    for (const [no, value] of Object.entries(f.notes || {})) (Number(no) > 1000 ? generated : python).note(Number(no), value);
    put(says, f.words);
    for (const [line, b] of bands) b.classList.toggle('is-on', Boolean(f.rattle?.includes(line)));
    joins.dataset.call = f.python?.includes(312) ? 'in' : '';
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
    // From the name in the call down to the function it reaches.
    const call = box(python.text(312)), def = box(generated.text(4809));
    if (R.t > T.b && R.l > L.r) {
      // Down the clear space to the right of the code, where it crosses no text.
      const tail = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right - o.left; };
      const clear = Math.max(...[312, 313, 314, 315, 316, 317, 318, 319, 320].map((no) => tail(python.text(no))), tail(generated.text(4809)), tail(right.querySelector('.gd-pane__state'))) + 26;
      const x = Math.min(clear, R.r - 14), y0 = (call.t + call.b) / 2, y1 = (def.t + def.b) / 2, x0 = tail(python.text(312)) + 8, x1 = tail(generated.text(4809)) + 8;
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

  const sized = new ResizeObserver(join);
  const off = report.hear(() => { told = callFrames(report); player.recount(told.frames.length, Math.min(at, told.frames.length - 1)); });
  return { el: root, start() { sized.observe(root); }, destroy() { off(); sized.disconnect(); player.destroy(); } };
}
