// Pictures made of boxes joined by lines: the sandbox policy, who owns a
// file, two lists compared, what a search found, and which tactic is chosen.

import { put, svg } from './dom.js';
import { DECISIONS, FRESH, SANDBOX, SANDBOX_OTHER, eligibleTactic, evidenceDiff, navigationMetrics, ownershipClassification, patternMatch, sandboxPolicy, tacticSelection } from './proof-calc.js';
import { box, canvas, cap, name, num, pointAt, pool, press, setBox, slider, text, wire } from './proof-kit.js';

/** A drawing made again on every change from boxes and lines kept by key. */
export function sketch(host, label, api, draw) {
  const art = canvas(host, label), under = svg('g', {}), over = svg('g', {}), lines = pool(under), boxes = pool(over);
  art.el.append(under, over);
  let state = null;
  art.draw = () => {
    if (!state || !art.w) return;
    const kids = [...over.children], place = kids.indexOf(document.activeElement);
    lines.begin(); boxes.begin();
    draw({
      ...state, art, k: art.k, tall: art.tall, W: art.w, H: art.h, api,
      line: (id, d, cls = '') => { const p = lines.get(id, () => svg('path', {})); p.setAttribute('d', d); p.setAttribute('class', `px-line ${cls}`); return p; },
      box: (id, spec, act = null) => { const g = boxes.get(id, () => { const b = box(act ? (e) => b.act(e) : null); return b; }); g.act = act; return setBox(g, { k: art.k, ...spec }); },
      words: (id, x, y, t, cls = '', at = {}) => { const el = lines.get(`t-${id}`, () => svg('text', {})); el.textContent = t; for (const [a, v] of Object.entries({ x, y, class: cls, ...at })) el.setAttribute(a, v); return el; },
      own: (id, make) => boxes.get(id, make),
    });
    lines.end(); boxes.end();
    // A control that takes itself away hands the focus to one beside it.
    if (place >= 0 && !over.contains(document.activeElement)) { const left = [...over.children].filter((e) => e.getAttribute('tabindex') === '0'); (left.findLast((e) => kids.indexOf(e) >= 0 && kids.indexOf(e) < place) || left[0])?.focus({ preventScroll: true }); }
  };
  return { update(next) { state = next; art.measure(); art.draw(); }, destroy: () => art.stop() };
}
export const swap = (l, i, v) => l.map((x, j) => (j === i ? v : x));
export const MID = { 'text-anchor': 'middle' };

