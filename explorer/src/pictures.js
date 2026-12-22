// The picture of every input of one contract: each place in it is one set of
// inputs (or a block of sets the function treats alike), coloured by the
// result. Laid out by thumb-layout.js, the same layout as the small pictures
// elsewhere on the site, so the two are recognisably one picture.
//
//   const p = inputPicture({ contract, examples, given, onPick });
//   p.set(inputs)            move the marker
//   p.change(changed)        hatch where a changed function breaks the rule
//   p.light(i)               show where one case of the rule applies; null to stop
//   p.el, p.destroy()
//
// The rule's own cases are written on it (pictures-regions.js works out where
// each one lies): one flat colour for one result, a dashed line where one case
// gives way to the next, and in each region the case's name.
//
// Pointing reads a place out, a click or drag loads it, and the arrow keys
// step from place to place. The whole picture is filled at once.

import { segmented } from './controls.js';
import { h, put, svg } from './dom.js';
import { compileBody, wrongAt } from './instrument-check.js';
import { INPUT_NAMES } from './input-names.js';
import { domainWords, inputWords, num, show } from './instrument-words.js';
import { EASE, MS, tween } from './motion.js';
import { namesOn, regionsOf, sampler } from './pictures-regions.js';
import { freeOf, heldFor, windowFor } from './pictures-window.js';
import { U32_MAX } from './rattle-eval.js';
import { ruleModel } from './thumb-layout.js';
import { contrast, weaveInks } from './thumb-weave.js';

const MONO = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
// "about 2.9 × 10²⁰ combinations" after "all" reads wrongly, so the count goes last.
const ROUND = [/on all (about .*?) (combinations of the inputs)\./, 'on all $2, $1 of them.'];
const SANS = '12.5px "Plectis Sans", system-ui, sans-serif';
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

