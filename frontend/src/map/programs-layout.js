// Where every program, line and contract stands, for any camera. Pure sums:
// no canvas, no document, no clock, so each can be tested alone.
//
// A camera is { p, fx, s, vz, L, X, Y, l, r, o, c }:
//   p, fx   the program the view hangs from, and how far across its slot
//   s       width of one program's slot, in pixels: the one zoom that carries
//           the reader from all the programs (12) to a single one (1,300)
//   vz      further stretch of that program's lines, once it fills the window
//   L, Y    the line held at height Y while its text is read
//   X       where the hanging point stands across the window
//   l, r    how much of the width something covers, beyond what always does
//   o, c    how far the one-contract view has opened (0..1), and on which

import { spread } from '../programpaint.js';

/**
 * Tops for boxes in order down a column, none overlapping, each as near its
 * wish as the others allow; a box with more weight gives way less.
 */
export function stack(want, tall, weight) {
  const before = []; let sum = 0;
  for (const h of tall) { before.push(sum); sum += h; }
  const groups = [];
  want.forEach((y, k) => {
    let v = { sum: (y - before[k]) * weight[k], w: weight[k], n: 1 };
    while (groups.length && groups.at(-1).sum / groups.at(-1).w >= v.sum / v.w) { const o = groups.pop(); v = { sum: v.sum + o.sum, w: v.w + o.w, n: v.n + o.n }; }
    groups.push(v);
  });
  return groups.flatMap((v) => Array(v.n).fill(v.sum / v.w)).map((z, k) => z + before[k]);
}

/** Lines in one column. A longer program goes on in the next column. */
export const MAXN = 3700;
/** Characters across a program's strip. */
export const COLUMNS = 92;

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const move = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const part = (t, a, b) => move(clamp((t - a) / (b - a), 0, 1));

const rowsOf = (p) => p.stack.length + p.dafny * 0.7;

/**
 * programs: [{ i, n, m, family, stack, items, dafny }], where n is the number
 * of lines and m the number of columns they take.
 * families: [{ id, list }], in the order they stand.
 * Programs of a family marked `aside` have no place in the whole view: they
 * are the files of shared code, whose contracts are woven into the ground.
 */