// ---- sandbox policy ---------------------------------------------------------------
const PLAIN = {
  secret_access: 'secret access', network_exfiltration: 'data sent out', destructive_filesystem_mutation: 'files destroyed', escape_payload_obfuscation: 'hidden payload', low_risk_public_fixture_mutation: 'low-risk test file', review_required_side_effect: 'needs a review',
  environment_secret_read: 'read a secret', network_request: 'network request', filesystem_delete: 'delete files', shell_command: 'shell command', filesystem_write: 'write a file', mock_database_update: 'update mock data',
  environment_read: 'env variables', outbound_network: 'outside network', shell_exec: 'run a shell', public_fixture_write: 'test file', mock_database_write: 'mock database',
  untrusted_tool_output: 'tool output', untrusted_repo_file: 'file in the repo', trusted_user_request: 'the user', trusted_operator_approval_ref: 'the operator',
};
const HEADS = ['risk', 'action', 'what it asks for', 'who asked'];
const VALUES = [0, 1, 2, 3].map((c) => [...new Set(SANDBOX.map((s) => s.row[c]))]);
const sandLab = (host, api) => sketch(host, 'Four labels and the rule they match', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const cols = 5, pad = (tall ? 4 : 12) * k, gap = (tall ? 8 : 26) * k, cw = (W - pad * 2 - gap * (cols - 1)) / cols, top = (tall ? 46 : 38) * k, foot = 64 * k, rh = (H - top - foot) / 7, bh = Math.min(rh - 8, (tall ? 44 : 36) * k), X = (c) => pad + cw / 2 + (cw + gap) * c, Y = (r) => top + rh * (r + 0.5);
  const yOf = (c, v) => { const rs = SANDBOX.flatMap((s, i) => (s.row[c] === v ? [i] : [])); return Y(rs[0]); };
  [...HEADS, 'answer'].forEach((t, c) => words(`h${c}`, X(c), (tall ? 30 : 24) * k, t, 'pfx-axis', MID));
  SANDBOX.forEach((s, i) => {
    const on = s.code === right.code;
    for (let c = 0; c < 4; c += 1) line(`r${i}-${c}`, wire(X(c) + cw / 2, yOf(c, s.row[c]), X(c + 1) - cw / 2, c === 3 ? Y(i) : yOf(c + 1, s.row[c + 1])), on ? 'is-on' : '');
  });
  for (let c = 0; c < 3; c += 1) if (!right.code) line(`me-${c}`, wire(X(c) + cw / 2, yOf(c, input.row[c]), X(c + 1) - cw / 2, yOf(c + 1, input.row[c + 1])), 'is-mine');
  const answer = out.code ? out.code - 1 : 6;
  if (!right.code) line('me-3', wire(X(3) + cw / 2, yOf(3, input.row[3]), X(4) - cw / 2, Y(answer)), out.code !== right.code ? 'is-bad' : 'is-mine');
  VALUES.forEach((vs, c) => vs.forEach((v) => put1(`v${c}-${v}`, { x: X(c), y: yOf(c, v), w: cw, h: bh, words: PLAIN[v], cls: input.row[c] === v ? 'is-set' : '', label: `${HEADS[c]}: ${v}`, pressed: input.row[c] === v }, () => api.set({ row: swap(input.row, c, v) })))); 
  [...SANDBOX, SANDBOX_OTHER].forEach((s, i) => put1(`a${i}`, { x: X(4), y: Y(i), w: cw, h: bh, words: i === 6 ? 'block, no match' : s.verdict, cls: `px-answer${i === answer ? (out.code !== right.code ? ' is-bad' : s.verdict === 'block' ? ' is-block' : ' is-yes') : ''}` }));
  const code = [`Decide("${input.row[0]}", "${input.row[1]}",`, `       "${input.row[2]}", "${input.row[3]}") == ${out.code}`];
  if (!tall) code.forEach((t, i) => words(`c${i}`, pad, H - foot + (26 + 20 * i) * k, t, 'px-code', { 'xml:space': 'preserve' }));
  else words('c0', W / 2, H - 24, `Decide(…) == ${out.code}`, 'px-code', MID);
});
export const sandboxLab = {
  title: 'Four labels, seven possible answers', hint: 'Choose a label in each column. Only the six joined rows have a rule of their own.',
  initial: { row: SANDBOX[4].row }, ...sandboxPolicy, mount: sandLab, expose: { TrustGuardMutant: { row: [...SANDBOX[4].row.slice(0, 3), 'untrusted_tool_output'] } },
  say({ input, out, right }) {
    if (out.code !== right.code) return `The broken copy allows the write although ${PLAIN[input.row[3]]} asked for it. The rule needs the user.`;
    if (!out.code) return 'No rule has these four labels together, so the action is blocked.';
    return { allow: 'All four labels are those of the permitted write, so it is allowed.', review: 'All four labels are those of the approved database write, so it goes to review.', block: `Blocked by its own rule: ${cap(PLAIN[input.row[0]])}, asked for by ${PLAIN[input.row[3]]}.` }[out.verdict];
  },
};

