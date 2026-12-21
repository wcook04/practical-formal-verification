// Paints one window of the picture on /break, at any zoom, from the regions
// of break-model.js. The cloth of the rest of the site: where the answer is
// no, or low, threads in the kind's colour run down; where it is yes, or
// high, light threads run across. Here the threads are fixed to the inputs,
// so they stream outwards as the window closes in, and in the last window
// each input has a thread, and a square, to itself.
//
// A region is drawn at its true size. A line of wrong inputs that is a
// thousandth of a pixel wide is painted as a thousandth of a pixel, which is
// why nothing shows until the window is small enough.

import { NONE } from './break-regions.js';
import { cut } from './break-model.js';
import { weaveInks } from './thumb-weave.js';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, alpha = 1) => `rgb(${c.map(Math.round).join(' ')} / ${alpha})`;
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
const light = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
export const MONO = 'Menlo, Monaco, "SF Mono", ui-monospace, Consolas, monospace';

let probe = null;
function rgb(el, name) {
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  probe.fillStyle = '#000';
  probe.fillStyle = getComputedStyle(el).getPropertyValue(name).trim() || '#888';
  const v = probe.fillStyle;
  return v.startsWith('#') ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) : v.match(/[\d.]+/g).slice(0, 3).map(Number);
}
/** The colours of one kind of contract, read from the page's tokens. */
export function inksFor(el, kind) {
  const ground = rgb(el, '--page'), ink = rgb(el, '--ink'), red = rgb(el, '--weave-red-glow'), muted = rgb(el, '--muted');
  const known = getComputedStyle(el).getPropertyValue(`--kind-${kind}`).trim();
  const cloth = weaveInks({ ground, ink, kind: rgb(el, known ? `--kind-${kind}` : '--kind-shared') });
  const dark = light(ground) < 0.5;
  return { ground, ink, red, muted, dark, no: cloth.no[0], yes: cloth.yes[0], under: cloth.under, onRed: dark ? ground : [255, 255, 255] };
}

/** How light an answer is drawn, 0 to 1. */
export const levelOf = (value, top) => (value === true ? 1 : typeof value === 'number' ? Math.max(0, Math.min(1, value / top)) : 0);

/**
 * paint(ctx, model, { win, w, h, inks, top, wrong, quiet, cells })
 *   ctx     its origin at the picture's top left corner, in CSS pixels
 *   wrong   0 to 1: how far the wrong inputs are painted in red
 *   quiet   0 to 1: how far everything else draws back towards the ground
 *   letters write each input's answer in its square when there is room
 */
export function paint(ctx, model, { win, w, h, inks, top, wrong = 0, quiet = 0, letters = false, fine = true }) {
  const px = w / win.w, py = h / win.h;
  const back = (c) => mix(c, inks.ground, Math.min(0.9, quiet * (inks.dark ? 0.66 : 0.6)));
  const tone = (t) => back(mix(inks.no, inks.yes, t));
  const X = (x) => (x + 0.5 - win.x) * px, Y = (y) => h - (y + 0.5 - win.y) * py;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.fillStyle = css(tone(0)); ctx.fillRect(0, 0, w, h);
  const own = ramp(px, 7, 11);        // how far each input has a square of its own
  if (!model.pieces) sample(ctx, model, { win, w, h, inks, top, wrong, tone, own });
  else if (own < 1) regions(ctx, model, { win, w, h, X, Y, inks, top, wrong, tone, back, fine });
  if (own > 0) squares(ctx, model, { win, w, h, px, py, inks, top, wrong, quiet, tone, own, letters });
  ctx.restore();
}