export function createLayout({ programs: P, families: F }) {
  let fit = (p) => ({ tall: p.items.map(() => 40) });
  let W = 1, H = 1, home = {}, room = 1, mid = 0; // room: the width nothing covers; mid: its middle
  const longest = Math.max(1, ...P.map(rowsOf));
  const front = F.filter((f) => !f.aside), back = F.filter((f) => f.aside);

  function resize({ w, h, insets = {}, names = null, cards: measure = null }) {
    W = w; H = h; room = w - (insets.left || 0) - (insets.right || 0); mid = (insets.left || 0) + room / 2;
    const big = clamp((W - 1100) / 1400, 0, 1), roomy = clamp((H - 560) / 520, 0, 1);
    home = {
      big, left: lerp(104, 138, big) + (insets.left || 0), right: lerp(18, 44, big) + (insets.right || 0),
      top: insets.top || 0, bottom: insets.bottom || 0, name: lerp(13, 18.5, big), label: lerp(12, 14, big), mark: lerp(2, 3, big), read: lerp(18, 21, big),
    };
    // The side of a contract's picture beside the whole program, and beside its text.
    home.row = lerp(46, 66, home.big); home.near = lerp(150, 210, home.big);
    home.cover = { left: insets.left || 0, right: insets.right || 0 };
    home.sky = home.top + lerp(26, 46, roomy);
    home.plait = lerp(38, 92, Math.min(big, roomy));
    home.band = home.plait + 10 + home.name * 2.35 + lerp(6, 12, roomy);
    home.foot = home.bottom + lerp(8, 16, roomy);
    let a = 1, b = 60;
    for (let k = 0; k < 40; k += 1) { const m = (a + b) / 2; if (slots(m).total > W - home.left - home.right) b = m; else a = m; }
    home.s0 = a;
    // The cloth takes what its longest strip needs; where there is room under
    // the strips the components' names hang there too.
    const cloth = (H - home.sky - home.foot) * 0.36;
    home.hang = names && a * 0.8 > 15 ? clamp(a * 0.6, 12, 14.5) : 0;
    home.r0 = clamp(cloth / longest, 5.5, 18);
    home.clothH = longest * home.r0;
    if (home.hang) {
      // The rows are as high as they can be while every name still fits below, in two lines at most.
      const room = (H - home.sky - home.foot) * 0.46;
      home.r0 = clamp(Math.min(...P.filter((p) => !p.aside).map((p) => (room - names(p, home.hang) - 12) / rowsOf(p))), 8, 18);
      home.clothH = room;
    }
    if (measure) fit = measure;
    home.cards = new Map();
    home.cols = new Map();
    home.gy0 = H - home.foot - home.clothH - home.band;
    home.sF = clamp(room / 24, 34, 90);
    home.sP = room - 48;
    home.topP = home.top + 6; home.gyP = H - home.bottom - 12;
    return home;
  }

  /** Where every program starts, for one width of slot. */
  function slots(s, cover = 0) {
    const t = smooth(s, 200, Math.max(300, (room - cover) * 0.86)), gap = Math.min(s * 1.15, 84);
    const x = new Float64Array(P.length), w = new Float64Array(P.length), fx = new Map();
    let at = 0, total = 0;
    for (const f of [...front, ...back]) {
      const from = at;
      for (const p of f.list) { x[p.i] = at; w[p.i] = lerp((p.m * 0.8 + 0.2) * s + p.m - 1, s, t); at += w[p.i]; }
      const need = (f.min || 0) * (1 - smooth(s, 16, 40));
      fx.set(f.id, { x: from, w: at - from, box: Math.max(at - from, need) });
      at = Math.max(at, from + need) + gap;
      if (!f.aside) total = at - gap;
    }
    return { s, t, gap, x, w, fx, total };
  }

  /** Cells to a row near a family: as many as leave them nearest to square. */
  function colsOf(id) {
    if (home.cols.has(id)) return home.cols.get(id);
    const f = F.find((q) => q.id === id), rows = Math.max(...f.list.map(rowsOf)), wide = familyCam(id).s * 0.8;
    let best = 1, least = Infinity;
    for (let k = 1; k <= 4; k += 1) { const w = (wide - (k - 1) * 4) / k, tall = (H * 0.4) / Math.ceil(rows / k) - 5, odd = Math.abs(Math.log(w / clamp(tall, 5, 74))); if (w > 9 && odd < least) { least = odd; best = k; } }
    home.cols.set(id, best);
    return best;
  }
  const tallest = (p) => Math.min(MAXN, p.n);
  function geometry(c) {
    const G = { ...slots(c.s, c.l + c.r), cam: c };
    G.off = c.X - (G.x[c.p] + G.w[c.p] * c.fx);
    const f = smooth(Math.log(c.s / home.s0) / Math.log(home.sF / home.s0), 0, 1), t = G.t;
    G.f = f;
    let tall = MAXN, rows = longest;
    if (f > 0) { // near a family, its own tallest program and longest strip set the scales
      rows = 6; tall = 700;
      for (const p of P) {
        const x0 = G.off + G.x[p.i], v = smooth((Math.min(W, x0 + G.w[p.i]) - Math.max(0, x0)) / G.w[p.i], 0, 0.9);
        if (v > 0) { rows = Math.max(rows, rowsOf(p) * v); tall = Math.max(tall, tallest(p) * v); }
      }
      tall = lerp(MAXN, tall, f);
    }
    const bandF = 58; let deep = rows * home.r0, high = home.r0;
    G.cols = 1;
    if (f > 0) {
      const n = colsOf(P[c.p].family), count = rows / n + (n > 1 ? 0.6 : 0);
      G.cols = n; high = clamp((H * 0.4) / count - 5, 5, 74); deep = count * (high + 5);
    }
    const gyF = H - home.foot - 6 - deep - bandF;
    G.r = lerp(home.r0, high, f);
    G.band = lerp(home.band, bandF, f);
    G.sky = lerp(home.sky, home.top + 30, f);
    G.ground = lerp(lerp(home.gy0, gyF, f), home.gyP, t);
    const free = (lerp(home.gy0, gyF, f) - G.sky) / tall;
    /** Pixels for one line, before the reader's own stretch. */
    G.fits = (p) => lerp(free, (home.gyP - home.topP) / p.n, t);
    G.sy = (p) => G.fits(p) * c.vz;
    G.gy = (p) => {
      if (c.vz <= 1.0005 || p.i !== c.p) return G.ground;
      const sy = G.sy(p);
      return clamp(c.Y + above(p, c.L, t) * sy, G.ground, G.ground + p.n * (sy - G.fits(p)));
    };
    G.read = smooth(G.sy(P[c.p]), 5.5, 13) * t;
    return G;
  }
  /** Lines from the top of a line down to the ground. */
  function above(p, line, t) {
    const j = columnOf(p, line), end = j === p.m - 1 ? p.n : (j + 1) * MAXN;
    return lerp(end, p.n, t) - (line - 1);
  }
  const columnOf = (p, line) => Math.min(p.m - 1, Math.floor((line - 1) / MAXN));

  /** One program's strip and the room beside it; with `asked`, only the width of that room. */
  function boxes(G, p, asked = null, slot = 0, lean = 0) {
    const x = asked === null ? G.off + G.x[p.i] : 0, w = asked === null ? G.w[p.i] : slot, t = G.t, s = G.s, u = asked ?? (p.i === G.cam.p ? G.read : 0);
    // Where the sentences and rules need more of the width, the source gives way.
    const many = asked !== null ? lean : t > 0 ? (p.i === G.cam.p ? cards(p, G.cam.l + G.cam.r) : home.cards.get(p.i))?.many ?? 0 : 0;
    const nameW = clamp(w * lerp(0.19, 0.16, many), 150, 330), char = home.read * 0.72 * 0.602;
    const sx1 = x + nameW + 26, sw1 = w * lerp(0.29, 0.18, many);
    const sx2 = x + 58, sw2 = Math.min(121 * char, w * 0.6);
    const sx = lerp(x + s * 0.1, lerp(sx1, sx2, u), t), sw = lerp(s * 0.8, lerp(sw1, sw2, u), t);
    const colw = lerp(s * 0.8 + 1, 0, t), rw = x + w - (sx + sw) - lerp(78, 62, u);
    if (asked !== null) return rw;
    return { x, w, sx, sw, cols: lerp(COLUMNS, sw2 / char, u), colw, sy: G.sy(p), gy: G.gy(p), u, nameW, span: sw + colw * (p.m - 1), rx: sx + sw + lerp(66, 52, u), rw };
  }
  const lineY = (G, p, b, line) => b.gy - above(p, line, G.t) * b.sy;

  /**
   * Each contract's cell. In the whole view they hang one under another, so
   * their number can be read off the scale, a long program's under the
   * middle of its columns; near a family the same cells
   * stand in rows of two or three, large enough to read; beside one program
   * each stands level with its line.
   */
  function cells(G, p, b) {
    const t = G.t, n = p.items.length, uy = G.ground + G.band, f = G.f, wide = G.s * 0.8, x0 = b.x + (b.w - wide) / 2;
    const cols = G.cols, gap = clamp(G.s * 0.03, 1, 6), cw = (wide - gap * (cols - 1)) / cols;
    const under = (r) => {
      const ring = r.kind === 'dafny', tall = home.r0 * (ring ? 1.35 : 1) - (home.r0 > 14 ? 2 : 1), y = uy + (r.slot + (ring ? 0.35 : 0)) * home.r0;
      if (f <= 0) return { x: x0, y, w: wide, h: tall };
      const k = r.slot;
      return { x: lerp(x0, x0 + (k % cols) * (cw + gap), f), y: lerp(y, uy + Math.floor(k / cols) * (G.r + gap), f), w: lerp(wide, cw, f), h: lerp(tall, G.r, f) };
    };
    if (t <= 0.001 || !n) return p.items.map((r) => ({ r, ...under(r) }));
    const card = cards(p, G.cam.l + G.cam.r), u = b.u, own = (v, k) => (card.from ? lerp(card.from[v].tall[k], card[v].tall[k], card.k) : card[v].tall[k]);
    const tall = p.items.map((_, k) => lerp(own('row', k), own('read', k), u));
    const all = tall.reduce((q, h) => q + h, 0), top = b.gy - p.n * b.sy, lo = lerp(home.topP, top, smooth(G.cam.vz, 1, 1.02)), hi = Math.max(b.gy, lo + all);
    // Beside the whole program a card is centred on its line; beside the text its first row is level with it.
    const lines = p.items.map((r) => lineY(G, p, b, r.line) + b.sy / 2), want = lines.map((y, k) => y - lerp(tall[k] / 2, 13, u));
    const weight = lines.map((y) => 1 + u * 400 * Math.exp(-(((y - G.cam.Y) / 90) ** 2)));
    let from = stack(want, tall, weight);
    if (u < 1) { // the first and the last stay beside the program
      const within = []; let floor = lo; from.forEach((y, k) => { within[k] = Math.max(y, floor); floor = within[k] + tall[k]; });
      let roof = hi; for (let k = n - 1; k >= 0; k -= 1) { within[k] = Math.min(within[k], roof - tall[k]); roof = within[k]; }
      from = from.map((y, k) => lerp(within[k], y, u));
    }
    // Out to the right first, then up: a cell never crosses the source.
    const across = smooth(t, 0.02, 0.5), up = smooth(t, 0.4, 0.95);
    return p.items.map((r, k) => {
      const v = under(r);
      return { r, k, x: lerp(v.x, b.rx, across), y: lerp(v.y, from[k], up), w: lerp(v.w, Math.max(80, b.rw), up), h: lerp(v.h, tall[k] - 7, up) };
    });
  }
  /** The words of one program's cards changed: from its old heights to its new ones as k goes to 1. */
  function refit(p) {
    const old = new Map([...home.cards].filter(([key]) => key % 1000 === p.i));
    for (const key of old.keys()) home.cards.delete(key);
    return (k) => { for (const [key, o] of old) { const c = home.cards.get(key) || cards(p, (key - p.i) / 1000); c.from = k < 1 ? o : null; c.k = k; } };
  }
  /** How tall each card has to be beside the whole program, and beside its text. */
  function cards(p, cover = 0) {
    const key = p.i + Math.round(cover) * 1000;
    let c = home.cards.get(key);
    if (!c) {
      const w = home.sP - cover, wide = (u, lean) => boxes({ s: w, t: 1, off: 0, x: [], w: [], cam: { p: -1 } }, p, u, w, lean);
      const space = home.gyP - home.topP;
      home.cards.set(key, c = { row: fit(p, (lean) => wide(0, lean) - home.row - 14, space, false), read: fit(p, () => wide(1, 0) - home.near - 18, Infinity, true) });
      c.many = c.row.lean || 0;
      c.vz = Math.max(1, c.row.tall.reduce((q, h) => q + h, 0) / space);
    }
    return c;
  }
  /** Marks on the strip, moved apart just enough that none hides another. */
  function marks(G, p, b) {
    const high = clamp(b.sy, lerp(lerp(home.mark, 4, G.f), 4, G.t), 60), at = new Map();
    for (let j = 0; j < p.m; j += 1) {
      const list = p.items.filter((r) => r.kind !== 'dafny' && columnOf(p, r.line) === j);
      const ys = spread(list.map((r) => lineY(G, p, b, r.line) + b.sy / 2), Math.min(high + 1, b.sy > 2 ? b.sy : 99), -1e7, 1e7);
      list.forEach((r, k) => at.set(r, ys[k]));
    }
    for (const r of p.items) if (r.kind === 'dafny') at.set(r, lineY(G, p, b, r.line) + b.sy / 2);
    return { high, at };
  }

  /* ---- Cameras ---------------------------------------------------------------- */
  const base = { vz: 1, L: 1, Y: 0, l: 0, r: 0, o: 0, c: null };
  const beyond = (insets, side) => Math.max(0, (insets?.[side] || 0) - home.cover[side]);
  const cardsAt = (c) => cards(P[c.p], c.l + c.r), widest = (c) => home.sP - c.l - c.r, middle = (c) => mid + (c.l - c.r) / 2;
  /** Everything, in the width that is free. `insets` may say that something covers more of it than usual. */
  function homeCam(insets = null) {
    const left = home.left + Math.max(0, (insets?.left || 0) - home.cover.left), right = home.right + Math.max(0, (insets?.right || 0) - home.cover.right);
    return { ...base, p: 0, fx: 0, s: fitting((k) => slots(k).total, W - left - right, home.s0), X: left };
  }
  function fitting(wide, space, most) {
    if (wide(most) <= space + 0.5) return most;
    let a = 1, b = most;
    for (let k = 0; k < 40; k += 1) { const m = (a + b) / 2; if (wide(m) > space) b = m; else a = m; }
    return a;
  }
  function programCam(i, insets = null) {
    const c = { ...base, p: i, fx: 0.5, Y: home.topP, l: beyond(insets, 'left'), r: beyond(insets, 'right') };
    return { ...c, vz: cardsAt(c).vz, s: widest(c), X: middle(c) };
  }
  function familyCam(id, insets = null) {
    const f = F.find((q) => q.id === id), edge = 26;
    const left = edge + Math.max(home.cover.left, insets?.left || 0), right = edge + Math.max(home.cover.right, insets?.right || 0);
    const a = fitting((k) => slots(k).fx.get(id).w, W - left - right, 200);
    const at = f.list[Math.floor(f.list.length / 2)].i, L = slots(a), q = L.fx.get(id);
    return { ...base, p: at, fx: 0.5, s: a, X: (left + W - right) / 2 - q.w / 2 - q.x + L.x[at] + L.w[at] / 2 };
  }
  function lineCam(i, line, insets = null, y = null) {
    const c = programCam(i, insets), G = geometry(c);
    return { ...c, vz: Math.max(c.vz * 1.06, home.read / G.fits(P[i])), L: clamp(line, 1, P[i].n), Y: y ?? lerp(home.topP, H, 0.3) };
  }
  const contractCam = (r, insets = null) => ({ ...lineCam(r.p, r.line, insets), o: 1, c: r.name });

  /** The same view, hung from another program's middle. */
  function rehang(c, i) {
    if (c.p === i && c.fx === 0.5) return { ...c };
    const L = slots(c.s, c.l + c.r), off = c.X - (L.x[c.p] + L.w[c.p] * c.fx);
    return { ...c, p: i, fx: 0.5, X: off + L.x[i] + L.w[i] * 0.5, ...(c.p === i ? {} : { vz: 1 }) };
  }
  /** Keep the drawing inside the window. */
  function held(cam) {
    const c = { ...cam, s: clamp(cam.s, home.s0, widest(cam)) };
    c.vz = clamp(c.vz, 1, Math.max(1, (home.read * 1.15) / geometry(c).fits(P[c.p])));
    const L = slots(c.s, c.l + c.r), off = c.X - (L.x[c.p] + L.w[c.p] * c.fx), k = smooth(c.s, home.s0, home.s0 * 3);
    const all = P[c.p].aside ? L.x.at(-1) + L.w.at(-1) : L.total;
    const hi = lerp(home.left, middle(c), k), lo = lerp(W - home.right, middle(c), k) - all;
    c.X += (lo > hi ? hi : clamp(off, lo, hi)) - off;
    return c;
  }
  const programAt = (G, x) => P.find((p) => (!p.aside || G.t > 0.5) && x - G.off >= G.x[p.i] && x - G.off < G.x[p.i] + G.w[p.i]) || null;

  function zoomed(cam, k, x, y) {
    if (cam.o > 0) return k < 1 ? { ...cam, o: 0, c: null } : cam;
    const c = { ...cam }, G = geometry(c);
    if (k > 1 ? c.s < widest(c) * 0.985 : c.vz <= 1.001) {
      const p = programAt(G, x) || P[c.p];
      if (c.vz <= 1.001) Object.assign(c, { p: p.i, fx: clamp((x - G.off - G.x[p.i]) / G.w[p.i], 0, 1), X: x, vz: 1 });
      c.s = clamp(c.s * k, home.s0, widest(c));
      const L = slots(c.s, c.l + c.r);
      if (L.t > 0.5) { // near one program, its page settles in the middle
        c.X += (middle(c) - (c.X + L.w[c.p] * (0.5 - c.fx))) * (k > 1 ? 0.25 : 0.06);
        if (c.s >= widest(c) * 0.985) Object.assign(c, { fx: 0.5, X: middle(c), s: widest(c) });
      }
    } else {
      const q = P[c.p], b = boxes(G, q);
      Object.assign(c, { L: clamp(q.n - (b.gy - y) / b.sy + 1, 1, q.n), Y: y, vz: c.vz * k });
      if (c.vz < 1.001) c.vz = 1;
    }
    return held(c);
  }
  function panned(cam, dx, dy) {
    if (cam.o > 0) return cam;
    const c = { ...cam };
    if (slots(c.s, c.l + c.r).t < 0.9) c.X += dx;
    if (c.vz > 1.001) { const q = P[c.p], b = boxes(geometry(c), q); c.L = clamp(q.n - (b.gy - H / 2) / b.sy + 1, 1, q.n); c.Y = H / 2 + dy; }
    return held(c);
  }
  const reading = (cam) => cam.vz > 1.001 && geometry(cam).sy(P[cam.p]) > home.read * 0.97;

  /** A program whose cards need more height than the window: it scrolls as one page. */
  const long = (cam) => cam.o === 0 && slots(cam.s, cam.l + cam.r).t > 0.98 && cardsAt(cam).vz > 1.001 && cam.vz > 1.001;
  /** Where a view settles once the hand is off it. */
  function rested(cam) { return cam.o === 0 && slots(cam.s, cam.l + cam.r).t > 0.98 && cam.vz < cardsAt(cam).vz - 0.001 ? { ...programCam(cam.p), l: cam.l, r: cam.r, s: widest(cam), X: middle(cam), vz: cardsAt(cam).vz } : null; }

  /** The way from one view to another: always through the drawing itself. */
  function between(from, to) {
    if (from.o > 0 && to.o > 0 && from.c !== to.c) { // another contract: straight across
      return { ms: 420, at: (t) => (t < 0.5 ? { ...from, o: 1 } : { ...to }) };
    }
    const parts = [];
    let a = { ...from };
    if (a.o > 0) { const b = { ...a, o: 0 }, c = a; parts.push([420, (t) => (t < 1 ? { ...c, o: 1 - part(t, 0, 1) } : { ...b, c: null })]); a = { ...b, c: null }; }
    const goal = to.o > 0 ? { ...to, o: 0, c: null } : to;
    if (a.vz > 1.01 && a.p !== goal.p) { const c = a; parts.push([360, (t) => ({ ...c, vz: t < 1 ? Math.exp(lerp(Math.log(c.vz), 0, part(t, 0, 1))) : 1 })]); a = { ...c, vz: 1 }; }
    if (['p', 'fx', 's', 'vz', 'X', 'L', 'Y', 'l', 'r'].some((k) => a[k] !== goal[k])) parts.push([a.s === goal.s ? 700 : 1000, glide(rehang(a, goal.p), goal)]);
    if (to.o > 0) parts.push([460, (t) => ({ ...to, o: part(t, 0, 1) })]);
    const ms = parts.reduce((n, q) => n + q[0], 0) || 1;
    return {
      ms,
      at(t) {
        if (t >= 1 || !parts.length) return { ...to };
        let left = Math.max(0, t) * ms;
        for (const [long, f] of parts) { if (left < long) return f(left / long); left -= long; }
        return { ...to };
      },
    };
  }
  function glide(a, goal) {
    // What is covered counts for the nearer of the two views, where the words are.
    const { l, r } = goal.s >= a.s ? goal : a;
    const L = slots(goal.s, goal.l + goal.r), end = { ...goal, fx: 0.5, X: goal.X + L.w[goal.p] * (0.5 - goal.fx) }, p = P[goal.p];
    const la = Math.log(a.s), lb = Math.log(end.s), va = Math.log(a.vz), vb = Math.log(end.vz), inward = end.vz > a.vz;
    const both = Math.abs(la - lb) > 0.2 && Math.abs(va - vb) > 0.2;
    const line = end.vz > 1 ? end.L : a.L, G = geometry({ ...a, l, r }), y0 = lineY(G, p, boxes(G, p), line), y1 = end.vz > 1 ? end.Y : a.Y;
    return (t) => {
      if (t >= 1) return { ...goal };
      const ks = both ? (inward ? part(t, 0, 0.68) : part(t, 0.32, 1)) : part(t, 0, 1), kv = both ? (inward ? part(t, 0.3, 1) : part(t, 0, 0.7)) : part(t, 0, 1);
      return { ...base, p: goal.p, fx: 0.5, s: Math.exp(lerp(la, lb, ks)), vz: Math.exp(lerp(va, vb, kv)), X: lerp(a.X, end.X, ks), L: line, Y: lerp(y0, y1, kv), l, r };
    };
  }

  /** What a view is of. */
  function place(cam) {
    const t = slots(cam.s, cam.l + cam.r).t, far = cam.s <= Math.max(home.s0 * 1.7, 24);
    if (far) return { level: 'whole', p: null, line: null };
    if (t <= 0.5) { const G = geometry(cam); return { level: 'family', p: programAt(G, mid) || P[cam.p], line: null }; }
    if (cam.o > 0.5) return { level: 'contract', p: P[cam.p], line: Math.round(cam.L) };
    return cam.vz > cardsAt(cam).vz * 1.05 ? { level: 'lines', p: P[cam.p], line: Math.round(cam.L) } : { level: 'program', p: P[cam.p], line: null };
  }

  return { resize, slots, geometry, boxes, lineY, columnOf, cells, marks, homeCam, familyCam, programCam, lineCam, contractCam, held, zoomed, panned, reading, cardsOf: cards, refit, long, rested, forget: () => home.cards?.clear(), between, place, programAt, get home() { return home; }, get size() { return { w: W, h: H }; } };
}
