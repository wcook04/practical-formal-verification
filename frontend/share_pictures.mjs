// The picture that stands in a message when somebody sends a link: one for
// each contract, its question over its own rule as cloth, and one for each
// component, its program with the lines that call a proved function.
//
//   node frontend/share_pictures.mjs <export folder> [plain_words.json]
//   node frontend/share_pictures.mjs --families <export folder> [folder to write to]
//
// It reads <folder>/api/v1/components.json, programs.json and
// rattle/texts.json, the colours of <folder>/assets/tokens.css, and the plain
// question of each contract and the sentence of each component
// (core/plain_words.json when no file is given), and writes, in the colours
// of the dark page,
//
//   share/contracts/<name>.png           1000 by 525, to keep 877 of them small
//   share/components/<component>.png     1200 by 630
//
// Node 20 or later, no dependency and no browser. What stands where, and
// every thread, comes from the same files the pages draw with (thumb-studio,
// strip-layout, programpaint); here are only the words, a few shapes with
// soft edges and the PNG itself. The letters are the site's own two typefaces,
// cut to the few used here (share_letters.json). A message shows the picture
// about 500 pixels wide, or only its middle square: the rule stands whole
// inside that square. The same input gives the same bytes.
//
// With --families it draws the seven pictures of the pages that are not one
// contract or one component into frontend/assets/share (share_families.mjs).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deflateSync } from 'node:zlib';
import { COLS, WEIGHT, tiePath } from './src/programpaint.js';
import { foldStrip, lineRows, programsById } from './src/strip-layout.js';
import { createStudio, normalText } from './src/thumb-studio.js';
import { weaveInks } from './src/thumb-weave.js';

/** The two sizes, both 1.905 to 1. */
export const CONTRACT = { width: 1000, height: 525 }, COMPONENT = { width: 1200, height: 630 };
/** What a messenger keeps when it cuts the middle square out: from and to, across. */
export const middleOf = ({ width, height }) => [Math.ceil((width - height) / 2), Math.floor((width + height) / 2)];
const ROWS = 3;                           // rows of neighbours beside the rule
export const SITE = 'Practical Formal Verification';
const QUIET = 0.4;                        // how much of a neighbour's colour is left
const KINDS = ['decisions', 'predicates', 'outcomes', 'values'];

// ---------------------------------------------------------------------------
// Colours, from the dark theme's tokens.

export function darkInks(css) {
  const block = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(css)?.[1];
  const of = (token) => {
    const hex = new RegExp(`--${token}:\\s*#([0-9a-f]{6})\\b`, 'i').exec(block ?? '')?.[1];
    if (!hex) throw new Error(`share pictures: the dark theme has no --${token}`);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  };
  const kinds = Object.fromEntries(KINDS.map((k) => [k, of(`kind-${k}`)]));
  return { ground: of('page'), ink: of('ink'), soft: of('ink-soft'), muted: of('muted'), dafny: of('weave-red-glow'), kinds: { ...kinds, other: of('kind-shared') } };
}
export const family = (kind) => (KINDS.includes(kind) ? kind : 'other');

// ---------------------------------------------------------------------------
// A sheet of pixels and the few shapes the drawings need.