export function inputPicture({ contract, examples, given: first, onPick, under = null, kind = 'other', rule = null, plan = null, onCase = () => {} }) {
  let given = first, changed = null, view = 'main', near = null, hold = null, model = null, wrong = null, inks = null;
  let dragging = false, map = null, lit = null, pointed = null, reach = null, highest = 1, names = [];
  let box = { x: 0, y: 0, w: 0, h: 0 }, marker = null, glide = null, hovered = null, alive = true;
  const plain = compileBody(contract);
  const domain = domainWords(contract);
  const free = freeOf(contract);
  hold = heldFor(contract, examples, given);

  const canvas = h('canvas', { class: 'pic__fill', 'aria-hidden': 'true' });
  const over = svg('svg', { class: 'pic__over', 'aria-hidden': 'true' });
  const veil = h('canvas', { class: 'pic__veil', 'aria-hidden': 'true' });
  const axes = svg('g', {}), edges = svg('g', { class: 'pic__edges' }), labels = svg('g', { class: 'pic__names' }), dots = svg('g', {}), cross = svg('g', { class: 'pic__cross' });
  over.append(axes, edges, dots, cross, labels);
  const cases = h('ol', { class: 'pic__cases' });
  const stage = h('div', { class: 'pic__stage', tabindex: '0', role: 'group', 'aria-roledescription': 'picture of the inputs' }, canvas, veil, over);
  const says = h('p', { class: 'pic__says' });
  // Numbers that no Python value gives are said to be so, on a second line whose place is kept.
  const readout = h('p', { class: plan ? 'pic__read pic__read--two' : 'pic__read', 'aria-live': 'polite' });
  let room = { wide: 0, high: 0 };
  const legend = h('div', { class: 'pic__legend' });
  const tools = h('div', { class: 'pic__tools' });
  const title = h('h2', { class: 'sr-only' }, 'The rule, drawn over every input');
  const el = h('figure', { class: 'pic', 'aria-label': 'Every input, coloured by the result' }, title, says, onPick ? h('p', { class: 'pic__hint' }, 'Press the picture to set the inputs.') : null, readout, stage, cases, legend, tools, under);

  // Which stretch of a plane to draw, and which inputs to hold still.
  const whole = { x: [0, U32_MAX], y: [0, U32_MAX] };
  const allShows = () => { const m = ruleModel(contract, { held: hold ? Object.fromEntries(hold.map((n) => [n, given[n]])) : {}, window: whole }); return !rule || regionsOf(m, rule, { across: 40, up: 40 }).seen.size > 1; };
  const views = free.length ? segmented({ label: 'Which part of the picture to draw', value: view, onChange: (v) => { view = v; near = null; rebuild(); },
    options: [{ value: 'main', label: 'Where the answer changes' }, ...(allShows() ? [{ value: 'all', label: 'Every value' }] : []), { value: 'near', label: 'Around this input' }] }) : null;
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
    if (view === 'all') return whole;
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
    // The highest result drawn, from a sample finer than the layout's own.
    highest = model.top;
    if (contract.result === 'u32' && model.plane && !model.codes.length) { const at = sampler(model); for (let j = 0; j < 60; j += 1) for (let i = 0; i < 60; i += 1) { const E = at((i + 0.5) / 60, (j + 0.5) / 60); if (E) highest = Math.max(highest, plain(E) ?? 0); } }
    reach = plan && !model.plane ? reached() : null;
    lit = null;
    layout();
  }

  /** For the inputs of a compiled predicate: which blocks some Python value gives. */
  function reached() {
    const { columns, rows, levels } = model;
    return rows.map((row) => columns.map((column) => {
      const ranges = model.valuesOf(column, row).map((v) => [v, v]);
      levels.forEach((l, i) => { if (l.kind === 'cut') { const c = l.cells[(l.axis === 'x' ? column : row).picks[i]]; ranges[model.index(l.name)] = [c.from, c.to]; } });
      return plan.reaches(ranges);
    }));
  }
  const given1 = (inputs) => contract.inputs.map((x) => inputs[x.name]);
  const sent = (inputs) => !plan || plan.reaches(given1(inputs).map((v) => [v, v]));

  /* Axes ------------------------------------------------------------------ */
  // Each split of the picture has a track beside it: a bar over the part
  // where a true-or-false input is true, or the numbers a stretch covers,
  // with the input's name along it. The first input split on is outermost.
  const TRACK = { bar: 7, text: 16 }, APART = 7;
  function tracks(axis, length) {
    const list = axis === 'x' ? model.columns : model.rows;
    const out = [];
    const deep = model.levels.map((l, i) => i).filter((i) => model.levels[i].axis === axis);
    for (const i of [...deep].reverse()) {
      const level = model.levels[i], runs = runsOf(list, model.levels, i);
      const room = (r) => (r.end - r.start) * length;
      const words = wordings(level).find((w) => runs.every((r) => widthOf(w[r.k]) + 6 <= room(r))) ?? null;
      // Under the numbers of a compiled predicate, the Python values behind them where there is room.
      const meant = plan && level.kind === 'cut' && runs.length === level.cells.length ? level.cells.map((c, k) => {
        const open = (v) => plan.open(level.name, v), none = plan.rows[model.index(level.name)].operation === 'tag' && !Array.from({ length: Math.min(40, c.to - c.from + 1) }, (_, i) => c.from + i).some(open);
        const w = room(runs.find((q) => q.k === k)), t = none ? 'not sent' : plan.cell(level.name, c.from, c.to, open);
        return [t, t.replace(', up to ', ' to '), t.replace(/\bintegers\b/, 'ints'), t.split(', ')[0].concat('…')].find((x) => widthOf(x, SANS) + 4 <= w) ?? '';
      }) : null;
      // Labels that repeat and do not fit are written once, after the name.
      const turns = !words && runs.length > level.cells.length;
      const some = words || turns || level.kind === 'bool' ? null : wordings(level).at(-1);
      out.push({ level, runs, meant, words: words ?? some, crowded: !words && Boolean(some), name: turns ? `${level.name}${inTurn(level, length - widthOf(level.name) - 12)}` : plan ? `${level.name}, ${plan.about(level.name)}` : level.name, size: TRACK.bar + (words || some ? TRACK.text : 0) + (meant ? TRACK.text : 0) + TRACK.text + APART });
    }
    const { plane } = model;
    if (plane?.kind === 'order') {
      const name = axis === 'x' ? plane.x : plane.y;
      const runs = list.flatMap((p) => plane.cells.map((c, k) => ({ k, start: p.start + (p.end - p.start) * c.start, end: p.start + (p.end - p.start) * c.end })));
      const level = { kind: 'cut', cells: plane.cells };
      const words = wordings(level).find((w) => runs.every((r) => widthOf(w[r.k]) + 6 <= (r.end - r.start) * length));
      const alone = plane.cells.length === 1;
      out.unshift({ level, runs, words: alone ? null : words ?? wordings(level).at(-1), crowded: !words, name: alone ? `${name}, larger ${axis === 'x' ? 'to the right' : 'upwards'}` : `${name}, a whole number`, size: TRACK.bar + (alone ? 0 : TRACK.text) + TRACK.text + APART });
    } else if (plane && (axis === 'x' || plane.kind === 'field')) {
      out.unshift({ scale: axis === 'x' ? plane.xScale : plane.yScale, name: `${axis === 'x' ? plane.x : plane.y}, ${INPUT_NAMES[contract.name]?.[axis === 'x' ? plane.x : plane.y] ?? 'a whole number'}`, size: 5 + TRACK.text * 2 + 4, list });
    } else if (plane) {
      out.unshift({ height: true, name: 'the result', size: 5 + TRACK.text * 2 + 4, list });
    }
    return out;
  }
  function ticksOf(scale, length) {
    if (scale.type === 'ends') {
      const room = length - widthOf(num(U32_MAX)) - 8;
      return [...scale.values.slice(0, scale.values.length / 2).filter((v) => scale.pos(v) * length + 16 < room).map((v) => [v, num(v)]), [U32_MAX, num(U32_MAX), 'end']];
    }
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
    const text = (x, y, words, attrs = {}) => g.append(svg('text', { x, y: sign > 0 ? y + 10 : -y - 4, 'text-anchor': 'middle', ...attrs }, words));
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
        if (!track.words[r.k] || track.crowded && (at - w < edge || w * 2 - 4 > (b - a) * 2.6)) continue;
        text(at, below, track.words[r.k], { class: `pic__cell${track.level.kind === 'bool' && cell.from ? ' is-true' : ''}` });
        edge = at + w;
      }
      if (track.words) below += TRACK.text;
      if (track.meant) { for (const r of track.runs) text((r.start + r.end) * long / 2, below - 1, track.meant[r.k], { class: 'pic__words' }); below += TRACK.text; }
    } else {
      const tick = (at, words, anchor) => { g.append(svg('line', { x1: at, x2: at, y1: 0, y2: sign * 4, class: 'pic__thin' })); text(at, below - 1, words, { class: 'pic__cell', 'text-anchor': anchor }); };;
      const panels = track.list.map((p) => [p.start * long, p.end * long]).filter(([a, b], i) => i === 0 || b - a > 150);
      for (const [a, b] of panels) {
        if (track.scale) for (const [v, words, anchor] of ticksOf(track.scale, b - a)) tick(a + track.scale.pos(v) * (b - a), words, anchor ?? 'middle');
        else {
          tick(a + 3, '0', 'start');
          const top = model.codes.length ? model.codes.at(-1) : model.plane.xScale.type === 'ends' ? U32_MAX : highest;
          if (top) tick(b - 3, num(top), 'end');
        }
      }
      below += TRACK.text;
    }
    const cut = track.name.indexOf(', '), caption = svg('text', { x: long / 2, y: sign > 0 ? below + 10 : -below - 4, 'text-anchor': 'middle', class: 'pic__name' });
    if (track.height) caption.append(svg('tspan', { class: 'pic__words' }, track.name));
    else if (cut < 0) caption.append(fit(track.name, long));
    else caption.append(fit(track.name.slice(0, cut), long - widthOf(track.name.slice(cut))), svg('tspan', { class: 'pic__words' }, track.name.slice(cut)));
    g.append(caption);
    axes.append(g);
  }

  /* Size, then the fill ------------------------------------------------------ */
  // Names that do not fit inside their regions stand to the right of the
  // picture, each with a line to its region; where even that has no room, the
  // line leads to a number and the names are listed directly below.
  function layout() {
    if (!alive || !stage.isConnected) return;
    const W = stage.clientWidth;
    if (!W) return;
    let out = size(W, 0);
    if (out.length) {
      const wide = Math.min(190, 12 + 7.3 * Math.max(...out.flatMap((o) => asideOf(o.case).map((l) => l.length))));
      const room = out.length <= 9 && W - box.x - wide >= Math.max(260, (W - box.x) * 0.58);
      if (room) out = size(W, wide);
      drawNames(out, room);
    } else drawNames(out, true);
    words();
    place(false);
  }
  const asideOf = (id) => { const { value, when, short } = rule.cases[id].said, text = `${value}, ${short && when.length > 40 ? short : when}`; if (!when) return [value]; const lines = []; for (const b of text.split(' ').flatMap((w) => (w.length > 24 ? w.split(/(?<=_)/).map((t, i) => (i ? `\u0000${t}` : t)) : [w]))) { const tight = b.startsWith('\u0000'), t = b.replace('\u0000', ''), last = lines.at(-1); if (last !== undefined && `${last} ${t}`.length <= 24) lines[lines.length - 1] = `${last}${tight ? '' : ' '}${t}`; else lines.push(t); } return lines; };
  /** Lay the picture out with `gutter` pixels to its right; returns the cases whose names did not fit. */
  function size(W, gutter) {
    const { plane } = model;
    const rows = model.rows.length;
    const guess = Math.min(560, W * 0.85);
    const left = tracks('y', guess);
    const yW = left.reduce((n, t) => n + t.size, 0);
    const w0 = W - yW - 2 - gutter;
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
    return regions();
  }

  /* The rule's cases ------------------------------------------------------- */
  const LETTERS = () => [{ size: 13, em: ems(13), line: 17 }, { size: 12, em: ems(12), line: 15.5 }];
  const ems = (size) => widthOf('0'.repeat(40), MONO.replace('12px', `${size}px`)) / 40;
  function regions() {
    map = null; names = [];
    if (!rule) return [];
    const fine = (n) => Math.max(60, Math.min(420, Math.round(n / (model.plane ? 1.5 : 2.5))));
    map = regionsOf(model, rule, { across: fine(box.w), up: fine(box.h), band: model.plane?.kind === 'order' ? bandOf() / box.w : 0 });
    const line = model.plane?.kind === 'line';
    let ground = null;
    if (line || reach) {
      // A name stays on one side of the height of a line, and off the faded part.
      ground = new Uint8Array(map.ids.length);
      const at = sampler(model), { across, up } = map;
      const down = (v, r) => r.start + (r.end - r.start) * Math.max(0, Math.min(1, heightOf(v)));
      for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
        const x = (i + 0.5) / across, y = (j + 0.5) / up;
        if (line) { const E = at(x, y), row = model.rows.find((r) => y < r.end) ?? model.rows.at(-1); ground[j * across + i] = E && y < down(plain(E), row) + 0.02 ? 1 : 0; } else ground[j * across + i] = reach[model.rows.findIndex((r) => y < r.end)]?.[model.columns.findIndex((c) => x < c.end)] === false ? 1 : 0;
      }
    }
    const avoid = examples.map((e) => model.place(e)).filter((p) => p.inside).map((p) => ({ ...point(p, 10), r: 9 })).map((p) => ({ x: p.x - box.x, y: box.y + box.h - p.y, r: p.r }));
    const here = model.place(given);
    if (here.inside) { const p = point(here, 10); avoid.push({ x: p.x - box.x, y: box.y + box.h - p.y, r: 15 }); }
    const { inside, out } = namesOn(map, rule, { w: box.w, h: box.h, sizes: LETTERS(), avoid, ground, blocks: !model.plane ? blockOf() : null });
    names = inside;
    return out;
  }
  /** Which column and row of blocks each point is in: a name that fits in one block is written in one. */
  function blockOf() {
    const { across, up } = map, out = new Int32Array(across * up);
    const col = Array.from({ length: across }, (_, i) => model.columns.findIndex((c) => (i + 0.5) / across < c.end)), row = Array.from({ length: up }, (_, j) => model.rows.findIndex((r) => (j + 0.5) / up < r.end));
    for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) out[j * across + i] = row[j] * model.columns.length + col[i];
    return out;
  }
  const bandOf = () => Math.max(...model.columns.flatMap((c) => model.rows.map((r) => equalBand(model.valuesOf(c, r), model.index(model.plane.x), model.index(model.plane.y)))));
  const X1 = (x) => box.x + x, Y1 = (y) => box.y + box.h - y;
  function drawNames(out, asText) {
    edges.replaceChildren(); labels.replaceChildren(); put(cases);
    if (!rule) return;
    const dark = light(inks.ground) < 0.5, strong = dark && model.plane?.kind !== 'line' ? inks.ground : inks.ink;
    over.style.setProperty('--pic-line', css(strong));
    const path = map.lines.map((l) => `M${l.map(([x, y]) => `${(box.x + x * box.w).toFixed(1)} ${(box.y + (1 - y) * box.h).toFixed(1)}`).join('L')}`).join('');
    if (path) edges.append(svg('path', { d: path, class: 'pic__give' }));
    // Cases that lie outside the part drawn are named below it.
    const away = rule.cases.flatMap((c, i) => (map.seen.has(i) || c.made ? [] : [i]));
    el.dataset.cases = [...map.seen.keys()].filter((i) => i >= 0).concat(away).join(' ');
    const list = [];
    const ctx = canvas.getContext('2d'), k = canvas.width / box.w;
    const write = (g, lines, x, y, { size, line, first = 1, anchor = 'middle' }) => lines.forEach((t, i) => g.append(svg('text', { x, y: y + (i - (lines.length - 1) / 2) * line + size * 0.35, 'text-anchor': anchor, 'font-size': size, class: i < first ? 'is-value' : null }, i || first > 1 || !t.includes(', ') ? t : [svg('tspan', { class: 'is-value' }, t.slice(0, t.indexOf(', '))), svg('tspan', { class: 'is-when' }, t.slice(t.indexOf(', ')))])));
    // The ink that stands out on every colour under a box, and whether one does.
    const inkOn = (x, y, w, hh) => {
      const under1 = ctx.getImageData(Math.max(0, Math.round((x - w / 2 - box.x) * k)), Math.max(0, Math.round((y - hh / 2 - box.y) * k)), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(hh * k))).data;
      let low = null, high = null;
      for (let i = 0; i < under1.length; i += 4 * 23) { const c = [under1[i], under1[i + 1], under1[i + 2]], v = light(c); if (!low || v < light(low)) low = c; if (!high || v > light(high)) high = c; }
      const least = (ink) => Math.min(contrast(ink, low), contrast(ink, high));
      const best = [inks.ink, inks.ground].sort((a, b) => least(b) - least(a))[0];
      return { ink: css(best), plate: least(best) < 4.5, halo: css(mix(low, high, 0.5)) };
    };
    const plateAt = (x, y, w, hh) => svg('rect', { x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: 4, class: 'pic__plate' });
    for (const n of names) {
      const g = svg('g', { 'data-case': n.case });
      const x = X1(n.x), y = Y1(n.y);
      // Dark or light letters, whichever stand out; a plate where neither does, and over the
      // stripes of a changed function.
      const on = inkOn(x, y, n.w, n.h);
      const onPlate = on.plate || changed;
      if (onPlate) g.append(plateAt(x, y, n.w + 12, n.h + 4)); else g.style.setProperty('--halo', on.halo);
      g.style.fill = onPlate ? css(inks.ink) : on.ink;
      write(g, n.lines, x, y, n);
      labels.append(g);
    }
    if (!asText) numbers(out, list, { inkOn, plateAt }); else {
    // From the top down, each name as near its region as the others allow.
    const rows = out.map((o) => ({ ...o, lines: asideOf(o.case), ax: X1(o.x), ay: Y1(o.y) })).sort((a, b) => a.ay - b.ay || b.ax - a.ax);
    const tall = (o) => o.lines.length * 15 + 8, top = box.y - 4, foot = box.y + box.h + 4;
    let at = top;
    for (const o of rows) { o.y = Math.max(at + tall(o) / 2, o.ay); at = o.y + tall(o) / 2; }
    let floor = foot;
    for (const o of [...rows].reverse()) { o.y = Math.min(o.y, floor - tall(o) / 2); floor = o.y - tall(o) / 2; }
    const edge = box.x + box.w;
    rows.forEach((o) => {
      const g = svg('g', { 'data-case': o.case, class: 'pic__aside', style: { fill: css(inks.ink) } });
      const to = edge + 8, t = (edge - o.ax) / Math.max(1, to - o.ax), my = o.ay + (o.y - o.ay) * t;
      g.append(svg('path', { d: `M${o.ax} ${o.ay}L${edge} ${my}`, class: 'pic__lead2' }), svg('path', { d: `M${edge} ${my}L${to} ${o.y}`, class: 'pic__lead2 is-out' }), svg('circle', { cx: o.ax, cy: o.ay, r: 2.4, class: 'pic__pin' }));
      write(g, o.lines, to + 4, o.y, { size: 12, line: 15, anchor: 'start' });
      g.append(svg('rect', { x: to, y: o.y - tall(o) / 2, width: 190, height: tall(o), class: 'pic__hit' }));
      for (const [name, id] of [['pointerenter', o.case], ['pointerleave', null]]) g.addEventListener(name, () => { light1(id); onCase(id); });
      labels.append(g);
    });
    }
    // Two columns where the longest name leaves room for them.
    cases.classList.toggle('is-two', list.length + away.length > 1 && Math.max(0, ...[...list.map((li) => li.textContent.length + 3), ...away.map((i) => rule.cases[i].text.length + 24)]) * 7.3 + 14 < (stage.clientWidth - 18) / 2);
    put(cases, list, away.map((i) => h('li', { 'data-case': String(i), class: 'is-away' }, h('code', {}, rule.cases[i].text), h('span', {}, 'outside the part drawn'))));
  }
  /**
   * Regions too small for their names are numbered: the number stands in the
   * region where it fits, and otherwise close by with a short line to it. The
   * names are listed directly under the picture.
   */
  function numbers(out, list, { inkOn, plateAt }) {
    const taken = [...names.map((n) => ({ x: X1(n.x), y: Y1(n.y), w: n.w + 8, h: n.h + 4 })), ...examples.map((e) => model.place(e)).filter((p) => p.inside).map((p) => ({ ...point(p, 5.5), w: 13, h: 13 }))];
    const here = model.place(given);
    if (here.inside) { const p = point(here, 10); taken.push(model.plane ? { ...p, w: 24, h: 24 } : { ...p, w: 14, h: 14 }); const n = crowd(), wide = countWidth(n); if (n > 1) taken.push({ x: p.x + (p.x + 14 + wide < box.x + box.w ? 1 : -1) * (12 + wide / 2), y: p.y, w: wide, h: 18 }); }
    const hits = (x, y, w, hh, all = taken) => all.some((t) => Math.abs(t.x - x) < (t.w + w) / 2 && Math.abs(t.y - y) < (t.h + hh) / 2);
    const { ids, across, up } = map, cw = box.w / across, ch = box.h / up;
    const order = [...out].sort((a, b) => a.case - b.case);
    order.forEach((o, i) => {
      const id = o.case, text = String(i + 1), w = 7.3 * text.length, g = svg('g', { 'data-case': id });
      // Every box of the number's size that lies in the region, nearest its middle first.
      const bi = Math.ceil((w + 11) / cw), bj = Math.ceil(19 / ch), inside = (a, b) => { for (let q = b; q < b + bj; q += 1) for (let p = a; p < a + bi; p += 1) if (ids[q * across + p] !== id) return false; return true; };
      let spot = null, near = Infinity;
      for (let b = 0; b + bj <= up; b += 1) for (let a = 0; a + bi <= across; a += 1) {
        if (ids[b * across + a] !== id) continue;
        const x = X1((a + bi / 2) * cw), y = Y1((b + bj / 2) * ch), d = Math.hypot(x - X1(o.x), y - Y1(o.y));
        if (d < near && inside(a, b) && !hits(x, y, w + 9, 17)) { near = d; spot = { x, y }; }
      }
      const at = { x: X1(o.x), y: Y1(o.y) };
      if (spot) {
        g.append(plateAt(spot.x, spot.y, w + 9, 17));
      } else {
        for (let far = 18; far < 150 && !spot; far += 7) for (let t = 0; t < 24 && !spot; t += 1) {
          const x = at.x + far * Math.cos(t * Math.PI / 12 - 0.8), y = at.y + far * Math.sin(t * Math.PI / 12 - 0.8);
          if (x > box.x + 10 && x < box.x + box.w - 8 && y > box.y + 9 && y < box.y + box.h - 9 && !hits(x, y, w + 10, 18)) spot = { x, y };
        }
        spot ??= at;
        g.append(svg('path', { d: `M${at.x} ${at.y}L${spot.x} ${spot.y}`, class: 'pic__lead2' }), svg('circle', { cx: at.x, cy: at.y, r: 2.4, class: 'pic__pin' }), plateAt(spot.x, spot.y, w + 9, 17));
      }
      g.style.fill = css(inks.ink);
      g.querySelector('.pic__plate').classList.add('is-key');
      taken.push({ ...spot, w: w + 10, h: 18 });
      g.append(svg('text', { x: spot.x, y: spot.y + 4.3, 'text-anchor': 'middle', 'font-size': 12, class: 'is-value' }, text));
      labels.append(g);
      const li = h('li', { 'data-case': String(id) }, h('b', {}, text), h('code', {}, rule.cases[id].text));
      for (const [name, on] of [['pointerenter', id], ['pointerleave', null]]) li.addEventListener(name, () => { light1(on); onCase(on); });
      list.push(li);
    });
  }
  /** Fade everything but one case. */
  function light1(id) {
    const want = id === null || id === undefined ? null : new Set([id].flat());
    if (!map || String([...(want ?? [])]) === String([...(lit ?? [])])) return;
    lit = want?.size ? want : null;
    el.toggleAttribute('data-lit', lit !== null);
    if (lit) {
      const { ids, across, up } = map, c = rgb(el, '--page');
      veil.width = across; veil.height = up;
      const ctx = veil.getContext('2d'), image = ctx.createImageData(across, up);
      for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) if (!lit.has(ids[(up - 1 - j) * across + i])) image.data.set([...c, 165], (j * across + i) * 4);
      ctx.putImageData(image, 0, 0);
      Object.assign(veil.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    }
    markNames();
  }
  /** Which names are lit: the case pointed at, and the one the input in the table falls under. */
  function markNames() {
    const now = rule && model?.place(given).inside ? rule.find(given1(given)) : -1;
    for (const g of [...labels.children, ...cases.children]) { const id = Number(g.dataset.case); g.classList.toggle('is-now', id === now); g.classList.toggle('is-lit', lit ? lit.has(id) : id === pointed); g.classList.toggle('is-dim', lit !== null && !lit.has(id)); }
  }

  // One result, one colour: the kind's own colour for no, or a low number, up
  // to the light colour for yes, or a high one.
  let sampled = 0, seenWrong = 0;
  const heightOf = (v) => (model.codes.length || model.plane?.xScale?.type === 'ends' || !highest ? model.height(v) : v / highest);
  function dye() {
    const ground = rgb(el, '--page'), ink = rgb(el, '--ink'), red = rgb(el, '--weave-red-glow');
    const token = getComputedStyle(el).getPropertyValue(`--kind-${kind}`).trim() ? rgb(el, `--kind-${kind}`) : rgb(el, '--kind-shared');
    const { no, yes } = weaveInks({ ground, ink, kind: token, dark: light(ground) < 0.5 });
    const top = model.codes.length > 1 ? model.codes.length - 1 : 0;
    const level = (v) => (v === true ? 1 : v === false || v === undefined ? 0 : top ? Math.max(0, model.codes.indexOf(v)) / top : Math.max(0, Math.min(1, heightOf(v))));
    const ramp = (t) => mix(no[0], yes[0], t);
    return { ground, ink, red, level, ramp, solid: (v) => ramp(level(v)) };
  }
  function paint() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.w * dpr); canvas.height = Math.round(box.h * dpr);
    Object.assign(canvas.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    const ctx = canvas.getContext('2d');
    inks = dye();
    const { plane, columns, rows } = model;
    const PW = canvas.width, PH = canvas.height;
    sampled = 0; seenWrong = 0;
    ctx.fillStyle = css(inks.ground); ctx.fillRect(0, 0, PW, PH);
    const X = (u) => Math.round(u * PW), Y = (u) => PH - Math.round(u * PH);
    if (!plane) { blocks(ctx, X, Y, dpr); return; }
    for (const row of rows) for (const column of columns) {
      const x0 = X(column.start), x1 = X(column.end), y0 = Y(row.end), y1 = Y(row.start);
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      const E = model.valuesOf(column, row);
      spread(ctx, E, x0, y0, x1 - x0, y1 - y0, dpr);
    }
    // A thin line where the axes start again, unless one case lies across it.
    ctx.fillStyle = css(mix(inks.ground, inks.ink, 0.25));
    const one = (c, r) => { const at = sampler(model); let id = null; for (let j = 1; j < 8; j += 1) for (let i = 1; i < 8; i += 1) { const E = at(c.start + (c.end - c.start) * i / 8, r.start + (r.end - r.start) * j / 8), k = E && rule ? rule.find(E) : -2; if (id === null) id = k; else if (id !== k) return -9; } return id; };
    const ids = rows.map((r) => columns.map((c) => one(c, r)));
    rows.forEach((r, j) => columns.forEach((c, i) => {
      if (i && (ids[j][i] !== ids[j][i - 1] || ids[j][i] < 0)) ctx.fillRect(X(c.start) - dpr / 2, Y(r.end), dpr, Y(r.start) - Y(r.end));
      if (j && (ids[j][i] !== ids[j - 1][i] || ids[j][i] < 0)) ctx.fillRect(X(c.start), Y(r.start) - dpr / 2, X(c.end) - X(c.start), dpr);
    }));
  }
  /** Blocks with one answer each. A block that no Python value gives is faint. */
  function blocks(ctx, X, Y, dpr) {
    const { columns, rows } = model;
    const stripes = wrong ? warning(ctx, dpr) : null;
    rows.forEach((row, j) => columns.forEach((column, i) => {
      const E = model.valuesOf(column, row), x = X(column.start), y = Y(row.end), w = Math.max(1, X(column.end) - x), hh = Math.max(1, Y(row.start) - y);
      const c = inks.solid(plain(E)), off = reach && !reach[j][i];
      ctx.fillStyle = css(off ? mix(inks.ground, c, 0.35) : c);
      ctx.fillRect(x, y, w, hh);
      if (!wrong?.(E)) return;
      seenWrong += 1;
      ctx.globalAlpha = off ? 0.35 : 1;
      ctx.fillStyle = Math.min(w, hh) < 7 * dpr ? css(inks.red) : stripes;
      ctx.fillRect(x, y, Math.max(2 * dpr, w), Math.max(2 * dpr, hh));
      ctx.globalAlpha = 1;
    }));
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
   * result as its height.
   */
  function spread(ctx, E, x0, y0, w, hh, dpr) {
    const { plane } = model;
    const image = ctx.createImageData(w, hh), out = new Uint32Array(image.data.buffer);
    const pack = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
    const ground = pack(inks.ground), red = pack(inks.red), quiet = pack(mix(inks.ground, inks.ink, 0.06));
    const inkOf = new Map();
    const dyed = (v) => { let c = inkOf.get(v); if (c === undefined) { c = pack(inks.solid(v)); if (inkOf.size < 4000) inkOf.set(v, c); } return c; };
    // Where each pair has a square of its own, a line a little darker or lighter than the square.
    const seams = new Map(), seamed = (v) => { if (!seams.has(v)) seams.set(v, pack(mix(inks.solid(v), inks.ground, 0.22))); return seams.get(v); };
    const stripe = (i, j) => ((x0 + i + y0 + j) % Math.round(7 * dpr) < Math.round(3 * dpr) ? red : ground);
    const slit = Math.max(1, Math.round(dpr));
    const ix = model.index(plane.x), iy = plane.y ? model.index(plane.y) : -1;
    if (plane.kind === 'line') {
      const { xScale } = plane, n = xScale.values?.length ?? w, crest = pack(inks.ramp(1)), body = pack(inks.ramp(0));
      for (let k = 0; k < n; k += 1) {
        const [a, b] = xScale.values ? xScale.cell(k) : [k / w, (k + 1) / w];
        E[ix] = xScale.values ? xScale.values[k] : xScale.value((k + 0.5) / w);
        const top = Math.round((1 - Math.max(0, Math.min(1, heightOf(plain(E))))) * hh), off = Boolean(wrong?.(E));
        if (off) seenWrong += 1;
        const xa = Math.round(a * w), xb = Math.max(xa + 1, Math.round(b * w)), cut = Math.min(top, hh - Math.round(3 * dpr));
        for (let i = xa; i < xb && i < w; i += 1) {
          const seam = xScale.values && i - xa < slit && xb - xa > 5 * dpr;
          for (let j = 0; j < hh; j += 1) out[j * w + i] = off ? stripe(i, j) : j < cut ? quiet : seam ? ground : j < cut + 3 * dpr ? crest : body;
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
          if (squares && !lastBad && ((i && xs[i] !== xs[i - 1]) || (j && ys[j] !== ys[j - 1]))) { out[j * w + i] = seamed(lastV); continue; }
        }
        if (lastBad) { out[j * w + i] = stripe(i, j); continue; }
        out[j * w + i] = dyed(lastV);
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
    if (!each(xScale, box.w) || (y && !each(yScale, box.h))) return `a sample of ${num(sampled)} ${y ? 'pairs' : 'numbers'} from ${view === 'all' ? 'the whole range' : `${num(xScale.lo)} to ${num(Math.max(xScale.hi, y ? yScale.hi : 0))}`}`;
    const span = (s) => (s.type === 'ends' ? s.words.replace(' and ', ' and from ') : `${num(s.lo)} to ${num(s.hi)}`);
    const others = model.levels.length ? ', for every case of the other inputs' : '';
    if (!y) return `every whole number from ${span(xScale)}${others}`;
    if (xScale.lo === yScale.lo && xScale.hi === yScale.hi) return `every pair from ${span(xScale)}${others}`;
    return `every pair with ${x} from ${span(xScale)} and ${y} from ${span(yScale)}${others}`;
  }
  const mark = (cls, style) => h('span', { class: `pic__key ${cls}`, style, 'aria-hidden': 'true' });
  // The sentence keeps the tallest height it has had at this width, so the picture under it stays where it is.
  let spoken = { w: 0, h: 0 };
  function reserve() {
    const w = says.clientWidth;
    if (w !== spoken.w) { spoken = { w, h: 0 }; says.style.minHeight = ''; }
    if (says.scrollHeight > spoken.h) { spoken.h = says.scrollHeight; says.style.minHeight = `${spoken.h}px`; }
  }
  function words() {
    const { plane } = model;
    const inside = examples.filter((e) => model.place(e).inside && Object.entries(heldNow()).every(([n, v]) => e[n] === v)).length;
    const n = examples.length, tried = new Set(examples.map((e) => JSON.stringify(e))).size;
    const inputs = contract.inputs.length, u32 = contract.inputs.filter((x) => x.type === 'u32').length;
    const close = crowd();
    const lead = [h('strong', {}, `${changed ? 'The unchanged function is proved' : 'Proved'} on all ${inputs === 1 && !u32 ? '2 values of the input' : domain.text}.`.replace(...ROUND)), ' '];
    let what;
    if (!plane || plane.kind === 'order') what = `The picture shows all of them${map && map.lines.length ? ', and each area has one result' : ''}.`;
    else {
      const held = Object.entries(heldNow()).map(([k, v]) => `${k} = ${num(v)}`).join(' and ');
      what = `The picture shows ${drawnWords()}${plane.y ? '' : ', the result as the height'}${held ? `, with ${held}` : ''}.`;
    }
    const all = n && domain.size === BigInt(tried);
    const some = !n || changed ? '' : ` ${n === 1 ? 'The worked example is one of them' : `${all ? 'The' : num(n)} worked examples ${all ? 'try every one' : `are among them`}`}${!all && close > 1 ? `, ${num(close)} of them at almost the same place` : !all && inside < n && plane && plane.kind !== 'order' ? `, ${num(inside)} in this part` : ''}.`;
    const broken = !changed ? null : !plane || plane.kind === 'order' ? `Striped: the inputs on which the changed function breaks ${rule1}.` : seenWrong ? `Striped: inputs on which the changed function breaks ${rule1}.` : `In this part the changed function breaks no rule.`;
    if (!changed && says.clientWidth !== spoken.w) {
      put(says, h('strong', {}, `The unchanged function is proved on all ${domain.text}.`.replace(...ROUND)), ' ', h('strong', {}, `Striped: inputs on which the changed function breaks ${rule1}.`));
      reserve();
    }
    put(says, lead, broken ? h('strong', { class: 'is-broken' }, broken) : [what, some]);
    reserve();
    const keys = [];
    const item = (m, ...text) => h('span', { class: 'pic__item' }, m, ...text);
    if (contract.result === 'bool') keys.push(item(mark('pic__key--fill', `background:${css(inks.solid(true))}`), 'true'), item(mark('pic__key--fill', `background:${css(inks.solid(false))}`), 'false'));
    else if (plane?.kind === 'line') { /* The height is on its own axis. */ }
    else if (model.codes.length && model.codes.length <= 12) keys.push(h('span', { class: 'pic__item' }, 'result', model.codes.map((v) => h('span', { class: 'pic__code' }, mark('pic__key--fill', `background:${css(inks.solid(v))}`), num(v)))));
    else {
      const top = model.codes.at(-1) ?? highest;
      keys.push(h('span', { class: 'pic__item' }, 'result 0', h('span', { class: 'pic__ramp', style: `background:linear-gradient(90deg, ${css(inks.ramp(0))}, ${css(inks.ramp(1))})` }), num(top)));
    }
    if (map?.lines.length) keys.push(item(svg('svg', { class: 'pic__key--line', viewBox: '0 0 20 10', width: 20, height: 10, 'aria-hidden': 'true' }, svg('path', { d: 'M1 5H19' })), 'one case ends, the next begins'));
    if (reach?.some((row) => row.includes(false))) keys.push(item(mark('pic__key--fill', `background:${css(mix(inks.ground, inks.ramp(0.4), 0.35))}`), 'faint: no Python value gives these inputs'));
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
  /** How many worked examples stand almost on the marker, itself included. */
  function crowd() {
    if (!model.plane || !model.place(given).inside) return 0;
    const at = point(model.place(given), 10), held = Object.entries(heldNow());
    return examples.filter((e) => held.every(([k, v]) => e[k] === v)).map((e) => model.place(e)).filter((p) => { const q = point(p, 5.5); return p.inside && Math.hypot(q.x - at.x, q.y - at.y) < 9; }).length;
  }
  const countWidth = (n) => widthOf(`${num(n)} examples`, SANS) + 14;
  function place(animate) {
    dots.replaceChildren(); markNames();
    const at = new Map();
    const held = Object.entries(heldNow());
    const told = model.plane && model.place(given).inside ? point(model.place(given), 10) : null, many1 = crowd(), many2 = countWidth(many1);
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
      const right = m.x + 14 + many2 < box.x + box.w;
      const cells = !model.plane;
      // The marked block is boxed; a thin one gets a wider box, so that its colour still shows inside.
      const wide = Math.max(16, m.x1 - m.x0 + 2), tall = Math.max(16, m.y1 - m.y0 + 2);
      const frame = { x: (m.x0 + m.x1 - wide) / 2, y: (m.y0 + m.y1 - tall) / 2, width: wide, height: tall };
      const small = Math.min(m.x1 - m.x0, m.y1 - m.y0) < 22;
      cross.replaceChildren(
        ...(!cells || small ? [svg('path', { d: `M${m.x} ${cells ? frame.y + frame.height : m.y + 9}V${box.y + box.h}M${cells ? frame.x : m.x - 9} ${m.y}H${box.x}`, class: 'pic__lead' })] : []),
        ...['pic__cellbox pic__cellbox--under', 'pic__cellbox'].map((cls) => svg('rect', cells ? { ...frame, class: cls } : { x: m.x - 8, y: m.y - 8, width: 16, height: 16, class: cls })),
        ...(many1 > 1 ? [svg('rect', { x: right ? m.x + 12 : m.x - 12 - many2, y: m.y - 9, width: many2, height: 18, rx: 3, class: 'pic__plate' }), svg('text', { x: m.x + (right ? 1 : -1) * (12 + many2 / 2), y: m.y + 4.2, 'text-anchor': 'middle', class: 'pic__count' }, `${num(many1)} examples`)] : []));
    };
    if (animate && from) glide = tween((k) => draw(Object.fromEntries(Object.keys(to).map((key) => [key, from[key] + (to[key] - from[key]) * k]))), { ms: MS.reveal, ease: EASE.move });
    else draw(to);
    say(null);
  }
  function say(inputs) {
    const off = !inputs && !model.place(given).inside;
    let show1 = inputs ?? given;
    const values = contract.inputs.map((x) => show1[x.name]);
    const r = plain(values);
    const bad = wrong?.(values), real = sent(show1);
    pointed = inputs && rule ? rule.find(values) : null;
    markNames(); onCase(pointed);
    put(readout, h('span', { class: 'pic__when' }, inputs ? 'Here' : 'In the table'), h('span', { class: 'pic__what' }, inputs ? blockWords(show1) : inputWords(contract, show1)), h('span', { class: 'pic__gives' }, bad ? 'should be ' : 'result ', h('b', {}, show(r))),
      !real ? h('span', {}, 'no Python value gives these inputs') : null, bad ? h('span', { class: 'pic__bad' }, 'breaks ', rule1) : off ? h('span', { class: 'pic__bad' }, 'outside the part drawn') : null);
    // A longer reading takes a second line and the room stays, so the picture never jumps under the pointer.
    const wide = readout.clientWidth;
    if (wide !== room.wide) { room = { wide, high: 0 }; readout.style.minHeight = ''; }
    const high = readout.clientHeight;
    if (wide && high > room.high) { room.high = high; readout.style.minHeight = `${high}px`; }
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
  let swipe = null;
  stage.addEventListener('pointerdown', (e) => { const at = e.button === 0 && inputsAt(e); if (!at) return; dragging = e.pointerType !== 'touch' && Boolean(model.plane); swipe = e.pointerType === 'touch' && model.plane ? e.clientX : null; if (dragging) stage.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') onPick(at, { animate: !model.plane }); });
  stage.addEventListener('click', (e) => { if (e.pointerType === 'touch') { const at = inputsAt(e); if (at) onPick(at, { animate: true }); } });
  stage.addEventListener('pointermove', (e) => {
    const at = inputsAt(e);
    stage.toggleAttribute('data-over', Boolean(at));
    if (!at) { if (hovered) { hovered = null; say(null); } return; }
    // A finger that goes sideways sets the inputs too; up and down it scrolls the page.
    if (swipe !== null && Math.abs(e.clientX - swipe) > 8) { swipe = null; dragging = true; stage.setPointerCapture(e.pointerId); }
    if (dragging) onPick(at, { animate: false }); else if (e.pointerType !== 'touch') { hovered = at; say(at); }
  });
  for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, () => { dragging = false; swipe = null; });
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
    /** Draw now, before the page is first shown. */
    draw() { const w = stage.clientWidth; if (w && w !== last) { last = w; if (model) layout(); else rebuild(); } },
    light: light1,
    get reach() { return reach; },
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