function trace(ctx, corners, X, Y) {
  ctx.beginPath();
  corners.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
  ctx.closePath();
}
function regions(ctx, model, { win, w, h, X, Y, inks, top, wrong, tone, back, fine }) {
  const shown = [];
  for (const p of model.pieces) {
    const corners = cut(p.poly, win.x - 0.5, win.y - 0.5, win.w, win.h);
    if (corners.length) shown.push({ p, corners });
  }
  const low = new Path2D(), high = new Path2D();
  const add = (path, corners) => { corners.forEach(([x, y], i) => (i ? path.lineTo(X(x), Y(y)) : path.moveTo(X(x), Y(y)))); path.closePath(); };
  for (const { p, corners } of shown) {
    const { value } = p;
    trace(ctx, corners, X, Y);
    if (typeof value !== 'object') {
      const t = value === true ? 1 : 0;
      ctx.fillStyle = css(value === NONE ? inks.ground : tone(t)); ctx.fill();
      if (value !== NONE) add(t ? high : low, corners);
      continue;
    }
    // A formula: light grows steadily along one direction.
    const at = ([x, y]) => value.a * x + value.b * (model.rows ? y - p.row : y) + value.c;
    const seen = corners.map(at), least = Math.min(...seen), most = Math.max(...seen);
    if (most - least < top / 400) ctx.fillStyle = css(tone(Math.max(0, Math.min(1, most / top))));
    else {
      // Across the page the value is A·left + B·down + C.
      const A = value.a * (win.w / w), B = model.rows ? 0 : -value.b * (win.h / h), D = A * A + B * B;
      const C = value.a * (win.x - 0.5) + (model.rows ? 0 : value.b * (win.y + win.h - 0.5)) + value.c;
      const p0 = (least - C) / D, p1 = (most - C) / D;
      const g = ctx.createLinearGradient(A * p0, B * p0, A * p1, B * p1);
      for (let i = 0; i <= 12; i += 1) g.addColorStop(i / 12, css(tone(Math.max(0, Math.min(1, (least + ((most - least) * i) / 12) / top)))));
      ctx.fillStyle = g;
    }
    ctx.fill();
    // The threads turn where the answer passes half of the largest.
    const f = [value.a, value.b, value.c - (model.rows ? value.b * p.row : 0) - top / 2];
    if (most <= top / 2) add(low, corners); else if (least >= top / 2) add(high, corners);
    else { add(low, half(corners, f, 1)); add(high, half(corners, f, -1)); }
  }
  if (fine) {
    threads(ctx, low, win.x, win.w, w, (at, size, alpha) => { ctx.fillStyle = css(back(inks.under), alpha); ctx.fillRect(at - size / 2, 0, size, h); });
    if (!model.rows) threads(ctx, high, win.y, win.h, h, (at, size, alpha) => { ctx.fillStyle = css(back(inks.no), alpha * 0.8); ctx.fillRect(0, h - at - size / 2, w, size); });
    else { ctx.save(); ctx.clip(high); for (let y = 0; y < h; y += 9) { ctx.fillStyle = css(back(inks.no), 0.8); ctx.fillRect(0, y, w, 1.2); } ctx.restore(); }
  }
  if (model.rows > 1) { ctx.fillStyle = css(inks.ground); for (let r = 1; r < model.rows; r += 1) ctx.fillRect(0, (h * r) / model.rows - 1, w, 2); }
  if (wrong <= 0) return;
  for (const { p, corners } of shown) {
    if (!p.wrong) continue;
    trace(ctx, corners, X, Y);
    ctx.globalAlpha = wrong;
    ctx.fillStyle = p.value === NONE && fine ? stripes(ctx, inks) : css(inks.red);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
const half = (corners, [a, b, c], sign) => {
  const out = [];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length], s = (a * p[0] + b * p[1] + c) * sign, t = (a * q[0] + b * q[1] + c) * sign;
    if (s <= 0) out.push(p);
    if ((s < 0 && t > 0) || (s > 0 && t < 0)) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  });
  return out;
};
/** Gaps between threads at every 2ⁿ inputs, six pixels apart or more; a new set comes in as it gets room. */
function threads(ctx, path, from, size, length, draw) {
  const scale = length / size;
  let by = 1;
  while (by * scale < 6) by *= 2;
  ctx.save(); ctx.clip(path);
  for (let n = Math.ceil(from / by); n * by < from + size; n += 1) {
    const young = n % 2 !== 0 ? ramp(by * scale, 6, 9) : 1;
    if (young > 0) draw((n * by - from) * scale, 1.15, 0.9 * young);
  }
  ctx.restore();
}
let striped = null;
/** No result: red stripes on the ground, as in the pictures on the contract pages. */
function stripes(ctx, inks) {
  const key = `${inks.ground}|${inks.red}`;
  if (striped?.key === key) return striped.pattern;
  const tile = document.createElement('canvas'), n = 14;
  tile.width = tile.height = n;
  const t = tile.getContext('2d');
  t.fillStyle = css(mix(inks.ground, inks.red, 0.2)); t.fillRect(0, 0, n, n);
  t.strokeStyle = css(inks.red); t.lineWidth = 4.4; t.lineCap = 'square';
  for (const s of [-n, 0, n]) { t.beginPath(); t.moveTo(s, n); t.lineTo(s + n, 0); t.stroke(); }
  const pattern = ctx.createPattern(tile, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(0.5));
  striped = { key, pattern };
  return pattern;
}

