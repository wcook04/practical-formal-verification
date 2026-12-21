// Pictures of three small models: a repair plan over a graph of steps, two
// state machines run side by side, and a report with public and private lines.

import { h, put } from './dom.js';
import { compatibility, repair, views } from './proof-calc.js';
import { cap, grown, list, num, wire } from './proof-kit.js';
import { MID, sketch, swap } from './proof-lines.js';

// ---- repair ---------------------------------------------------------------------------
// The twelve steps of the repository's own example, in its order of work.
const JOBS = [];
['A', 'B', 'C'].forEach((b, r) => [['input', 0], ['sample', 1], ['score', 2]].forEach(([w, c]) => JOBS.push({ words: `${w} ${b}`, c, r, deps: c ? [JOBS.length - 1] : [] })));
JOBS.push({ words: 'average', c: 3, r: 1, deps: [2, 5, 8] }, { words: 'report', c: 4, r: 1, deps: [9] }, { words: 'publish', c: 5, r: 1, deps: [10] });
const FIX = { deps: JOBS.map((j) => j.deps), roots: JOBS.map((_, i) => i === 2), effects: JOBS.map((_, i) => i === 11) };
const ANSWER = ['reuse', 'rerun', 'hold'], answerOf = (o, i) => (o.blocked[i] ? 2 : o.dirty[i] ? 1 : 0);
const fixDraw = (host, api) => sketch(host, 'Steps of an evaluation and what each one needs', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const foot = 44 * k, area = H - foot, w = (tall ? 100 : 88) * k, bh = (tall ? 32 : 36) * k;
  const at = JOBS.map((j) => (tall ? { x: W * [0.18, 0.5, 0.82][j.r], y: 40 + (area - 70) * (j.c / 5) } : { x: 10 * k + w / 2 + (W - 20 * k - w) * (j.c / 5), y: area * [0.2, 0.52, 0.84][j.r] }));
  JOBS.forEach((j, i) => j.deps.forEach((d) => {
    const a = at[d], b = at[i], on = out.dirty[d] && out.dirty[i], miss = right.dirty[i] && !out.dirty[i] && right.dirty[d], m = (a.y + bh / 2 + b.y - bh / 2) / 2;
    line(`${d}-${i}`, tall ? `M${a.x} ${a.y + bh / 2}C${a.x} ${m},${b.x} ${m},${b.x} ${b.y - bh / 2}` : wire(a.x + w / 2, a.y, b.x - w / 2, b.y), miss ? 'is-bad' : on ? 'is-on' : '');
  }));
  JOBS.forEach((j, i) => {
    const { x, y } = at[i], a = answerOf(out, i), wrong = a !== answerOf(right, i), root = input.roots[i];
    put1(`s${i}`, { x, y, w, h: bh, words: j.words, cls: `${wrong ? 'is-bad' : ['', 'is-yes', 'is-hold'][a]}${root ? ' is-root' : ''}`, label: `${j.words}: ${ANSWER[a]}${root ? ', changed' : ''}. Press to ${root ? 'undo the change' : 'change it'}.`, pressed: root }, () => api.set({ roots: swap(input.roots, i, !root) }));
    if (tall) words(`a${i}`, x + w / 2, y + bh / 2 + 13, ANSWER[a], a || wrong ? 'px-strong' : 'px-soft', { 'text-anchor': 'end' });
    else words(`a${i}`, x - w / 2 + 2, y + bh / 2 + 17 * k, `${root ? 'changed: ' : ''}${ANSWER[a]}`, a || wrong ? 'px-strong' : 'px-soft');
    put1(`e${i}`, { x: x + w / 2 - (tall ? 10 : 11 * k), y: y - bh / 2 - (tall ? 11 : 13 * k), w: 26 * k, h: 24 * k, words: '↗', cls: input.effects[i] ? 'is-set' : 'is-ghost', label: `${j.words} acts outside the program`, pressed: input.effects[i] }, () => api.set({ effects: swap(input.effects, i, !input.effects[i]) }));
  });
  const n = (v) => JOBS.filter((_, i) => answerOf(out, i) === v).length;
  words('n', 12 * k, H - 16 * k, `${n(0)} reused, ${n(1)} rerun, ${n(2)} held`, 'px-strong');
  words('p', W - 12 * k, H - 16 * k, `the check accepts ${num(out.plans)} ${out.plans === 1 ? 'plan' : 'plans'}`, out.plans === 1 ? 'px-soft' : 'px-bad', { 'text-anchor': 'end' });
});
export const repairLab = {
  title: 'What to run again after a change', hint: 'Click a step to change it. ↗ marks a step that acts outside the program: once out of date it is held, never rerun.',
  initial: FIX, ...repair, mount: fixDraw, expose: { RepairPropagationMutant: FIX },
  say({ input, out, right }) {
    const i = JOBS.findIndex((_, j) => out.dirty[j] !== right.dirty[j]), roots = JOBS.filter((_, j) => input.roots[j]).map((j) => j.words);
    if (i >= 0) return `The broken check also accepts this plan, which reuses “${JOBS[i].words}” although it depends on “${roots[0]}”.`;
    if (!roots.length) return 'Nothing changed, so every step is reused.';
    const after = JOBS.filter((_, j) => out.dirty[j] && !input.roots[j]).map((j) => j.words);
    return `${cap(list(roots))} changed${after.length ? `, so ${list(after)} ${after.length === 1 ? 'is' : 'are'} out of date too` : ', and nothing depends on it'}.`;
  },
};