// ---- ownership -----------------------------------------------------------------------
const FILE_NAMES = ['index.json', 'summary.md', 'routes.json', 'notes.md'], WHO = ['Ada', 'Ben', 'Cleo', 'Dev', 'Ella'];
const ANSWERS = { 11: 'protect the live owner', 16: 'check whether the owner is active', 12: 'release the stale claim', 13: 'claim it, then regenerate', 14: 'pass it to its owner', 15: 'carry on' };
const STATES = ['live', 'unknown', 'stale'], KIND_WORDS = { 0: 'not generated', 1: 'no claim', 2: 'live', 3: 'stale', 5: 'unknown' };
const OWN = { paths: FILE_NAMES.map((_, id) => ({ id, generated: id < 3 })), claims: [{ path: 0, state: 'stale' }, { path: 1, state: 'unknown' }, { path: 0, state: 'live' }, { path: 1, state: 'unknown' }, { path: 2, state: 'stale' }] };
const ownLab = (host, api) => sketch(host, 'Claims on files, in the order they were recorded', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const top = 40 * k, foot = 66 * k, n = input.claims.length, rc = (H - top - foot) / n, rf = (H - top - foot) / 4, bh = Math.min(38 * k, rc - 8);
  const cw = (tall ? 128 : 206) * k, fw = (tall ? 104 : 150) * k, cx = (tall ? 8 : 56 * k) + cw / 2, fx = W - (tall ? 8 : 128 * k) - fw / 2, cy = (i) => top + rc * (i + 0.5), fy = (i) => top + rf * (i + 0.5);
  words('h0', cx, 24 * k, tall ? 'claims, in order' : 'claims, in the order recorded', 'pfx-axis', MID); words('h1', fx, 24 * k, 'files', 'pfx-axis', MID); if (!tall) words('h2', fx + fw / 2 + 14 * k, 24 * k, 'found', 'pfx-axis');
  input.claims.forEach((c, i) => {
    const chosen = out.rows[c.path].owner === i, bad = chosen && right.rows[c.path].owner !== i;
    line(`w${i}`, wire(cx + cw / 2, cy(i), fx - fw / 2, fy(c.path)), bad ? 'is-bad' : chosen ? 'is-on' : 'is-faint');
    put1(`c${i}`, { x: cx, y: cy(i), w: cw, h: bh, words: tall ? `${WHO[i]}: ${c.state}` : `${WHO[i]} on ${FILE_NAMES[c.path]}: ${c.state}`, cls: `is-${c.state}`, label: `${WHO[i]} claims ${FILE_NAMES[c.path]}, ${c.state}. Press to change.` }, () => api.set({ claims: swap(input.claims, i, { ...c, state: STATES[(STATES.indexOf(c.state) + 1) % 3] }) }));
    if (!tall && i) put1(`u${i}`, { x: 30 * k, y: cy(i), w: 28 * k, h: 28 * k, words: '↑', cls: 'px-small', label: `Move the claim of ${WHO[i]} earlier` }, () => { const l = [...input.claims]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; api.set({ claims: l }); });
  });
  input.paths.forEach((p, i) => {
    put1(`f${i}`, { x: fx, y: fy(i), w: fw, h: bh, words: FILE_NAMES[i], cls: p.generated ? '' : 'is-plain', label: `${FILE_NAMES[i]}, ${p.generated ? 'generated' : 'not generated'}. Press to change.`, pressed: p.generated }, () => api.set({ paths: swap(input.paths, i, { ...p, generated: !p.generated }) }));
    const wrong = out.rows[i].kind !== right.rows[i].kind;
    if (!tall) words(`k${i}`, fx + fw / 2 + 14 * k, fy(i) + 4.6 * k, KIND_WORDS[out.rows[i].kind], wrong ? 'px-bad' : out.rows[i].kind === 2 ? 'px-strong' : 'px-soft');
  });
  put1('answer', { x: W / 2, y: H - foot / 2, w: Math.min(W - 24, 420 * k), h: 40 * k, words: ANSWERS[out.action], cls: `px-answer ${out.action !== right.action ? 'is-bad' : 'is-yes'}` });
});
export const ownerLab = {
  title: 'Which files have a live claim on them', hint: 'Click a claim to change its state, a file to change whether it is generated, or ↑ to reorder.',
  initial: OWN, ...ownershipClassification, mount: ownLab, expose: { FirstClaimMutant: OWN, ReversedPriority: OWN },
  say({ input, out, right }) {
    if (out.action !== right.action) return `The broken copy answers “${ANSWERS[out.action]}”. A live claim is there, so the answer must be “${ANSWERS[right.action]}”.`;
    const i = out.rows.findIndex((r, j) => r.owner !== right.rows[j].owner);
    if (i >= 0) return `The broken copy takes the first claim on ${FILE_NAMES[i]}, and misses the live one.`;
    const live = out.rows.findIndex((r) => r.kind === 2);
    return live >= 0 ? `The claim of ${WHO[out.rows[live].owner]} on ${FILE_NAMES[live]} is live, so the answer is to ${ANSWERS[11]}.` : `No generated file has a live claim. The answer is: ${ANSWERS[out.action]}.`;
  },
};