const SHADES = 4;                         // steps of a soft edge of a letter
/** The largest difference of one colour part. */
const apart = (a, b) => Math.max(Math.abs((a & 255) - (b & 255)), Math.abs(((a >>> 8) & 255) - ((b >>> 8) & 255)), Math.abs(((a >>> 16) & 255) - ((b >>> 16) & 255)));
export const pack = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
export function over(a, b, t) {
  if (t >= 1) return b;
  if (t <= 0) return a;
  const part = (s) => Math.round(((a >>> s) & 255) + (((b >>> s) & 255) - ((a >>> s) & 255)) * t) << s;
  return (0xff000000 | part(16) | part(8) | part(0)) >>> 0;
}
export function sheet(ground, { width: w, height: h }) {
  const px = new Uint32Array(w * h).fill(pack(ground));
  const each = (x0, y0, x1, y1, cover, colour) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, Math.ceil(y1)); y += 1) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, Math.ceil(x1)); x += 1) {
        const t = cover(x, y);
        if (t > 0) px[y * w + x] = over(px[y * w + x], colour, t);
      }
    }
  };
  return {
    w, h, px,
    rect(x0, y0, x1, y1, colour, alpha = 1) {
      each(x0, y0, x1, y1, (x, y) => alpha * (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0)), pack(colour));
    },
    /** A disc, or a ring when `inner` is given. */
    disc(cx, cy, r, colour, inner = 0) {
      each(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, (x, y) => {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        return Math.min(1, Math.max(0, r + 0.5 - d)) * (inner ? Math.min(1, Math.max(0, d - inner + 0.5)) : 1);
      }, pack(colour));
    },
    /** The curve from a line down to its rule, given as tiePath's four points turned on their side. */
    curve({ a, b, c, d }, width, colour) {
      const at = (t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
      const points = Array.from({ length: 41 }, (_, i) => at(i / 40)), xs = points.map((p) => p[0]);
      each(Math.min(...xs) - width, a[1], Math.max(...xs) + width, d[1], (x, y) => {
        let near = Infinity;
        for (let i = 1; i < points.length; i += 1) {
          const [x0, y0] = points[i - 1], [x1, y1] = points[i], dx = x1 - x0, dy = y1 - y0;
          const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / (dx * dx + dy * dy || 1)));
          near = Math.min(near, Math.hypot(x + 0.5 - x0 - t * dx, y + 0.5 - y0 - t * dy));
        }
        return Math.min(1, Math.max(0, width / 2 + 0.5 - near));
      }, pack(colour));
    },
    /** Closed outlines, filled: `lines` is [x0, y0, x1, y1, …] in sheet pixels. */
    fill(lines, colour) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < lines.length; i += 2) { x0 = Math.min(x0, lines[i]); x1 = Math.max(x1, lines[i]); y0 = Math.min(y0, lines[i + 1]); y1 = Math.max(y1, lines[i + 1]); }
      x0 = Math.floor(x0) - 1; y0 = Math.floor(y0); x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1);
      const wide = x1 - x0, sum = new Float32Array(wide * (y1 - y0) + 2);
      // Each edge adds, row by row, the exact part of every pixel to its right.
      for (let i = 0; i < lines.length; i += 4) {
        let [ax, ay, bx, by] = [lines[i] - x0, lines[i + 1] - y0, lines[i + 2] - x0, lines[i + 3] - y0], way = 1;
        if (ay === by) continue;
        if (ay > by) { [ax, ay, bx, by] = [bx, by, ax, ay]; way = -1; }
        const slope = (bx - ax) / (by - ay);
        for (let y = Math.floor(ay); y < by; y += 1) {
          const ta = Math.max(ay, y), tb = Math.min(by, y + 1), dy = (tb - ta) * way, xa = ax + (ta - ay) * slope, xb = ax + (tb - ay) * slope;
          const lo = Math.min(xa, xb), hi = Math.max(xa, xb), row = y * wide;
          // The part of the row left of x, summed over the edge's run.
          const area = (x) => (hi - lo < 1e-6 ? Math.max(0, x - lo) : x <= lo ? 0 : x >= hi ? x - (lo + hi) / 2 : (x - lo) ** 2 / (2 * (hi - lo)));
          let had = 0, before = 0;
          for (let x = Math.floor(lo); x <= Math.floor(hi) + 1; x += 1) { const now = area(x + 1), part = now - had; sum[row + x] += dy * (part - before); before = part; had = now; }
        }
      }
      const c = pack(colour);
      for (let y = 0; y < y1 - y0; y += 1) for (let x = 0, run = 0; x < wide; x += 1) {
        run += sum[y * wide + x];
        const t = Math.round(Math.min(1, Math.abs(run)) * SHADES) / SHADES, X = x + x0, Y = y + y0;
        if (t && X >= 0 && X < w && Y >= 0 && Y < h) px[Y * w + X] = over(px[Y * w + X], c, t);
      }
    },
    /** A finished picture laid in, cut at the sheet's edge. */
    lay(bytes, x0, y0, pw, ph) {
      const from = new Uint32Array(bytes.buffer, bytes.byteOffset, pw * ph);
      const a = Math.max(0, -x0), b = Math.min(pw, w - x0);
      for (let y = Math.max(0, -y0); y < Math.min(ph, h - y0); y += 1) if (b > a) px.set(from.subarray(y * pw + a, y * pw + b), (y0 + y) * w + x0 + a);
    },
  };
}

