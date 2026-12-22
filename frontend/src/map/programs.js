// The map's drawing: 88 Python programs, line by line, and the contracts they
// use woven under them. One line of Python is one line of a tower; a lit line
// is one that uses a proved contract; the same contracts hang below as cloth,
// one cell each, in the picture of its rule. One camera carries the reader
// from all of it to the text of a line (programs-layout.js holds the sums).
// The engine (host.js) owns the canvas, the input and what is chosen.

import { EASE, reduced, tween } from '../motion.js';
import { lineFacts, paintStrip, tiePath } from '../programpaint.js';
import { createCloth } from './cloth.js';
import { isDark, mixOklab } from './color.js';
import { loadPrograms, loadSource, loadWords, rowsOf } from './programs-data.js';
import { COLUMNS, HEAD, MAXN, clamp, createLayout, lerp, smooth } from './programs-layout.js';
import { createWords } from './programs-words.js';

const nf = new Intl.NumberFormat('en-GB');
const CLASS = [null, 'code', 'comment', 'string', 'keyword', 'name', 'number'];

/** For any window wider than a phone, which has a drawing of its own (cloth-phone.js). */
export function createScene(host) {
  const { ctx, model } = host;
  const cloth = createCloth(host);
  let D = null, L = null, ink = {}, W = 1, H = 1, G = null, seen = [], destroyed = false;
  const strips = new Map(), sources = new Map(), widths = new Map();
  const shared = { contracts: (model.rattle?.shared || []).reduce((n, v) => n + v.ruleNames.length, 0), cores: model.cores.length };
  const words = createWords(host, () => { L?.forget(); measureAhead(); host.request(); }, () => L.home);
  // The view of one contract comes once the first picture is up, or when it is asked for.
  let focus = null, coming = null, gift = null;
  const bringFocus = () => (coming ||= import('./cloth-contract.js').then((m) => { if (destroyed) return; focus = m.createContractView(host, cloth); if (gift) focus.give?.(...gift); gift = null; host.request(); }).catch(() => { coming = null; }));

  /* ---- Ink and type ----------------------------------------------------------- */
  function palette() {
    const i = host.inks, css = getComputedStyle(document.documentElement);
    const get = (n, other) => css.getPropertyValue(n).trim() || other;
    const dark = isDark(i.page), blend = (a, b, t) => mixOklab(a, b, t) || a;
    ink = {
      ...i, dark, kind: { ...i.kind, shared: get('--kind-shared', dark ? '#ada193' : '#746a5f'), dafny: get('--weave-red-glow', i.red), unknown: i.soft },
      strip: blend(i.page, i.ink, dark ? 0.1 : 0.075), stripHot: blend(i.page, i.ink, dark ? 0.2 : 0.16), code: blend(i.page, i.ink, 0.045), codeUse: blend(i.page, i.ink, 0.1),
    };
    ink.py = { code: get('--vs-fg', i.ink), comment: get('--vs-comment', i.muted), string: get('--vs-str', i.ink), keyword: get('--vs-keyword', i.ink), name: get('--vs-fn', i.ink), number: get('--vs-num', i.ink) };
    ink.word = Object.fromEntries(Object.entries(ink.kind).map(([k, v]) => [k, blend(i.ink, v, dark ? 0.75 : 0.85)]));
    strips.clear(); cloth.palette?.(); focus?.palette?.();
  }
  const font = (size, weight = 400, face = 'sans') => `${weight} ${size}px ${host.fonts[face]}`;
  function widthOf(s) { const k = `${ctx.font}|${s}`; let w = widths.get(k); if (w === undefined) { w = ctx.measureText(s).width; if (widths.size > 12000) widths.clear(); widths.set(k, w); } return w; }
  function text(s, x, y, { size = 13, weight = 400, face = 'sans', color = ink.ink, align = 'left', alpha = 1 } = {}) {
    const old = ctx.globalAlpha;
    ctx.font = font(size, weight, face); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.globalAlpha = old * alpha;
    ctx.fillText(s, x, y); ctx.globalAlpha = old;
  }
  function wrap(s, max) {
    const out = []; let line = '';
    for (const w of s.replace(/([\w])-(?=\w{3})/g, '$1-\u200b').split(/[ \u200b]/)) {
      const next = line ? (line.endsWith('-') ? line + w : `${line} ${w}`) : w;
      if (!line || widthOf(next) <= max) line = next; else { out.push(line); line = w; }
    }
    if (line) out.push(line);
    return out;
  }

  /** A phrase in two lines, broken where they come out most even. */
  function halves(s) {
    const w = s.split(' '); let best = [s], least = Infinity;
    for (let k = 1; k < w.length; k += 1) { const two = [w.slice(0, k).join(' '), w.slice(k).join(' ')], m = Math.max(...two.map(widthOf)); if (m < least) { least = m; best = two; } }
    return best;
  }

  /** Where a word that is wider than its program may be broken. */
  const BREAK = { aggregation: 5, assimilation: 6, attribution: 5, availability: 5, continuation: 6, counterfactuals: 7, mathematical: 7, multiplicative: 6, reconciliation: 5, replication: 5, prediction: 5,
    adversarial: 5, benchmark: 5, boundaries: 5, catalogue: 4, collection: 6, comparison: 6, completed: 3, compliance: 6, conflicts: 3, dashboard: 4, dependency: 5, execution: 4, governance: 6,
    information: 5, momentum: 4, normalised: 6, normalized: 6, primitives: 5, quarantine: 6, safeguards: 4, simulation: 4, simulator: 4, synthetic: 3 };
  let heads = new Map();
  /** A name as it stands above its program near a family: one size for the whole family, as many lines as it takes. */
  function headOf(p, s) {
    const key = `${p.family}|${s}`; let v = heads.get(key);
    if (!v) {
      const list = D.families.find((f) => f.id === p.family).list, top = lerp(13, 16, L.home.big);
      const cut = (q, size) => {
        ctx.font = font(size, 500);
        const room = q.m > 1 ? (q.m * 0.7 + 0.2) * s : s - 3, out = ['']; let whole = true, broken = 0;
        for (const word of q.title.replace(/([\w])-(?=\w{3})/g, '$1- ').split(' ')) {
          const last = out.at(-1), next = last ? (last.endsWith('-') ? last + word : `${last} ${word}`) : word, k = BREAK[word.toLowerCase().replace(/[^a-z]/g, '')];
          if (widthOf(next) <= room) out[out.length - 1] = next;
          else if (widthOf(word) > room && k) { broken += 1; const a = `${word.slice(0, k)}-`; if (last && widthOf(`${last} ${a}`) <= room) out[out.length - 1] = `${last} ${a}`; else if (last) out.push(a); else out[0] = a; out.push(word.slice(k)); }
          else { if (widthOf(word) > room) whole = false; if (last) out.push(word); else out[0] = word; }
        }
        return { rows: out, whole, broken };
      };
      // The size that breaks the fewest words, and the largest of those that do as well.
      let least = Infinity;
      for (let size = top; size >= 11; size -= 0.5) {
        const all = list.map((q) => cut(q, size)), cost = all.reduce((n, q) => n + q.broken + (q.whole ? 0 : 100) + 10 * Math.max(0, q.rows.length - 6), 0);
        if (cost < least) { least = cost; v = { size, rows: new Map(list.map((q, k) => [q.i, all[k].rows])) }; }
      }
      heads.set(key, v);
    }
    return { size: v.size, rows: v.rows.get(p.i) };
  }
  /** The height of a name and of the number of lines under it. A long program has that number on its bracket. */
  const headHigh = (p, s) => { const v = headOf(p, s); return (v.rows.length + (p.m > 1 ? 0 : 1)) * v.size * 1.14 + 7; };
  const headAt = () => clamp(Math.floor((G.s + 0.01) / HEAD) * HEAD, 32, 200);

  /* ---- Size -------------------------------------------------------------------- */
  function resize() {
    ({ w: W, h: H } = host.size);
    if (!L) return;
    const big = clamp((W - 1100) / 1400, 0, 1), size = lerp(13, 18.5, big);
    ctx.font = font(size, 600, 'serif');
    for (const f of D.families) {
      f.lines = halves(f.name); f.min = Math.max(...f.lines.map(widthOf)) + 14 * big;
    }
    heads = new Map();
    L.resize({ heads: headHigh, w: W, h: H, insets: host.insets, names: (p, s) => { ctx.font = font(s, 500); p.halves = halves(p.title); return Math.max(...p.halves.map(widthOf)); }, cards: words.fit });
    measureAhead();
  }

  function stripOf(p) {
    let c = strips.get(p.i);
    if (!c) strips.set(p.i, c = paintStrip(sources.get(p.i)?.runs || p.rows || (p.rows = rowsOf(p)), { cols: COLUMNS, ink: ink.ink, dark: ink.dark }));
    return c;
  }
  /** Work that can wait for a pause between two pictures. */
  const idle = (run) => (globalThis.requestIdleCallback ? requestIdleCallback(run, { timeout: 400 }) : setTimeout(run, 16));
  let ahead = 0;
  /** How tall the cards of every program are, one program at a time, before a reader goes there. */
  function measureAhead(i = 0, turn = ++ahead) {
    if (destroyed || turn !== ahead || !D || i >= D.programs.length) return;
    idle(() => { if (turn !== ahead || destroyed) return; if (!host.moving) L.cardsOf(D.programs[i]); measureAhead(host.moving ? i : i + 1, turn); });
  }
  /** The text of a program, asked for when the reader comes near it. */
  function fetchSource(p) {
    if (sources.has(p.i)) return;
    sources.set(p.i, null);
    Promise.all(p.files.map((f) => loadSource(f, { signal: host.signal }))).then((parts) => idle(() => {
      if (destroyed) return;
      const src = { runs: [], lines: [], functions: [], missing: null }, read = new Map();
      parts.forEach((part, k) => {
        const f = p.files[k];
        if (!part.lines) { src.missing = part.reason; for (let l = 0; l < f.lines; l += 1) { src.runs.push([]); src.lines.push(''); } return; }
        src.functions.push(...part.functions.map(([a, z, name, known]) => ({ a: a + f.from, z: z + f.from, name, known })));
        const facts = lineFacts(part.text); read.set(f.id, { lines: part.lines, facts });
        for (let l = 0; l < f.lines; l += 1) { src.runs.push(facts.runs[l] || []); src.lines.push(part.lines[l] ?? ''); }
      });
      const uses = p.items.map((r) => r.line);
      for (const f of src.functions) f.uses = uses.some((l) => l >= f.a && l <= f.z);
      sources.set(p.i, src); strips.delete(p.i); host.request();
      // A yes-or-no helper's test is known now, and its card may say it.
      const was = L.refit(p); if (words.tests(p, read)) tween((k) => { was(k); host.request(); }, { ms: 220, done: () => words.refresh(p) }); else was(1);
    })).catch(() => { if (!host.signal?.aborted) sources.delete(p.i); });
  }

  /* ---- The drawing ---------------------------------------------------------------- */
  // Pointing at a program, or at one of its contracts, brings out how its
  // lines and its cells belong together; the others step back.
  let aim = null, turn = null, held = new Map();
  function follow() {
    const key = host.chosen || host.spot, r = key && D.items.get(key), p = r ? D.programs[r.p] : key ? D.byKey.get(key) : null;
    const to = p && !p.aside ? p.i : null;
    if (to === aim) return;
    aim = to; turn?.cancel();
    const from = new Map(held);
    if (to !== null && !from.has(to)) from.set(to, 0);
    turn = tween((k) => {
      held = new Map();
      for (const [i, v] of from) { const w = lerp(v, i === to ? 1 : 0, k); if (w > 0.001) held.set(i, w); }
      host.request();
    }, { ms: 200 });
  }
  /** Where the braid and the names of the families stand, from the foot of the code to the top of the cloth. */
  const between = () => [G.ground + 1, G.ground + G.band - 3];
  /** From each lit line of one program out and round to its cell, behind the braid and the names. */
  function belongs() {
    if (!held.size) return;
    const [y0, y1] = between();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y0); ctx.rect(0, y1, W, H - y1); ctx.clip();
    bends();
    ctx.restore();
  }
  function bends() {
    for (const [i, on] of held) {
      const q = seen.find((v) => v.p.i === i), a = on * (1 - smooth(G.f, 0.05, 0.4)); if (!q || a <= 0) continue;
      const { p, b, c, m } = q, left = b.x + b.w / 2 > W * 0.86, side = left ? -1 : 1, one = D.items.get(host.hover) || null, snap = host.size.dpr || 1;
      for (const cell of c) {
        const r = cell.r, y = m.at.get(r), pic = pictureBox(cell), y1 = pic.y + pic.h / 2;
        const x = b.sx + L.columnOf(p, r.line) * b.colw + (left ? 0 : b.sw), x1 = left ? pic.x : pic.x + pic.w, out = (b.span - (x - b.sx)) * (left ? 0 : 1) + 8 + (y1 - y) * 0.2;
        const own = !one || one.kind === undefined || one === r;
        ctx.globalAlpha = a * (own ? 0.95 : 0.28); ctx.strokeStyle = ink.kind[r.kind]; ctx.lineWidth = own && one ? 2.2 : 1.3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + side * out, y, x1 + side * out, y1, x1 + side / snap, y1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw(cam) {
    if (!L) { waiting(); return; }
    G = L.geometry(cam); follow(); late = null;
    seen = D.programs.filter((p) => { const x = G.off + G.x[p.i]; return x < W + 20 && x + G.w[p.i] > -20 && (!p.aside || G.t > 0.5) && (G.t <= 0.985 || p.i === cam.p); })
      .map((p) => { const b = L.boxes(G, p); return { p, b, c: L.cells(G, p, b), m: L.marks(G, p, b), lit: host.lit(p.key), away: G.t > 0.6 && p.i !== cam.p ? 1 - smooth(G.t, 0.6, 0.95) : 1 }; });
    axes();
    for (const q of seen) tower(q);
    ground();
    if (G.f > 0.3 && G.t < 0.5) for (const q of seen) threads(q);
    for (const q of seen) marks(q);
    for (const q of seen) { strands(q); tie(q); }
    if (G.t < 0.5) { belongs(); wires(); if (host.layer('limit') > 0) counts(host.layer('limit')); else if (host.layer('rings') > 0) computed(host.layer('rings')); else notes(); }
    outline();
    const near = G.t > 0.3 ? seen.find((q) => q.p.i === cam.p) : null;
    if (aim !== null) fetchSource(D.programs[aim]);
    if (near) { fetchSource(near.p); names(near); reading(near); }
    if (!coming) idle(() => { if (!destroyed) bringFocus(); });
    late?.();
    words.place(near && cam.o < 1 ? { ...near, G, H, cards: L.cardsOf(near.p, cam.l + cam.r), alpha: smooth(G.t, 0.94, 1) * (1 - cam.o), box: L.home } : null);
    contract(cam, near);
  }
  const roomFor = (cam) => { const q = L.home, i = host.insets, side = lerp(20, 60, q.big), x = (i.left || 0) + cam.l + side; return { x, y: q.top + 8, w: W - x - (i.right || 0) - cam.r - side, h: H - q.top - q.bottom - 16 }; };
  /** One contract, opened out of its cell over the program it stands in. */
  let opened = null;
  function contract(cam, near) {
    const name = cam.o > 0 ? cam.c : null;
    if (!name) { if (opened) { focus?.close(); opened = null; } return; }
    const c = near?.c.find((v) => v.r.name === name), pic = c ? pictureBox(c) : { x: W / 2, y: H / 2, w: 40, h: 40 };
    ctx.globalAlpha = smooth(cam.o, 0, 0.5); ctx.fillStyle = ink.page; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    opened = name;
    if (focus) focus.draw(name, roomFor(cam), cam.o, pic); else bringFocus();
  }
  /** A cell's picture: all of the cell from afar, a square at the left of its card close to. */
  function pictureBox(q) {
    const side = lerp(L.home.row, L.home.near, G.read), w = lerp(q.w, Math.min(side, q.w), G.t), h = lerp(q.h, Math.min(side, q.h), G.t);
    // Beside the text it waits at the top while its card goes by.
    const y = G.read > 0 ? lerp(q.y, clamp(L.home.top + 8, q.y, Math.max(q.y, q.y + q.h - h)), G.read) : q.y;
    return { x: q.x, y, w, h };
  }
  function waiting() { text('Reading 88 programs', W / 2, H / 2, { size: 15, color: ink.muted || host.inks.muted, align: 'center' }); }

  /** Two scales at the left: lines of Python above, contracts below. */
  function axes() {
    const q = { ...L.home, left: Math.round(G.off) }, a = 1 - smooth(G.s, q.s0 * 1.05, q.s0 * 1.8);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    const sy = G.fits(D.programs[0]), gy = G.ground, x1 = G.off + G.total, small = lerp(11.5, 13.5, q.big);
    const rule = (y) => { ctx.fillStyle = ink.hair; ctx.fillRect(q.left, Math.round(y), x1 - q.left, 1); };
    for (let n = 1000; n < MAXN; n += 1000) { rule(gy - n * sy); text(nf.format(n), q.left - 7, gy - n * sy + 4, { size: small, color: ink.muted, align: 'right' }); }
    for (let n = 5; n <= 20; n += 5) { const y = gy + G.band + n * q.r0; if (q.hang) { ctx.fillStyle = ink.line; ctx.fillRect(q.left - 4, Math.round(y), 5, 1); } else rule(y); text(String(n), q.left - 7, y + 3, { size: small, color: ink.muted, align: 'right' }); }
    const say = (rows, y) => rows.forEach((v, k) => text(v, q.left - 12 - (rows.small ? 0 : small * 3.1), y + k * small * 1.24, { size: small, weight: k && rows.small ? 400 : 600, color: k && rows.small ? ink.muted : ink.soft, align: 'right' }));
    say(['Lines of', 'Python'], gy - (MAXN / 2) * sy - 4); say(['Contracts', 'used'], gy + G.band + 10 * q.r0 - 4);
    say(Object.assign(['Shared code', `${shared.contracts} contracts,`, `${shared.cores} Dafny proofs`], { small: true }), gy + 5 + q.plait / 2 - small * 0.9);
    ctx.globalAlpha = 1;
  }

  /**
   * How loud what stands under the programs is. On the whole map at rest it
   * steps back, so that the programs and their lit lines lead; near a family,
   * or once anything is pointed at, chosen or lit, it has its full colour.
   */
  const calm = (low) => lerp(1, low, (1 - smooth(G.f, 0.05, 0.5)) * smooth(host.rest ?? 1, 0.35, 1));
  /** The opening: each program is written from its first line, left to right across the map. */
  const written = (p) => { const k = host.opening ?? 1; return k >= 1 ? 1 : smooth(k, 0.22 * (G.x[p.i] / G.total), 0.45 + 0.22 * (G.x[p.i] / G.total)); };
  function tower({ p, b, lit, away }) {
    const upTo = Math.ceil(p.n * written(p));
    const strip = stripOf(p), hot = host.hover === p.key && G.t < 0.6, base = lit * away, src = sources.get(p.i);
    const bare = host.layer('limit');   // 1: a plain outline
    const plate = b.u > 0 ? mixOklab(ink.strip, ink.code, b.u) : hot ? ink.stripHot : ink.strip;
    for (let j = 0; j < p.m; j += 1) {
      const l0 = j * MAXN + 1, l1 = Math.min(upTo, (j + 1) * MAXN); if (l1 < l0) break;
      const x = b.sx + j * b.colw, y0 = L.lineY(G, p, b, l0), n = l1 - l0 + 1;
      if (y0 > H || y0 + n * b.sy < 0) continue;
      ctx.globalAlpha = base * (1 - bare); ctx.fillStyle = plate; ctx.fillRect(x, y0, b.sw, n * b.sy);
      if (bare > 0) { ctx.globalAlpha = base * bare; ctx.strokeStyle = ink.muted; ctx.lineWidth = 1; const l = Math.round(x), t = Math.round(y0); ctx.strokeRect(l + 0.5, t + 0.5, Math.round(x + b.sw) - l - 1, Math.round(y0 + n * b.sy) - t - 1); }
      const again = 0.75 * (1 - smooth(G.f, 0.1, 0.8)); // from afar the code is drawn twice over: a line is under a pixel there
      const words = smooth(b.sy, 6.4, 7) * (p.i === G.cam.p && src && !src.missing ? 1 : 0);
      if (words < 1) {
        const top = Math.max(0, Math.floor(-y0 / b.sy)), end = Math.min(n, Math.ceil((H - y0) / b.sy));
        if (end > top) {
          ctx.globalAlpha = base * (1 - words) * (1 - bare); ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(strip, 0, l0 - 1 + top, COLUMNS, end - top, x, y0 + top * b.sy, (b.sw * COLUMNS) / b.cols, (end - top) * b.sy);
          if (again > 0) { ctx.globalAlpha *= again; ctx.drawImage(strip, 0, l0 - 1 + top, COLUMNS, end - top, x, y0 + top * b.sy, (b.sw * COLUMNS) / b.cols, (end - top) * b.sy); }
        }
      }
      if (words > 0) lines(p, b, x, y0, words * base, src);
    }
    ctx.globalAlpha = base * (1 - bare);
    // Where a component's second file begins.
    for (const f of p.files) if (f.from) { const y = L.lineY(G, p, b, f.from + 1), x = b.sx + L.columnOf(p, f.from + 1) * b.colw; ctx.fillStyle = ink.page; ctx.fillRect(x, y - 1, b.sw, 2); }
    if (p.m > 1 && G.t < 0.5) goesOn(p, b, base * (1 - smooth(G.t, 0.1, 0.5)));
    ctx.globalAlpha = 1;
  }
  /** A contract of the shared code is as bright as the program it is called in, or as that program's own contracts where only the programs are lit. */
  const litOf = (p, r) => {
    if (r.kind !== 'shared') return host.lit(r.key);
    const own = p.items.filter((o) => o.kind !== 'shared');
    return Math.max(host.lit(r.key), Math.min(host.lit(p.key), own.length ? Math.max(...own.map((o) => host.lit(o.key))) : 1));
  };
  /** Near a family, a thread runs from each lit line down to the cell of its contract, as the view arrives. */
  function threads({ p, b, c, m }) {
    const run = smooth(G.f, 0.4, 0.985), a = 1 - smooth(G.t, 0, 0.3); if (a <= 0) return;
    const one = D.items.get(host.hover), own = one && one.p === p.i ? one : null, n = p.items.length, near = held.get(p.i) || 0; // at rest they are faint
    ctx.save(); ctx.lineCap = 'butt';
    for (const { r, at } of L.threads(G, p, b, m, c)) {
      const k = clamp((run * 1.5 - 0.5 * (p.items.indexOf(r) / n)) / 1, 0, 1); if (k <= 0) continue;
      let long = 0; for (let i = 1; i < at.length; i += 1) long += Math.abs(at[i][0] - at[i - 1][0]) + Math.abs(at[i][1] - at[i - 1][1]);
      ctx.globalAlpha = a * litOf(p, r) * (own && own !== r ? 0.35 : lerp(0.36, 1, near)); ctx.strokeStyle = ink.kind[r.kind]; ctx.lineWidth = own === r ? 2.4 : lerp(1, lerp(1.15, 1.6, L.home.big), near);
      ctx.setLineDash(k < 1 ? [long * k, long + 9] : []);
      ctx.beginPath(); ctx.moveTo(...at[0]);
      for (let i = 1; i < at.length - 1; i += 1) { const [x, y] = at[i], q = at[i - 1], z = at[i + 1], e = Math.min(5, (Math.abs(x - q[0]) + Math.abs(y - q[1])) / 2, (Math.abs(x - z[0]) + Math.abs(y - z[1])) / 2); ctx.arcTo(x, y, z[0], z[1], e); }
      ctx.lineTo(...at.at(-1)); ctx.stroke();
    }
    ctx.restore();
  }
  let late = null, questions = new Map();
  /** The Python itself, in the colours of an editor, with its line numbers. */
  function lines(p, b, x, y0, alpha, src) {
    const size = Math.min(b.sy * lerp(0.86, 0.72, smooth(b.sy, 9, 16)), (b.sw - 12) / b.cols / 0.602);
    ctx.font = font(size, 400, 'mono');
    const step = ctx.measureText('0'.repeat(50)).width / 50, a = Math.max(0, Math.floor(-y0 / b.sy)), z = Math.min(p.n, Math.ceil((H - y0) / b.sy));
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, b.sw, H); ctx.clip();
    ctx.globalAlpha = alpha; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    for (let l = a; l < z; l += 1) for (const [col, n, cls] of src.runs[l]) { ctx.fillStyle = ink.py[CLASS[cls]]; ctx.fillText(src.lines[l].substr(col, n), x + 8 + col * step, y0 + (l + 0.5) * b.sy); }
    ctx.restore();
    // A line longer than the page goes on past its edge; pointed at, it is shown whole.
    const fit = Math.floor((b.sw - 12) / step), on = host.hoverLine?.comp === p.id ? p.files.find((f) => f.id === host.hoverLine.file)?.from + host.hoverLine.line - 1 : -1;
    ctx.globalAlpha = alpha;
    for (let l = a; l < z; l += 1) if (src.lines[l].length > fit) { ctx.fillStyle = ink.muted; ctx.fillText('\u203a', x + b.sw + 2, y0 + (l + 0.5) * b.sy); }
    if (on >= a && on < z && src.lines[on].length > fit) {
      const y = y0 + on * b.sy, first = src.runs[on][0]?.[0] || 0, long = (src.lines[on].length - first) * step + 16, left = Math.min(x + first * step, W - long - 8);
      late = () => { ctx.globalAlpha = 1; ctx.strokeStyle = ink.muted; ctx.lineWidth = 1; ctx.strokeRect(left + 0.5, y - 2.5, long - 1, b.sy + 5); ctx.font = font(size, 400, 'mono'); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = ink.card; ctx.fillRect(left + 1, y - 2, long - 2, b.sy + 4); for (const [col, n, cls] of src.runs[on]) { ctx.fillStyle = ink.py[CLASS[cls]]; ctx.fillText(src.lines[on].substr(col, n), left + 8 + (col - first) * step, y + 0.5 * b.sy); } };
    }
    ctx.globalAlpha = alpha; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink.muted;
    for (let l = a; l < z; l += 1) ctx.fillText(String(l + 1 - p.files.findLast((f) => l >= f.from).from), x - 10, y0 + (l + 0.5) * b.sy);
  }
  /** Function names beside the strip: those that use a contract first, then the longest. */
  function names({ p, b, lit, away }) {
    const a = smooth(G.t, 0.55, 0.95) * (1 - smooth(b.u, 0.05, 0.6)) * lit * away, src = sources.get(p.i);
    if (p.i === G.cam.p) named = [];
    if (a <= 0 || !src) return;
    const size = 12, high = size * 1.16, taken = [];
    ctx.font = font(size, 400, 'mono');
    for (const f of src.functions.filter((v) => v.known || v.uses).sort((v, w) => w.uses - v.uses || (w.z - w.a) - (v.z - v.a))) {
      // A name too long for its margin goes on under itself, broken at an underscore.
      const rows = ['']; for (const w of f.name.split(/(?<=_)/)) { if (rows.at(-1) && widthOf(rows.at(-1) + w) > b.nameW) rows.push(w); else rows[rows.length - 1] += w; }
      const y0 = L.lineY(G, p, b, f.a), y = y0 + Math.min(7, ((f.z - f.a) * b.sy) / 2), foot = y + (rows.length - 1) * high;
      if (y < L.home.top + 6 || foot > H - 8 || taken.some(([v, w]) => y < w + high && foot > v - high)) continue;
      taken.push([y, foot]);
      ctx.globalAlpha = a;
      rows.forEach((s, k) => text(s, b.sx - 14, y + 4 + k * high, { size, face: 'mono', align: 'right', color: f.uses ? ink.soft : ink.faint }));
      if (p.i === G.cam.p) named.push({ x: b.sx - 14 - Math.max(...rows.map(widthOf)), y: y - high / 2, h: rows.length * high, line: f.a });
      ctx.fillStyle = f.uses ? ink.muted : ink.line; ctx.fillRect(b.sx - 7, y0 + 1, f.uses ? 2 : 1, Math.max(2, (f.z - f.a + 1) * b.sy - 2));
    }
    ctx.globalAlpha = 1;
  }
  /** While the text is read, the file and the function it is in stay named above it. */
  function reading({ p, b }) {
    if (b.u < 0.3) return;
    const src = sources.get(p.i), top = L.home.top + 30, line = clamp(Math.ceil((top - L.lineY(G, p, b, 1)) / b.sy) + 1, 1, p.n);
    ctx.globalAlpha = smooth(b.u, 0.3, 0.8); ctx.fillStyle = ink.page; ctx.fillRect(b.x, 0, b.sx + b.sw + 10 - b.x, top);
    const file = p.files.findLast((f) => line > f.from), f = src?.functions.filter((v) => v.a <= line && v.z >= line).at(-1);
    ctx.font = font(13, 400, 'mono');
    const long = f ? `${file.name}  \u203a  ${f.name}` : file.name, s = src?.missing ? `${file.name}: the text differs from the recorded file, so it is not shown` : widthOf(long) < b.sw ? long : f.name;
    text(s, b.sx + 8, top - 10, { size: 13, face: 'mono', color: ink.soft }); ctx.globalAlpha = 1;
  }

  /** A program too long for one column: torn where it goes on, and bracketed with its true length. */
  function goesOn(p, b, alpha) {
    const teeth = (x, y, up) => {
      const n = Math.max(2, Math.round(b.sw / 5)), w = b.sw / n, d = Math.min(4, w * 0.9);
      ctx.fillStyle = ink.page; ctx.beginPath(); ctx.moveTo(x - 0.5, y - up);
      for (let k = 0; k <= n; k += 1) { ctx.lineTo(x + k * w, y); if (k < n) ctx.lineTo(x + (k + 0.5) * w, y + up * d); }
      ctx.lineTo(x + b.sw + 0.5, y - up); ctx.fill();
    };
    ctx.globalAlpha = alpha;
    for (let j = 0; j < p.m; j += 1) {
      const x = b.sx + j * b.colw;
      if (j) teeth(x, L.lineY(G, p, b, j * MAXN + 1), 1);
      if (j < p.m - 1) teeth(x, b.gy, -1);
    }
    const y = Math.round(L.lineY(G, p, b, 1)) - 6;
    ctx.fillStyle = ink.muted; ctx.fillRect(b.sx, y, b.span, 1.5); ctx.fillRect(b.sx, y, 1.5, 4); ctx.fillRect(b.sx + b.span - 1.5, y, 1.5, 4);
    const size = lerp(11.5, 14, L.home.big);
    ctx.globalAlpha *= 1 - host.layer('rings'); // the question of a computation may stand there
    text(G.f < 0.5 ? `1 program, ${nf.format(p.n)} lines` : `${nf.format(p.n)} lines`, b.sx + b.span / 2, y - 6, { size, weight: 600, color: ink.soft, align: 'center' });
  }

  /** What stands between the towers and the cloth: the plait, the names. */
  function plaitBox() { const q = L.home; return { x: q.left, y: G.ground + 5, w: G.total, h: q.plait }; }
  function ground() {
    const q = L.home, flat = 1 - smooth(G.t, 0.1, 0.6), woven = 1 - smooth(G.f, 0.05, 0.4);
    if (woven > 0) { const v = plaitBox(); ctx.globalAlpha = 1; cloth.plait({ ...v, x: G.off, w: G.total }, { alpha: woven, rope: calm(0.64), cloth: calm(0.72) }); }
    if (woven < 1 && flat > 0) { ctx.globalAlpha = flat * (1 - woven); ctx.fillStyle = ink.muted; for (const p of seen) ctx.fillRect(p.b.x, Math.round(G.ground), p.b.w, 1); }
    // One strip of cloth hangs from the whole of a program that takes several columns.
    if (woven > 0) for (const { p, b, lit, c } of seen) if (p.m > 1) {
      const y = Math.round(c[0].y - c[0].r.slot * q.r0) - 4, mid = Math.round(b.x + b.w / 2);
      ctx.globalAlpha = woven * lit; ctx.fillStyle = ink.muted; ctx.fillRect(b.sx, y, b.span, 1); ctx.fillRect(b.sx, y - 3, 1, 3); ctx.fillRect(b.sx + b.span - 1, y - 3, 1, 3); ctx.fillRect(mid, y, 1, 4);
    }
    const near = L.namesAt(G.s);
    if (near < 1 && flat > 0) for (const f of D.families) if (!f.aside) {
      // The family of the program that is lit keeps its name.
      const mine = Math.max(0, ...[...held].map(([i, on]) => (D.programs[i].family === f.id && !D.programs[i].aside ? on : 0)));
      const o = familyWords(G, f); ctx.globalAlpha = o.a * (1 - near) * flat * Math.max(0.35, mine, host.lit(f.key));
      o.rows.forEach((s, k) => text(s, o.x, o.y + q.name * (1 + k * 1.14), { size: q.name, weight: 600, face: 'serif', color: host.hover === f.key ? ink.accent : ink.ink }));
    }
    if (near > 0 && flat > 0) for (const { p, b, lit, c } of seen) {
      // Above each program its name and its length; under its cells, how many there are.
      const v = headOf(p, headAt()), step = v.size * 1.14, long = p.m > 1, count = p.stack.length;
      let y = L.lineY(G, p, b, 1) - 7 - (long ? 24 : 0);
      ctx.globalAlpha = near * flat * lit;
      if (!long) { text(`${nf.format(p.n)} lines`, b.sx, y, { size: v.size, color: ink.muted }); y -= step; }
      v.rows.forEach((s, k) => text(s, b.sx, y - (v.rows.length - 1 - k) * step, { size: v.size, weight: 500, color: host.hover === p.key ? ink.accent : ink.ink }));
      const end = Math.max(G.ground + G.band, ...c.map((q) => q.y + q.h));
      if (!count) continue;
      const word = `contract${count === 1 ? '' : 's'}`, x = b.x + b.w / 2 - G.s * G.share / 2; ctx.font = font(v.size);
      (widthOf(`${count} ${word}`) < G.s - 3 ? [`${count} ${word}`] : [`${count}`, word]).forEach((s, k) => text(s, x, end + v.size * 1.25 + k * step, { size: v.size, color: ink.muted }));
    }
    ctx.globalAlpha = 1;
  }

  /** Rings are few and small: while they are what is lit, they stand out more. */
  const proud = (a) => 1 + 0.6 * a * (1 - (host.rest ?? 1));
  function marks({ p, b, m, away }) {
    const upTo = p.n * written(p), bare = host.layer('limit');
    const wide = smooth(b.sw, 70, 200);
    for (const r of [...p.items].sort((a, z) => (a.kind === 'dafny') - (z.kind === 'dafny'))) {
      const y = m.at.get(r), x = b.sx + L.columnOf(p, r.line) * b.colw;
      if (y < -20 || y > H + 20 || r.line > upTo) continue;
      const a = away * Math.max(litOf(p, r), bare);
      if (r.kind === 'dafny') { ctx.globalAlpha = 1; cloth.knot(r.key, lerp(x + b.sw / 2, x + b.sw + 2, wide), y, lerp(clamp(b.sw * lerp(0.42, 0.16, G.f), 3.4, 9) * proud(a), 10, wide), { alpha: a }); continue; }
      ctx.fillStyle = ink.kind[r.kind];
      if (wide > 0 && b.sy > 5) { ctx.globalAlpha = a * wide * 0.2; ctx.fillRect(x, y - m.high / 2, b.sw, m.high); }
      ctx.globalAlpha = a * (1 - wide * smooth(b.sy, 3, 8)); ctx.fillRect(x, y - m.high / 2, b.sw, m.high);
      ctx.globalAlpha = a * wide; ctx.fillRect(x + b.sw - 4, y - m.high / 2, 8, m.high);
    }
    ctx.globalAlpha = 1;
  }

  /** Then each lit line lets its cell down into the cloth. */
  const dropped = (p, r) => { const k = host.opening ?? 1, a = 0.42 + 0.16 * (G.x[p.i] / G.total) + 0.008 * r.slot; return k >= 1 ? 1 : smooth(k, a, a + 0.26); };
  /** The cloth: one cell for each contract, and the component's name below. */
  function strands({ p, b, c, away, lit, m }) {
    const snap = host.size.dpr || 1, put = (v) => Math.round(v * snap) / snap, still = !host.moving;
    for (const q of c) {
      const { r } = q; let { x, y, w, h: tall } = pictureBox(q);
      const drop = dropped(p, r);
      if (drop <= 0) continue;
      if (drop < 1) { y = lerp(m.at.get(r) - m.high / 2, y, drop); tall = lerp(m.high, tall, drop); x = lerp(b.sx + L.columnOf(p, r.line) * b.colw, x, drop); }
      if (x > W || x + w < 0 || y > H || y + tall < 0) continue;
      // A computation of a program is drawn at its line and in the cloth: where the 16 are counted, only at its line.
      const a = away * litOf(p, r) * (r.kind === 'dafny' ? 1 - 0.86 * host.layer('rings') : calm(0.8));
      ctx.globalAlpha = 1;
      if (r.kind === 'dafny') { cloth.knot(r.key, x + w / 2, y + tall / 2, clamp(Math.min(w, tall) * 0.5, 3.5, 34) * lerp(proud(a), 1, G.f), { alpha: a }); continue; }
      if (still) { const x1 = put(x + w), y1 = put(y + tall); x = put(x); y = put(y); w = x1 - x; tall = y1 - y; }
      if (!cloth.cell(r.name, x, y, w, tall, { alpha: a, detail: smooth(Math.min(w, tall), 34, 60) })) { ctx.globalAlpha = a; ctx.fillStyle = cloth.flat?.(r.name) || ink.kind[r.kind]; ctx.fillRect(x, y, w, tall); ctx.globalAlpha = 1; }
    }
    const hang = (1 - smooth(G.f, 0.05, 0.4)) * away;
    if (L.home.hang && hang > 0) {
      const end = G.ground + G.band + (p.stack.length + p.dafny * 1.35) * L.home.r0 + 7;
      ctx.save(); ctx.globalAlpha = hang * lit * smooth(host.opening ?? 1, 0.75, 1); ctx.translate(b.x + b.w / 2, end); ctx.rotate(-Math.PI / 2);
      const size = L.home.hang; ctx.font = font(size, 500);
      const one = widthOf(p.title) < H - L.home.foot - end, z = one ? size : Math.min(size, G.s * 0.52), color = host.hover === p.key ? ink.accent : ink.soft;
      if (one) text(p.title, 0, size * 0.35, { size, weight: 500, align: 'right', color });
      else p.halves.forEach((v, k) => text(v, 0, z * (k ? 0.86 : -0.12), { size: z, weight: 500, align: 'right', color }));
      ctx.restore();
    }
  }

  /** From each line to its contract, once the two stand side by side. */
  function tie({ p, b, c, m }) {
    const a = smooth(G.t, 0.55, 0.95); if (a <= 0 || p.i !== G.cam.p) return;
    for (const q of c) {
      const pic = pictureBox(q), y = m.at.get(q.r), x1 = q.x - 6, y1 = q.y + lerp(pic.h / 2, 13, G.read), t = tiePath(b.sx + b.sw + 4, y, x1, y1);
      if (Math.min(y, y1) > H || Math.max(y, y1) < 0) continue;
      ctx.globalAlpha = a * 0.8 * host.lit(q.r.key); ctx.strokeStyle = ink.kind[q.r.kind]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(...t.a); ctx.bezierCurveTo(...t.b, ...t.c, ...t.d); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * In the empty sky over shorter programs: what one program is; and over one
   * lit line, the question that line asks. After the opening the question
   * visits three more lines in other families and comes back.
   */
  const ASKED = ['replace_best_bid', 'closeout_positive_report_pass', 'body_annex_knowledge_routing_reports_routed', 'count_denominator_rejection_reports'];
  const call = { at: 0, from: 0, k: 1, spots: null, id: '', key: null, box: null, done: reduced(), begun: false, run: null, wait: 0 };
  function notes() {
    call.box = null; if ((host.opening ?? 1) < 1) call.begun = true;
    const q = L.home, open = (1 - smooth(G.s, q.s0 * 1.05, q.s0 * 1.6)) * smooth(host.opening ?? 1, 0.85, 1), a = open * smooth(host.rest ?? 1, 0.3, 1); if (open <= 0) return;
    const size = lerp(12, 15, q.big), lead = size * 1.26, over = (x0, x1) => Math.min(G.ground, ...seen.filter((v) => !v.p.aside && v.b.x < x1 && v.b.x + v.b.w > x0).map((v) => L.lineY(G, v.p, v.b, 1)));
    let free = 0; // where the note on the left ends
    const v = seen.find((o) => o.p === D.families[0].list.at(-1));
    if (v) {
      ctx.font = font(size, 400);
      const x = v.b.sx + v.b.sw / 2, left = G.off + G.fx.get(v.p.family).x, next = D.families[1] ? G.off + G.fx.get(D.families[1].id).x : W, rows = wrap('as tall as its code is long', next - left - 10), y = over(left, next - 6) - 16 - rows.length * lead;
      ctx.globalAlpha = a; text('One program', left, y, { size, weight: 600 }); rows.forEach((s, i) => text(s, left, y + (i + 1) * lead, { size, color: ink.soft }));
      ctx.fillStyle = ink.muted; ctx.fillRect(Math.round(x), y + rows.length * lead + 5, 1, Math.max(0, L.lineY(G, v.p, v.b, 1) - y - rows.length * lead - 8)); free = next - 6;
    }
    const id = `${W}|${H}|${G.off}|${G.ground}|${G.s}|${questions.size}`;
    if (call.id !== id) { call.id = id; call.spots = questions.size ? ASKED.map((name) => spotFor(name, over, free)).filter(Boolean) : null; if (!call.spots?.[call.at] || !call.spots[call.from]) { call.at = call.from = 0; call.k = 1; } }
    const now = call.spots?.[call.at]; if (!now) { ctx.globalAlpha = 1; return; }
    if (!call.done && call.begun && !call.run && !call.wait && host.opening >= 1) call.wait = setTimeout(() => visit(1), 900);
    asks(now, call.k < 1 ? call.spots[call.from] : null, call.k, host.hover === now.r.key ? open : a);
    ctx.globalAlpha = 1;
  }
  /** How high the drawing stands between x0 and x1, with the numbers over long programs. */
  const skyline = (x0, x1, numbered = true) => Math.min(G.ground, ...seen.filter((v) => !v.p.aside && v.b.x < x1 && v.b.x + v.b.w > x0).map((v) => L.lineY(G, v.p, v.b, 1)),
    ...seen.filter((v) => numbered && v.p.m > 1 && Math.abs(v.b.sx + v.b.span / 2 - (x0 + x1) / 2) < (x1 - x0) / 2 + 72).map((v) => L.lineY(G, v.p, v.b, 1) - 26));
  /** The widest and largest setting of a few words that has room in the sky, clear of `taken`; as near to `at` as it can be. */
  function skyFor(says, { most, taken = [], at = null, mark = 0, over = 0, least = 0, numbered = true, floor = 0 }) {
    const q = L.home;
    for (let size = most; size >= Math.max(floor, most * 0.7); size -= 1) {
      let best = null;
      for (let wide = size * 7; wide <= size * 18; wide += size) {
        ctx.font = font(size, 600, 'serif');
        const rows = wrap(says, wide), w = Math.max(least, ...rows.map(widthOf)) + mark, high = rows.length * size * 1.24;
        if (w > wide + mark) continue;
        for (let x = Math.round(G.off); x <= W - q.right - w; x += 6) {
          const top = q.top + 6 + over, foot = top + high;
          if (skyline(x - 10, x + w + 10, numbered) < foot + 10 || taken.some((o) => x < o.x + o.w + 24 && o.x < x + w + 24)) continue;
          const cost = rows.length * size * 2 + (at === null ? x * 0.2 : Math.abs(x + w / 2 - at));
          if (!best || cost < best.cost) best = { cost, x, top, foot, w, high, size, rows };
        }
      }
      if (best) return best;
    }
    return null;
  }
  const widthIn = (s, size) => { ctx.font = font(size, 650); return widthOf(s); };
  /** On their own ground, so that no line of the scale runs through them. */
  const wording = (o, x, alpha) => { ctx.globalAlpha = alpha; ctx.fillStyle = ink.page; ctx.fillRect(x - 2, o.top, o.w - (x - o.x) + 8, o.high + 3); o.rows.forEach((s, i) => text(s, x, o.top + o.size * (0.98 + i * 1.24), { size: o.size, weight: 600, face: 'serif' })); };
  /** What is proved and what is not, counted: the lines that use a proved function, and the others, whose programs stand as outlines. */
  function counts(alpha) {
    const { lines: every, lit } = D.facts, most = lerp(19, 27, L.home.big), mark = most * 1.1;
    const used = skyFor(`${nf.format(lit)} lines use a proved function`, { most, mark }); if (!used) return;
    const others = skyFor(`The other ${nf.format(every - lit)} lines don\u2019t`, { most: used.size, mark, taken: [used], at: used.x + used.w * 1.6 });
    for (const [o, full] of [[used, true], [others, false]]) if (o) {
      wording(o, o.x + mark, alpha);
      const w = mark * 0.56, h = o.size * 1.3, y = o.top + o.size * 0.18;
      if (full) ['decisions', 'predicates', 'outcomes', 'values'].forEach((k, i) => { ctx.fillStyle = ink.kind[k]; ctx.fillRect(o.x, Math.round(y + (h * (i + 0.5)) / 4 - 1.5), w, 3); });
      else { ctx.strokeStyle = ink.muted; ctx.lineWidth = 1; ctx.strokeRect(Math.round(o.x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h)); }
    }
    ctx.globalAlpha = 1;
  }
  /** One of the larger computations, the first that a program runs, named by the question it answers, from its ring at the line that runs it. */
  function computed(alpha) {
    const named = model.kernels.find((k) => k.componentId);
    const list = seen.flatMap((v) => v.p.items.filter((r) => r.kind === 'dafny' && !v.p.aside).map((r) => ({ r, v })));
    const { r, v } = list.find((o) => o.r.key === `kernel:${named?.id}`) || {}; if (!r || !named.question) return;
    const lead = lerp(13, 15.5, L.home.big), told = 'One of them answers:';
    const x = v.b.sx + L.columnOf(v.p, r.line) * v.b.colw + v.b.sw / 2, y = v.m.at.get(r), o = skyFor(named.question, { most: lerp(15, 18.5, L.home.big), at: x, over: lead * 1.4, least: widthIn(told, lead), numbered: false, floor: 12.5 }); if (!o) return;
    wording(o, o.x, alpha); ctx.fillStyle = ink.page; ctx.fillRect(o.x - 2, o.top - lead * 1.4, o.w + 8, lead * 1.4); text(told, o.x, o.top - lead * 0.4, { size: lead, weight: 650, color: ink.word.dafny });
    ctx.fillStyle = ink.kind.dafny; ctx.strokeStyle = ink.kind.dafny; ctx.lineWidth = 1.5;
    // A rule under the words, on to the ring's own column and down to it.
    const foot = Math.round(o.foot) + 5.5;
    ctx.beginPath(); ctx.moveTo(Math.min(o.x, x), foot); ctx.lineTo(Math.max(o.x + o.w, x), foot); ctx.moveTo(x, foot); ctx.lineTo(x, y - 9); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /** Where the question of one lit line stands: above its program, as low as the programs under it allow, in few lines. */
  function spotFor(name, over, free) {
    const r = D.items.get(`contract:${name}`), says = questions.get(name), v = r && seen.find((o) => o.p.i === r.p); if (!v || !says) return null;
    const q = L.home, x = v.b.sx + L.columnOf(v.p, r.line) * v.b.colw + v.b.sw + 1, y = v.m.at.get(r), cell = v.c.find((o) => o.r === r), right = W - q.right;
    let best = null;
    for (const k of [1, 0.9]) {
      const size = lerp(14.5, 18, q.big) * k, step = size * 1.24, small = lerp(13, 15.5, q.big), lead = small * 1.26;
      for (let wide = size * 6.5; wide <= size * 17; wide += size * 0.5) {
        ctx.font = font(size, 500, 'serif'); const rows = wrap(says, wide), said = rows.map(widthOf), w1 = Math.max(...said); if (w1 > wide) continue;
        ctx.font = font(small, 600); const mark = small * 0.95, head = wrap('This lit line calls a proved function', wide - mark), heads = head.map(widthOf), w = Math.max(w1, mark + Math.max(...heads)), high = head.length * lead + 4 + rows.length * step;
        for (let left = Math.max(free, x - w); left <= Math.min(x - 4, right - w); left += 4) {
          const foot = Math.min(over(left - 10, left + w + 10) - 14, y - 24), top = foot - high;
          // The number of lines above a long program is in the way too.
          const long = seen.some((o) => o.p.m > 1 && Math.abs(o.b.sx + o.b.span / 2 - left - w / 2) < w / 2 + 76 && top < L.lineY(G, o.p, o.b, 1) + 4);
          if (long || top < q.top + 4) continue;
          const cost = y - foot + rows.length * step * 0.8 + head.length * lead + (1 - k) * 600;
          if (!best || cost < best.cost) best = { cost, r, x, y, high: v.m.high, sx: x - v.b.sw - 1, sw: v.b.sw, cell, cells: Math.min(...v.c.map((o) => o.y)), left, w, top, foot, size, step, small, lead, mark, head, rows, heads, said };
        }
      }
      if (best) break;
    }
    return best;
  }
  /** The question, and one line in the colour of its kind down to the lit line that asks it. */
  function asks(v, was, k, alpha) {
    const go = was ? EASE.move(k) : 1, m = (n) => (was ? lerp(was[n], v[n], go) : v[n]), color = ink.kind[v.r.kind], x = Math.round(m('x'));
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.fillRect(x, m('foot') + 5, 1.5, Math.max(0, m('y') - m('foot') - 5));
    if (go >= 1) {
      ctx.strokeStyle = ink.ink; ctx.lineWidth = 1.5;
      ctx.strokeRect(v.sx - 1.5, v.y - v.high / 2 - 1.5, v.sw + 3, v.high + 3);
    }
    const say = (o, seenBy) => {
      if (seenBy <= 0) return;
      // The lines of the scale stop at the words.
      ctx.globalAlpha = alpha * seenBy; ctx.fillStyle = ink.page; ctx.fillRect(o.left - 6, o.top, o.w + 12, o.foot - o.top + 3);
      ctx.fillStyle = ink.kind[o.r.kind]; ctx.fillRect(o.left, o.top + o.small * 0.33, o.small * 0.66, o.small * 0.66);
      o.head.forEach((s, i) => text(s, o.left + o.mark, o.top + o.small + i * o.lead, { size: o.small, weight: 650, color: ink.ink }));
      const y = o.top + o.head.length * o.lead + 4;
      o.rows.forEach((s, i) => text(s, o.left, y + o.size * 0.95 + i * o.step, { size: o.size, weight: 500, face: 'serif', color: host.hover === o.r.key ? ink.accent : ink.soft }));
    };
    if (was) say(was, 1 - k * 3); say(v, was ? k * 2.5 - 1.5 : 1);
    if (!was) { call.key = v.r.key; call.box = [...v.heads.map((w, i) => ({ x: v.left + (i ? v.mark : 0), y: v.top + i * v.lead, w: i ? w : w + v.mark, h: v.lead })), ...v.said.map((w, i) => ({ x: v.left, y: v.top + v.head.length * v.lead + 4 + i * v.step, w, h: v.step }))]; }
  }
  /** On to the next line; from the last one back to the first, where it stays. */
  function visit(n) {
    call.wait = 0; if (destroyed || call.done) return;
    const to = n % (call.spots?.length || 1); if (to === call.at) { call.done = true; return; }
    call.from = call.at; call.at = to; call.k = 0;
    call.run = tween((k) => { call.k = k; host.request(); }, { ms: 320, ease: EASE.linear, done: () => { call.run = null; if (to) call.wait = setTimeout(() => visit(n + 1), 1020); else call.done = true; } });
  }
  /** Any hand on the page ends the visits at once. */
  function settle() {
    for (const e of HANDS) window.removeEventListener(e, settle, true);
    const away = call.at !== 0 || call.k < 1; call.done = true; clearTimeout(call.wait); call.run?.cancel(); call.run = null; call.at = 0; call.k = 1;
    if (away) host.request();
  }
  const HANDS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
  if (!call.done) for (const e of HANDS) window.addEventListener(e, settle, { capture: true, passive: true });

  /** The connections a component's own record declares, from the chosen one only. */
  function wires() {
    const k = host.layer?.('connections') || 0, from = k > 0 && seen.find((v) => v.p.key === host.chosen); if (!from) return;
    const x0 = from.b.x + from.b.w / 2, y = G.ground + 1;
    ctx.strokeStyle = ink.ink; ctx.lineWidth = 1.5;
    for (const id of host.wired(from.p.id)) {
      const to = seen.find((v) => v.p.id === id); if (!to) continue;
      const x1 = to.b.x + to.b.w / 2, deep = Math.min(L.home.plait + 8, 12 + Math.abs(x1 - x0) * 0.12);
      ctx.globalAlpha = k * 0.9; ctx.beginPath(); ctx.moveTo(x0, y); ctx.bezierCurveTo(x0, y + deep * 1.33, x1, y + deep * 1.33, x1, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Round a program: its code and its contracts each in a frame while the braid and the names stand between them, and one frame closer in. It starts at the code, so it never cuts the name of the program beside it. */
  function frame(v, { p, b, c }) {
    for (const [y0, y1] of L.frames(G, p, b, Math.min(...c.map((o) => pictureBox(o).y)), v)) ctx.strokeRect(v.x - 1, y0, v.w + 2, y1 - y0);
  }
  /** Round what is under the pointer or chosen, and from a cell up to its line. */
  function outline() {
    for (const key of new Set([host.chosen, host.hover])) {
      if (!key) continue;
      const own = G.t < 0.4 && seen.find((v) => v.p.key === key);
      if (own) { const v = boxOf(G.cam, key); ctx.strokeStyle = ink.ink; ctx.lineWidth = 1.5; if (key === host.chosen) frame(v, own); continue; }
      const r = D.items.get(key), q = r && seen.find((v) => v.p.i === r.p);
      if (!q || G.t > 0.4) continue;
      const cell = pictureBox(q.c.find((v) => v.r === r)), y = q.m.at.get(r), x = q.b.sx + L.columnOf(q.p, r.line) * q.b.colw;
      ctx.strokeStyle = ink.ink; ctx.lineWidth = 1.5; ctx.globalAlpha = 1;
      if (r.kind !== 'dafny') ctx.strokeRect(x - 1.5, y - q.m.high / 2 - 1.5, q.b.sw + 3, q.m.high + 3);
      ctx.strokeRect(cell.x - 1.5, cell.y - 1.5, cell.w + 3, cell.h + 3);
    }
  }

  /* ---- What is where ------------------------------------------------------------------ */
  // Only what is drawn answers the pointer: a line of code, a contract's picture, a ring or a name.
  // The empty ground above, below and beside them answers nothing.
  let named = []; // where the names of the functions stand, beside one program
  const within = (o, x, y, more = 0) => x >= o.x - more && x <= o.x + o.w + more && y >= o.y - more && y <= o.y + o.h + more;
  /** A family's name: under the shared code from afar, and over its first program once the threads come down there. */
  function familyWords(g, f) {
    ctx.font = font(L.home.name, 600, 'serif');
    const o = g.fx.get(f.id), x = g.off + o.x, low = g.f < 0.25, one = !low && widthOf(f.name) < o.w, rows = one ? [f.name] : f.lines, wide = rows.map(widthOf), h = L.home.name * (0.3 + rows.length * 1.14);
    if (low) return { x, rows, wide, y: g.ground + lerp(L.home.plait + 10, 2, g.f), a: 1 - smooth(g.f, 0.18, 0.25) };
    const p = f.list[0], b = L.boxes(g, p);
    return { x: b.sx, rows, wide, y: L.lineY(g, p, b, 1) - (p.m > 1 ? 30 : 6) - h, a: smooth(g.f, 0.25, 0.32) };
  }
  /** A program's own name: over it near its family, or hanging under its contracts on a tall window. */
  function ownName(g, p, b, cs) {
    if (g.s > 52 && !p.aside) { const y = L.lineY(g, p, b, 1), h = L.head(p, g.s) + (p.m > 1 ? 24 : 0); return { x: b.x, y: y - h, w: b.w, h }; }
    if (!L.home.hang || g.f >= 0.2) return null;
    const y = Math.max(g.ground + g.band, ...cs.map((c) => c.y + c.h)) + 7, room = H - L.home.foot - y;
    ctx.font = font(L.home.hang, 500); const long = widthOf(p.title);
    return { x: b.x + (b.w - g.s) / 2, y, w: g.s, h: long < room ? long : Math.min(room, Math.max(...p.halves.map(widthOf))) };
  }
  function pick(cam, x, y, slop = 4) {
    if (!L || cam.o > 0.5) return null;
    const g = L.geometry(cam), q = L.home, o = g.f < 0.05 ? call.box : null, near = slop > 6 ? slop : 1; // a finger is wider than a pointer
    if (o?.some((v) => within(v, x, y, near))) return { key: call.key, part: 'callout' };
    if (g.f < 0.2) {
      const v = { x: g.off, y: g.ground + 5, w: g.total, h: q.plait };
      if (y > v.y - 2 && y < v.y + v.h + 2) { const k = cloth.plaitParts(v).find((o) => x >= o.x - 1 && x <= o.x + o.w + 1 && y >= o.y - near && y <= o.y + o.h + near); return k ? { key: k.key, part: 'ground' } : null; }
    }
    const p = L.programAt(g, x), f = g.s < 52 && D.families.find((v) => { const o = !v.aside && familyWords(g, v); return o && o.a > 0.5 && o.wide.some((w, k) => within({ x: o.x, y: o.y + L.home.name * (0.15 + k * 1.14), w, h: L.home.name * 1.14 }, x, y, Math.max(2, near))); });
    if (f) return { key: f.key, part: 'name' };
    if (!p) return null;
    // The line under the question that stands over the map needs no second label with it.
    const told = (r, part) => (o && r.key === call.key ? 'callout' : part);
    const b = L.boxes(g, p), cs = L.cells(g, p, b);
    for (const c of cs) if (x >= c.x - 2 && x <= c.x + c.w + 2 && y >= c.y - 1 && y <= c.y + c.h + 1) return { key: c.r.key, part: told(c.r, 'cell'), line: c.r.line, file: c.r.file };
    const m = L.marks(g, p, b), far = g.t <= 0.5; let best = null, least = Math.max(slop, m.high);
    const col = clamp(Math.floor((x - b.sx) / (b.colw || 1e9)), 0, p.m - 1), first = far ? col * MAXN + 1 : 1, last = far ? Math.min(p.n, first + MAXN - 1) : p.n;
    const top = L.lineY(g, p, b, first), foot = top + (last - first + 1) * b.sy;
    if (y >= top - Math.max(near, 3) && y <= foot + Math.max(near, 3)) for (const r of p.items) { const mx = b.sx + L.columnOf(p, r.line) * b.colw, d = Math.abs(m.at.get(r) - y); if (x >= mx - 3 && x <= mx + b.sw + (far ? 3 : 12) && d <= least) { least = d; best = r; } }
    if (best) return { key: best.key, part: told(best, 'mark'), line: best.line, file: best.file };
    if (far) { const v = ownName(g, p, b, cs); if (v && within(v, x, y)) return { key: p.key, part: 'name' }; }
    // A press on a function's name goes to its first line.
    const from = far || p.i !== cam.p ? null : named.find((v) => within({ ...v, w: b.sx - v.x }, x, y))?.line;
    if (!from && (x < b.sx - 2 || x > b.sx + (far ? b.span : b.sw) + 2)) return null;
    const line = Math.floor((y - top) / b.sy) + first; if (!from && (line < first || line > last)) return null;
    const to = from || line;
    return { key: p.key, part: 'source', line: to, file: p.files.findLast((v) => to > v.from).id };
  }
  function boxOf(cam, key) {
    if (!L) return null;
    const g = L.geometry(cam), r = D.items.get(key), p = r ? D.programs[r.p] : D.byKey.get(key);
    if (r && cam.o > 0.5 && cam.c === r.name) return roomFor(cam);
    if (p?.aside && g.t < 0.5) { const o = cloth.plaitParts({ x: g.off, y: g.ground + 5, w: g.total, h: L.home.plait }).find((v) => v.key === key); return o ? { x: o.x, y: o.y, w: o.w, h: o.h } : null; }
    if (r) { const b = L.boxes(g, p), c = L.cells(g, p, b).find((v) => v.r === r); return { x: c.x, y: c.y, w: c.w, h: c.h }; }
    if (p) {
      const b = L.boxes(g, p), y = L.lineY(g, p, b, 1); if (g.t > 0.5) return { x: b.x, y, w: b.w, h: g.ground - y };
      let end = Math.max(g.ground, ...L.cells(g, p, b).map((c) => c.y + c.h));
      if (L.home.hang && g.f < 0.2) { ctx.font = font(L.home.hang, 500); const long = widthOf(p.title), room = H - L.home.foot - end - 7; end += 7 + (long < room ? long : Math.max(...p.halves.map(widthOf))); }
      const up = g.f > 0.5 && !p.aside ? L.head(p, g.s) + (p.m > 1 ? 24 : 0) : 0; if (up) end += 20;
      return { x: b.x, y: y - up, w: b.w, h: end - y + up };
    }
    const f = D.families.find((v) => v.key === key);
    if (f && !f.aside) { const o = g.fx.get(f.id); return { x: g.off + o.x, y: g.sky, w: o.w, h: H - L.home.foot - g.sky }; }
    return null;
  }

  function cameraFor(key, { level, line, insets } = {}) {
    if (!L) return null;
    const one = Array.isArray(key) ? key[0] : key;
    if (one === 'all') return L.homeCam(insets);
    const f = D.families.find((v) => v.key === one || v.id === one); if (f && !f.aside) return L.familyCam(f.id, insets);
    const r = D.items.get(one);
    if (r) return r.kind === 'dafny' || level === 'program' ? (level === 'lines' ? L.lineCam(r.p, r.line, insets) : L.programCam(r.p, insets)) : level === 'lines' ? L.lineCam(r.p, r.line, insets) : L.contractCam(r, insets);
    const p = D.byKey.get(one); if (!p) return L.homeCam(insets);
    if (level === 'family' && !p.aside) return L.familyCam(p.family, insets);
    return level === 'lines' || line ? L.lineCam(p.i, line || p.items[0]?.line || 1, insets) : L.programCam(p.i, insets);
  }
  function placeOf(cam) {
    if (!L) return { level: 'whole', family: null, comp: null, contract: null, line: null };
    const v = L.place(cam), p = v.p;
    return { level: v.level, family: p && !p.aside ? p.family : null, comp: p?.comp && v.level !== 'family' ? p.id : null, contract: v.level === 'contract' ? cam.c : null, line: v.line, owner: p?.aside && v.level !== 'family' && v.level !== 'whole' ? p.key : null };
  }
  /** The neighbour of a thing. `wide`: at a family the step goes from family to family, not between its programs. */
  function next(cam, key, dx, dy, { wide = false } = {}) {
    if (!L) return null;
    const v = L.place(cam), r = D.items.get(key), mine = r ? D.programs[r.p] : D.byKey.get(key), p = mine || v.p || D.programs[0];
    // Nothing chosen yet: the first program there is, of everything or of the family in view.
    if (!wide && !mine && (v.level === 'whole' || v.level === 'family')) { const there = D.programs.filter((o) => !o.aside && (v.level === 'whole' || o.family === (v.p || p).family)); return there.at(dx < 0 || dy < 0 ? -1 : 0).key; }
    if (wide && v.level === 'family' && dx) { const fs = D.families.filter((f) => !f.aside), k = fs.findIndex((f) => f.id === p.family); return fs[clamp(k + dx, 0, fs.length - 1)].key; }
    // Beside the text a step down is to the next contract below the line in view.
    if (dy && v.level === 'lines' && !(r && Math.abs(r.line - v.line) < 2)) return (dy > 0 ? p.items.find((o) => o.line > v.line) : p.items.findLast((o) => o.line < v.line))?.key || null;
    if (dy) { const list = v.level === 'whole' ? [...p.stack, ...p.computed] : p.items, k = r ? list.indexOf(r) : dy > 0 ? -1 : list.length; return list[clamp(k + dy, 0, list.length - 1)]?.key || null; }
    const all = D.programs.filter((o) => o.aside === p.aside && (v.level !== 'family' || o.family === p.family)), k = all.indexOf(p);
    return all[clamp(k + dx, 0, all.length - 1)].key;
  }

  const ready = loadPrograms(model, { signal: host.signal, early: host.programs }).then((data) => {
    if (destroyed) return;
    D = data; L = createLayout(D); model.programs = D.facts;
    resize(); host.request();
  });
  ready.then(() => loadWords(host.rattle, { signal: host.signal })).then((m) => { if (destroyed) return; questions = m.questions; words.say(m); host.request(); }).catch(() => {});
  palette();
  resize();
  return {
    ready, resize, palette, draw, pick, boxOf, cameraFor, placeOf, next,
    home: (o) => (L ? L.homeCam(o?.insets) : { p: 0, fx: 0, s: 1, vz: 1, L: 1, X: 0, Y: 0, l: 0, r: 0, o: 0, c: null }),
    isHome: (cam) => !L || cam.s < L.home.s0 + 0.01,
    /** The view as a place on the lift's rail, for the program it is of or, from afar, the one asked for. */
    lift(cam, key) {
      if (!L) return null;
      const v = L.place(cam), r = D.items.get(key), asked = r ? D.programs[r.p] : D.byKey.get(key), g = L.geometry(cam), mid = W / 2;
      const near = () => D.programs.filter((o) => !o.aside).reduce((a, o) => { const d = (q) => Math.abs(g.off + g.x[q.i] + g.w[q.i] / 2 - mid); return d(o) < d(a) ? o : a; });
      const inside = ['program', 'lines', 'contract'].includes(v.level), p = inside ? v.p : asked && (v.level === 'whole' || asked.family === v.p?.family) ? asked : v.level === 'family' && v.p && !v.p.aside ? v.p : near();
      return { v: L.railAt(cam), stops: L.stops, level: v.level, key: p.key, family: p.aside ? null : `family:${p.family}`, lines: p.n, line: clamp(Math.round(v.line || 1), 1, p.n), marks: p.items.map((o) => ({ at: (o.line - 1) / Math.max(1, p.n - 1), kind: o.kind })) };
    },
    liftCam(v, key, insets) { const r = D?.items.get(key), p = r ? D.programs[r.p] : D?.byKey.get(key); return p ? L.railCam(v, p.i, insets) : null; },
    between: (a, b) => (L ? L.between(a, b) : { ms: 1, at: () => ({ ...b }) }),
    zoomed: (cam, k, x, y) => (L ? L.zoomed(cam, k, x, y) : cam),
    panned: (cam, dx, dy) => (L ? L.panned(cam, dx, dy) : cam),
    scrolled: (cam, dx, dy) => (!L ? null : L.reading(cam) || L.long(cam) ? L.scrolled(cam, -dy) : Math.abs(dx) > Math.abs(dy) * 1.2 ? L.panned(cam, -dx, 0) : null),
    input: (event, cam, phase, spot) => (L && focus && cam.o > 0.5 ? focus.input(event, roomFor(cam), phase, spot) : false),
    give: (name, inputs) => { if (focus) focus.give?.(name, inputs); else { gift = [name, inputs]; bringFocus(); } },
    rested: (cam, how) => (L ? L.rested(cam, how) : null),
    destroy() { destroyed = true; settle(); words.destroy(); focus?.destroy?.(); cloth.destroy?.(); },
  };
}