// ---- compatibility ------------------------------------------------------------------------
// The repository's document editor, and a replacement whose cancel may keep the edit.
const INPUTS = ['begin', 'append', 'cancel', 'read'], PRINTS = ['ok', 'base', 'base + edit'], HERE = ['clean', 'draft', 'edited'], THERE = [...HERE, 'leaked'];
const OLD = { initial: 0, next: [[1, -1, -1, 0], [-1, 2, 0, 1], [-1, -1, 0, 2]], output: [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 2]] };
const NEW = (leaks = false, wrong = false) => ({ initial: 0, next: [...OLD.next.slice(0, 2), [-1, -1, leaks ? 3 : 0, 2], [1, -1, -1, 3]], output: [...OLD.output.slice(0, 2), [0, 0, 0, wrong ? 1 : 2], [0, 0, 0, 2]] });
const SAME = HERE.map((_, s) => THERE.map((__, t) => s === t));
const COMPAT = { approved: OLD, candidate: NEW(), relation: SAME, word: [0, 1, 2, 3] };
const compatDraw = (host, api) => sketch(host, 'Two state machines given the same inputs', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const { word, candidate } = input, n = word.length, slots = 5, left = (tall ? 50 : 118) * k, gap = (W - left - (tall ? 14 : 28 * k)) / slots, X = (i) => left + gap * i, leaks = candidate.next[2][2] === 3, wrong = candidate.output[2][3] === 1;
  const foot = (tall ? 122 : 50) * k, top = 48 * k, lanes = H - top - foot, u = lanes / 10.2, yo = (s) => top + u * (0.6 + s * 1.2), yn = (t) => top + u * (6.2 + t * 1.2), mid = [top + u * 4.05, top + u * 5.05];
  // The rows, named.
  HERE.forEach((t, s) => { line(`o${s}`, `M${left} ${yo(s)}H${X(slots)}`, 'is-lane'); words(`ol${s}`, left - 12 * k, yo(s) + 4.5 * k, t, 'px-soft', { 'text-anchor': 'end' }); });
  THERE.forEach((t, s) => { line(`n${s}`, `M${left} ${yn(s)}H${X(slots)}`, 'is-lane'); words(`nl${s}`, left - 12 * k, yn(s) + 4.5 * k, t, 'px-soft', { 'text-anchor': 'end' }); });
  if (!tall) { words('oh', 10 * k, yo(1) + 4.5 * k, 'approved', 'px-strong', { transform: `rotate(-90 ${18 * k} ${yo(1)})`, x: 18 * k, 'text-anchor': 'middle' }); words('nh', 0, yn(1.5) + 4.5 * k, 'replacement', 'px-strong', { transform: `rotate(-90 ${18 * k} ${yn(1.5)})`, x: 18 * k, 'text-anchor': 'middle' }); words('ph', left - 12 * k, (mid[0] + mid[1]) / 2 + 4.5 * k, 'prints', 'px-soft', { 'text-anchor': 'end' }); }
  word.forEach((a, i) => { const step = out.steps[i], dead = !step; put1(`w${i}`, { x: X(i) + gap / 2, y: 24 * k, w: Math.min(gap - 8 * k, 96 * k), h: 30 * k, words: INPUTS[a], cls: dead ? 'is-stale' : step.end === 'not allowed' ? 'is-half' : 'is-set', label: `Input ${i + 1}: ${INPUTS[a]}. Press for the next one.` }, () => api.set({ word: swap(word, i, (a + 1) % 4) })); });
  if (n < slots) put1('more', { x: X(n) + 20 * k, y: 24 * k, w: 28 * k, h: 30 * k, words: '+', cls: 'px-small', label: 'Add an input' }, () => api.set({ word: [...word, 3] }));
  if (n) put1('less', { x: n < slots ? X(n) + 54 * k : X(n) + (tall ? 0 : 12 * k), y: 24 * k, w: (tall && n === slots ? 24 : 28) * k, h: 30 * k, words: '−', cls: 'px-small', label: 'Remove the last input' }, () => api.set({ word: word.slice(0, -1) }));
  out.steps.forEach((s, i) => {
    const x = X(i), x2 = X(i + 1), bad = s.end === 'different' || s.end === 'refused';
    if (s.end === 'not allowed') { words('na', x + 8 * k, (mid[0] + mid[1]) / 2 + 4.5 * k, tall ? 'not allowed' : `${INPUTS[s.a]} is not allowed here`, 'px-strong'); return; }
    line(`op${i}`, wire(x, yo(s.s), x2, yo(s.ns)), 'is-on'); line(`od${i}`, `M${x2} ${yo(s.ns)}h0.01`, 'is-dot');
    if (s.nt >= 0) { line(`np${i}`, wire(x, yn(s.t), x2, yn(s.nt)), s.nt !== s.ns ? 'is-off' : 'is-on'); line(`nd${i}`, `M${x2} ${yn(s.nt)}h0.01`, s.nt !== s.ns ? 'is-dot is-off' : 'is-dot'); }
    const bw = gap - 6 * k, bh = Math.min(u * 0.92, 28 * k), short = (v) => (tall && v === 2 ? 'b + edit' : PRINTS[v]);
    put1(`pa${i}`, { x: x + gap / 2, y: mid[0], w: bw, h: bh, words: short(s.out), cls: bad ? 'is-half' : '' }); put1(`pb${i}`, { x: x + gap / 2, y: mid[1], w: bw, h: bh, words: s.got === null ? 'refused' : short(s.got), cls: bad ? 'is-bad' : '' });
  });
  line('o-start', `M${X(0)} ${yo(0)}h0.01`, 'is-dot'); line('n-start', `M${X(0)} ${yn(0)}h0.01`, 'is-dot');
  // What the reader can change in the replacement, and whether pairing the states by name passes.
  const paired = out.accepted, fw = tall ? W - 16 : (W - 40 * k) / 3, fy = (i) => (tall ? H - foot + 20 + 38 * i : H - 22 * k), fx = (i) => (tall ? W / 2 : 10 * k + fw / 2 + (fw + 10 * k) * i), fh = 32 * k;
  put1('leak', { x: fx(0), y: fy(0), w: fw, h: fh, words: `cancel, once edited: ${leaks ? 'leaked' : 'clean'}`, cls: leaks ? 'is-set' : '', label: 'The replacement keeps the edit after cancel', pressed: leaks }, () => api.set({ candidate: NEW(!leaks, wrong) }));
  put1('read', { x: fx(1), y: fy(1), w: fw, h: fh, words: `read, once edited: ${PRINTS[wrong ? 1 : 2]}`, cls: wrong ? 'is-set' : '', label: 'The replacement prints only the base after an edit', pressed: wrong }, () => api.set({ candidate: NEW(leaks, !wrong) }));
  put1('pair', { x: fx(2), y: fy(2), w: fw, h: fh, words: `states paired: ${paired ? 'accepted' : 'refused'}`, cls: `px-answer ${paired !== right.accepted ? 'is-bad' : paired ? 'is-yes' : 'is-block'}` });
});
const COMPAT_OF = (word, leaks, wrong) => ({ ...COMPAT, word, candidate: NEW(leaks, wrong) });
export const compatLab = {
  title: 'Can one model of an editor replace another', hint: 'Models of a document editor and of its replacement, given the same inputs. Click an input or a rule at the foot to change it.',
  initial: COMPAT, ...compatibility, mount: compatDraw,
  expose: { CompatibilityOutputMutant: COMPAT_OF([0, 1, 3], false, true), ReplayStaleInputMutant: COMPAT_OF([0, 1, 1], false, false), ReplayMissedDifferenceMutant: COMPAT_OF([0, 1, 2, 3], true, false) },
  say({ input, out, right }) {
    const last = out.steps.at(-1), words = last ? INPUTS[last.a] : '';
    if (out.mismatch !== right.mismatch) return out.mismatch ? `The broken copy reports a difference, although the approved editor does not allow ${words} there.` : `The broken copy reports no difference, although ${words} prints “${PRINTS[last.got]}” instead of “${PRINTS[last.out]}”.`;
    if (out.accepted !== right.accepted) return `The broken copy accepts the paired states, although ${words} prints “${PRINTS[last.got] ?? ''}” instead of “${PRINTS[last.out] ?? ''}”.`;
    if (right.mismatch) return last.got === null ? `A difference: the replacement refuses ${words}.` : `A difference at input ${out.steps.length}: ${words} prints “${PRINTS[last.got]}”, and the approved editor prints “${PRINTS[last.out]}”.`;
    if (!input.word.length) return 'No inputs yet, so there is nothing to compare.';
    return `${last.end ? `The approved editor does not allow ${words} there, so the comparison stops` : `The same outputs for ${input.word.length === 1 ? 'this input' : `these ${input.word.length} inputs`}`}.${out.accepted ? ' With the states paired, that holds for every allowed sequence.' : ' Other sequences can still differ.'}`;
  },
};

