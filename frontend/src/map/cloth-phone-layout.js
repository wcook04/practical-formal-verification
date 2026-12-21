// Where everything stands on a phone. The one drawing of the wide map is cut
// into its groups, one under another, and scrolls. Pure sums: no canvas, no
// document and no clock.
//
// A camera is { v, f, p, line, c, y, x, k, kx, ky }:
//   v       whole, family, program, lines or contract
//   f, p    the group and the program; c the contract, line the line asked for
//   y, x    how far it is scrolled
//   k       a pinch in progress, about kx, ky
// or { a, b, t }: on the way from one camera to another.
//
// A program's strip is a place { x, y, w, len, turn, fold, colw }: the corner
// where its first line begins, how wide the text is and how long the file,
// turned from standing (0) to lying (-1/4 turn), and how far a long file is
// folded into columns.

import { MAXN, clamp, lerp } from './programs-layout.js';

export const EDGE = 16;                  // the margin of the page round it
const LEFT = 58, SKY = 172, PITCH = 9.5, RING = 15;
export const LINE = 19, GUTTER = 46, CHAR = 7.55, FOOT = 96;
const TOWER = 62, CARDS = EDGE + TOWER + 40, PICTURE = 54;

export function createPhoneLayout({ programs, families, groups = [] }) {
  let W = 390, H = 600, top = 0, bottom = 0, wrap = (s) => [s];
  let whole = null; const family = new Map(), program = new Map();
  const front = families.filter((f) => !f.aside);

  function resize(o) {
    ({ w: W, h: H } = o); top = o.insets?.top || 0; bottom = o.insets?.bottom || 0; wrap = o.wrap ?? wrap;
    whole = makeWhole(); family.clear(); program.clear();
  }

  /* ---- Everything: one skyline for each group, then the plait ------------------- */
  function makeWhole() {
    const at = new Map(), sections = [], wide = W - LEFT - EDGE;
    let y = 10;
    for (const f of front) {
      const s = { f, y, rows: [] }, slots = f.list.reduce((n, p) => n + p.m, 0);
      // Room above the strips for the length of a file that folds into columns.
      y += f.list.some((p) => p.m > 1) ? 80 : 62;
      // Two rows where one would make the strips too thin to tell apart or to press.
      const rows = [[]], most = wide / slots < 20 ? Math.ceil(slots / 2) : slots;
      for (const p of f.list) { if (rows.at(-1).reduce((n, o) => n + o.m, 0) + p.m > most && rows.at(-1).length) rows.push([]); rows.at(-1).push(p); }
      const slot = Math.min(44, wide / Math.max(...rows.map((r) => r.reduce((n, p) => n + p.m, 0))));
      for (const list of rows) {
        const tall = Math.max(...list.map((p) => Math.min(MAXN, p.n))) * (SKY / MAXN), ground = y + tall;
        const deep = Math.max(...list.map((p) => p.stack.length * PITCH + p.dafny * RING));
        // Few strips leave room beside them for their names, each level with its strip's top.
        const x1 = LEFT + slot * list.reduce((n, p) => n + p.m, 0) + 14, names = [];
        if (list.length < 6 && W - EDGE - x1 > 110) {
          let end = y - 8;
          for (const p of list) { const lines = wrap(p.title, W - EDGE - x1, 'said'), at = ground - Math.min(MAXN, p.n) * (SKY / MAXN), y0 = Math.max(end, at - 9); names.push({ p, lines, x: x1, y: y0, at }); end = y0 + lines.length * 18 + 6; }
        }
        s.rows.push({ list, y, ground, foot: ground + 6 + deep, names });
        let x = LEFT;
        for (const p of list) {
          const w = slot * 0.8, high = Math.min(MAXN, p.n) * (SKY / MAXN), span = slot * p.m, cx = x + (span - w) / 2 - slot * 0.1;
          const cells = new Map();
          p.stack.forEach((r, k) => cells.set(r, { x: cx + slot * 0.1, y: ground + 6 + k * PITCH, w, h: PITCH - 1.5 }));
          p.computed.forEach((r, k) => cells.set(r, { x: cx + slot * 0.1, y: ground + 6 + p.stack.length * PITCH + k * RING, w, h: RING - 1 }));
          at.set(p.i, { strip: { x: x + slot * 0.1, y: ground - high, w, len: p.n * (SKY / MAXN), turn: 0, fold: 1, colw: slot }, cells, box: { x, y, w: span, h: ground + 6 + deep - y } });
          x += span;
        }
        y = ground + 6 + deep + 26;
      }
      s.end = y - 26; y += 14;
      sections.push(s);
    }
    // The shared code: the plait cut into rows, each file's name above its loop.
    const plait = { y, bands: [] };
    y += 62;
    let row = [], n = 0;
    const close = () => { if (row.length) { plait.bands.push({ groups: row, x: EDGE - 4, y, w: W - 2 * EDGE + 8, h: 92 }); y += 104; } row = []; n = 0; };
    for (const g of groups) { const need = Math.max(g.min ?? 0, g.items.length * 22 + 34); if (n + need > W - 2 * EDGE) close(); row.push(g); n += need; }
    close();
    plait.end = y;
    return { at, sections, plait, tall: y + 20 };
  }

  /* ---- One group: every program named, its strip lying down, its contracts under it --- */
  function familyOf(id) {
    let v = family.get(id);
    if (v) return v;
    const f = families.find((o) => o.id === id), at = new Map(), rows = [], wide = W - 2 * EDGE;
    // A small group fills the window: its strips and its pictures are drawn taller.
    const usual = 50 + f.list.reduce((n, p) => n + wrap(p.title, wide, 'title').length * 21 + 148, 0);
    const spare = clamp((H - top - bottom - usual - 10) / f.list.length, 0, 130), thick = 24 + spare * 0.25, h = 42 + spare * 0.4;
    let y = 50;
    for (const p of f.list) {
      const name = wrap(p.title, wide, 'title'), y0 = y, strip = y + name.length * 21 + 24, n = p.items.length;
      const gap = n > 12 ? 2 : 4, w = Math.min(40 + spare * 0.4, (wide - gap * (n - 1)) / Math.max(1, n)), cy = strip + thick + 22 + spare * 0.1;
      const cells = new Map(), step = n > 1 ? (wide - w) / (n - 1) : 0;
      // In the order of their lines, so that no two ties cross.
      const want = p.items.map((r) => clamp(((r.line - 0.5) / p.n) * wide - w / 2, 0, wide - w));
      for (let k = 1; k < n; k += 1) want[k] = Math.max(want[k], want[k - 1] + w + gap);
      for (let k = n - 1, room = wide - w; k >= 0; k -= 1) { want[k] = Math.min(want[k], room); room = want[k] - w - gap; }
      p.items.forEach((r, k) => cells.set(r, { x: EDGE + (n * (w + gap) > wide ? k * step : want[k]), y: cy, w, h }));
      at.set(p.i, { strip: { x: EDGE, y: strip + thick, w: thick, len: wide, turn: -1, fold: 0, colw: 0 }, cells, box: { x: 0, y: y0 - 12, w: W, h: cy + h + 24 - y0 } });
      rows.push({ p, name, y: y0 });
      y = cy + h + 36 + spare * 0.25;
    }
    v = { at, rows, tall: y };
    family.set(id, v);
    return v;
  }

  /* ---- One program: the whole of its text beside a card for each contract ---------- */
  // `told` has each contract's question and claim. The question is the title and
  // the name comes after it; a contract without one has its name, then its claim.
  function programOf(p, told = null) {
    const id = `${p.i}|${told ? 1 : 0}`;
    let v = program.get(id);
    if (v) return v;
    const wide = W - CARDS - EDGE, cards = [], cells = new Map(), room = H - top - bottom;
    let y = 14;
    for (const r of p.items) {
      const { question, claim } = told?.get(r.name) ?? {}, room = wide - PICTURE - 12;
      const label = wrap(question || r.label, room, 'title'), named = question ? wrap(r.label, room, 'named') : [];
      const text = claim && !question ? wrap(claim, wide, 'said') : [], beside = label.length * 20 + named.length * 18 + 22;
      const high = Math.max(PICTURE, beside) + (text.length ? 8 + text.length * 19.5 : r.kind === 'dafny' || told ? 0 : 66);
      cards.push({ r, y, h: high, beside, label, named, text });
      y += high + 24;
    }
    // Few contracts: they spread out along the program.
    const spare = Math.max(0, room - 12 - y) / Math.max(1, cards.length);
    cards.forEach((c, k) => { c.y += spare * (k + (cards.length > 1 ? 0.4 : 0.3)); cells.set(c.r, { x: CARDS, y: c.y, w: PICTURE, h: PICTURE }); });
    v = { cards, tall: Math.max(room, y + 14), wide, at: new Map([[p.i, { strip: { x: EDGE, y: 14, w: TOWER, len: room - 30, turn: 0, fold: 0, colw: 0 }, cells, held: true, box: { x: 0, y: 0, w: W, h: H } }]]) };
    program.set(id, v);
    return v;
  }

  /* ---- The text itself --------------------------------------------------------------- */
  const HEAD = 34;
  const linesOf = (p) => ({ tall: HEAD + p.n * LINE + FOOT + 20, across: Math.max(0, GUTTER + 121 * CHAR - W), at: new Map([[p.i, { strip: { x: GUTTER, y: HEAD, w: 92 * CHAR, len: p.n * LINE, turn: 0, fold: 0, colw: 0 }, cells: new Map(), box: { x: 0, y: 0, w: W, h: H } }]]) });

  const view = (cam, claims) => (cam.v === 'whole' ? whole : cam.v === 'family' ? familyOf(cam.f) : cam.v === 'program' ? programOf(programs[cam.p], claims) : linesOf(programs[cam.p]));
  /** Held inside what there is to see; `tall` for a view that measures itself. */
  function kept(cam, { tall = null, claims = null } = {}) {
    const v = cam.v === 'contract' ? null : view(cam, claims), all = tall ?? v?.tall ?? H, room = H - top - bottom;
    return { ...cam, y: clamp(cam.y || 0, 0, Math.max(0, all - room)), x: cam.v === 'lines' ? clamp(cam.x || 0, 0, v.across) : 0 };
  }
  const lineAt = (cam, y) => clamp(Math.floor((y - top + cam.y - HEAD) / LINE) + 1, 1, programs[cam.p].n);
  const lineCam = (p, line) => kept({ v: 'lines', f: programs[p].family, p, line, y: HEAD + (line - 1) * LINE - (H - top - bottom) * 0.32, x: 0 });

  /** Where one program stands for a camera, in the window, or null where it is not shown. */
  function stand(cam, i, claims = null) {
    if (cam.v === 'contract') return stand({ v: 'program', f: cam.f, p: cam.p, y: cam.back || 0, x: 0 }, i, claims);
    const o = view(cam, claims).at.get(i);
    if (!o) return null;
    const dx = -(cam.x || 0), dy = top - (cam.y || 0), at = (b) => ({ ...b, x: b.x + dx, y: b.y + dy });
    // Beside its cards the whole program stays in view while they scroll.
    const strip = o.held ? { ...o.strip, y: o.strip.y + top } : at(o.strip);
    return { strip, cells: (r) => (o.cells.has(r) ? at(o.cells.get(r)) : null), box: o.held ? { ...o.box } : at(o.box) };
  }

  return { resize, stand, kept, lineAt, lineCam, familyOf, programOf, view, get whole() { return whole; }, get top() { return top; }, get bottom() { return bottom; }, get size() { return { w: W, h: H }; }, HEAD, CARDS, PICTURE };
}

