// Where the picture on /break stands at each moment: a window on the square of
// all inputs, 4,294,967,296 numbers on a side, that draws back from the
// worked examples to the whole square and then goes down to the inputs where
// a changed function is wrong. Pure: no page, no clock.
//
// A window is { x, y, w, h }: its lowest corner and its size, in inputs. The
// input n covers n to n + 1. A line of inputs (one number, with a row for
// each setting of the yes-or-no inputs) keeps y and h as they are.

export const ALL = 4294967296;

const mix = (a, b, k) => a + (b - a) * k;
/** The larger of v and 0, with the corner between them rounded over about s. */
const over0 = (v, s) => (v > 30 * s ? v : v < -30 * s ? 0 : s * Math.log1p(Math.exp(v / s)));
const step = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };

/** One edge of a window of width w about the input `t`, held inside the square. */
function edge(t, w, last, cells) {
  const s = 0.07 * w;
  const low = over0(t + 0.5 - w / 2, s);
  const inside = ALL - w - over0(ALL - w - low, s);
  // The last window stands on whole inputs; the ones just before it lead there.
  return Math.max(0, Math.min(ALL - w, mix(last, inside, step(Math.log(w / cells) / 1.2))));
}

/**
 * The way down to one input. `cells` is how many inputs the last window shows
 * from side to side. Gives the window at any width between that and the whole.
 *   const down = descent({ target: { x, y }, cells, rows });
 *   down.at(w)      down.last      the last window
 */
export function descent({ target, cells, rows = 0 }) {
  const corner = (t) => Math.max(0, Math.min(ALL - cells, Math.round(t + 0.5 - cells / 2)));
  const last = { x: corner(target.x), y: rows ? 0 : corner(target.y), w: cells, h: rows || cells };
  const at = (w0) => {
    const w = Math.max(cells, Math.min(ALL, w0));
    if (w === ALL) return { x: 0, y: 0, w, h: rows || w };
    return { x: edge(target.x, w, last.x, cells), y: rows ? 0 : edge(target.y, w, last.y, cells), w, h: rows || w };
  };
  return { at, last, target, cells, rows };
}

/** Between two windows, along the zoom that has one still point: what is under it never moves. */
export function between(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const w = Math.exp(mix(Math.log(a.w), Math.log(b.w), k)), h = Math.exp(mix(Math.log(a.h), Math.log(b.h), k));
  const s = Math.abs(a.w - b.w) < 1e-9 * a.w ? k : (a.w - w) / (a.w - b.w);
  return { x: mix(a.x, b.x, s), y: mix(a.y, b.y, s), w, h };
}

/** The windows the pictures beside the square show: all, then by powers of ten, then the last. */
export function rungs(cells) {
  const out = [ALL];
  for (let w = 1e9; w > cells * 1.8; w /= 10) out.push(w);
  out.push(cells);
  return out;
}
/** Where a width stands on that ladder: 0 at the top, 2.5 half way (in powers of ten) between rungs 2 and 3. */
export function rungOf(list, w) {
  const i = list.findIndex((r) => w >= r);
  if (i < 0) return list.length - 1;
  if (i === 0) return 0;
  return i - Math.log(w / list[i]) / Math.log(list[i - 1] / list[i]);
}

/** How long the way down takes: the same time for each power of ten. */
export const downMs = (from, to, each = 640) => Math.max(600, Math.abs(Math.log10(from / to)) * each);

const num = (n) => Math.round(n).toLocaleString('en-GB');
/** A width in words: "1 billion", "100 million", "10,000". */
export function widthWords(w) {
  if (w >= 1e9) { const v = w / 1e9; return `${Number.isInteger(v) ? v : v.toFixed(1)} billion`; }
  if (w >= 1e6) { const v = w / 1e6; return `${Number.isInteger(v) ? v : v.toFixed(1)} million`; }
  return num(w);
}

/** Round places for the numbers along an axis: 3 to 6 of them, inside the window. */
export function ticks(from, size, most = 5) {
  const rough = size / most, ten = 10 ** Math.floor(Math.log10(rough));
  const by = Math.max(1, [1, 2, 5, 10].map((m) => m * ten).find((s) => s >= rough));
  const out = [];
  for (let v = Math.ceil(from / by) * by; v < from + size; v += by) out.push(v);
  return out;
}

/** One screen pixel at its nominal size, a 96th of an inch, in kilometres. */
export const PIXEL_KM = 25.4 / 96 / 1e6;
export const EARTH_KM = 12742;
/** How wide the whole square would be with every input drawn `px` pixels wide. */
export const squareKm = (px) => ALL * px * PIXEL_KM;

/**
 * How rare the wrong inputs are, twice: "1 input in 13 thousand
 * trillion", and as a length of time, one second in so many years.
 */
export function rarity(wrong, all) {
  const one = Number(all) / Number(wrong);
  if (one < 1000) {
    const near = one < 10 ? Math.round(one * 10) / 10 : Math.round(one);
    return { one, words: `${Math.abs(one - near) < 1e-6 ? '' : 'about '}1 input in ${near.toLocaleString('en-GB')}`, time: null };
  }
  return { one, words: `1 input in ${roughly(one)}`, time: `one second in ${duration(one)}` };
}
const UNITS = [[1e21, 'billion trillion'], [1e18, 'million trillion'], [1e15, 'thousand trillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']];
const three = (v) => Number(v.toPrecision(v >= 100 ? 3 : 2)).toLocaleString('en-GB');
/** A large number to two or three figures, in words anybody reads the same way. */
export function roughly(n) {
  if (n >= 1e24) { const e = Math.floor(Math.log10(n)); return `${(n / 10 ** e).toFixed(1)} × 10${[...String(e)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')}`; }
  const u = UNITS.find(([v]) => n >= v);
  return u ? `${three(n / u[0])} ${u[1]}` : three(n);
}
const YEAR = 31557600;
export function duration(s) {
  if (s < 1.5) return `${s < 0.1 ? 'less than a tenth of a' : 'about a'} second`;
  if (s < 90) return `${Math.round(s)} seconds`;
  if (s < 5400) return `${Math.round(s / 60)} minutes`;
  if (s < 129600) return `${Math.round(s / 3600)} hours`;
  if (s < 2 * YEAR) return `${Math.round(s / 86400)} days`;
  return `${roughly(s / YEAR)} years`;
}
