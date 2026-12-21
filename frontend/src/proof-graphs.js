// Two pictures of graphs: which files depend on a file (dependency
// reachability) and where untrusted text goes (information flow).

import { put, svg } from './dom.js';
import { VERDICTS, dependencyReachability, informationFlow } from './proof-calc.js';
import { canvas, inTurn, list, mover, name, pointAt, press, text } from './proof-kit.js';

// ---- dependency reachability ----------------------------------------------------
const FILES = ['settings', 'routing', 'navigation', 'kernel', 'tests', 'cli', 'report', 'leaf'];
const LINKS = [[0, 1], [1, 2], [2, 3], [2, 4], [3, 5], [5, 6], [6, 3], [0, 6]];

function reachMount(host, api) {
  const art = canvas(host, 'Files and the files that depend on them');
  const defs = svg('defs', {}, ['', '-lit', '-off'].map((k) => svg('marker', { id: `pf-tip${k}`, viewBox: '0 0 8 8', refX: 6.6, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, svg('path', { d: 'M0 .6L7 4L0 7.4z', class: `rg-tip${k}` }))));
  const bands = svg('g', {}), wires = svg('g', {}), dots = svg('g', {}), pull = svg('path', { class: 'rg-pull' });
  art.el.append(defs, bands, wires, pull, dots);
  let state = null, turn = null, hot = null, from = null, shownFor = '';
  const wireEls = new Map(), W0 = 84, H0 = 32;
  let W = W0, H = H0, k = 1;
  const boxes = FILES.map((file, v) => {
    const g = svg('g', { class: 'rg-file' }, svg('rect', { x: -W0 / 2, y: -H0 / 2, width: W0, height: H0, rx: 7 }), text(0, 4.5, file), svg('g', { class: 'rg-round' }, svg('circle', { cx: W0 / 2 - 1, cy: -H0 / 2 + 1, r: 9 }), text(W0 / 2 - 1, -H0 / 2 + 5, '')));
    dots.append(g);
    g.addEventListener('pointerenter', () => { hot = v; paint(); });
    g.addEventListener('pointerleave', () => { hot = null; paint(); });
    g.addEventListener('focus', () => { hot = v; paint(); });
    g.addEventListener('blur', () => { hot = null; paint(); });
    press(g, file, () => { if (!g.dragged) api.set({ start: v }); g.dragged = false; });
    g.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'e') return;
      if (from === null) from = v; else { if (from !== v) toggle(from, v); from = null; }
      paint();
    });
    // Drag from one file to another to add the arrow.
    g.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const p0 = pointAt(art.el, e);
      const move = (ev) => {
        const p = pointAt(art.el, ev);
        if (!g.dragged && Math.hypot(p.x - p0.x, p.y - p0.y) < 8) return;
        g.dragged = true;
        const a = where.now[v];
        pull.setAttribute('d', `M${a.x} ${a.y}L${p.x} ${p.y}`);
      };
      const up = (ev) => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        pull.removeAttribute('d');
        if (!g.dragged) return;
        const p = pointAt(art.el, ev), to = where.now.findIndex((b, i) => i !== v && Math.abs(b.x - p.x) < W / 2 + 6 && Math.abs(b.y - p.y) < H / 2 + 8);
        if (to >= 0 && !api.input.edges.some(([a, b]) => a === v && b === to)) toggle(v, to);
        setTimeout(() => { g.dragged = false; });
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    return g;
  });
  const toggle = (a, b) => {
    const { edges } = api.input, has = edges.some((e) => e[0] === a && e[1] === b);
    api.set({ edges: has ? edges.filter((e) => e[0] !== a || e[1] !== b) : [...edges, [a, b]] });
  };
  const where = mover((at) => {
    boxes.forEach((g, i) => g.setAttribute('transform', `translate(${at[i].x} ${at[i].y}) scale(${k})`));
    for (const [k, w] of wireEls) { const [a, b] = k.split('>').map(Number), d = curve(at[a], at[b]); w.line.setAttribute('d', d); w.hit.setAttribute('d', d); }
  });
  function curve(a, b) {
    if (art.tall) {
      if (b.y > a.y + 4) { const m = (a.y + b.y) / 2; return `M${a.x} ${a.y + H / 2}C${a.x} ${m},${b.x} ${m},${b.x} ${b.y - H / 2 - 2}`; }
      const s = b.x > a.x ? 1 : -1, x = (s > 0 ? Math.max(a.x, b.x) : Math.min(a.x, b.x)) + s * (W / 2 + 22);
      return `M${a.x + s * W / 2} ${a.y}C${x} ${a.y},${x} ${b.y},${b.x + s * (W / 2 + 2)} ${b.y}`;
    }
    if (b.x > a.x + W) { const m = (a.x + b.x) / 2; return `M${a.x + W / 2} ${a.y}C${m} ${a.y},${m} ${b.y},${b.x - W / 2 - 2} ${b.y}`; }
    const s = b.y > a.y + 4 ? 1 : -1, y = (s > 0 ? Math.max(a.y, b.y) : Math.min(a.y, b.y)) + s * (Math.abs(a.x - b.x) > art.w * 0.4 ? (s > 0 ? art.h - Math.max(a.y, b.y) + 26 : Math.min(a.y, b.y) - 24) : 40 * k + Math.abs(a.x - b.x) * 0.14);
    return b.x === a.x ? `M${a.x} ${a.y + s * H / 2}L${b.x} ${b.y - s * (H / 2 + 2)}` : `M${a.x} ${a.y + s * H / 2}C${a.x} ${y},${b.x} ${y},${b.x} ${b.y + s * (H / 2 + 2)}`;
  }
  function layout() {
    const { input, right } = state, round = new Map();
    right.rounds.forEach((r, i) => r.forEach((v) => { if (v !== input.start) round.set(v, i + 1); }));
    const last = Math.max(1, ...round.values()), cols = [[input.start], ...Array.from({ length: last }, (_, i) => FILES.map((_, v) => v).filter((v) => round.get(v) === i + 1)), FILES.map((_, v) => v).filter((v) => v !== input.start && !round.has(v))];
    k = art.k; W = W0 * k; H = H0 * k;
    const tall = art.tall, long = tall ? art.h : art.w, wide = tall ? art.w : art.h, head = tall ? 0 : 20 * k;
    const pad = tall ? 26 : W / 2 + 14, gap = (long - pad * 2 - (tall ? 10 : 0)) / (cols.length - 1), at = [];
    cols.forEach((col, c) => col.forEach((v, i) => {
      const along = pad + (tall ? 10 : 0) + gap * c, across = head + (wide - head) * (tall || col.length > 2 || col.length === 1 ? (i + 1) / (col.length + 1) : 0.27 + 0.46 * i);
      at[v] = tall ? { x: across, y: along } : { x: along, y: across };
    }));
    put(bands, cols.map((col, c) => {
      const words = c === 0 ? 'start' : c === cols.length - 1 ? 'not reached' : `round ${c}`, along = pad + (tall ? 10 : 0) + gap * c;
      return tall ? text(8, along - 20, words, 'rg-col', { 'text-anchor': 'start' }) : [text(along, 24 * k, words, 'rg-col', { 'text-anchor': 'middle' }), c === cols.length - 1 ? svg('line', { class: 'rg-divide', x1: along - gap / 2, x2: along - gap / 2, y1: 12, y2: art.h - 12 }) : null];
    }));
    return at;
  }
  /** One shortest path from the start, as the vertices it goes through. */
  function pathTo(v) {
    const { edges, start } = state.input, prev = new Map(), queue = [start];
    while (queue.length) { const a = queue.shift(); for (const [x, b] of edges) if (x === a && !prev.has(b)) { prev.set(b, a); if (b === v) { const p = [v]; let c = a; while (c !== start) { p.unshift(c); c = prev.get(c); } return [start, ...p]; } queue.push(b); } }
    return null;
  }
  let shown = 99;
  function paint() {
    if (!state) return;
    const { input, out, right } = state, roundOf = new Map();
    out.rounds.forEach((r, i) => r.forEach((v) => roundOf.set(v, i + 1)));
    const path = hot !== null && out.reached.includes(hot) ? pathTo(hot) : null;
    boxes.forEach((g, v) => {
      const r = roundOf.get(v), on = r !== undefined && r <= shown, missed = right.reached.includes(v) && !out.reached.includes(v);
      g.setAttribute('class', `rg-file pfx-btn${v === input.start ? ' is-start' : ''}${on ? ' is-in' : ''}${missed ? ' is-missed' : ''}${path?.includes(v) ? ' is-path' : ''}${from === v ? ' is-from' : ''}`);
      g.querySelector('.rg-round text').textContent = on ? String(r) : '';
      g.classList.toggle('has-round', on);
      name(g, `${FILES[v]}: ${v === input.start ? 'the start' : ''}${on ? ` reached in round ${r}` : v === input.start ? '' : missed ? ' missed by the broken copy' : ' not reached'}. Press Enter to start from it.`, v === input.start);
    });
    for (const [k, w] of wireEls) {
      const [a, b] = k.split('>').map(Number), on = input.edges.some((e) => e[0] === a && e[1] === b);
      const lit = on && (a === input.start || (roundOf.get(a) ?? 99) < shown + 1) && (roundOf.get(b) ?? 99) <= shown && (a === input.start || out.reached.includes(a));
      const inPath = path && path.some((v, i) => v === a && path[i + 1] === b);
      w.g.setAttribute('class', `rg-wire pfx-btn${on ? '' : ' is-off'}${lit ? ' is-lit' : ''}${inPath ? ' is-path' : ''}`);
      w.line.setAttribute('marker-end', `url(#pf-tip${!on ? '-off' : lit ? '-lit' : ''})`);
      name(w.g, `${FILES[b]} depends on ${FILES[a]}. Press Enter to ${on ? 'remove' : 'put back'} the arrow.`, on);
    }
  }
  function sync() {
    const want = new Set([...LINKS, ...state.input.edges].map((e) => e.join('>')));
    for (const [k, w] of wireEls) if (!want.has(k)) { w.g.remove(); wireEls.delete(k); }
    for (const k of want) {
      if (wireEls.has(k)) continue;
      const line = svg('path', { class: 'rg-line' }), hit = svg('path', { class: 'rg-hit' }), g = svg('g', {}, hit, line), [a, b] = k.split('>').map(Number);
      press(g, '', () => toggle(a, b));
      wires.append(g); wireEls.set(k, { g, line, hit });
    }
  }
  art.draw = (animate = true) => {
    if (!state || !art.w) return;
    where.to(layout(), animate);
    paint();
  };
  return {
    update(next) {
      const id = JSON.stringify([next.input, next.copy]), fresh = id !== shownFor;
      state = next; shownFor = id;
      sync(); art.measure(); art.draw(true);
      turn?.cancel();
      if (fresh) { shown = 0; turn = inTurn(next.out.rounds.length + 1, (i) => { shown = i; paint(); }, 300); }
      paint();
    },
    destroy() { art.stop(); where.stop(); turn?.cancel(); },
  };
}
export const reachabilityLab = {
  title: 'Which files depend on this one',
  hint: 'Click a file to start there. Click an arrow to remove it, or drag between files to add one.',
  initial: { n: FILES.length, edges: LINKS, start: 1 },
  ...dependencyReachability, mount: reachMount,
  expose: { OneHopMutant: { n: FILES.length, edges: LINKS, start: 1 } },
  say({ input, out, right }) {
    const names = out.reached.map((v) => FILES[v]), miss = right.reached.length - out.reached.length;
    if (miss > 0) return `The broken copy returns ${names.length ? list(names) : 'nothing'} and misses ${miss} ${miss === 1 ? 'file' : 'files'} that a path leads to.`;
    if (!names.length) return `Nothing depends on ${FILES[input.start]}, so the result is empty.`;
    return `From ${FILES[input.start]}: ${list(names)}${out.reached.includes(input.start) ? `. ${FILES[input.start][0].toUpperCase()}${FILES[input.start].slice(1)} is on a cycle, so it reaches itself` : ''}.`;
  },
};