// ---------------------------------------------------------------------------
// Words, in the site's typefaces.

const FACES = JSON.parse(readFileSync(new URL('./share_letters.json', import.meta.url), 'utf8'));
const TIGHT = { serif: -10, sans: 0 };    // letter spacing in thousandths, as on the page's titles
const outlines = new Map();
// A letter as straight edges on a grid of 1000 to the em, y upwards.
function outline(face, letter) {
  const key = face + letter;
  if (outlines.has(key)) return outlines.get(key);
  const out = [], found = FACES[face].letters[letter];
  if (!found) throw new Error(`share pictures: no letter ${JSON.stringify(letter)} in ${face}`);
  for (const loop of found[1].split('M').slice(1)) {
    let first = null, x = 0, y = 0;
    const to = (u, v) => { out.push(x, y, u, v); x = u; y = v; };
    for (const [, op, rest] of `S${loop}`.matchAll(/([SLQC])([^SLQC]*)/g)) {
      const n = rest.trim().split(' ').map(Number);
      if (op === 'S') { [x, y] = n; first = n; } else if (op === 'L') to(...n);
      else {
        const [a, b] = [x, y], steps = 8;
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps, u = 1 - t;
          if (op === 'Q') to(u * u * a + 2 * u * t * n[0] + t * t * n[2], u * u * b + 2 * u * t * n[1] + t * t * n[3]);
          else to(u ** 3 * a + 3 * u * u * t * n[0] + 3 * u * t * t * n[2] + t ** 3 * n[4], u ** 3 * b + 3 * u * u * t * n[1] + 3 * u * t * t * n[3] + t ** 3 * n[5]);
        }
      }
    }
    if (first && (x !== first[0] || y !== first[1])) to(...first);
  }
  outlines.set(key, out);
  return out;
}
function set(face, words) {
  let x = 0;
  const at = [...words].map((c, i, all) => { if (i) x += (FACES[face].pairs[all[i - 1] + c] ?? 0) + TIGHT[face]; const here = x; outline(face, c); x += FACES[face].letters[c][0]; return [c, here]; });
  return { at, width: x };
}
export const widthOf = (face, words, size) => (set(face, words).width * size) / 1000;
export function write(out, face, words, size, left, baseline, colour) {
  const { at } = set(face, words), k = size / 1000;
  // Each letter starts on a whole pixel, so that a letter written twice is the same pixels twice.
  for (const [c, x] of at) { const from = Math.round(left + x * k), edges = outline(face, c); if (edges.length) out.fill(edges.map((v, i) => (i % 2 ? baseline - v * k : from + v * k)), colour); }
}
/**
 * Words in one of `sizes`, [size, most lines], the first that fits `width`:
 * over as few lines as it can take, of as even a length as can be.
 */
export function titled(words, sizes, width, face = 'serif') {
  const parts = words.split(' '), known = new Map();
  const len = (a, b) => { const key = a * 100 + b; if (!known.has(key)) known.set(key, widthOf(face, parts.slice(a, b).join(' '), 1)); return known.get(key); };
  // rows[n][b]: the shortest longest line when the first b + 1 words take n + 1 lines, and where they break.
  const rows = [parts.map((_, b) => ({ most: len(0, b + 1), cuts: [] }))];
  const row = (n) => (rows[n] ??= parts.map((_, b) => {
    let good = row(n - 1)[b];
    for (let a = 1; a <= b; a += 1) { const most = Math.max(row(n - 1)[a - 1].most, len(a, b + 1)); if (most < good.most) good = { most, cuts: [...row(n - 1)[a - 1].cuts, a] }; }
    return good;
  }));
  for (const [size, lines] of sizes) for (let n = 0; n < lines; n += 1) {
    const { most, cuts } = row(n).at(-1);
    if (most * size <= width) return { size, lines: [...cuts, parts.length].map((b, i, all) => parts.slice(i ? all[i - 1] : 0, b).join(' ')) };
  }
  throw new Error(`share pictures: ${JSON.stringify(words)} is too long`);
}
/** `mcp_authority` as `MCP authority`, as in the titles of page_heads.py. */
export const humanise = (id) => { const words = id.replaceAll('-', '_').split('_').join(' '); return (words[0].toUpperCase() + words.slice(1)).replace(/^mcp\b/i, 'MCP'); };