const show = (v) => (v === undefined ? '×' : v === true ? 'true' : v === false ? 'false' : v.toLocaleString('en-GB'));
/** Close to, every input is a square of its own, with the answer written in it. */
function squares(ctx, model, { win, w, h, px, py, inks, top, wrong, quiet, tone, own, letters }) {
  const x0 = Math.floor(win.x), x1 = Math.min(4294967295, Math.ceil(win.x + win.w) - 1), y0 = Math.floor(win.y), y1 = model.rows ? model.rows - 1 : Math.min(4294967295, Math.ceil(win.y + win.h) - 1);
  const gap = Math.min(2, px * 0.09);
  ctx.save();
  ctx.globalAlpha = own;
  ctx.fillStyle = css(inks.ground); ctx.fillRect(0, 0, w, h);
  const seen = [];
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
    const r = model.read(x, y), left = (x - win.x) * px, up = h - (y + 1 - win.y) * py;
    const t = levelOf(r.value, top), red = r.wrong ? wrong : 0;
    const fill = r.wrong && r.value === undefined && red ? stripes(ctx, inks) : css(mix(tone(t), inks.red, red));
    ctx.fillStyle = fill;
    ctx.fillRect(left + gap / 2, up + gap / 2, px - gap, py - gap);
    seen.push({ r, left, up, t, red });
  }
  const size = Math.min(13, px * 0.4, py * 0.55), into = letters ? ramp(px, 17, 22) : 0;
  if (into > 0 && size > 6) {
    ctx.font = `600 ${size}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const longest = Math.max(...seen.map(({ r }) => show(r.value).length));
    if (ctx.measureText('0'.repeat(longest)).width < px - 4) {
      ctx.globalAlpha = own * into;
      for (const { r, left, up, t, red } of seen) {
        const on = tone(t);
        ctx.fillStyle = red > 0.5 ? css(r.value === undefined ? inks.ink : inks.onRed) : css(light(on) > 0.55 ? mix(on, [20, 14, 24], 0.72) : mix(on, [255, 246, 230], quiet ? 0.42 : 0.7));
        ctx.fillText(show(r.value), left + px / 2, up + py / 2 + size * 0.06);
      }
    }
  }
  ctx.restore();
}
/** For a contract this page cannot cut into regions: one input at the middle of each block. */
function sample(ctx, model, { win, w, h, inks, top, wrong, tone, own }) {
  if (own >= 1) return;
  const step = 5;
  for (let j = 0; j < h; j += step) for (let i = 0; i < w; i += step) {
    const r = model.read(Math.min(4294967295, Math.floor(win.x + ((i + step / 2) / w) * win.w)), Math.min(model.rows ? model.rows - 1 : 4294967295, Math.max(0, Math.floor(win.y + ((h - j - step / 2) / h) * win.h))));
    ctx.fillStyle = css(mix(tone(levelOf(r.value, top)), inks.red, r.wrong ? wrong : 0));
    ctx.fillRect(i, j, step - 0.6, step);
  }
}
export { css, mix, ramp };
