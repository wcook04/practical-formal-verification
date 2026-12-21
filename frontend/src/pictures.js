// The picture of every input of one contract: each place in it is one set of
// inputs (or a block of sets the function treats alike), coloured by the
// result. Laid out by thumb-layout.js, the same layout as the small pictures
// elsewhere on the site, so the two are recognisably one picture.
//
//   const p = inputPicture({ contract, examples, given, onPick });
//   p.set(inputs)            move the marker
//   p.change(changed)        hatch where a changed function breaks the rule
//   p.el, p.destroy()
//
// Pointing reads a place out, a click or drag loads it, and the arrow keys
// step from place to place. The whole picture is filled at once.

import { segmented } from './controls.js';
import { h, put, svg } from './dom.js';
import { compileBody, wrongAt } from './instrument-check.js';
import { domainWords, inputWords, num, show } from './instrument-words.js';
import { EASE, MS, tween } from './motion.js';
import { freeOf, heldFor, windowFor } from './pictures-window.js';
import { U32_MAX } from './rattle-eval.js';
import { ruleModel } from './thumb-layout.js';
import { threadPitch, weaveInks, weavePicture } from './thumb-weave.js';

const MONO = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const ruler = document.createElement('canvas').getContext('2d');
const widthOf = (text, font = MONO) => { ruler.font = font; return ruler.measureText(text).width; };
const fit = (text, room) => { if (widthOf(text) <= room) return text; let t = text; while (t.length > 1 && widthOf(`${t}…`) > room) t = t.slice(0, -1); return `${t}…`; };

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c) => `rgb(${c.join()})`;
const light = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
function rgb(el, name) {
  ruler.fillStyle = '#000';
  ruler.fillStyle = getComputedStyle(el).getPropertyValue(name).trim() || '#888';
  const v = ruler.fillStyle;
  return v.startsWith('#') ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) : v.match(/[\d.]+/g).slice(0, 3).map(Number);
}

/** Runs of neighbouring columns (or rows) that share their cell on level `i`. */
function runsOf(list, levels, i) {
  const outer = levels.map((l, k) => k).filter((k) => k <= i && levels[k].axis === levels[i].axis);
  const out = [];
  for (const p of list) {
    const key = outer.map((k) => p.picks[k]).join();
    const last = out.at(-1);
    if (last?.key === key) last.end = p.end; else out.push({ key, start: p.start, end: p.end, k: p.picks[i] });
  }
  return out;
}
/** The ways to write one cell of an axis, longest first. */
function wordings(level) {
  if (level.type === 'bool' || level.kind === 'bool') return [level.cells.map((c) => String(c.from))];
  if (level.kind === 'relation') return [level.cells.map((c) => c.label), ['<', '=', '>']];
  return [level.cells.map((c) => (c.from === c.to ? num(c.from) : c.to === U32_MAX ? `${num(c.from)} or more` : `${num(c.from)} to ${num(c.to)}`)),
    level.cells.map((c) => (c.from === c.to ? num(c.from) : c.to === U32_MAX ? `≥ ${num(c.from)}` : `${num(c.from)}–${num(c.to)}`))];
}

/** What the cells of a repeating axis are, in the order they are drawn. */
function inTurn(level, room) {
  return [...wordings(level).map((w) => `, ${w.join(', ')} in turn`), ', in turn'].find((t) => widthOf(t) <= room) ?? '';
}

