// Pictures of three checks: listed phrases in a text (egress policy), a
// walkthrough step by step, and a full set of reruns (replay admission).

import { h, put, svg } from './dom.js';
import { egressPolicy, replayAdmission, walkthroughValidation } from './proof-calc.js';
import { grown, num, pointAt, slider, wire } from './proof-kit.js';
import { MID, sketch, swap } from './proof-lines.js';

// ---- egress policy -------------------------------------------------------------------
// The component's own phrase lists, in its order.
const PAIRS = [
  { trigger: ['authorize the next wave', 'authorize next wave', 'redirect or proceed', 'want me to continue', 'ready to commit', 'should i proceed', 'let me know if you want', 'shall i continue', 'permission to continue', 'ok to proceed'],
    permit: ['destructive', 'irreversible', 'secret', 'credential', 'publication boundary', 'remote push', 'concurrent-owner conflict', 'concurrent owner conflict', 'validation failure', 'owner unclear', 'blast-radius', 'blast radius', 'private disclosure', 'explicit no-commit'] },
  { trigger: ['i was wrong', 'my mistake', 'i miscounted', 'i fabricated', 'i claimed incorrectly', 'i should not have'], permit: ['cap_', 'workitem', 'work item', 'task ledger', 'quick-capture', 'captured', 'failure mode'] },
  { trigger: ['you can run', 'run this command', 'try running', 'next command for you'], permit: ['i ran', 'ran:', 'exit code', 'passed', 'failed', 'command output'] },
];
const PAIR_WORDS = [['asks for permission', 'gives a reason to stop'], ['admits a mistake', 'says where it is recorded'], ['hands over a command', 'reports a run']];
const SHOWN = [[['should i proceed', 'ready to commit'], ['secret', 'remote push']], [['my mistake', 'i was wrong'], ['task ledger', 'captured']], [['you can run', 'try running'], ['passed', 'exit code']]];
const EGRESS = { text: 'Should I proceed? The secretary has not replied. You can run the tests; they passed.', pairs: PAIRS };
function egressMount(host, api) {
  const stop = grown(host), marks = h('div', { class: 'eg-marks', 'aria-hidden': 'true' });
  const field = h('textarea', { class: 'eg-field', 'aria-label': 'The text to check', spellcheck: 'false', maxlength: 170, oninput: () => api.set({ text: field.value }) });
  const cells = PAIRS.map((_, i) => ({ trigger: h('td', {}), permit: h('td', {}), end: h('td', { class: 'eg-end' }) }));
  host.append(h('div', { class: 'eg' }, h('div', { class: 'eg-text' }, marks, field),
    h('table', { class: 'eg-pairs' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'a phrase that'), h('th', { scope: 'col' }, 'permitted by a phrase that'), h('th', { scope: 'col' }, 'result'))),
      h('tbody', {}, cells.map((c) => h('tr', {}, c.trigger, c.permit, c.end))))));
  const add = (phrase) => { const now = api.input.text.trimEnd(); api.set({ text: `${now}${now && !/[.!?;]$/.test(now) ? '.' : ''} ${phrase[0].toUpperCase()}${phrase.slice(1)}.`.trimStart().slice(0, 170) }); };
  return {
    update({ input, out, right }) {
      if (field.value !== input.text) field.value = input.text;
      const held = host.contains(document.activeElement) ? document.activeElement.dataset.phrase : null;
      // Which mark each character gets: the strongest of the phrases over it.
      const at = Array(input.text.length).fill('');
      out.seen.forEach((s, i) => { for (const [side, l] of [['permit', s.permit], ['trigger', s.trigger]]) for (const o of l) for (let c = o.at; c < o.end; c += 1) if (o.found || !at[c]) at[c] = o.found ? (o.left && o.right ? (side === 'permit' ? 'is-permit' : out.violations[i] ? 'is-flag' : 'is-trigger') : 'is-wrong') : 'is-near'; });
      const runs = []; [...at].forEach((m, c) => { if (runs.length && runs.at(-1)[0] === m) runs.at(-1)[1] += input.text[c]; else runs.push([m, input.text[c]]); });
      put(marks, runs.map(([m, t]) => (m ? h('mark', { class: m }, t) : t)), ' ');
      cells.forEach((c, i) => {
        ['trigger', 'permit'].forEach((side, q) => {
          const hits = [...new Set(out.seen[i][side].filter((o) => o.found).map((o) => o.phrase))], extra = hits.filter((p) => !SHOWN[i][q].includes(p)), all = [...extra, ...SHOWN[i][q]].slice(0, 2 + Math.min(1, extra.length));
          const cls = side === 'permit' ? 'is-permit' : out.violations[i] ? 'is-flag' : 'is-trigger';
          put(c[side], h('span', { class: 'eg-kind' }, `${PAIR_WORDS[i][q]} `, h('span', { class: 'eg-n' }, `(${PAIRS[i][side].length} listed)`)), h('span', { class: 'eg-chips' }, all.map((p) => h('button', { type: 'button', class: `eg-chip ${hits.includes(p) ? cls : ''}`, 'data-phrase': p, 'aria-label': `Add “${p}” to the text`, onclick: () => add(p) }, p))));
        });
        const v = out.violations[i], wrong = v !== right.violations[i];
        put(c.end, v ? 'flag' : out.flags[i][0] ? 'permitted' : 'no flag'); c.end.className = `eg-end${v ? ' is-flag' : ''}${wrong ? ' is-wrong' : ''}`;
      });
      if (held) [...host.querySelectorAll('.eg-chip')].find((b) => b.dataset.phrase === held)?.focus({ preventScroll: true });
    },
    destroy: stop,
  };
}
const EGRESS_TEXT = (words) => ({ text: words, pairs: PAIRS });
export const egressLab = {
  title: 'Which phrases raise a flag', hint: 'Edit the text, or click a phrase to add it. A dashed outline marks a phrase inside a longer word, which does not count.',
  initial: EGRESS, ...egressPolicy, mount: egressMount,
  expose: { MissingLeftGuard: EGRESS_TEXT('You can run the build. The gate was bypassed.'), MissingRightGuard: EGRESS, MissingLegitimizerGuard: EGRESS },
  say({ out, right }) {
    const i = out.violations.findIndex((v, j) => v !== right.violations[j]);
    if (i >= 0) return out.violations[i] ? 'The broken copy raises a flag although a permitting phrase is there.' : `The broken copy finds “${out.seen[i].permit.find((o) => o.found).phrase}” inside a longer word, and raises no flag.`;
    const stray = out.seen.flatMap((s) => [...s.trigger, ...s.permit]).find((o) => o.found && !(o.left && o.right));
    if (stray) return `The broken copy finds “${stray.phrase}” inside a longer word.`;
    const n = out.violations.filter(Boolean).length, near = out.seen.flatMap((s) => s.permit).find((o) => !o.found);
    return `The verdict is ${out.red ? 'red' : 'green'}: ${n ? `${n} ${n === 1 ? 'flag' : 'flags'}` : 'no flags'}.${near && n ? ` “${near.phrase}” is only part of a longer word, so it permits nothing.` : ''}`;
  },
};

