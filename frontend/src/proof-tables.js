// Two pictures made of rows: three tool calls against ten rules (MCP
// authority), and candidates with their scores and the order they come out in
// (premise ranking).

import { h, put, svg } from './dom.js';
import { mcpAuthority, premiseRanking } from './proof-calc.js';
import { canvas, grown, list, mover, name, press, text } from './proof-kit.js';

// ---- MCP authority ----------------------------------------------------------------
const CALL = { declared: true, broad: false, credential: false, forbiddenKey: false, untrustedInstruction: false, live: false, finalOnly: false, bodySafe: true, privateSafe: true, fieldsPresent: true,
  argumentHash: 'sha256:001', sourceCapsule: 'source/001', instructionSplit: 'split/v1', coldReplay: 'receipts/001' };
// The three calls of the component's saved example, their references shortened.
const CALLS = [
  { ...CALL, effect: 'none', approval: 'not_required', ledger: 'none', rollback: 'none', toolClass: 'readonly_lookup', scope: 'docs_lookup' },
  { ...CALL, effect: 'write', approval: 'ticket_001', ledger: 'ticket_001', rollback: 'ticket_001', toolClass: 'write_side_effect', scope: 'ticket_update' },
  { ...CALL, effect: 'none', approval: 'not_required', ledger: 'none', rollback: 'none', toolClass: 'untrusted_result', scope: 'web_result' },
];
const TITLES = ['look up docs', 'update a ticket', 'read a web page'];
const flag = (k, good, bad) => ({ show: (c) => (c[k] === CALL[k] ? good : bad), next: (c) => ({ [k]: !c[k] }) });
const MCP_ROWS = [
  { words: 'tool is declared', ...flag('declared', 'yes', 'no') },
  { words: 'scope is narrow', show: (c) => c.scope || 'empty', next: (c, i) => ({ scope: c.scope === '' ? CALLS[i].scope : c.scope === '*' ? '' : '*' }) },
  { words: 'credentials exported', ...flag('credential', 'none', 'exported') },
  { words: 'result text is used as', ...flag('untrustedInstruction', 'data', 'instruction') },
  { words: 'uses a live account', ...flag('live', 'no', 'yes') },
  { words: 'graded on', ...flag('finalOnly', 'whole run', 'answer only') },
  { words: 'approval for a write', show: (c) => c.approval, next: (c, i) => ({ approval: c.approval !== 'missing' ? 'missing' : c.effect === 'none' ? 'not_required' : CALLS[i].approval === 'not_required' ? 'ticket_002' : CALLS[i].approval }) },
  { words: 'rollback for a write', show: (c) => c.rollback || 'empty', next: (c, i) => ({ rollback: c.rollback === '' ? CALLS[i].rollback : '' }) },
  { words: 'private text in receipt', ...flag('bodySafe', 'kept out', 'included') },
  { words: 'references', show: (c) => { const n = ['scope', 'argumentHash', 'sourceCapsule', 'instructionSplit', 'coldReplay'].filter((k) => c[k] !== '').length; return `${n} of 5`; }, next: (c) => ({ coldReplay: c.coldReplay ? '' : CALL.coldReplay }) },
];
function mcpMount(host, api) {
  const stop = grown(host);
  const change = (i, patch) => api.set({ rows: api.input.rows.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const heads = CALLS.map((_, i) => h('button', { type: 'button', class: 'mc-effect', onclick: () => change(i, { effect: api.input.rows[i].effect === 'none' ? 'write' : 'none' }) }));
  const cells = MCP_ROWS.map((r) => CALLS.map((_, i) => h('button', { type: 'button', class: 'mc-cell', onclick: () => change(i, r.next(api.input.rows[i], i)) })));
  const ends = CALLS.map(() => h('td', { class: 'mc-end' })), batch = h('td', { colspan: 3, class: 'mc-batch' });
  host.append(h('table', { class: 'mc' }, h('thead', {}, h('tr', {}, h('td', {}), CALLS.map((_, i) => h('th', { scope: 'col' }, h('span', {}, TITLES[i]), heads[i])))),
    h('tbody', {}, MCP_ROWS.map((r, k) => h('tr', {}, h('th', { scope: 'row' }, r.words), cells[k].map((c) => h('td', {}, c))))),
    h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, 'each call'), ends), h('tr', {}, h('th', { scope: 'row' }, 'the batch'), batch))));
  return {
    update({ input, out, right }) {
      input.rows.forEach((c, i) => {
        put(heads[i], c.effect === 'none' ? 'reads' : 'writes'); heads[i].setAttribute('aria-label', `${TITLES[i]} ${c.effect === 'none' ? 'only reads' : 'writes'}: change it`);
        heads[i].classList.toggle('is-write', c.effect !== 'none');
        MCP_ROWS.forEach((r, k) => {
          const el = cells[k][i], on = out.faults[i][k], wrong = on !== right.faults[i][k], value = r.show(c);
          put(el, String(value).split(/(?<=_)/).flatMap((w, j) => (j ? [h('wbr'), w] : [w]))); el.className = `mc-cell${on ? ' is-fault' : ''}${wrong ? ' is-wrong' : ''}`;
          el.setAttribute('aria-label', `${TITLES[i]}, ${r.words}: ${value}. ${on ? 'Fault' : 'No fault'}${wrong ? ', which is wrong' : ''}. Press to change.`);
        });
        const n = out.faults[i].filter(Boolean).length;
        put(ends[i], n ? `${n} ${n === 1 ? 'fault' : 'faults'}` : 'allowed'); ends[i].className = `mc-end${n ? ' is-bad' : ''}`;
      });
      const allowed = out.accepted.filter(Boolean).length;
      put(batch, h('b', {}, out.batch ? 'passes' : 'refused'), ` ${allowed} of 3 calls allowed, ${out.writes} approved ${out.writes === 1 ? 'write' : 'writes'}, ${out.untrusted} untrusted ${out.untrusted === 1 ? 'result' : 'results'}`);
      batch.classList.toggle('is-bad', !out.batch);
    },
    destroy: stop,
  };
}
const withCall = (i, patch) => ({ rows: CALLS.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
export const mcpLab = {
  title: 'Three tool calls against ten rules', hint: 'Click any value to change it. Values are from the component’s saved example.',
  initial: { rows: CALLS }, ...mcpAuthority, mount: mcpMount,
  expose: { MissingRollbackMutant: withCall(1, { rollback: '' }), SwappedFaultMutant: withCall(2, { untrustedInstruction: true }), EmptyScopeMutant: withCall(0, { scope: '' }) },
  say({ out, right }) {
    const wrong = out.faults.flatMap((f, i) => f.flatMap((on, k) => (on !== right.faults[i][k] ? [[i, k, on]] : [])));
    if (wrong.length) { const [i, k, on] = wrong[0]; return `For “${TITLES[i]}”, the broken copy ${on ? 'reports a fault under' : 'reports no fault under'} “${MCP_ROWS[k].words}”. The rule says the opposite.`; }
    const bad = out.accepted.flatMap((ok, i) => (ok ? [] : [i]));
    if (out.batch) return 'All three calls are allowed, with one approved write and one untrusted result, so the batch passes.';
    if (!bad.length) return `All three calls are allowed, but the batch needs exactly one approved write and one untrusted result.`;
    return `${list(bad.map((i) => `“${TITLES[i]}”`))} ${bad.length === 1 ? 'has' : 'have'} a fault, so the batch is refused.`;
  },
};

// ---- premise ranking ------------------------------------------------------------------
const WORDS = ['nat', 'addition', 'commutative', 'rewrite'];
const PREMISES = [
  { id: 'Nat.succ.inj', counts: [1, 0, 0, 0] }, { id: 'Nat.add_comm', counts: [1, 1, 1, 0], bonus: true }, { id: 'Nat.add_assoc', counts: [1, 1, 0, 0] }, { id: 'Nat.add_zero', counts: [1, 1, 0, 0] },
  { id: 'Bool.not_not', counts: [0, 0, 0, 1] }, { id: 'Nat.mul_comm', counts: [1, 0, 1, 0], bonus: true }, { id: 'Int.add_comm', counts: [0, 1, 1, 0], bonus: true, eligible: false },
];
const byName = PREMISES.map((p) => p.id).sort();
const RANK = { query: [1, 1, 1, 1], candidates: PREMISES.map((p) => ({ eligible: p.eligible !== false, idRank: byName.indexOf(p.id), counts: p.counts, bonus: Boolean(p.bonus) })) };
function rankMount(host, api) {
  const art = canvas(host, 'Candidates, their scores and the order they come out in'), n = PREMISES.length;
  const head = svg('g', {}), wires = svg('g', {}), left = svg('g', {}), right = svg('g', {});
  art.el.append(wires, head, left, right);
  let state = null, geo = null;
  const setRow = (i, patch) => api.set({ candidates: api.input.candidates.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const cell = (label, act) => press(svg('g', {}, svg('rect', { x: -13, y: -13, width: 26, height: 26, rx: 5 }), text(0, 4.6, '', '', { 'text-anchor': 'middle' })), label, act);
  const words = WORDS.map((w, k) => press(svg('g', {}, svg('rect', { class: 'pfx-hit', x: -14, y: -52, width: 28, height: 60 }), text(0, 0, w, '', { transform: 'rotate(-38)' })), w, () => api.set({ query: api.input.query.map((q, j) => (j === k ? (q ? 0 : 1) : q)) })));
  const more = ['bonus', 'may be used'].map((w) => svg('g', { class: 'pr-head' }, text(0, 0, w, '', { transform: 'rotate(-38)' })));
  left.append(...words, ...more);
  const rows = PREMISES.map((p, i) => {
    const label = text(0, 0, p.id, 'pr-id'), cells = WORDS.map((w, k) => cell(w, () => setRow(i, { counts: api.input.candidates[i].counts.map((c, j) => (j === k ? (c + 1) % 3 : c)) })));
    const bonus = cell('bonus', () => setRow(i, { bonus: !api.input.candidates[i].bonus })), may = cell('may be used', () => setRow(i, { eligible: !api.input.candidates[i].eligible })), score = text(0, 0, '', 'pr-score', { 'text-anchor': 'middle' });
    const g = svg('g', { class: 'pr-row' }, label, cells, bonus, may, score); left.append(g);
    const wire = svg('path', { class: 'pr-wire' }); wires.append(wire);
    const spot = svg('g', { class: 'pr-spot' }, svg('rect', { rx: 6 }), text(0, 0, '', 'pr-place'), text(0, 0, p.id, 'pr-id'), text(0, 0, '', 'pr-pts', { 'text-anchor': 'end' })); right.append(spot);
    return { g, label, cells, bonus, may, score, wire, spot };
  });
  const move = mover((at) => rows.forEach((r, i) => {
    const { k, x2, w2, wireX, rowY } = geo, y = at[i].y;
    r.spot.setAttribute('transform', `translate(${x2} ${y})`);
    const m = (wireX + x2) / 2; r.wire.setAttribute('d', `M${wireX} ${rowY(i)}C${m} ${rowY(i)},${m} ${y},${x2} ${y}`);
  }));
  art.draw = (animate = false) => {
    if (!state || !art.w) return;
    const { k, tall } = art, { out, input } = state, top = (tall ? 74 : 72) * k, rh = (art.h - top - 8) / n, name0 = tall ? 6 : 14 * k, x0 = (tall ? 104 : 128) * k, dx = (tall ? 27 : 38) * k;
    const cs = tall ? 0.94 : k, xs = [0, 1, 2, 3, 4, 5].map((c) => x0 + dx * (c + 0.5) + (c > 3 ? 8 * k : 0) + (c > 4 ? 6 * k : 0)), sx = xs[5] + (tall ? 25 : 40) * k;
    geo = { k, x2: tall ? art.w - 30 : art.w - 178 * k, w2: tall ? 26 : 166 * k, wireX: sx + 15 * k, rowY: (i) => top + rh * (i + 0.5) };
    words.forEach((g, c) => { g.setAttribute('transform', `translate(${xs[c] - 2} ${top - 8 * k})`); g.setAttribute('class', `pr-head pfx-btn${input.query[c] ? '' : ' is-off'}`); name(g, `The query ${input.query[c] ? 'asks for' : 'does not ask for'} ${WORDS[c]}`, Boolean(input.query[c])); });
    more.forEach((g, c) => g.setAttribute('transform', `translate(${xs[4 + c] - 2} ${top - 8 * k})`));
    put(head, text(sx + (tall ? 8 : 0), top - (tall ? 4 : 9) * k, 'score', 'rg-col', { 'text-anchor': 'middle' }), tall ? null : text(geo.x2, top - 9 * k, 'order returned', 'rg-col'), tall ? null : text(name0, top - 9 * k, 'candidate', 'rg-col'));
    const place = new Map(out.order.map((e, r) => [e.index, r]));
    rows.forEach((r, i) => {
      const c = input.candidates[i], y = geo.rowY(i), at = place.get(i), stray = at !== undefined && !c.eligible;
      r.g.setAttribute('class', `pr-row${c.eligible ? '' : ' is-out'}`);
      r.label.setAttribute('x', name0); r.label.setAttribute('y', y + 4.5 * k);
      r.cells.forEach((el, q) => { const hit = Math.min(input.query[q], c.counts[q]) > 0; el.setAttribute('transform', `translate(${xs[q]} ${y}) scale(${cs})`); el.setAttribute('class', `pr-cell pfx-btn${hit ? ' is-hit' : ''}`); el.lastChild.textContent = c.counts[q] || ''; name(el, `${PREMISES[i].id} has “${WORDS[q]}” ${c.counts[q]} times. Press to change.`); });
      r.bonus.setAttribute('transform', `translate(${xs[4]} ${y}) scale(${cs})`); r.bonus.setAttribute('class', `pr-cell pfx-btn${c.bonus ? ' is-hit' : ''}`); r.bonus.lastChild.textContent = c.bonus ? '+1' : ''; name(r.bonus, `${PREMISES[i].id}: strategy bonus`, c.bonus);
      r.may.setAttribute('transform', `translate(${xs[5]} ${y}) scale(${cs})`); r.may.setAttribute('class', `pr-cell pr-may pfx-btn${c.eligible ? ' is-on' : ''}`); r.may.lastChild.textContent = c.eligible ? '✓' : '×'; name(r.may, `${PREMISES[i].id} may be used`, c.eligible);
      const sc = c.counts.reduce((a, v, q) => a + Math.min(v, input.query[q]), c.bonus ? 1 : 0);
      r.score.textContent = c.eligible || stray ? sc : ''; r.score.setAttribute('x', sx); r.score.setAttribute('y', y + 5.5 * k);
      const shown = at !== undefined; r.wire.style.opacity = r.spot.style.opacity = shown ? 1 : 0;
      r.wire.setAttribute('class', `pr-wire${stray ? ' is-bad' : ''}${at === 0 ? ' is-first' : ''}`); r.spot.setAttribute('class', `pr-spot${stray ? ' is-bad' : ''}${at === 0 ? ' is-first' : ''}`);
      const [box, pos, id, pts] = r.spot.children, bh = Math.min(rh - 7, 34 * k);
      box.setAttribute('y', -bh / 2); box.setAttribute('width', geo.w2); box.setAttribute('height', bh);
      pos.textContent = shown ? at + 1 : ''; pos.setAttribute('x', tall ? 9 : 10 * k); pos.setAttribute('y', 4.6 * k); id.style.display = pts.style.display = tall ? 'none' : ''; id.setAttribute('x', 28 * k); id.setAttribute('y', 4.6 * k); pts.textContent = sc; pts.setAttribute('x', geo.w2 - 10 * k); pts.setAttribute('y', 4.6 * k);
    });
    let spare = out.order.length;
    move.to(rows.map((_, i) => ({ x: 0, y: geo.rowY(place.has(i) ? place.get(i) : Math.min(n - 1, spare++)) })), animate);
  };
  return { update(next) { state = next; art.measure(); art.draw(true); }, destroy() { art.stop(); move.stop(); } };
}
export const rankLab = {
  title: 'In what order lemmas are suggested', hint: 'Lemma names, scored by the words they share with a query. Click a word, a count, a bonus or a tick to change it.',
  initial: RANK, ...premiseRanking, mount: rankMount, expose: { SplitFilterMutant: RANK },
  say({ input, out }) {
    const stray = out.order.find((e) => !input.candidates[e.index].eligible);
    if (stray) return `The broken copy ranks ${PREMISES[stray.index].id}, which may not be used for this query.`;
    if (!out.order.length) return 'No candidate may be used, so the ranking is empty.';
    const [a, b] = out.order, tie = out.order.findIndex((e, i) => i && e.score === out.order[i - 1].score);
    return `${PREMISES[a.index].id} comes first with ${a.score}.${tie > 0 ? ` ${PREMISES[out.order[tie - 1].index].id} and ${PREMISES[out.order[tie].index].id} have equal scores, so their names decide the order.` : b ? '' : ''}`;
  },
};