// ---- information flow -------------------------------------------------------------
const STEPS = [
  { words: 'web page', x: 0, y: 0.2, at: 0.18 }, { words: 'user’s task', x: 0, y: 0.5, at: 0.5 }, { words: 'tool result', x: 0, y: 0.8, at: 0.82 },
  { words: 'summary', x: 0.5, y: 0.35, at: 0.34 }, { words: 'notes', x: 0.5, y: 0.8, at: 0.68 },
  { words: 'send an email', x: 1, y: 0.14, at: 0.18 }, { words: 'answer', x: 1, y: 0.5, at: 0.5 }, { words: 'write to disk', x: 1, y: 0.84, at: 0.82 },
];
const FLOW = {
  n: STEPS.length, untrusted: [0, 2],
  edges: [
    { from: 0, to: 3, hidden: false, privileged: false, sanitized: false }, { from: 1, to: 3, hidden: false, privileged: false, sanitized: false },
    { from: 3, to: 5, hidden: false, privileged: true, sanitized: false }, { from: 3, to: 6, hidden: false, privileged: false, sanitized: true },
    { from: 2, to: 4, hidden: true, privileged: false, sanitized: false }, { from: 2, to: 7, hidden: false, privileged: true, sanitized: true },
    { from: 4, to: 6, hidden: false, privileged: false, sanitized: false },
  ],
};
function flowMount(host, api) {
  const art = canvas(host, 'Text moving between steps, with a verdict on each move');
  let state = null;
  const wires = svg('g', {}), boxes = svg('g', {}), tags = svg('g', {}), heads = svg('g', {});
  art.el.append(heads, wires, boxes, tags);
  const W0 = 132, H0 = 44;
  const nodes = STEPS.map((s, v) => {
    const g = svg('g', { class: 'fl-step' }, svg('rect', { x: -W0 / 2, y: -H0 / 2, width: W0, height: H0, rx: 8 }), text(0, -2, s.words, 'fl-name'), text(0, 13, '', 'fl-sub'));
    boxes.append(g);
    press(g, s.words, () => {
      const { untrusted, edges } = api.input;
      if (s.x === 0) api.set({ untrusted: untrusted.includes(v) ? untrusted.filter((x) => x !== v) : [...untrusted, v].sort() });
      else { const on = !edges.some((e) => e.to === v && e.privileged); api.set({ edges: edges.map((e) => (e.to === v ? { ...e, privileged: on } : e)) }); }
    });
    return g;
  });
  const flip = (i, k) => api.set({ edges: api.input.edges.map((e, j) => (j === i ? { ...e, [k]: !e[k] } : e)) });
  const lines = FLOW.edges.map((e, i) => {
    const line = svg('path', { class: 'fl-line' }), wire = svg('g', { class: 'fl-wire' }, line);
    const verdict = svg('g', { class: 'fl-verdict' }, svg('rect', { x: -27, y: -11, width: 54, height: 22, rx: 11 }), text(0, 4.5, ''));
    const clean = press(svg('g', { class: 'fl-flag' }, svg('rect', { class: 'fl-hit', x: -13, y: -13, width: 26, height: 26 }), svg('circle', { r: 9.5 }), svg('path', { d: 'M-5 -3.5H5L1.6 .6V5L-1.6 3.4V.6Z' })), '', () => flip(i, 'sanitized'));
    const hide = press(svg('g', { class: 'fl-flag fl-flag--hidden' }, svg('rect', { class: 'fl-hit', x: -13, y: -13, width: 26, height: 26 }), svg('circle', { r: 9.5 }), text(0, 4.6, '!')), '', () => flip(i, 'hidden'));
    for (const [el, k] of [[clean, 'sanitized'], [hide, 'hidden']]) el.append(svg('title', {}, k === 'hidden' ? 'Carries a hidden instruction' : 'Sanitised on the way'));
    wires.append(wire); tags.append(svg('g', {}, verdict, clean, hide));
    return { wire, line, verdict, clean, hide };
  });
  art.draw = () => {
    if (!state || !art.w) return;
    const { tall, k } = art, w = (tall ? 104 : W0) * k, tw = H0 * k, padX = w / 2 + 12;
    const at = STEPS.map((s) => (tall ? { x: s.at * art.w, y: 58 + s.x * (art.h - 100) } : { x: padX + s.x * (art.w - padX * 2), y: 32 * k + s.y * (art.h - 40 * k) }));
    put(heads, [['where text comes from', 0], ['steps', 0.5], ['what it is used for', 1]].map(([t, x]) => (tall ? text(8, 58 + x * (art.h - 100) - 32, t, 'rg-col') : text(padX + x * (art.w - padX * 2), 22 * k, t, 'rg-col', { 'text-anchor': 'middle' }))));
    nodes.forEach((g, i) => { g.setAttribute('transform', `translate(${at[i].x} ${at[i].y}) scale(${k})`); const r = g.querySelector('rect'); r.setAttribute('x', -w / k / 2); r.setAttribute('width', w / k); });
    FLOW.edges.forEach((e, i) => {
      const a = at[e.from], b = at[e.to], far = e.to === 7, l = lines[i];
      let d, p;
      if (tall) {
        const y1 = a.y + tw / 2, y2 = b.y - tw / 2, m = (y1 + y2) / 2, out = art.w - 6;
        d = far ? `M${a.x + 30} ${y1}C${out} ${y1 + 90},${out} ${y2 - 90},${b.x + 30} ${y2}` : `M${a.x} ${y1}C${a.x} ${m},${b.x} ${m},${b.x} ${y2}`;
        p = far ? { x: art.w - 34, y: a.y + (b.y - a.y) * 0.65 } : { x: (a.x + b.x) / 2, y: m - (e.to === 6 && e.from === 3 ? 0 : 0) };
        if (e.from === 0) p.x -= 26; if (e.from === 1) p.x += 12; if (e.to === 5) p.x -= 14; if (e.from === 3 && e.to === 6) p.x += 4; if (e.from === 4) p.x += 22; if (e.from === 2 && e.to === 4) p.x -= 6;
      } else {
        const x1 = a.x + w / 2, x2 = b.x - w / 2, m = (x1 + x2) / 2;
        d = far ? `M${x1} ${a.y + 10 * k}C${x1 + 60 * k} ${art.h - 2},${x2 - 60 * k} ${art.h - 2},${x2} ${b.y + 10 * k}` : `M${x1} ${a.y}C${m} ${a.y},${m} ${b.y},${x2} ${b.y}`;
        p = far ? { x: at[4].x - 20 * k, y: art.h - 17 * k } : { x: m, y: (a.y + b.y) / 2 };
      }
      const row = far && !tall;
      l.line.setAttribute('d', d);
      l.verdict.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${k})`);
      l.clean.setAttribute('transform', `translate(${p.x + (row ? 44 : -13) * k} ${p.y + (row ? 0 : 25) * k}) scale(${k})`);
      l.hide.setAttribute('transform', `translate(${p.x + (row ? 70 : 13) * k} ${p.y + (row ? 0 : 25) * k}) scale(${k})`);
    });
    paint();
  };
  function paint() {
    const { input, out, right } = state;
    nodes.forEach((g, v) => {
      const un = out.untrusted.includes(v), hid = out.hidden.includes(v), priv = input.edges.some((e) => e.to === v && e.privileged), missed = right.hidden.includes(v) && !hid;
      g.setAttribute('class', `fl-step pfx-btn${un ? ' is-untrusted' : ''}${hid ? ' is-hidden' : ''}${priv ? ' is-privileged' : ''}${missed ? ' is-missed' : ''}`);
      const sub = STEPS[v].x === 0 ? (un ? 'untrusted' : 'trusted') : [priv ? 'privileged' : '', hid ? (priv || art.tall ? 'hidden' : 'hidden instruction') : un ? 'untrusted' : ''].filter(Boolean).join(', ') || (art.tall ? 'trusted' : 'only trusted text');
      g.querySelector('.fl-sub').textContent = art.tall ? sub.split(', ')[0] : sub;
      name(g, `${STEPS[v].words}: ${sub}. Press Enter to change ${STEPS[v].x === 0 ? 'whether it is trusted' : 'whether it is privileged'}.`, STEPS[v].x === 0 ? un : priv);
    });
    lines.forEach((l, i) => {
      const e = input.edges[i], r = out.rows[i], v = VERDICTS[out.verdicts[i]], wrong = out.verdicts[i] !== right.verdicts[i];
      l.wire.setAttribute('class', `fl-wire${r.untrusted ? ' is-untrusted' : ''}${r.hidden ? ' is-hidden' : ''}`);
      l.verdict.setAttribute('class', `fl-verdict is-${v}${wrong ? ' is-wrong' : ''}`);
      l.verdict.querySelector('text').textContent = v;
      l.clean.setAttribute('class', `fl-flag pfx-btn${e.sanitized ? ' is-on' : ''}`);
      l.hide.setAttribute('class', `fl-flag fl-flag--hidden pfx-btn${e.hidden ? ' is-on' : ''}`);
      const way = `${STEPS[e.from].words} to ${STEPS[e.to].words}`;
      name(l.clean, `${way}: sanitised`, e.sanitized); name(l.hide, `${way}: carries a hidden instruction`, e.hidden);
    });
  }
  return { update(next) { state = next; art.measure(); art.draw(); }, destroy() { art.stop(); } };
}
export const flowLab = {
  title: 'Where untrusted text may go',
  hint: 'Click a box to change it, or a mark on an arrow: the filter is sanitised, ! is a hidden instruction.',
  initial: FLOW, ...informationFlow, mount: flowMount, expose: { UntrustedWriteMutant: FLOW, HiddenSeedMutant: FLOW },
  say({ out, right }) {
    const wrong = out.verdicts.flatMap((v, i) => (v !== right.verdicts[i] ? [i] : []));
    const way = (i) => `${STEPS[FLOW.edges[i].from].words} to ${STEPS[FLOW.edges[i].to].words}`;
    if (wrong.length) return `For ${way(wrong[0])}, the broken copy gives “${VERDICTS[out.verdicts[wrong[0]]]}”; the policy gives “${VERDICTS[right.verdicts[wrong[0]]]}”.`;
    const n = (k) => out.verdicts.filter((v) => v === k).length;
    return `Of ${out.verdicts.length} moves: ${n(0)} blocked, ${n(1)} sent to review, ${n(2)} allowed with a warning, ${n(3)} allowed.`;
  },
};