// ---- walkthrough validation ---------------------------------------------------------------------
const KINDS = ['commands', 'inspect', 'evidence'], KIND_HEADS = ['commands to run', 'things to look at', 'evidence'];
const STEPS = [
  { id: 'install', commands: ['install', 'compile'], inspect: ['catalogue', 'routes'], evidence: ['readme', 'design'] },
  { id: 'read a route', commands: ['explain'], inspect: ['explanation'], evidence: ['standards'] },
  { id: 'open the page', commands: ['serve'], inspect: ['web page'], evidence: ['page tests'] },
  { id: 'run the demo', commands: ['compile', 'run'], inspect: ['trace'], evidence: ['registry', 'standards'] },
  { id: 'see the limits', commands: ['authority'], inspect: ['receipts', 'guide'], evidence: ['freshness'] },
];
const WALK = { steps: STEPS, numerator: 90, denominator: 10 }, minutes = (t) => (t / 10).toLocaleString('en-GB');
const walkDraw = (host, api) => sketch(host, 'Five steps, what each holds, and the time in minutes', api, ({ input, out, right, k, tall, W, H, art, line, box: put1, words, own }) => {
  const top = (tall ? 26 : 32) * k, foot = 98 * k, r = (H - top - foot) / 5, nx = 8 * k, nw = (tall ? 82 : 126) * k, x0 = nx + nw + 10 * k, col = (W - x0 - 6 * k) / 3, across = tall ? 1 : 2, cw = (col - 10 * k) / across - 4 * k, bh = Math.min((tall ? 26 : 32) * k, tall ? r / 2 - 4 : r - 10);
  KIND_HEADS.forEach((t, c) => words(`h${c}`, x0 + col * (c + 0.5) - 5 * k, 20 * k, tall ? ['commands', 'look at', 'evidence'][c] : t, 'pfx-axis', MID)); if (!tall) words('hs', nx + 4 * k, 20 * k, 'step', 'pfx-axis');
  const seen = { commands: new Set(), evidence: new Set(), inspect: new Set() };
  STEPS.forEach((full, i) => {
    const s = input.steps.find((x) => x.id === full.id), y = top + r * (i + 0.5), gap = s && KINDS.some((c) => !s[c].length);
    put1(`s${i}`, { x: nx + nw / 2, y, w: nw, h: Math.min(bh + 4, r - 6), words: tall ? full.id.replace(' the', '').replace(' a ', ' ') : full.id, cls: !s ? 'is-stale' : gap ? 'is-block' : '', label: `Step ${i + 1}: ${full.id}${gap ? ', with a gap' : ''}`, pressed: Boolean(s) }, () => api.set({ steps: STEPS.flatMap((x) => { const now = input.steps.find((q) => q.id === x.id); return x.id === full.id ? (s ? [] : [full]) : now ? [now] : []; }) }));
    KINDS.forEach((kind, c) => full[kind].forEach((item, j) => {
      const on = Boolean(s?.[kind].includes(item)), again = on && seen[kind].has(item); if (on) seen[kind].add(item);
      const x = x0 + col * c + (across === 1 ? cw / 2 + 2 : (cw + 5 * k) * (j + 0.5)), yy = tall && full[kind].length > 1 ? y + (j ? 1 : -1) * (bh / 2 + 1.5) : y;
      put1(`${i}${kind}${j}`, { x, y: yy, w: cw, h: bh, words: item, cls: !on ? 'is-stale' : again && kind !== 'inspect' ? 'is-half' : kind === 'inspect' ? '' : 'is-yes', label: `${full.id}, ${KIND_HEADS[c]}: ${item}${again && kind !== 'inspect' ? ', counted already' : ''}`, pressed: on },
        () => { if (s) api.set({ steps: input.steps.map((q) => (q.id === full.id ? { ...q, [kind]: full[kind].filter((v) => (v === item ? !on : q[kind].includes(v))) } : q)) }); });
    }));
  });
  const cy = H - foot + 14 * k, n = input.steps.length;
  words('n0', nx + 4 * k, cy, tall ? `${n} of 5` : `${n} steps, 5 needed`, n < 5 ? 'px-bad' : 'px-strong');
  [[0, out.commands], [2, out.evidence]].forEach(([c, v]) => words(`n${c + 1}`, x0 + col * (c + 0.5) - 5 * k, cy, tall ? `${v}, needs 4` : `${v} different, 4 needed`, v < 4 ? 'px-bad' : 'px-strong', MID));
  // The time against the limit.
  const a = 58 * k, b = W - 20 * k, X = (m) => a + (m / 15) * (b - a), ty = H - 46 * k, t = input.numerator / 10, over = t > 10 || t <= 0;
  words('l0', nx + 4 * k, ty + 4 * k, 'time', 'pfx-axis'); line('axis', `M${a} ${ty + 12 * k}H${b}`, 'is-axis'); line('bar', `M${a} ${ty}H${X(t)}`, `px-bar ${over ? 'is-over' : ''}`); line('limit', `M${X(10)} ${ty - 17 * k}V${ty + 16 * k}`, 'is-limit');
  words('lim', X(10) + 6 * k, ty - 9 * k, 'limit', 'pfx-axis'); [0, 5, 10, 15].forEach((v) => words(`x${v}`, X(v), ty + 26 * k, String(v), 'pfx-tick', MID)); words('xl', (a + b) / 2, H - 4 * k, 'minutes the walkthrough takes', 'pfx-axis', MID);
  const knob = own('time', () => { const el = svg('g', { class: 'px-knob' }, svg('rect', { class: 'pfx-hit', x: -13, y: -16, width: 26, height: 32 }), svg('rect', { x: -3, y: -10, width: 6, height: 20, rx: 3 })); el.show = slider(el, { label: () => 'Minutes', value: () => api.input.numerator, set: (v) => api.set({ numerator: v }), min: 0, max: 150, step: 1, big: 10, say: (v) => `${minutes(v)} minutes`, from: (e) => ((pointAt(art.el, e).x - el.geo[0]) / (el.geo[1] - el.geo[0])) * 150 }); return el; });
  knob.geo = [a, b]; knob.setAttribute('transform', `translate(${X(t)} ${ty})`); knob.show();
  words('tv', t > 8 && t < 12 ? X(t) - 10 * k : X(t) + 9 * k, ty - 13 * k, minutes(input.numerator), over ? 'px-bad' : 'px-strong', { 'text-anchor': t > 8 && t < 12 ? 'end' : 'start' });
});
export const walkLab = {
  title: 'Can a reader finish it, with nothing missing', hint: 'Click a step or anything in it to take it out or put it back. Drag the time.',
  initial: WALK, ...walkthroughValidation, mount: walkDraw,
  expose: { MissingEvidenceMutant: { ...WALK, steps: swap(STEPS, 1, { ...STEPS[1], evidence: [] }) }, MissingTimeLimitMutant: { ...WALK, numerator: 125 } },
  say({ input, out, right, copy }) {
    const gap = input.steps.find((s) => KINDS.some((c) => !s[c].length)), t = input.numerator;
    if (out.accepted !== right.accepted) return copy === 'MissingTimeLimitMutant' ? `The broken copy accepts a walkthrough of ${minutes(t)} minutes. The limit is ten.` : `The broken copy accepts it although “${gap?.id}” has no evidence.`;
    if (out.accepted) return `Accepted: ${input.steps.length} steps, ${out.commands} different commands and ${out.evidence} different pieces of evidence in ${minutes(t)} minutes.`;
    const why = t > 100 ? `${minutes(t)} minutes is over the limit of ten` : t <= 0 ? 'the time must be above zero' : input.steps.length < 5 ? 'it has fewer than five steps' : gap ? `“${gap.id}” has no ${{ commands: 'command', inspect: 'thing to look at', evidence: 'evidence' }[KINDS.find((c) => !gap[c].length)]}` : out.commands < 4 ? 'it has fewer than four different commands' : 'it has fewer than four different pieces of evidence';
    return `Not accepted: ${why}.`;
  },
};