// ---- views --------------------------------------------------------------------------------------
const emit = (channel, of) => ({ emit: channel, of }), NOTE = { field: 'private_note' };
const reportOf = (ch) => [
  emit(ch[0], { join: [{ field: 'run_id' }, { text: ': ' }, { field: 'score' }] }),
  { when: { field: 'embargo' }, yes: [emit(ch[1], { join: [{ text: 'Embargo: ' }, NOTE] })], no: [emit(ch[2], NOTE)] },
  { when: { field: 'passed' }, yes: [emit(ch[3], { text: 'passed' })], no: [emit(ch[4], { text: 'needs review' })] },
  { when: { field: 'embargo' }, yes: [emit(ch[5], { text: 'report available' })], no: [] },
];
const MIXED = ['public', 'private', 'private', 'public', 'public', 'private'];
const VIEW = (channels = MIXED, passed = true, notes = ['hold', 'hold'], embargo = [true, false]) => ({ channels, passed, notes, embargo, program: reportOf(channels), secret: ['private_note', 'embargo'],
  left: { run_id: 'run 7', score: '8/10', passed, private_note: notes[0], embargo: embargo[0] }, right: { run_id: 'run 7', score: '8/10', passed, private_note: notes[1], embargo: embargo[1] } });
const LINES = [['run_id + ": " + score', 0, 0], ['if embargo', 0, null, 'embargo'], ['"Embargo: " + private_note', 1, 1], ['else', 0, null, 'embargo'], ['private_note', 1, 2], ['if passed', 0, null], ['"passed"', 1, 3], ['else', 0, null], ['"needs review"', 1, 4], ['if embargo', 0, null, 'embargo'], ['"report available"', 1, 5]];
function viewsMount(host, api) {
  const stop = grown(host), again = (p) => { const now = { ...api.input, ...p }; api.set(VIEW(now.channels, now.passed, now.notes, now.embargo)); };
  const tags = [], rows = LINES.map(([code, depth, slot]) => {
    const tag = slot === null ? null : h('button', { type: 'button', class: 'vw-tag', onclick: () => again({ channels: swap(api.input.channels, slot, api.input.channels[slot] === 'public' ? 'private' : 'public') }) });
    if (tag) tags[slot] = tag;
    return h('li', { class: `vw-line${depth ? ' is-in' : ''}` }, h('code', {}, slot === null ? code : `print ${code}`), tag);
  });
  const passed = h('button', { type: 'button', class: 'vw-set', onclick: () => again({ passed: !api.input.passed }) });
  const sides = [0, 1].map((i) => ({ embargo: h('button', { type: 'button', class: 'vw-set', onclick: () => again({ embargo: swap(api.input.embargo, i, !api.input.embargo[i]) }) }),
    note: h('button', { type: 'button', class: 'vw-set', onclick: () => again({ notes: swap(api.input.notes, i, api.input.notes[i] === 'hold' ? 'redo' : 'hold') }) }), out: h('ul', { class: 'vw-out' }) }));
  const verdict = h('p', { class: 'vw-verdict' }), slice = h('p', { class: 'vw-slice' });
  host.append(h('div', { class: 'vw' }, h('div', { class: 'vw-code' }, h('p', { class: 'vw-head' }, 'the report'), h('ol', {}, rows), verdict),
    h('div', { class: 'vw-runs' }, h('p', { class: 'vw-head' }, 'public fields: run_id, score, ', passed), h('div', { class: 'vw-pair' }, sides.map((s, i) => h('div', {}, h('p', { class: 'vw-head' }, `private fields, ${i ? 'second' : 'first'} run`), s.embargo, s.note, h('p', { class: 'vw-head' }, 'public output'), s.out))), slice)));
  return {
    update({ input, out, right }) {
      tags.forEach((t, i) => { const pub = input.channels[i] === 'public'; put(t, input.channels[i]); t.className = `vw-tag${pub ? ' is-public' : ''}`; t.setAttribute('aria-pressed', String(pub)); t.setAttribute('aria-label', `${LINES.find((l) => l[2] === i)[0]} is ${input.channels[i]}. Press to change.`); });
      const keepsTest = out.slice.some((c) => c.when?.field === 'embargo');
      LINES.forEach(([, , slot, secret], i) => { const kept = slot === null ? !secret || (keepsTest && i !== 3) : input.channels[slot] === 'public' && ![1, 2, 5].includes(slot); rows[i].classList.toggle('is-cut', !kept); rows[i].classList.toggle('is-bad', Boolean(secret) && kept); });
      put(passed, `passed: ${input.passed ? 'yes' : 'no'}`);
      sides.forEach((s, i) => { put(s.embargo, `embargo: ${input.embargo[i] ? 'yes' : 'no'}`); put(s.note, `private_note: ${input.notes[i]}`);
        const mine = i ? out.right : out.left, other = i ? out.left : out.right; put(s.out, mine.map((t, j) => h('li', { class: other[j] === t ? '' : 'is-odd' }, t)), mine.length ? null : h('li', { class: 'is-none' }, 'nothing printed')); });
      put(verdict, h('b', {}, `check: ${out.checked ? 'passes' : 'refused'}`)); verdict.className = `vw-verdict${out.checked !== right.checked ? ' is-bad' : out.checked ? '' : ' is-refused'}`;
      const alike = out.left.length === out.right.length && out.left.every((t, i) => t === out.right[i]);
      put(slice, alike ? 'the two public outputs are the same' : 'the two public outputs differ'); slice.className = `vw-slice${alike ? '' : ' is-odd'}`;
    },
    destroy: stop,
  };
}
export const viewsLab = {
  title: 'Can private fields change the public output', hint: 'Click public or private on a line, or change a field. The bright lines are the cut-down report.',
  initial: VIEW(), ...views, mount: viewsMount,
  expose: { IgnoreControl: VIEW(['public', 'private', 'private', 'public', 'public', 'public']), RetainPrivateRead: VIEW() },
  say({ input, out, right, copy }) {
    const alike = out.left.join('\n') === out.right.join('\n');
    if (out.checked !== right.checked) return `The broken copy passes this report. ${alike ? 'Its public lines still sit under a private test.' : 'Its public output shows whether there is an embargo.'}`;
    if (copy === 'RetainPrivateRead' && out.checked) return 'The broken copy keeps “if embargo” in the cut-down report, which must read no private field.';
    if (out.checked) return 'No public line reads a private field or stands under a test on one, so private changes never show.';
    const read = [1, 2].some((i) => input.channels[i] === 'public');
    return `Refused: a public line ${read ? 'prints the private note' : 'stands under a test on the private field embargo'}.${alike ? ' These two runs happen to print the same.' : ' The two outputs differ.'}`;
  },
};