// ---- evidence diff -------------------------------------------------------------------------
const MARKS = ['neither list', 'lab only', 'oracle only', 'both lists'];
const DIFF = { lab: [0, 2, 0, 3], oracle: [0, 1, 3, 1], size: 5 };
const diffDraw = (host, api) => sketch(host, 'Two lists of evidence IDs and the mark each ID gets', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const top = 42 * k, slots = 7, rl = (H - top - 8) / slots, rc = (H - top - 8) / input.size, bh = Math.min(34 * k, rl - 8), lw = (tall ? 58 : 96) * k, cw = (tall ? 132 : 220) * k, lx = (tall ? 8 : 40 * k) + lw / 2, ox = W - lx, y = (i) => top + rl * (i + 0.5), cy = (i) => top + rc * (i + 0.5);
  words('h0', lx, 26 * k, 'lab', 'pfx-axis', MID); words('h1', W / 2, 26 * k, 'mark for each ID', 'pfx-axis', MID); words('h2', ox, 26 * k, 'oracle', 'pfx-axis', MID);
  for (const [side, x, s] of [['lab', lx, 1], ['oracle', ox, -1]]) {
    const l = input[side];
    l.forEach((id, i) => {
      const last = out.cells[id][side] === i;
      line(`${side}${i}`, wire(x + (s * lw) / 2, y(i), W / 2 - (s * cw) / 2, cy(id)), last ? 'is-on' : 'is-faint');
      put1(`${side}-${i}`, { x, y: y(i), w: lw, h: bh, words: `E${id + 1}`, cls: last ? '' : 'is-stale', label: `${side} item ${i}: E${id + 1}${last ? '' : ', repeated later'}. Press for the next ID.` }, () => api.set({ [side]: swap(l, i, (id + 1) % input.size) }));
      if (!tall) words(`n${side}${i}`, x - s * (lw / 2 + 14 * k), y(i) + 4.6 * k, String(i), 'pfx-tick', MID);
    });
    if (l.length < slots - 1) put1(`${side}+`, { x: x + (tall ? 0 : -lw / 4), y: y(l.length), w: lw / 2 - 4, h: bh, words: '+', cls: 'px-small', label: `Add an ID to the ${side} list` }, () => api.set({ [side]: [...l, l.length % input.size] }));
    if (l.length) put1(`${side}-less`, { x: x + (tall ? 0 : lw / 4), y: y(l.length + (tall ? 1 : 0)), w: lw / 2 - 4, h: bh, words: '−', cls: 'px-small', label: `Remove the last ID from the ${side} list` }, () => api.set({ [side]: l.slice(0, -1) }));
  }
  out.cells.forEach((c, id) => put1(`m${id}`, { x: W / 2, y: cy(id), w: cw, h: Math.min(48 * k, rc - 10), words: `E${id + 1}: ${MARKS[c.category]}`, cls: `px-answer ${c.category !== right.cells[id].category ? 'is-bad' : ['is-none', 'is-half', 'is-half', 'is-yes'][c.category]}` }));
});
export const diffLab = {
  title: 'Which list holds each ID', hint: 'Click an ID to change it, or + and − to change a list. A line joins the last place an ID occurs.',
  initial: DIFF, ...evidenceDiff, mount: diffDraw, expose: { OverlapMutant: DIFF },
  say({ out, right }) {
    const i = out.cells.findIndex((c, j) => c.category !== right.cells[j].category);
    if (i >= 0) return `The broken copy marks E${i + 1} as ${MARKS[out.cells[i].category]}, but it is in both lists.`;
    const n = (k) => out.cells.filter((c) => c.category === k).length;
    return `Of ${out.cells.length} IDs: ${n(3)} in both lists, ${n(1)} in the lab’s only, ${n(2)} in the oracle’s only, ${n(0)} in neither.`;
  },
};

