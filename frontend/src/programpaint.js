// A Python file drawn as it is written: one row of pixels for one line of
// text. The map's programs and the component page both draw through this, so
// they show the same file the same way. No state and no layout of a page.
//
//   tokenRuns(text)                 per line, [[column, length, class], ...]
//   lineFacts(text)                 { runs, held, starts }: held[i] is true where line i
//                                   begins inside a string or an open bracket
//   functionEnd(facts, line)        the last line of the function defined at `line`
//   paintStrip(rows, { ink, dark }) a canvas, `cols` wide, one pixel a line
//   spread(want, h, top, bottom)    places in order, each as near its wish as fits
//   tiePath(x1, y1, x2, y2)         the four points of the curve from a line to its contract
//
// A row for paintStrip is runs as above, the same packed three bytes a run, or
// a shape of two bytes: first column, then end column plus 128 when the whole
// line is comment or documentation; 0, 0 is a blank line.

export const CLASSES = ['', 'code', 'comment', 'string', 'keyword', 'name', 'number'];
/** How much ink each class has when a file is drawn too small to read. */
export const WEIGHT = [0, 0.62, 0.28, 0.46, 0.78, 1, 0.62];
export const COLS = 92;

const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const STRING = /[rRbBuUfF]{0,2}("""|'''|"|')/y;
const WORD = /[\p{L}_][\p{L}\p{N}_]*/uy;
const NUMBER = /(?:0[xXbBoO][\da-fA-F_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[jJ]?)/y;

export function lineFacts(text) {
  const src = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n$/, '');
  const starts = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) starts.push(i + 1);
  const n = starts.length;
  const runs = Array.from({ length: n }, () => []), held = new Uint8Array(n);
  const endOf = (l) => (l + 1 < n ? starts[l + 1] - 1 : src.length);
  let line = 0;
  // Runs of one class that touch, or are one space apart, are one run.
  const add = (from, to, cls) => {
    while (from < to) {
      const end = Math.min(to, endOf(line));
      let a = from - starts[line];
      while (a < end - starts[line] && (src[starts[line] + a] === ' ' || src[starts[line] + a] === '\t')) a += 1;
      const b = end - starts[line];
      if (b > a) {
        const row = runs[line], last = row.at(-1);
        if (last && last[2] === cls && a - (last[0] + last[1]) <= 1) last[1] = b - last[0]; else row.push([a, b - a, cls]);
      }
      if (to <= endOf(line)) return;
      from = endOf(line) + 1; line += 1; held[line] = 1;
    }
  };
  let i = 0, depth = 0, fresh = true, before = '';
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { i += 1; line += 1; if (depth > 0 || src[i - 2] === '\\') held[line] = 1; else fresh = true; continue; }
    if (c === ' ' || c === '\t' || c === '\\' || c === '\f') { i += 1; continue; }
    if (c === '#') { const to = endOf(line); add(i, to, 2); i = to; continue; }
    STRING.lastIndex = i;
    const s = STRING.exec(src);
    if (s) {
      const quote = s[1];
      let to = i + s[0].length;
      while (to < src.length && !src.startsWith(quote, to) && !(quote.length === 1 && src[to] === '\n')) to += src[to] === '\\' ? 2 : 1;
      to = Math.min(src.length, to + quote.length);
      add(i, to, fresh && quote.length === 3 ? 2 : 3);
      i = to; fresh = false; before = '';
      continue;
    }
    WORD.lastIndex = NUMBER.lastIndex = i;
    const w = WORD.exec(src);
    const num = w ? null : NUMBER.exec(src);
    const tok = w?.[0] ?? num?.[0] ?? c;
    add(i, i + tok.length, w ? (KEYWORDS.has(tok) ? 4 : before === 'def' || before === 'class' ? 5 : 1) : num ? 6 : 1);
    if (!w && !num) { if ('([{'.includes(c)) depth += 1; else if (')]}'.includes(c)) depth = Math.max(0, depth - 1); }
    before = tok; fresh = false; i += tok.length;
  }
  return { runs, held, starts, text: src };
}

export const tokenRuns = (text) => lineFacts(text).runs;

/** The last line of the function defined at `line` (counted from 1): the block that is indented under it. */
export function functionEnd({ runs, held }, line) {
  // A decorated function is recorded at its decorator: go down to the def.
  let at = line - 1;
  const indent = runs[at]?.[0]?.[0] ?? 0;
  while (at + 1 < runs.length && (held[at] || !runs[at].some((r) => r[2] === 5)) && at - line < 40) at += 1;
  let end = at + 1;
  for (let l = at + 1; l < runs.length; l += 1) {
    if (!runs[l].length) continue;
    if (!held[l]) {
      if (runs[l][0][0] <= indent && runs[l][0][2] !== 2) break;
      if (runs[l][0][0] <= indent) continue;          // a comment further out may belong to what follows
    }
    end = l + 1;
  }
  return end;
}

/** One pixel a line. `rows[i]` in any of the three forms above; null draws nothing. */
export function paintStrip(rows, { cols = COLS, ink = '#000', dark = false, canvas = null } = {}) {
  const c = canvas ?? document.createElement('canvas');
  c.width = cols; c.height = Math.max(1, rows.length);
  const g = c.getContext('2d');
  g.clearRect(0, 0, cols, c.height);
  g.fillStyle = ink;
  const k = dark ? 0.82 : 0.78;
  const bar = (l, a, w, cls) => { if (w > 0 && a < cols) { g.globalAlpha = WEIGHT[cls] * k; g.fillRect(a, l, Math.min(w, cols - a), 1); } };
  rows.forEach((row, l) => {
    if (!row?.length) return;
    if (typeof row[0] !== 'number') for (const [a, w, cls] of row) bar(l, a, w, cls);
    else if (row.length === 2) { const end = row[1] & 127; bar(l, row[0], end - row[0], row[1] & 128 ? 2 : 1); } else for (let i = 0; i + 2 < row.length; i += 3) bar(l, row[i], row[i + 1], row[i + 2]);
  });
  g.globalAlpha = 1;
  return c;
}

/**
 * Centres for boxes in order down a column, none overlapping, each as near
 * its wish as the others allow. `h` is one height, or one for each box.
 */
export function spread(want, h, top, bottom) {
  const n = want.length, tall = (k) => (typeof h === 'number' ? h : h[k]);
  const before = [];                       // from the first centre to centre k, boxes touching
  for (let k = 0, sum = 0; k < n; k += 1) { if (k) sum += (tall(k - 1) + tall(k)) / 2; before.push(sum); }
  const blocks = [];
  want.forEach((y, k) => {
    let v = { sum: y - before[k], n: 1 };
    while (blocks.length && blocks.at(-1).sum / blocks.at(-1).n >= v.sum / v.n) { const o = blocks.pop(); v = { sum: v.sum + o.sum, n: v.n + o.n }; }
    blocks.push(v);
  });
  const out = blocks.flatMap((v) => Array(v.n).fill(v.sum / v.n));
  const lo = top + (n ? tall(0) / 2 : 0), hi = Math.max(lo, bottom - (n ? before[n - 1] + tall(n - 1) / 2 : 0));
  return out.map((z, k) => Math.max(lo, Math.min(hi, z)) + before[k]);
}

/** Leaves and arrives level, so the end of a tie always points at its line. */
export function tiePath(x1, y1, x2, y2) {
  const m = (x1 + x2) / 2;
  return { a: [x1, y1], b: [m, y1], c: [m, y2], d: [x2, y2] };
}
export const tieData = (x1, y1, x2, y2) => { const t = tiePath(x1, y1, x2, y2); return `M${t.a}C${t.b} ${t.c} ${t.d}`; };