// ---------------------------------------------------------------------------
// PNG, with at most 256 colours.

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, body) {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
}
/**
 * The sheet as PNG bytes. The `main` colours that cover most keep their exact value;
 * a rare shade on a soft edge takes the nearest of those kept. `title` is held
 * in the file as text.
 */
export function png({ w, h, px, main = 24 }, { apartBy = 12, level = 9, title = '' } = {}) {
  const count = new Map();
  for (let i = 0; i < px.length;) { const c = px[i]; let n = 1; while (i + n < px.length && px[i + n] === c) n += 1; count.set(c, (count.get(c) ?? 0) + n); i += n; }
  const order = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([c]) => c);
  // Of the shades past the first few, only those that differ visibly from every one already kept.
  let kept = [];
  for (let step = apartBy; !kept.length || kept.length > 256; step += 1) {
    kept = order.slice(0, main);
    for (let i = main; i < order.length && kept.length <= 256; i += 1) if (kept.every((k) => apart(k, order[i]) >= step)) kept.push(order[i]);
  }
  const index = new Map(kept.map((c, i) => [c, i]));
  for (const c of order) if (!index.has(c)) { let best = 0; for (let i = 1; i < kept.length; i += 1) if (apart(kept[i], c) < apart(kept[best], c)) best = i; index.set(c, best); }
  const raw = Buffer.alloc((w + 1) * h), rows = Buffer.from(px.buffer, px.byteOffset, px.byteLength), long = w * 4;
  for (let y = 0; y < h; y += 1) {
    const to = y * (w + 1);
    // A row equal to the one above is stored as no difference.
    if (y && rows.compare(rows, (y - 1) * long, y * long, y * long, (y + 1) * long) === 0) { raw[to] = 2; continue; }
    for (let x = 0, last = -1, at = 0; x < w; x += 1) { const c = px[y * w + x]; if (c !== last) { last = c; at = index.get(c); } raw[to + 1 + x] = at; }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
  const colours = Buffer.from(kept.flatMap((c) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255]));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), ...(title ? [chunk('tEXt', Buffer.from(`Title\0${title}`, 'latin1'))] : []), chunk('PLTE', colours), chunk('IDAT', deflateSync(raw, { level, memLevel: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------------------
// The drawings.

export function createCards({ texts, programs, titles, words = {}, inks }) {
  const studio = createStudio();
  studio.add(Object.entries(texts.contracts).map(([name, record]) => normalText(name, record, texts.helpers)));
  const kindOf = (name) => family(studio.text(name)?.kind);
  const palette = (name) => ({ ground: inks.ground, ink: inks.ink, kind: inks.kinds[kindOf(name)] });
  const byKind = Map.groupBy ? Map.groupBy(studio.names(), kindOf) : studio.names().reduce((m, n) => m.set(kindOf(n), [...(m.get(kindOf(n)) ?? []), n]), new Map());
  const weave = (name, size, unit, dots = false) => studio.draw({ name, w: size, h: size, unit, palette: palette(name), dots });
  const small = new Map(), page = pack(inks.ground);
  const quiet = (name, side) => {
    const key = `${side} ${name}`;
    if (!small.has(key)) {
      // One shade to a level of answer: at this strength the tint of each single thread would not be seen.
      const bytes = weave(name, side, 3.5), px = new Uint32Array(bytes.buffer), own = weaveInks(palette(name));
      const levels = [own.under, own.ramp[0][0], own.ramp[2][0], own.ramp[3][0], own.ramp[5][0]].map(pack), seen = new Map();
      for (let i = 0; i < px.length; i += 1) {
        if (!seen.has(px[i])) seen.set(px[i], over(page, levels.reduce((a, b) => (apart(b, px[i]) < apart(a, px[i]) ? b : a)), QUIET));
        px[i] = seen.get(px[i]);
      }
      small.set(key, bytes);
    }
    return small.get(key);
  };
  const say = (out, block, face, colour) => block.lines.forEach((line, i) => write(out, face, line, block.size, block.x, block.y[i], colour));

  /** The question, the rule in a band of cloth with other rules of its kind quietly beside it, and what was proved. */
  function contract(name) {
    const out = sheet(inks.ground, CONTRACT), list = byKind.get(kindOf(name)), at = contractLayout(name, words.contracts?.[name]);
    say(out, at.question, 'serif', inks.ink);
    let next = list.indexOf(name);
    const clear = 14;
    for (let j = 0; j < ROWS; j += 1) for (let i = 1; at.x - clear - (i - 1) * at.cell > 0; i += 1) for (const x of [at.x - clear - i * at.cell, at.x + at.size + clear + (i - 1) * at.cell]) {
      next = (next + 1) % list.length;
      if (list[next] === name) next = (next + 1) % list.length;
      out.lay(quiet(list[next], at.cell - 2), x + 1, at.y + j * at.cell + 1, at.cell - 2, at.cell - 2);
    }
    out.lay(weave(name, at.size, at.unit, true), at.x, at.y, at.size, at.size);
    say(out, at.proved, 'sans', inks.soft);
    say(out, at.site, 'sans', inks.muted);
    say(out, at.name, 'sans', inks.muted);
    return out;
  }

  /** One strip of a program: its text on its side, its lit lines, and under each the rule it calls. */
  function stripOf(out, program, rows, f, { left, top: y0, strip, tie, size, unit = 2, line: wide = 4, ring = 17 }) {
    const foot = y0 + strip, half = wide / 2;
    out.rect(left, y0, left + f.w, foot, inks.ink, 0.07);
    text(out, rows.slice(f.from, f.to), left, foot, f.w, strip, inks.ink);
    for (const file of program.files) if (file.from > f.from && file.from < f.to) { const x = left + ((file.from - f.from) / (f.to - f.from)) * f.w; out.rect(x - 3, y0, x + 3, foot, inks.ground); }
    const drawn = f.marks.filter((m) => !m.dafny);
    for (const m of drawn) {
      const ink = inks.kinds[kindOf(m.name)], x = left + m.x, to = left + m.at;
      out.rect(x - half, y0, x + half, foot, ink);
      const t = tiePath(foot, x, foot + tie, to);
      out.curve(Object.fromEntries(Object.entries(t).map(([p, [v, u]]) => [p, [u, v]])), wide * 0.75, ink);
    }
    for (const m of drawn) out.lay(weave(m.name, size, unit), Math.round(left + m.at - size / 2), Math.round(foot + tie), size, size);
    for (const m of f.marks) if (m.dafny) { out.disc(left + m.x, y0 + strip / 2, ring * 1.4, inks.ground); out.disc(left + m.x, y0 + strip / 2, ring, inks.dafny, ring * 0.65); }
  }

  /** A program from its first line to its last, as on the component list, with the rules it calls. */
  function component(id) {
    const out = sheet(inks.ground, COMPONENT), program = programs.get(id), { folds, size, strip, tie, step, top, left, ...at } = componentLayout(program, titles.get(id), words.components?.[id]);
    const rows = lineRows(program);
    out.main = 40;                        // the threads of every kind may stand in one picture
    say(out, at.title, 'serif', inks.ink);
    say(out, at.does, 'sans', inks.soft);
    say(out, at.proved, 'sans', inks.muted);
    say(out, at.site, 'sans', inks.muted);
    folds.forEach((f, k) => stripOf(out, program, rows, f, { left, top: top + k * step, strip, tie, size }));
    return out;
  }
  return { studio, kindOf, weave, palette, stripOf, inks, programs, titles, contract, component, contracts: studio.names(), components: [...programs.keys()] };
}

// Lines set from x with the first one's capitals at `top`; `foot` is where they end.
export function block({ size, lines }, x, top, lead) {
  const y = lines.map((_, i) => Math.round(top + size * 0.7 + i * size * lead));
  return { size, lines, x, y, foot: Math.round(y.at(-1) + size * 0.24) };
}
/** One line that ends at `right`, or starts at `left`, on a baseline. */
export const line = (words, size, y, { left, right }) => ({ size, lines: [words], x: left ?? right - widthOf('sans', words, size), y: [y] });

/**
 * Where a contract's words and picture stand: { question, x, y, size, unit,
 * cell, proved, name, site }. Without a question the function's name stands in
 * its place.
 */
export function contractLayout(name, asked) {
  const { width, height } = CONTRACT, left = 40, room = width - 2 * left;
  const question = block(titled(asked ?? humanise(name), [[58, 1], [54, 1], [50, 1], [48, 2], [45, 2], [42, 2], [39, 2], [36, 3]], room), left, 32, 1.12);
  const code = titled(name, [[21, 1], [19, 1], [17, 1], [15, 1]], room, 'sans');
  const site = line(SITE, 23, height - 60, { right: width - left });
  const proved = line('Proved for every input in Rattle', 27, height - 60, { left });
  const from = question.foot + 16, cell = Math.floor((proved.y[0] - 20 - 20 - from) / ROWS), size = cell * ROWS;
  return { question, proved, site, name: line(name, code.size, height - 28, { left }), cell, size, unit: 2.5, x: Math.round((width - size) / 2), y: from + Math.floor((proved.y[0] - 40 - from - size) / 2) };
}

/**
 * Where a program's words, strips and pictures stand. The list page folds a
 * program at a fixed number of lines; here it is folded so that its rules come
 * out as large as they can, in one strip where that is as good.
 */
export function componentLayout(program, name, sentence) {
  const left = 48, width = COMPONENT.width - 2 * left, height = COMPONENT.height, gap = 10, between = 24, rules = program.marks.filter((m) => !m.dafny).length;
  const title = block(titled(name, [[60, 1], [54, 1], [48, 1], [44, 1], [44, 2]], width), left, 36, 1.12);
  const does = sentence ? block(titled(sentence, [[34, 1], [34, 2], [31, 2], [29, 2]], width, 'sans'), left, title.foot + 18, 1.25) : { size: 30, lines: [], x: left, y: [], foot: title.foot };
  const proved = line(`${rules} ${rules === 1 ? 'function' : 'functions'} proved for every input in Rattle`, 27, height - 34, { left }), site = line(SITE, 27, height - 34, { right: left + width });
  const from = does.foot + 24, room = proved.y[0] - 20 - 22 - from;
  const folded = (count) => {
    const per = Math.max(1, Math.ceil(program.lines / count)), each = (room - between * (count - 1)) / count;
    const cut = (size) => foldStrip(program, { width, per, size, gap });
    const fullest = Math.max(1, ...cut(1).map((f) => f.marks.filter((m) => !m.dafny).length));
    const size = Math.floor(Math.min((width - gap * (fullest - 1)) / fullest, each * 0.4, 150));
    const tie = Math.round(each * 0.15), strip = Math.floor(Math.min(each - tie - size, 260)), step = strip + tie + size + between;
    return { folds: cut(size), size, strip, tie, step, left, top: from + Math.round((room - step * count + between) / 2), title, does, proved, site };
  };
  return [2, 3].map(folded).reduce((best, next) => (next.size > best.size * 1.15 ? next : best), folded(1));
}

// The program's text on its side, each line reading upwards: averaged where
// several lines share a pixel, bars where a line has room.
export function text(out, rows, left, foot, width, tall, ink) {
  const each = width / rows.length, colour = pack(ink), k = 0.82;
  const cover = new Float32Array(Math.ceil(width) * tall);
  const W = Math.ceil(width);
  rows.forEach((row, l) => {
    if (!row) return;
    const end = Math.min(COLS, row[1] & 127), a = (row[0] / COLS) * tall, b = (end / COLS) * tall, dark = WEIGHT[row[1] & 128 ? 2 : 1] * k;
    const x0 = (l + (each > 2 ? 0.2 : 0)) * each, x1 = x0 + each * (each > 2 ? 0.6 : 1);
    for (let y = Math.floor(a); y < Math.min(tall, Math.ceil(b)); y += 1) {
      const cy = Math.min(y + 1, b) - Math.max(y, a);
      for (let x = Math.floor(x0); x < Math.min(W, Math.ceil(x1)); x += 1) cover[y * W + x] += dark * cy * (Math.min(x + 1, x1) - Math.max(x, x0));
    }
  });
  // Eight shades of ink are enough for lines this fine.
  for (let y = 0; y < tall; y += 1) for (let x = 0; x < W; x += 1) if (cover[y * W + x] > 0.02) { const i = (foot - 1 - y) * out.w + left + x; out.px[i] = over(out.px[i], colour, Math.round(Math.min(1, cover[y * W + x]) * 8) / 8); }
}

// ---------------------------------------------------------------------------

export function readExport(folder, wordsFile = fileURLToPath(new URL('../core/plain_words.json', import.meta.url))) {
  const data = (path) => JSON.parse(readFileSync(join(folder, 'api/v1', path), 'utf8')).data;
  const titles = new Map(data('components.json').items.map((row) => [row.organ_id, row.title]));
  return createCards({ titles, words: JSON.parse(readFileSync(wordsFile, 'utf8')), texts: data('rattle/texts.json'), programs: programsById(data('programs.json')), inks: darkInks(readFileSync(join(folder, 'assets/tokens.css'), 'utf8')) });
}

/** Every `of`-th picture from the `turn`-th on, written; the bytes it came to. */
function drawShare(folder, wordsFile, turn, of) {
  const cards = readExport(folder, wordsFile);
  let bytes = 0, k = 0;
  for (const kind of ['contracts', 'components']) for (const name of cards[kind]) {
    if ((k++) % of !== turn) continue;
    const file = png(kind === 'contracts' ? cards.contract(name) : cards.component(name));
    writeFileSync(join(folder, 'share', kind, `${name}.png`), file);
    bytes += file.length;
  }
  return bytes;
}

async function main(given, words, to) {
  if (given === '--families') { if (!words) { console.error('usage: node share_pictures.mjs --families <export folder> [folder to write to]'); return 2; } return (await import('./share_families.mjs')).drawFamilies(resolve(words), to && resolve(to)); }
  if (!given) { console.error('usage: node share_pictures.mjs <export folder> [plain_words.json]'); return 2; }
  const folder = resolve(given), wordsFile = words && resolve(words), { contracts, components } = readExport(folder, wordsFile);
  for (const name of [...contracts, ...components]) if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(name)) throw new Error(`share pictures: ${name} cannot be a file name`);
  for (const kind of ['contracts', 'components']) mkdirSync(join(folder, 'share', kind), { recursive: true });
  // A picture depends on nothing but the export, so any number of threads writes the same files.
  const of = Math.min(6, Math.max(1, availableParallelism() - 1));
  const shares = await Promise.all(Array.from({ length: of }, (_, turn) => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { sharePictures: { folder, wordsFile, turn, of } } });
    worker.once('message', done); worker.once('error', fail);
    worker.once('exit', (code) => { if (code) fail(new Error(`share pictures: a thread ended with ${code}`)); });
  })));
  console.log(`share pictures: ${contracts.length} contracts and ${components.length} components, ${(shares.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);
  return 0;
}
if (!isMainThread && workerData?.sharePictures) { const { folder, wordsFile, turn, of } = workerData.sharePictures; parentPort.postMessage(drawShare(folder, wordsFile, turn, of)); }
else if (isMainThread && process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Not awaited here: share_families.mjs imports this file, which must be finished by then.
  main(...process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => { console.error(error); process.exitCode = 1; });
}