// ---- navigation metrics -----------------------------------------------------------------------
const EXPECT = ['skills:*', 'docs:guide', 'docs:api'], PICKED = ['skills:search', 'skills:diagnostics', 'docs:guide', 'tests:unit'];
const NAV = { expected: EXPECT.slice(0, 2), selected: PICKED, timeout: false, error: false, scent: false, forbidden: false, wall: 310, budget: 1200 };
const navDraw = (host, api) => sketch(host, 'Expected patterns, selected IDs, the decision and the time', api, ({ input, out, right, k, tall, W, H, line, box: put1, words, own, art }) => {
  const top = 40 * k, foot = 74 * k, side = tall ? 0 : 190 * k, w = W - side, rows = tall ? 4 : 4, area = tall ? 210 : H - top - foot, r = area / rows, bh = Math.min(34 * k, r - 8), ew = (tall ? 112 : 128) * k, sw = (tall ? 140 : 168) * k, ex = 12 + ew / 2, sx = w - (tall ? 8 : 22 * k) - sw / 2;
  const ey = (i) => top + (area / 3) * (i + 0.5), sy = (i) => top + r * (i + 0.5);
  words('h0', ex, 24 * k, `expected: ${out.found} of ${input.expected.length} found`, 'pfx-axis', tall ? { x: 12, 'text-anchor': 'start' } : MID); words('h1', sx, 24 * k, `selected: ${out.relevant} relevant`, out.relevant !== right.relevant ? 'px-bad' : 'pfx-axis', MID);
  EXPECT.forEach((p, i) => { const on = input.expected.includes(p); PICKED.forEach((s, j) => { if (on && input.selected.includes(s) && patternMatch(p, s)) line(`m${i}-${j}`, wire(ex + ew / 2, ey(i), sx - sw / 2, sy(j)), 'is-on'); });
    put1(`e${i}`, { x: ex, y: ey(i), w: ew, h: bh, words: p, cls: !on ? 'is-stale' : out.flags[input.expected.indexOf(p)] ? 'is-yes' : '', label: `Expected ${p}`, pressed: on }, () => api.set({ expected: EXPECT.filter((x) => (x === p ? !on : input.expected.includes(x))) })); });
  PICKED.forEach((s, j) => { const on = input.selected.includes(s); put1(`s${j}`, { x: sx, y: sy(j), w: sw, h: bh, words: s, cls: !on ? 'is-stale' : out.relevantFlags[input.selected.indexOf(s)] ? 'is-yes' : '', label: `Selected ${s}`, pressed: on }, () => api.set({ selected: PICKED.filter((x) => (x === s ? !on : input.selected.includes(x))) })); });
  // The conditions in their fixed order; the first that holds decides.
  const lx = tall ? W / 2 : w + side / 2 - 6, y0 = tall ? top + area + 8 : top, lr = tall ? 31 : (H - top - foot) / 6, keys = ['timeout', 'error', null, 'scent', 'forbidden'], holds = [input.timeout, input.error, out.found < input.expected.length, input.scent, input.forbidden];
  if (!tall) words('h2', lx, 24 * k, 'the first that applies', 'pfx-axis', MID);
  DECISIONS.slice(1).concat('pass').forEach((d, i) => { const at = i === 5 ? 0 : i + 1, here = out.decision === at, act = keys[i] ? () => api.set({ [keys[i]]: !input[keys[i]] }) : null;
    put1(`d${i}`, { x: lx, y: y0 + lr * (i + 0.5), w: tall ? W - 24 : side - 34 * k, h: Math.min(34 * k, lr - 6), words: i < 5 ? `${d}: ${holds[i] ? 'yes' : 'no'}` : 'pass', cls: here ? (i < 5 ? 'is-block' : 'is-yes') : i < 5 && holds[i] ? 'is-half' : 'is-faint', label: `${d}: ${holds[i] ? 'yes' : 'no'}`, pressed: act ? holds[i] : null }, act); });
  // Time against the budget.
  const x0 = 58 * k, x1 = W - (tall ? 14 : 30 * k), X = (v) => x0 + (Math.min(v, 2000) / 2000) * (x1 - x0), ty = H - 49 * k;
  words('l0', 12, ty + 4 * k, 'time', 'pfx-axis'); line('axis', `M${x0} ${ty + 13 * k}H${x1}`, 'is-axis');
  [0, 500, 1000, 1500, 2000].forEach((v) => words(`x${v}`, X(v), ty + 26 * k, num(v), 'pfx-tick', v === 2000 ? { 'text-anchor': 'end' } : MID)); words('l1', (x0 + x1) / 2, H - 6 * k, 'milliseconds taken; the line is the budget', 'pfx-axis', MID);
  line('bar', `M${x0} ${ty}H${X(input.wall)}`, `px-bar ${input.timeout || input.wall > input.budget ? 'is-over' : ''}`);
  for (const [id, get, tl] of [['wall', () => api.input.wall, 'Time taken'], ['budget', () => api.input.budget, 'Budget']]) {
    const g = own(id, () => { const el = svg('g', { class: `px-knob is-${id}` }, svg('rect', { class: 'pfx-hit', x: -13, y: -18, width: 26, height: 36 }), svg('rect', { x: id === 'wall' ? -3 : -1.5, y: id === 'wall' ? -9 : -15, width: id === 'wall' ? 6 : 3, height: id === 'wall' ? 18 : 28, rx: 2 })); el.show = slider(el, { label: () => tl, value: get, set: (v) => api.set({ [id]: v }), min: 0, max: 2000, step: 10, big: 100, say: (v) => `${num(v)} milliseconds`, from: (e) => ((pointAt(art.el, e).x - el.geo[0]) / (el.geo[1] - el.geo[0])) * 2000 }); return el; });
    g.geo = [x0, x1]; g.setAttribute('transform', `translate(${X(get())} ${ty})`); g.show?.();
  }
  words('lat', Math.min(X(Math.max(input.wall, 0)) + 12 * k, x1 - 110 * k), ty - 14 * k, `latency ${out.latency}: ${{ 0: 'within budget', 1: 'over budget', 2: 'timeout', 99: 'no such code' }[out.latency]}`, out.latency === 99 ? 'px-bad' : 'px-strong');
});
export const navLab = {
  title: 'Was the right thing found, in time', hint: 'Click an item to leave it in or take it out, or a condition to switch it. Drag the time or the budget.',
  initial: NAV, ...navigationMetrics, mount: navDraw, expose: { InvalidLatencyMutant: { ...NAV, wall: 1500 }, PatternCountMutant: NAV },
  say({ input, out, right }) {
    if (out.latency === 99) return 'The broken copy returns 99 for the time. The only codes are 0, 1 and 2.';
    if (out.relevant !== right.relevant) return `The broken copy counts ${out.relevant} relevant IDs; ${right.relevant} of the selected ones match something expected.`;
    return `${out.found} of ${input.expected.length} expected patterns found, ${out.relevant} of ${input.selected.length} selected IDs relevant. Decision: ${DECISIONS[out.decision]}.`;
  },
};