/** A thing between two places. */
export const between = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], t)]));
/** A strip between two places: one that lies down or stands up turns about its middle. */
export function turned(a, b, t) {
  const s = between(a, b, t);
  if (a.turn === b.turn) return s;
  const middle = (q, sign) => { const v = (q.turn * Math.PI) / 2, u = (q.w / 2) * sign, l = (q.len / 2) * sign; return [u * Math.cos(v) - l * Math.sin(v), u * Math.sin(v) + l * Math.cos(v)]; };
  const [ax, ay] = middle(a, 1), [bx, by] = middle(b, 1), [cx, cy] = middle(s, -1);
  return { ...s, x: lerp(a.x + ax, b.x + bx, t) + cx, y: lerp(a.y + ay, b.y + by, t) + cy };
}

/** The point of a strip at `across` (0 to 1 of its width) and at line `line` of `n`. */
export function pointOf(s, n, line, across) {
  const sy = s.len / n, j = Math.min(Math.ceil(n / MAXN) - 1, Math.floor((line - 1) / MAXN)), last = Math.min(MAXN, n) * sy;
  const { x, y } = column(s, n, j), u = x + across * s.w, v = y + (line - 0.5 - j * MAXN) * sy, a = (s.turn * Math.PI) / 2;
  return { x: s.x + u * Math.cos(a) - v * Math.sin(a), y: s.y + u * Math.sin(a) + v * Math.cos(a), last };
}
/** Where column j of a folded file begins, from the strip's own corner: folded columns all stand on one ground. */
export function column(s, n, j) {
  const sy = s.len / n, rows = Math.min(MAXN, n - j * MAXN);
  return { x: lerp(0, j * s.colw, s.fold), y: lerp(j * MAXN * sy, (Math.min(MAXN, n) - rows) * sy, s.fold), rows };
}