export function inputPicture({ contract, examples, given: first, onPick, under = null, kind = 'other' }) {
  let given = first, changed = null, view = 'main', near = null, hold = null, model = null, wrong = null, inks = null;
  let dragging = false;
  let box = { x: 0, y: 0, w: 0, h: 0 }, marker = null, glide = null, hovered = null, alive = true;
  const plain = compileBody(contract);
  const domain = domainWords(contract);
  const free = freeOf(contract);
  hold = heldFor(contract, examples, given);

  const canvas = h('canvas', { class: 'pic__fill', 'aria-hidden': 'true' });
  const over = svg('svg', { class: 'pic__over', 'aria-hidden': 'true' });
  const axes = svg('g', {}), dots = svg('g', {}), cross = svg('g', { class: 'pic__cross' });
  over.append(axes, dots, cross);
  const stage = h('div', { class: 'pic__stage', tabindex: '0', role: 'group', 'aria-roledescription': 'picture of the inputs' }, canvas, over);
  const says = h('p', { class: 'pic__says' });
  const readout = h('p', { class: 'pic__read', 'aria-live': 'polite' });
  const legend = h('div', { class: 'pic__legend' });
  const tools = h('div', { class: 'pic__tools' });
  const title = h('h2', { class: 'sr-only' }, 'Every input at once');
  const el = h('figure', { class: 'pic', 'aria-label': 'Every input, coloured by the result' }, title, says, stage, under, readout, legend, tools);

  // Which stretch of a plane to draw, and which inputs to hold still.
  const views = free.length ? segmented({ label: 'Which part of the picture to draw', value: view, onChange: (v) => { view = v; near = null; rebuild(); },
    options: [{ value: 'main', label: 'Where the answer changes' }, { value: 'all', label: 'Every value' }, { value: 'near', label: 'Around this input' }] }) : null;
  const pairs = free.length > 2 ? free.flatMap((a, i) => free.slice(i + 1).map((b) => [a, b])) : [];
  const axisPick = pairs.length ? segmented({ label: 'The two inputs drawn as axes', value: pairs.findIndex((p) => p.every((n) => !hold.includes(n))), onChange: (i) => { hold = free.filter((n) => !pairs[i].includes(n)); near = null; rebuild(); },
    options: pairs.map(([a, b], i) => ({ value: i, label: `${a}, ${b}` })) }) : null;
  if (views) tools.append(views);
  if (axisPick) tools.append(h('div', { class: 'pic__axes' }, h('span', {}, 'Axes'), axisPick));

  // The stretch drawn first. It stays while it holds the input in the table; an
  // example gets the stretch that opens for it, and a number typed outside
  // moves or widens it. The ends of the axes say which one it is.
  let stretch = { of: '', w: null };
  function stretchNow() {
    if (!free.length) return null;
    const held = heldNow(), of = JSON.stringify(held), told = examples.some((e) => contract.inputs.every((x) => e[x.name] === given[x.name]));
    if (stretch.of === of && (dragging || !told) && ruleModel(contract, { held, window: stretch.w }).place(given).inside) return stretch.w;
    stretch = { of, w: windowFor(contract, examples, given, held, told ? undefined : 1 / 4) };
    return stretch.w;
  }
  function windowNow() {
    if (view === 'all') return { x: [0, U32_MAX], y: [0, U32_MAX] };
    if (view !== 'near') return stretchNow();
    const names = free.filter((n) => !hold?.includes(n));
    const inside = near && names.every((n, i) => given[n] >= near[i ? 'y' : 'x'][0] && given[n] <= near[i ? 'y' : 'x'][1]);
    if (!inside) {
      const around = (v) => { const lo = Math.max(0, Math.min(U32_MAX - 24, v - 12)); return [lo, lo + 24]; };
      near = { x: around(given[names[0]] ?? 0), y: around(given[names[1]] ?? 0) };
    }
    return near;
  }
  const heldNow = () => (hold ? Object.fromEntries(hold.map((n) => [n, given[n]])) : {});
  let builtFor = '';
  function rebuild() {
    const w = windowNow();
    builtFor = JSON.stringify([heldNow(), w]);
    model = ruleModel(contract, { held: heldNow(), also: changed ? [changed] : [], window: w });
    wrong = changed ? wrongAt(contract, changed) : null;
    layout();
  }

  /* Axes ------------------------------------------------------------------ */
  // Each split of the picture has a track beside it: a bar over the part
  // where a true-or-false input is true, or the numbers a stretch covers,
  // with the input's name along it. The first input split on is outermost.
  const TRACK = { bar: 7, text: 15 }, APART = 7;
  function tracks(axis, length) {
    const list = axis === 'x' ? model.columns : model.rows;
    const out = [];
    const deep = model.levels.map((l, i) => i).filter((i) => model.levels[i].axis === axis);
    for (const i of [...deep].reverse()) {
      const level = model.levels[i], runs = runsOf(list, model.levels, i);
      const words = wordings(level).find((w) => runs.every((r) => widthOf(w[r.k]) + 6 <= (r.end - r.start) * length)) ?? null;
      // Labels that repeat and do not fit are written once, after the name.
      const turns = !words && runs.length > level.cells.length;
      const some = words || turns || level.kind === 'bool' ? null : wordings(level).at(-1);
      out.push({ level, runs, words: words ?? some, crowded: !words && Boolean(some), name: turns ? `${level.name}${inTurn(level, length - widthOf(level.name) - 12)}` : level.name, size: TRACK.bar + (words || some ? TRACK.text : 0) + TRACK.text + APART });
    }
    const { plane } = model;
    if (plane?.kind === 'order') {
      const name = axis === 'x' ? plane.x : plane.y;
      const runs = list.flatMap((p) => plane.cells.map((c, k) => ({ k, start: p.start + (p.end - p.start) * c.start, end: p.start + (p.end - p.start) * c.end })));
      const level = { kind: 'cut', cells: plane.cells };
      const words = wordings(level).find((w) => runs.every((r) => widthOf(w[r.k]) + 6 <= (r.end - r.start) * length));
      const alone = plane.cells.length === 1;
      out.unshift({ level, runs, words: alone ? null : words ?? wordings(level).at(-1), crowded: !words, name: alone ? `${name}, 0 to ${num(U32_MAX)}` : `${name}, a whole number`, size: TRACK.bar + (alone ? 0 : TRACK.text) + TRACK.text + APART });
    } else if (plane && (axis === 'x' || plane.kind === 'field')) {
      out.unshift({ scale: axis === 'x' ? plane.xScale : plane.yScale, name: `${axis === 'x' ? plane.x : plane.y}, a whole number`, size: 5 + TRACK.text * 2 + 4, list });
    } else if (plane) {
      out.unshift({ height: true, name: 'the result', size: 5 + TRACK.text * 2 + 4, list });
    }
    return out;
  }
  function ticksOf(scale, length) {
    if (scale.type === 'ends') return [...scale.values.slice(0, scale.values.length / 2).map((v) => [v, num(v)]), [U32_MAX, num(U32_MAX), 'end']];
    const wanted = [[scale.lo, 'start'], [scale.hi, 'end']];
    const inCode = [...new Set([...contract.text.matchAll(/\b\d+\b/g)].map((m) => Number(m[0])))].filter((v) => v > scale.lo && v < scale.hi).sort((a, b) => a - b);
    const extra = view === 'near' ? Array.from({ length: Math.floor((scale.hi - scale.lo) / 6) }, (_, i) => scale.lo + 6 * (i + 1)).filter((v) => v < scale.hi) : inCode.length ? inCode : [Math.round((scale.lo + scale.hi) / 2)];
    const out = wanted.map(([v, a]) => [v, num(v), a]);
    const taken = out.map(([v, t, a]) => { const w = widthOf(t), p = scale.pos(v) * length; return a === 'start' ? [Math.min(0, p), p + w] : [length - w, length]; });
    for (const v of extra) {
      const w = widthOf(num(v)) / 2 + 5, p = scale.pos(v) * length;
      if (taken.every(([a, b]) => p + w < a || p - w > b)) { out.push([v, num(v), 'middle']); taken.push([p - w, p + w]); }
    }
    return out;
  }
  function drawTrack(track, axis, offset) {
    // Written for a horizontal axis; the vertical one is the same drawing turned.
    const long = axis === 'x' ? box.w : box.h;
    const g = svg('g', { transform: axis === 'x' ? `translate(${box.x} ${box.y + box.h + offset})` : `translate(${box.x - offset} ${box.y + box.h}) rotate(-90)` });
    const sign = axis === 'x' ? 1 : -1;
    const text = (x, y, words, attrs = {}) => g.append(svg('text', { x, y: sign > 0 ? y + 9 : -y - 4, 'text-anchor': 'middle', ...attrs }, words));
    const line = (a, b, y, cls) => g.append(svg('line', { x1: a, x2: b, y1: sign * y, y2: sign * y, class: cls }));
    let below = TRACK.bar;
    if (track.runs) {
      let edge = -1e9;
      for (const r of track.runs) {
        const a = r.start * long, b = r.end * long;
        const cell = track.level.cells[r.k];
        line(a + Math.min(1.5, (b - a) / 6), b - Math.min(1.5, (b - a) / 6), 3.5, track.level.kind === 'bool' ? (cell.from ? 'pic__bar' : 'pic__thin') : 'pic__thin');
        if (!track.words) continue;
        const w = widthOf(track.words[r.k]) / 2 + 4, at = Math.max(w - 4, Math.min(long - w + 4, (a + b) / 2));
        if (track.crowded && (at - w < edge || w * 2 - 4 > (b - a) * 2.6)) continue;
        text(at, below, track.words[r.k], { class: `pic__cell${track.level.kind === 'bool' && cell.from ? ' is-true' : ''}` });
        edge = at + w;
      }
      if (track.words) below += TRACK.text;
    } else {
      const tick = (at, words, anchor) => { g.append(svg('line', { x1: at, x2: at, y1: 0, y2: sign * 4, class: 'pic__thin' })); text(at, below - 1, words, { class: 'pic__cell', 'text-anchor': anchor }); };;
      const panels = track.list.map((p) => [p.start * long, p.end * long]).filter(([a, b], i) => i === 0 || b - a > 150);
      for (const [a, b] of panels) {
        if (track.scale) for (const [v, words, anchor] of ticksOf(track.scale, b - a)) tick(a + track.scale.pos(v) * (b - a), words, anchor ?? 'middle');
        else {
          tick(a + 3, '0', 'start');
          const top = model.codes.length ? model.codes.at(-1) : model.plane.xScale.type === 'ends' ? U32_MAX : model.top;
          if (top) tick(b - 3, num(top), 'end');
        }
      }
      below += TRACK.text;
    }
    const cut = track.name.indexOf(', '), caption = svg('text', { x: long / 2, y: sign > 0 ? below + 9 : -below - 4, 'text-anchor': 'middle', class: 'pic__name' });
    if (track.height) caption.append(svg('tspan', { class: 'pic__words' }, track.name));
    else if (cut < 0) caption.append(fit(track.name, long));
    else caption.append(fit(track.name.slice(0, cut), long - widthOf(track.name.slice(cut))), svg('tspan', { class: 'pic__words' }, track.name.slice(cut)));
    g.append(caption);
    axes.append(g);
  }

  /* Size, then the fill ------------------------------------------------------ */
  function layout() {
    if (!alive || !stage.isConnected) return;
    const W = stage.clientWidth;
    if (!W) return;
    const { plane } = model;
    const rows = model.rows.length;
    const guess = Math.min(560, W * 0.85);
    const left = tracks('y', guess);
    const yW = left.reduce((n, t) => n + t.size, 0);
    const w0 = W - yW - 2;
    const most = Math.max(420, Math.min(860, innerHeight - 330));
    let hgt = plane?.kind === 'line' ? Math.min(most, w0, Math.max(340, rows * 100))
      : rows === 1 && !plane ? Math.min(220, w0) : Math.min(most, w0);
    // Many tracks beside a picture leave it narrow; it is then drawn taller.
    if (!plane && rows > 4) hgt = Math.min(most, Math.max(w0, 400));
    if (plane && plane.kind !== 'line' && rows > model.columns.length) hgt = Math.min(most, w0 * 1.15);
    const wide = plane && plane.kind !== 'line' && model.columns.length === rows ? Math.min(w0, hgt) : w0;
    box = { x: yW, y: 6, w: Math.round(wide), h: Math.round(hgt) };
    const below = tracks('x', box.w);
    const H = box.y + box.h + below.reduce((n, t) => n + t.size, 0) + 4;
    stage.style.height = `${H}px`;
    over.setAttribute('viewBox', `0 0 ${W} ${H}`);
    over.setAttribute('width', W); over.setAttribute('height', H);
    axes.replaceChildren();
    let at = 0;
    for (const t of tracks('y', box.h)) { drawTrack(t, 'y', at); at += t.size; }
    at = 0;
    for (const t of below) { drawTrack(t, 'x', at); at += t.size; }
    axes.append(svg('rect', { x: box.x - 0.5, y: box.y - 0.5, width: box.w + 1, height: box.h + 1, class: 'pic__edge' }));
    paint();
    words();
    place(false);
  }

  // The cloth. Where the answer is no, or low, threads in the kind's colour run
  // down; where it is yes, or high, light threads run across. A thread runs on
  // for as long as the answer stays the same.
  let sampled = 0, seenWrong = 0;
  function dye() {
    const ground = rgb(el, '--page'), ink = rgb(el, '--ink'), red = rgb(el, '--weave-red-glow');
    const dark = light(ground) < 0.5;
    const token = getComputedStyle(el).getPropertyValue(`--kind-${kind}`).trim() ? rgb(el, `--kind-${kind}`) : rgb(el, '--kind-shared');
    const palette = { ground, ink, kind: token, dark };
    const cloth1 = weaveInks(palette);
    const top = model.codes.length > 1 ? model.codes.length - 1 : 0;
    const level = (v) => (v === true ? 1 : v === false || v === undefined ? 0 : top ? Math.max(0, model.codes.indexOf(v)) / top : Math.max(0, Math.min(1, model.height(v))));
    // Between no and yes the thread goes over in even steps, 24 of them.
    const known = new Map();
    const thread = (t) => { const k = Math.round(t * 24); if (!known.has(k)) known.set(k, cloth1.no.map((c, i) => mix(c, cloth1.yes[i], k / 24))); return known.get(k); };
    return { ground, ink, red, palette, level, thread, under: cloth1.under, bed: cloth1.no[0], solid: (v) => thread(level(v))[0] };
  }
  const hash = (a, b) => { let t = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) % 3; };
  function paint() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.w * dpr); canvas.height = Math.round(box.h * dpr);
    Object.assign(canvas.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    const ctx = canvas.getContext('2d');
    inks = dye();
    const { plane, columns, rows } = model;
    const PW = canvas.width, PH = canvas.height;
    sampled = 0; seenWrong = 0;
    ctx.fillStyle = css(plane ? inks.ground : inks.under); ctx.fillRect(0, 0, PW, PH);
    const X = (u) => Math.round(u * PW), Y = (u) => PH - Math.round(u * PH);
    if (!plane) { cloth(ctx, X, Y, dpr); return; }
    const gap = columns.length * rows.length > 1 ? Math.round(2 * dpr) : 0;
    for (const row of rows) for (const column of columns) {
      const x0 = X(column.start) + (column.start ? gap : 0), x1 = X(column.end) - (column.end < 1 ? gap : 0);
      const y0 = Y(row.end) + (row.end < 1 ? gap : 0), y1 = Y(row.start) - (row.start ? gap : 0);
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      const E = model.valuesOf(column, row);
      spread(ctx, E, x0, y0, x1 - x0, y1 - y0, dpr);
    }
  }
  /** Blocks with one answer each, woven thread by thread. */
  function cloth(ctx, X, Y, dpr) {
    const { columns, rows } = model;
    const W = columns.length, H = rows.length;
    // Rows from the top down, as the threads are laid.
    const x = columns.map((c) => [X(c.start), X(c.end)]), y = [...rows].reverse().map((r) => [Y(r.end), Y(r.start)]);
    const bad = [];
    for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
      const E = model.valuesOf(columns[i], rows[H - 1 - j]);
      const b = Boolean(wrong?.(E));
      if (b) seenWrong += 1;
      bad.push(b);
    }
    ctx.putImageData(new ImageData(weavePicture(model, { w: canvas.width, h: canvas.height, unit: dpr, palette: inks.palette }), canvas.width, canvas.height), 0, 0);
    if (wrong) {
      const stripes = warning(ctx, dpr);
      bad.forEach((b, k) => { if (!b) return; const [a, c] = x[k % W], [d, e] = y[Math.floor(k / W)]; ctx.fillStyle = Math.min(c - a, e - d) < 7 * dpr ? css(inks.red) : stripes; ctx.fillRect(a, d, Math.max(2 * dpr, c - a), Math.max(2 * dpr, e - d)); });
    }
    // Where there is room the answer is written on the cloth, so that it needs no key.
    if (W * H > 64) return;
    ctx.font = `600 ${11 * dpr}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const spots = examples.map((e) => model.place(e)).filter((p) => p.inside).map((p) => [p.x * canvas.width, (1 - p.y) * canvas.height]);
    for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
      if (bad[j * W + i]) continue;
      const word = show(plain(model.valuesOf(columns[i], rows[H - 1 - j]))), w = ctx.measureText(word).width + 10 * dpr, h1 = 17 * dpr;
      if (x[i][1] - x[i][0] < w + 14 * dpr || y[j][1] - y[j][0] < h1 + 12 * dpr) continue;
      // Top left, or the first corner that no worked example stands in.
      const edge = 6 * dpr, corners = [[x[i][0] + edge, y[j][0] + edge], [x[i][0] + edge, y[j][1] - edge - h1], [x[i][1] - edge - w, y[j][0] + edge], [x[i][1] - edge - w, y[j][1] - edge - h1], [(x[i][0] + x[i][1] - w) / 2, (y[j][0] + y[j][1] - h1) / 2]];
      const free = corners.find(([p, q]) => !spots.some(([u, v]) => u > p - 8 * dpr && u < p + w + 8 * dpr && v > q - 8 * dpr && v < q + h1 + 8 * dpr));
      if (!free) continue;
      const [a, b] = free;
      ctx.fillStyle = css(inks.ground); ctx.beginPath(); ctx.roundRect(a, b, w, h1, 4 * dpr); ctx.fill();
      ctx.fillStyle = css(inks.ink); ctx.fillText(word, a + w / 2, b + h1 / 2 + dpr * 0.5);
    }
  }
  /** Warning ink: red stripes on the ground, one pattern over the whole picture. */
  function warning(ctx, dpr) {
    const tile = document.createElement('canvas'), step = Math.round(7 * dpr);
    tile.width = tile.height = step;
    const t = tile.getContext('2d');
    t.fillStyle = css(inks.ground); t.fillRect(0, 0, step, step);
    t.strokeStyle = css(inks.red); t.lineWidth = 2.2 * dpr; t.lineCap = 'square';
    for (const s of [-step, 0, step]) { t.beginPath(); t.moveTo(s, step); t.lineTo(s + step, 0); t.stroke(); }
    return ctx.createPattern(tile, 'repeat');
  }
  /**
   * One plane, point by point: two inputs compared with each other (exact on
   * each side of the diagonal), two inputs in a sum, or one input with the
   * result as its height. The same threads run through it.
   */
  function spread(ctx, E, x0, y0, w, hh, dpr) {
    const { plane } = model;
    const image = ctx.createImageData(w, hh), out = new Uint32Array(image.data.buffer);
    const pack = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
    const ground = pack(inks.ground), red = pack(inks.red), under = pack(inks.under), quiet = pack(mix(inks.ground, inks.ink, 0.06)), bed = pack(inks.bed);
    const inkOf = new Map();
    // Where the result changes by small steps the gaps are a step darker than the
    // threads beside them; a dark gap would draw a contour that is not in the rule.
    const shaded = contract.result !== 'bool' && !(model.codes.length && model.codes.length <= 12);
    const dyed = (v) => { let c = inkOf.get(v); if (!c) { const t = inks.level(v), shade = inks.thread(t); c = { over: t > 0.5, tones: shade.map(pack), gap: shaded ? pack(mix(shade[0], inks.under, 0.2)) : t > 0.5 ? bed : under }; if (inkOf.size < 4000) inkOf.set(v, c); } return c; };
    const stripe = (i, j) => ((x0 + i + y0 + j) % Math.round(7 * dpr) < Math.round(3 * dpr) ? red : ground);
    const pitch = threadPitch(w / dpr) * dpr, slit = Math.max(1, Math.round(1.1 * dpr));
    const ix = model.index(plane.x), iy = plane.y ? model.index(plane.y) : -1;
    if (plane.kind === 'line') {
      const { xScale } = plane, n = xScale.values?.length ?? w, light1 = pack(inks.thread(1)[0]);
      for (let k = 0; k < n; k += 1) {
        const [a, b] = xScale.values ? xScale.cell(k) : [k / w, (k + 1) / w];
        E[ix] = xScale.values ? xScale.values[k] : xScale.value((k + 0.5) / w);
        const top = Math.round((1 - Math.max(0, Math.min(1, model.height(plain(E))))) * hh), off = Boolean(wrong?.(E));
        if (off) seenWrong += 1;
        const { tones } = dyed(false), xa = Math.round(a * w), xb = Math.max(xa + 1, Math.round(b * w)), cut = Math.min(top, hh - Math.round(3 * dpr));
        for (let i = xa; i < xb && i < w; i += 1) {
          const seam = xScale.values ? i - xa < slit && xb - xa > 5 * dpr : i % Math.round(pitch) < slit;
          for (let j = 0; j < hh; j += 1) out[j * w + i] = off ? stripe(i, j) : j < cut ? quiet : j < cut + 3 * dpr ? light1 : seam ? under : tones[hash(xScale.values ? k : Math.floor(i / pitch), 11)];
        }
      }
      sampled += n;
      if (xScale.gap) for (let i = Math.round(xScale.gap[0] * w); i < Math.round(xScale.gap[1] * w); i += 1) for (let j = 0; j < hh; j += 1) out[j * w + i] = ground;
      ctx.putImageData(image, x0, y0);
      return;
    }
    const equal = plane.kind === 'order';
    // Each whole number has its own square where they fit, and otherwise one pair stands at each point.
    const xs = new Float64Array(w), ys = new Float64Array(hh), ci = new Int32Array(w), cj = new Int32Array(hh);
    const { xScale, yScale } = plane;
    if (equal) {
      const cellAt = (u) => Math.max(0, plane.cells.findIndex((c) => u < c.end));
      for (let i = 0; i < w; i += 1) ci[i] = cellAt((i + 0.5) / w);
      for (let j = 0; j < hh; j += 1) cj[j] = cellAt((hh - j - 0.5) / hh);
    } else {
      for (let i = 0; i < w; i += 1) xs[i] = xScale.value((i + 0.5) / w);
      for (let j = 0; j < hh; j += 1) ys[j] = yScale.value((hh - j - 0.5) / hh);
    }
    const squares = !equal && xScale.values && yScale.values && w / xScale.values.length >= 7 * dpr;
    const band = equal ? equalBand(E, ix, iy) : 0;
    let lastE = null, lastV, lastBad = false, had = '';
    for (let j = 0; j < hh; j += 1) {
      const vRow = Math.floor(j / pitch), rowSlit = j % pitch < slit;
      for (let i = 0; i < w; i += 1) {
        if (equal) {
          const c = plane.cells[ci[i]], d = plane.cells[cj[j]];
          let key = ci[i] * 97 + cj[j], a = c.from, b = d.from;
          if (c === d && c.from !== c.to) {
            const u = ((i + 0.5) / w - c.start) / (c.end - c.start), v = ((hh - j - 0.5) / hh - c.start) / (c.end - c.start);
            const far = (u - v) * (c.end - c.start) * w;
            if (Math.abs(far) < band * dpr) key += 0.25; else if (far > 0) { a = c.to; key += 0.5; } else { b = c.to; key += 0.75; }
          }
          if (key !== lastE) { E[ix] = a; E[iy] = b; lastV = plain(E); lastBad = Boolean(wrong?.(E)); lastE = key; if (lastBad) seenWrong += 1; }
        } else {
          const key = xs[i] * 8192 + ys[j];
          if (key !== lastE || had !== ys[j]) { E[ix] = xs[i]; E[iy] = ys[j]; lastV = plain(E); lastBad = Boolean(wrong?.(E)); lastE = key; had = ys[j]; }
          if (lastBad) seenWrong += 1;
          if (squares && ((i && xs[i] !== xs[i - 1]) || (j && ys[j] !== ys[j - 1]))) { out[j * w + i] = ground; continue; }
        }
        if (lastBad) { out[j * w + i] = stripe(i, j); continue; }
        const c = dyed(lastV);
        if (squares) { out[j * w + i] = c.tones[c.over ? hash(ys[j], 3) : hash(xs[i], 11)]; continue; }
        out[j * w + i] = c.over ? (rowSlit ? c.gap : c.tones[hash(vRow, 3)]) : i % pitch < slit ? c.gap : c.tones[hash(Math.floor(i / pitch), 11)];
      }
    }
    sampled += equal ? 0 : xScale.values && yScale.values ? xScale.values.length * yScale.values.length : w * hh;
    ctx.putImageData(image, x0, y0);
  }
  /** Half the width of the diagonal: wide where equal inputs give an answer of their own. */
  function equalBand(E, ix, iy) {
    const c = model.plane.cells.find((k) => k.from !== k.to);
    const of = (a, b) => { E[ix] = a; E[iy] = b; return `${plain(E)} ${Boolean(wrong?.(E))}`; };
    const same = of(c.from, c.from);
    return same !== of(c.to, c.from) && same !== of(c.from, c.to) ? 5 : 0;
  }

  /* What it says -------------------------------------------------------------- */
  /** The numbers drawn: all of a stretch where each has a place of its own, and otherwise how many were sampled. */
  function drawnWords() {
    const { x, y, xScale, yScale } = model.plane, dpr = Math.min(2, window.devicePixelRatio || 1);
    const each = (s, room) => s.type === 'ends' || s.hi - s.lo < (room * dpr) / (view === 'near' ? 1 : model[s === xScale ? 'columns' : 'rows'].length) - 4;
    if (!each(xScale, box.w) || (y && !each(yScale, box.h))) return `a sample of ${num(sampled)}${view === 'all' ? ' from the whole range' : ''}`;
    const span = (s) => (s.type === 'ends' ? s.words.replace(' and ', ' and from ') : `${num(s.lo)} to ${num(s.hi)}`);
    const others = model.levels.length ? ', for every case of the other inputs' : '';
    if (!y) return `every whole number from ${span(xScale)}${others}`;
    if (xScale.lo === yScale.lo && xScale.hi === yScale.hi) return `every pair from ${span(xScale)}${others}`;
    return `every pair with ${x} from ${span(xScale)} and ${y} from ${span(yScale)}${others}`;
  }
  const mark = (cls, style) => h('span', { class: `pic__key ${cls}`, style, 'aria-hidden': 'true' });
  function words() {
    const { plane } = model;
    const inside = examples.filter((e) => model.place(e).inside && Object.entries(heldNow()).every(([n, v]) => e[n] === v)).length;
    const n = examples.length, tried = new Set(examples.map((e) => JSON.stringify(e))).size;
    const inputs = contract.inputs.length, u32 = contract.inputs.filter((x) => x.type === 'u32').length;
    const lead = [h('strong', {}, `${changed ? 'The unchanged function is proved' : 'Proved'} on all ${inputs === 1 && !u32 ? '2 values of the input' : domain.text}.`.replace('all about', 'all of about')), ' ',
      !n || changed ? '' : `The ${n === 1 ? '' : `${num(tried)} `}worked example${n === 1 ? ' tries one of them' : `s try ${domain.size === BigInt(tried) ? 'every one' : `${num(tried)} of them`}`}.`, ' '];
    let what;
    if (!plane && !u32) what = 'Each place below is one of them, coloured by the result.';
    else if (!plane || plane.kind === 'order') what = `Every one of them is below, coloured by the result: the function only compares ${u32 === 1 ? 'its number' : 'its numbers'} with ${plane ? (plane.cells.length > 1 ? 'each other and with the numbers on the axes' : 'each other') : model.levels.some((l) => l.kind === 'relation') ? 'each other or with the numbers on the axes' : 'the numbers on the axes'}, so each ${plane ? 'part' : 'block'} has one result.`;
    else {
      const held = Object.entries(heldNow()).map(([k, v]) => `${k} = ${num(v)}`).join(' and ');
      what = `Below, ${drawnWords()}${plane.y ? '' : ', the result as the height'}${held ? `, with ${held}` : ''}${n && inside < n ? `; ${inside} of the worked examples ${inside === 1 ? 'is' : 'are'} in this part` : ''}.`;
    }
    const broken = !changed ? null : !plane || plane.kind === 'order' ? `Striped: the inputs on which the changed function breaks ${rule1}.` : seenWrong ? `Striped: inputs on which the changed function breaks ${rule1}.` : `In this part the changed function breaks no rule.`;
    put(says, lead, broken ? h('strong', { class: 'is-broken' }, broken) : what);
    const keys = [];
    const item = (m, ...text) => h('span', { class: 'pic__item' }, m, ...text);
    if (contract.result === 'bool') keys.push(item(mark('pic__key--fill', `background:${css(inks.solid(true))}`), 'true'), item(mark('pic__key--fill', `background:${css(inks.solid(false))}`), 'false'));
    else if (plane?.kind === 'line') { /* The height is on its own axis. */ }
    else if (model.codes.length && model.codes.length <= 12) keys.push(h('span', { class: 'pic__item' }, 'result', model.codes.map((v) => h('span', { class: 'pic__code' }, mark('pic__key--fill', `background:${css(inks.solid(v))}`), num(v)))));
    else {
      const top = model.codes.at(-1) ?? model.top;
      keys.push(h('span', { class: 'pic__item' }, 'result 0', h('span', { class: 'pic__ramp', style: `background:linear-gradient(90deg, ${[0, 16, 32, 48, 64].map((k) => css(inks.thread(k / 64)[0])).join()})` }), num(top)));
    }
    if (n) keys.push(item(mark('pic__key--dot'), 'worked example'));
    keys.push(item(mark('pic__key--here'), 'the input in the table'));
    if (changed) keys.push(item(mark('pic__key--wrong'), `breaks ${rule1}`));
    put(legend, keys);
    stage.setAttribute('aria-label', `${what} Use the arrow keys to move from input to input.`);
  }

  /* Marks -------------------------------------------------------------------- */
  // A mark at the very edge is drawn just inside it, clear of the numbers.
  const within = (v, lo, hi, by) => Math.max(lo + by, Math.min(hi - by, v));
  const point = (p, by) => ({ x: within(box.x + p.x * box.w, box.x, box.x + box.w, by), y: within(box.y + (1 - p.y) * box.h, box.y, box.y + box.h, by) });
  const rule1 = contract.ensures.length === 1 ? 'the rule' : 'a rule';
  function place(animate) {
    dots.replaceChildren();
    const at = new Map();
    const held = Object.entries(heldNow());
    const told = model.plane && examples.some((e) => contract.inputs.every((x) => e[x.name] === given[x.name])) ? point(model.place(given), 10) : null;
    for (const e of examples) {
      if (!held.every(([n, v]) => e[n] === v)) continue;
      const p = model.place(e);
      if (!p.inside) continue;
      // The example in the table stands in the middle of its box, also at an edge.
      const here = told && contract.inputs.every((x) => e[x.name] === given[x.name]);
      const q = point(p, here ? 10 : 5.5), key = `${Math.round(q.x)},${Math.round(q.y)}`;
      if (told && !here && Math.hypot(q.x - told.x, q.y - told.y) < 9) continue;
      if (at.has(key)) at.get(key).n += 1; else at.set(key, { ...q, n: 1, room: Math.min((p.box.x1 - p.box.x0) * box.w, (p.box.y1 - p.box.y0) * box.h) });
    }
    const least = Math.min(...[...at.values()].map((q) => q.room || Infinity));
    const r = Math.max(2.6, Math.min(4.6, least / 4));
    for (const q of at.values()) {
      const many = q.n > 1 && q.room > 34 ? q.n : 1;
      for (let k = 0; k < many; k += 1) {
        const turn = k * 2.4, far = many === 1 ? 0 : 5.4 * Math.sqrt(k + 0.6);
        dots.append(svg('circle', { cx: within(q.x + far * Math.cos(turn), box.x, box.x + box.w, r + 1), cy: within(q.y + far * Math.sin(turn), box.y, box.y + box.h, r + 1), r, class: 'pic__dot' }));
      }
    }
    const p = model.place(given);
    const to = p.inside ? { ...point(p, 10), x0: box.x + p.box.x0 * box.w, x1: box.x + p.box.x1 * box.w, y0: box.y + (1 - p.box.y1) * box.h, y1: box.y + (1 - p.box.y0) * box.h } : null;
    glide?.cancel();
    if (!to) { cross.replaceChildren(); marker = null; say(null); return; }
    const from = marker;
    const draw = (m) => {
      marker = m;
      const cells = !model.plane;
      // The marked block is boxed; a thin one gets a wider box, so that its colour still shows inside.
      const wide = Math.max(16, m.x1 - m.x0 + 2), tall = Math.max(16, m.y1 - m.y0 + 2);
      const frame = { x: (m.x0 + m.x1 - wide) / 2, y: (m.y0 + m.y1 - tall) / 2, width: wide, height: tall };
      const small = Math.min(m.x1 - m.x0, m.y1 - m.y0) < 22;
      cross.replaceChildren(
        ...(!cells || small ? [svg('path', { d: `M${m.x} ${cells ? frame.y + frame.height : m.y + 9}V${box.y + box.h}M${cells ? frame.x : m.x - 9} ${m.y}H${box.x}`, class: 'pic__lead' })] : []),
        ...['pic__cellbox pic__cellbox--under', 'pic__cellbox'].map((cls) => svg('rect', cells ? { ...frame, class: cls } : { x: m.x - 8, y: m.y - 8, width: 16, height: 16, class: cls })));
    };
    if (animate && from) glide = tween((k) => draw(Object.fromEntries(Object.keys(to).map((key) => [key, from[key] + (to[key] - from[key]) * k]))), { ms: MS.reveal, ease: EASE.move });
    else draw(to);
    say(null);
  }
  function say(inputs) {
    const off = !inputs && !model.place(given).inside;
    const show1 = inputs ?? given;
    const values = contract.inputs.map((x) => show1[x.name]);
    const r = plain(values);
    const bad = wrong?.(values);
    put(readout, h('span', { class: 'pic__when' }, inputs ? 'Here' : 'In the table'), h('span', { class: 'pic__what' }, inputs ? blockWords(show1) : inputWords(contract, show1)), h('span', { class: 'pic__gives' }, bad ? 'should be ' : 'result ', h('b', {}, show(r))),
      bad ? h('span', { class: 'pic__bad' }, 'the changed function breaks ', rule1) : off ? h('span', { class: 'pic__bad' }, 'outside the part drawn') : null);
  }
  /** A pointed-at block names the whole stretch it stands for. */
  function blockWords(inputs) {
    const cells = new Map();
    for (const l of model.levels) if (l.kind === 'cut') cells.set(l.name, l.cells.find((c) => inputs[l.name] >= c.from && inputs[l.name] <= c.to));
    return contract.inputs.map((x) => { const c = cells.get(x.name); return `${x.name} = ${c && c.from !== c.to ? c.label : show(inputs[x.name])}`; }).join(', ');
  }

  /* Pointer and keys ----------------------------------------------------------- */
  const inputsAt = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    const at = model.at(x, y);
    // Inside the marked block the table's own numbers stand.
    for (const l of model.levels) if (l.kind === 'cut' && l.cells.some((c) => [at[l.name], given[l.name]].every((v) => v >= c.from && v <= c.to))) at[l.name] = given[l.name];
    return at;
  };
  stage.addEventListener('pointerdown', (e) => { const at = e.button === 0 && inputsAt(e); if (!at) return; dragging = e.pointerType !== 'touch' && Boolean(model.plane); if (dragging) stage.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') onPick(at, { animate: !model.plane }); });
  stage.addEventListener('click', (e) => { if (e.pointerType === 'touch') { const at = inputsAt(e); if (at) onPick(at, { animate: true }); } });
  stage.addEventListener('pointermove', (e) => {
    const at = inputsAt(e);
    stage.toggleAttribute('data-over', Boolean(at));
    if (!at) { if (hovered) { hovered = null; say(null); } return; }
    if (dragging) onPick(at, { animate: false }); else if (e.pointerType !== 'touch') { hovered = at; say(at); }
  });
  for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, () => { dragging = false; });
  stage.addEventListener('pointerleave', () => { hovered = null; stage.removeAttribute('data-over'); say(null); });
  stage.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', 1], ArrowDown: ['y', -1] }[e.key];
    if (!by || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    const [axis, way] = by;
    const { plane } = model;
    const name = plane && (axis === 'x' ? plane.x : plane.y);
    if (name) { const v = Math.max(0, Math.min(U32_MAX, given[name] + way * (e.shiftKey ? 10 : 1))); if (v !== given[name]) onPick({ ...given, [name]: v }, { animate: false }); return; }
    const list = axis === 'x' ? model.columns : model.rows, p = model.place(given), t = p[axis];
    const i = list.findIndex((c) => t < c.end), next = list[(i < 0 ? list.length - 1 : i) + way];
    if (!next) return;
    const mid = (next.start + next.end) / 2;
    onPick(axis === 'x' ? model.at(mid, p.y) : model.at(p.x, mid), { animate: true });
  });

  const again = () => { if (model) layout(); };
  document.addEventListener('plectis:theme', again);
  let last = 0;
  const watch = new ResizeObserver(() => { const w = stage.clientWidth; if (w !== last) { last = w; if (model) layout(); else rebuild(); } });
  watch.observe(stage);

  return {
    el,
    set(inputs, { animate = false } = {}) {
      given = inputs;
      if (!model) return;
      if (JSON.stringify([heldNow(), windowNow()]) !== builtFor) rebuild(); else place(animate);
    },
    /** Hatch where `next` breaks the rule; null puts the picture back. */
    change(next) {
      changed = next;
      if (!next && view === 'near') { view = 'main'; views?.set(view); }
      if (!model) return;
      rebuild();
      // A slip that shows on a line of single pairs is drawn close to, where each pair has its own square.
      if (next && free.length && view === 'main' && (!model.place(given).inside || seenWrong < sampled * 0.004)) { view = 'near'; near = null; views.set(view); rebuild(); }
    },
    get wrongSeen() { return seenWrong; },
    destroy() { alive = false; glide?.cancel(); watch.disconnect(); document.removeEventListener('plectis:theme', again); },
  };
}