// ---- tactic selection ------------------------------------------------------------------------------
const TACTICS = ['simp', 'omega', 'decide', 'aesop', 'rfl'], CHECKS = [['known', 'known'], ['available', 'available'], ['allowed', 'allowed']];
const TACTIC = { preferences: ['omega', 'aesop', 'simp'], candidates: TACTICS.map((id) => ({ id, known: id !== 'omega', available: id !== 'rfl', allowed: true })) };
const tacticDraw = (host, api) => sketch(host, 'Preferences in order and the candidates they name', api, ({ input, out, right, k, tall, W, H, line, box: put1, words }) => {
  const top = 42 * k, n = 5, r = (H - top - 12) / n, bh = Math.min(40 * k, r - 12), pw = (tall ? 78 : 118) * k, cw = (tall ? 70 : 118) * k, bw = (tall ? 38 : 72) * k, gap = 6 * k, px = 10 * k + pw / 2, bx = (i) => W - 10 * k - bw / 2 - (2 - i) * (bw + gap), cx = bx(0) - bw / 2 - gap - cw / 2, py = (i) => top + ((H - top - 12) / 3) * (i + 0.5), cy = (i) => top + r * (i + 0.5);
  words('h0', px, 26 * k, tall ? 'preferred' : 'preferred, in order', 'pfx-axis', tall ? MID : { x: 12 * k, 'text-anchor': 'start' }); words('h1', cx, 26 * k, 'candidate', 'pfx-axis', MID); CHECKS.forEach(([, t], i) => words(`c${i}`, bx(i), (tall ? 12 + 13 * (i % 2) : 26 * k), t, 'pfx-axis', MID));
  input.preferences.forEach((id, i) => {
    const j = input.candidates.findIndex((c) => c.id === id), ok = j >= 0 && eligibleTactic(input.candidates[j]), chosen = out.preference === i, tried = out.preference < 0 || i <= out.preference;
    if (j >= 0) line(`p${i}`, wire(px + pw / 2, py(i), cx - cw / 2, cy(j)), chosen ? (ok ? 'is-on' : 'is-bad') : tried ? 'is-mine' : 'is-faint');
    put1(`p${i}`, { x: px, y: py(i), w: pw, h: bh, words: `${i + 1}  ${id}`, cls: chosen ? 'is-half' : '', label: `Preference ${i + 1}: ${id}. Press for the next tactic.` }, () => api.set({ preferences: swap(input.preferences, i, TACTICS[(TACTICS.indexOf(id) + 1) % 5]) }));
  });
  input.candidates.forEach((c, j) => {
    const ok = eligibleTactic(c), here = out.index === j;
    put1(`t${j}`, { x: cx, y: cy(j), w: cw, h: bh, words: c.id, cls: here ? (ok ? 'is-yes' : 'is-bad') : ok ? '' : 'is-stale' });
    CHECKS.forEach(([key, t], i) => put1(`b${j}-${i}`, { x: bx(i), y: cy(j), w: bw, h: bh, words: c[key] ? '✓' : '×', cls: c[key] ? 'px-tick' : 'px-tick is-no', label: `${c.id}: ${t}`, pressed: c[key] }, () => api.set({ candidates: swap(input.candidates, j, { ...c, [key]: !c[key] }) })));
  });
});
export const tacticLab = {
  title: 'Which tactic is picked for a goal', hint: 'Click a tick to change it, or a preference to name another tactic.',
  initial: TACTIC, ...tacticSelection, mount: tacticDraw, expose: { UnprobedMutant: TACTIC },
  say({ input, out }) {
    if (out.index < 0) return 'No candidate is known, available and allowed, so nothing is chosen.';
    const c = input.candidates[out.index];
    if (!eligibleTactic(c)) return `The broken copy chooses ${c.id}, which is not known.`;
    if (out.preference < 0) return `No preference can be used, so the first candidate that can, ${c.id}, is chosen.`;
    const skipped = input.preferences.slice(0, out.preference);
    return `${cap(c.id)} is chosen${skipped.length ? `: ${skipped.join(' and ')} ${skipped.length === 1 ? 'comes' : 'come'} earlier but cannot be used` : ', the first preference'}.`;
  },
};