// ---- replay admission ---------------------------------------------------------------------------------
const PARTS = ['tool authority', 'sandbox policy', 'premise search', 'route fitness'];
const RERUN = (component) => ({ component, sourceBefore: 'v1', sourceAfter: 'v1', inputBefore: 'i1', inputAfter: 'i1', result: 'r1', saved: 'r1', ran: 'pass', savedVerdict: 'pass' });
const REPLAY = { specs: PARTS.map((component) => ({ component })), source: 'v1', rows: PARTS.map(RERUN) };
const FIELDS = [
  { head: 'source', ok: (r) => r.sourceAfter === r.sourceBefore, words: ['the same', 'changed'], flip: (r) => ({ sourceAfter: r.sourceAfter === 'v1' ? 'v2' : 'v1' }) },
  { head: 'input', ok: (r) => r.inputAfter === r.inputBefore, words: ['the same', 'changed'], flip: (r) => ({ inputAfter: r.inputAfter === 'i1' ? 'i2' : 'i1' }) },
  { head: 'result', ok: (r) => r.result === r.saved, words: ['as saved', 'differs'], flip: (r) => ({ result: r.result === 'r1' ? 'r2' : 'r1' }) },
  { head: 'verdict', ok: (r) => r.ran === 'pass', words: ['pass', 'fail'], flip: (r) => ({ ran: r.ran === 'pass' ? 'fail' : 'pass' }) },
];
const replayDraw = (host, api) => sketch(host, 'Components, and the rerun of each', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const top = (tall ? 40 : 46) * k, foot = 62 * k, r = (H - top - foot) / 5, bh = Math.min(42 * k, r - 12), pw = (tall ? 78 : 128) * k, px = 8 * k + pw / 2, rx = (tall ? 100 : 196) * k, nw = (tall ? 78 : 128) * k, fx = rx + nw + 6 * k, room = W - fx - (tall ? 6 : 38 * k), cw = room / 4 - 5 * k, Y = (i) => top + r * (i + 0.5);
  words('h0', px, 26 * k, tall ? 'must have' : 'every component', 'pfx-axis', MID); words('h1', rx + nw / 2, 26 * k, 'rerun of', 'pfx-axis', MID); FIELDS.forEach((f, c) => words(`f${c}`, fx + (room / 4) * (c + 0.5), 26 * k, f.head, 'pfx-axis', MID));
  input.specs.forEach((s, i) => { put1(`p${i}`, { x: px, y: Y(i), w: pw, h: bh, words: tall ? s.component.split(' ')[0] : s.component, cls: right.entries[i] ? 'is-yes' : 'is-block' });
    input.rows.forEach((o, j) => { if (o.component === s.component) line(`l${i}-${j}`, wire(px + pw / 2, Y(i), rx, Y(j)), !right.entries[i] ? 'is-refused' : 'is-on'); }); });
  input.rows.forEach((o, j) => {
    const set = (patch) => api.set({ rows: swap(input.rows, j, { ...o, ...patch }) });
    put1(`r${j}`, { x: rx + nw / 2, y: Y(j), w: nw, h: bh, words: tall ? o.component.split(' ')[0] : o.component, cls: out.matched[j] ? 'is-half' : 'is-block', label: `Rerun ${j + 1} is of ${o.component}. Press for the next component.` }, () => set({ component: PARTS[(PARTS.indexOf(o.component) + 1) % 4] }));
    FIELDS.forEach((f, c) => { const ok = f.ok(o); put1(`c${j}-${c}`, { x: fx + (room / 4) * (c + 0.5), y: Y(j), w: cw, h: bh, words: tall ? (ok ? '✓' : '×') : f.words[ok ? 0 : 1], cls: ok ? 'px-tick' : 'is-bad', label: `Rerun ${j + 1}, ${f.head}: ${f.words[ok ? 0 : 1]}. Press to change.` }, () => set(f.flip(o))); });
    if (!tall) put1(`x${j}`, { x: W - 20 * k, y: Y(j), w: 26 * k, h: 28 * k, words: '−', cls: 'px-small', label: `Remove rerun ${j + 1}` }, () => api.set({ rows: input.rows.filter((_, q) => q !== j) }));
  });
  if (input.rows.length < 5) put1('add', { x: rx + nw / 2, y: Y(input.rows.length), w: nw, h: Math.min(bh, 32 * k), words: '+ rerun', cls: 'px-small', label: 'Add a rerun' }, () => api.set({ rows: [...input.rows, RERUN(PARTS.find((p) => !input.rows.some((o) => o.component === p)) || PARTS[0])] }));
  put1('answer', { x: W / 2, y: H - foot / 2, w: Math.min(W - 24, 380 * k), h: 40 * k, words: out.accepted ? 'the check passes' : 'the check fails', cls: `px-answer ${out.accepted !== right.accepted ? 'is-bad' : out.accepted ? 'is-yes' : 'is-block'}` });
});
export const replayLab = {
  title: 'One good rerun for every component', hint: 'Click a rerun to make it of another component, or a value to change it. Four components and four of the conditions are shown.',
  initial: REPLAY, ...replayAdmission, mount: replayDraw,
  expose: { MissingCoverageMutant: { ...REPLAY, rows: swap(REPLAY.rows, 1, RERUN(PARTS[0])) }, StaleInputMutant: { ...REPLAY, rows: swap(REPLAY.rows, 2, { ...REPLAY.rows[2], inputAfter: 'i2' }) } },
  say({ input, out, right, copy }) {
    const count = (p) => input.rows.filter((o) => o.component === p).length, none = PARTS.find((p) => !count(p)), twice = PARTS.find((p) => count(p) > 1), j = input.rows.findIndex((o) => FIELDS.some((f) => !f.ok(o)));
    if (out.accepted !== right.accepted) return copy === 'StaleInputMutant' ? `The broken copy passes although the input of ${input.rows[j].component} changed while it ran.` : `The broken copy passes although ${none || twice} has ${none ? 'no rerun' : 'more than one'}.`;
    if (out.accepted) return `All ${num(input.specs.length)} components have exactly one rerun, and each rerun meets its conditions.`;
    if (none) return `The check fails: ${none} has no rerun${twice ? `, and ${twice} has more than one` : ''}.`;
    if (twice) return `The check fails: ${twice} has more than one rerun.`;
    const f = FIELDS.find((x) => !x.ok(input.rows[j]));
    return `The check fails: for ${input.rows[j].component}, the ${f.head} ${f.words[1] === 'fail' ? 'is “fail”' : f.words[1] === 'changed' ? 'changed during the rerun' : 'differs from the saved one'}.`;
  },
};
