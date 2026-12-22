// A rule's picture as cloth, from its layout (thumb-layout.js). Numbers in,
// pixels out, no DOM: the same code runs in the worker, on the page and in
// Node.
//
//   coloured threads, running down    the inputs answered no, or a low number
//   light threads, running across     the inputs answered yes, or a high number
//   a ringed dot                      a worked example
//
// The inks, the thread sizes and the rule that a thread runs on for as long
// as the answer stays the same come from the cloth drawing of the map. Here
// the threads are laid inside the cells of the layout, so that an edge in the
// cloth is an edge in the rule, and a rare answer always gets one thread.

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const brightness = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

/** The kinds' own colours in this drawing, by theme; `other` is for the kinds found only in shared code. */
export const KIND_INKS = {
  dark: { decisions: [221, 176, 74], predicates: [88, 165, 200], outcomes: [127, 124, 220], values: [207, 99, 54], other: [173, 161, 147] },
  light: { decisions: [166, 124, 12], predicates: [34, 128, 159], outcomes: [67, 62, 159], values: [154, 56, 13], other: [116, 106, 95] },
};

const linear = (v) => (v <= 10.31 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
/** The contrast of two colours, 1 to 21. */
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// A colour's lightness, and its two hue axes, as the eye judges them (OKLab).
const power = (v) => Math.sign(v) * Math.abs(v) ** (1 / 3);
function toLab(c) {
  const [r, g, b] = c.map(linear);
  const l = power(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = power(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = power(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** The colour at another lightness: the same hue, and as much of its strength as a screen can show there. */
function atLightness(colour, L) {
  const [, a, b] = toLab(colour);
  for (let k = 1; ; k -= 0.01) {
    const v = fromLab([L, a * k, b * k]);
    if (k <= 0 || (Math.min(...v) >= 0 && Math.max(...v) <= 1)) return v.map((x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)));
  }
}

/**
 * The coloured threads of the dark page: each kind's own colour, only as much
 * deeper as a light thread needs to stand 3:1 from it. Gold turns to amber as
 * it deepens, since the same hue made darker is olive. Rust is a step deeper
 * and redder than it need be, so that readers who see little difference
 * between red and green still tell it from gold.
 */
export const CLOTH = {
  '221,176,74': [186, 120, 5], '88,165,200': [64, 142, 176], '127,124,220': [126, 123, 219],
  '207,99,54': [191, 81, 48], '173,161,147': [144, 132, 119],
};
const spunDark = (base, ground, ink) => [base, mix(base, ground, 0.05).map(Math.round), mix(base, ink, 0.03).map(Math.round)];
/** Any other colour is deepened at its own hue until light threads show on it. */
function deepened(kind, light, ground, ink) {
  let base = kind;
  for (let L = toLab(kind)[0]; L > 0.4 && Math.min(...spunDark(base, ground, ink).map((n) => contrast(light, n))) < 3; L -= 0.005) base = atLightness(kind, L);
  return base;
}
const mixed = new Map();
/**
 * Every colour of one kind's cloth, from three [r, g, b] colours. On a dark
 * page the kinds' own colours are too bright to lay light threads on, so the
 * coloured threads are the same hue, darker.
 */
export function weaveInks({ ground, ink, kind, dark = brightness(ground) < 0.5 }) {
  const key = [ground, ink, kind, dark].join();
  if (mixed.has(key)) return mixed.get(key);
  // Three close steps of each thread, so the cloth looks spun and not printed.
  // On the dark page the light threads vary only upwards, away from the ground.
  const spun = (colour) => (dark ? spunDark(colour, ground, ink) : [0, 1, 2].map((i) => mix(colour, i === 1 ? ground : ink, i ? 0.075 : 0).map(Math.round)));
  const light = mix(kind, dark ? [251, 240, 220] : [255, 246, 226], dark ? 0.96 : 0.9).map(dark ? Math.round : (v) => v);
  const base = dark ? CLOTH[kind.join()] ?? deepened(kind, light, ground, ink) : kind;
  const no = spun(base), yes = dark ? [0, 0.3, 0.6].map((t) => mix(light, [255, 249, 234], t).map(Math.round)) : spun(light);
  const inks = {
    under: mix(base, dark ? ground : ink, dark ? 0.6 : 0.28).map(Math.round), no, yes,
    ramp: [no, ...[0.2, 0.4, 0.6, 0.8].map((t) => spun(mix(base, light, t).map(dark ? Math.round : (v) => v))), yes], dot: ground, ring: ink,
  };
  if (mixed.size > 60) mixed.clear();
  mixed.set(key, inks);
  return inks;
}

/** Thread and gap together, in CSS pixels, for a picture this wide. */
export function threadPitch(width) { return width < 14 ? 2 : width < 26 ? 2.4 : width < 60 ? 3.4 : width < 130 ? 5 : width < 260 ? 6.5 : 9; }

const spin = (a, b) => { let t = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) % 3; };
const pack = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
function over(a, b, t) {
  if (t >= 1) return b;
  if (t <= 0) return a;
  const part = (s) => Math.round(((a >>> s) & 255) + ((((b >>> s) & 255) - ((a >>> s) & 255)) * t)) << s;
  return (0xff000000 | part(16) | part(8) | part(0)) >>> 0;
}

/**
 * The threads along one side: each { a, b } in pixels, the layout cells
 * `from`..`to` it lies over, and `u`, its middle inside that cell (for a
 * plane). A cell too narrow for a thread takes a little width from a wide
 * neighbour; several narrow ones together share one thread.
 */
function threadsAlong(list, stops, length, pitch, least, seam) {
  const out = [];
  let open = null;
  const lay = (a, b, from, to, u0, u1) => {
    const n = Math.max(1, Math.round((b - a) / pitch));
    for (let k = 0; k < n; k += 1) out.push({ a: a + ((b - a) * k) / n, b: a + ((b - a) * (k + 1)) / n, from, to, u: u0 + ((u1 - u0) * (k + 0.5)) / n });
  };
  list.forEach((cell, i) => {
    const pad = stops && list.length > 1 ? seam / 2 : 0;
    const x0 = cell.start * length + (i ? pad : 0), w = cell.end * length - (i < list.length - 1 ? pad : 0) - x0;
    if (stops) {
      // Inside a panel the threads keep to the plane's own cells where it has them.
      let from = 0;
      for (let k = 1; k < stops.length; k += 1) if ((stops[k] - stops[from]) * w >= least || k === stops.length - 1) { lay(x0 + stops[from] * w, x0 + stops[k] * w, i, i, stops[from], stops[k]); from = k; }
      return;
    }
    const end = x0 + w;
    if (open && w >= 2 * least) {
      // Narrow cells before a wide one take the width of one thread from it.
      const edge = Math.max(x0, open.a + least);
      out.push({ a: open.a, b: edge, from: open.from, to: i - 1, u: 0.5 });
      open = null;
      lay(edge, end, i, i, 0, 1);
      return;
    }
    open ??= { a: x0, from: i };
    if (end - open.a >= least) {
      if (open.from === i) lay(x0, end, i, i, 0, 1); else out.push({ a: open.a, b: end, from: open.from, to: i, u: 0.5 });
      open = null;
    } else if (i === list.length - 1) {
      // Narrow cells at the far edge take theirs from the thread before.
      const last = out.at(-1), edge = last ? Math.max(last.a, end - least) : open.a;
      if (last && edge - last.a < least / 2) { last.b = end; last.to = i; } else { if (last) last.b = edge; out.push({ a: edge, b: end, from: open.from, to: i, u: 0.5 }); }
      open = null;
    }
  });
  // Whole pixels: an edge between two pixels blurs a thread two pixels wide.
  for (const t of out) { t.a = Math.round(t.a); t.b = Math.max(t.a + 1, Math.round(t.b)); }
  return out;
}
/** Where a plane's axis has edges of its own, 0 to 1. */
function stopsOf(plane, axis) {
  if (plane.kind === 'order') return [0, ...plane.cells.map((c) => c.end)];
  const scale = axis === 'x' ? plane.xScale : plane.yScale;
  if (!scale?.values) return [0, 1];
  const all = new Set([0, 1]);
  scale.values.forEach((v, i) => { for (const t of scale.cell(i)) all.add(Math.min(1, Math.round(t * 1e6) / 1e6)); });
  return [...all].sort((a, b) => a - b);
}

/** 0 to 5: how light a place is woven. */
function toneOf(model, value) {
  if (value === true) return 5;
  if (value === false || value === undefined) return 0;
  const { codes } = model;
  if (codes.length) return codes.length < 2 ? (codes[0] ? 5 : 0) : Math.round((5 * codes.indexOf(value)) / (codes.length - 1));
  return Math.round(5 * Math.max(0, Math.min(1, model.height(value))));
}

/** The tone at every crossing of the threads: `down.length` across, `across.length` down. */
function tones(model, down, across) {
  const out = new Int8Array(down.length * across.length);
  const { plane, columns, rows } = model;
  const set = (i, j, v) => { out[j * down.length + i] = v; };
  if (!plane) {
    let rare = -1;
    if (model.type === 'bool') { let yes = 0; for (const v of model.results) yes += v; rare = yes <= model.results.length / 2 ? 5 : 0; }
    // One stretch of the rare answer runs on from thread to thread; two
    // stretches with the common answer between them do not.
    const runsOn = (before, d, e) => {
      for (let r = e.from; r <= e.to; r += 1) if (toneOf(model, model.result(r, before.to)) === rare && toneOf(model, model.result(r, d.from)) === rare) return true;
      return false;
    };
    down.forEach((d, i) => across.forEach((e, j) => {
      let v = toneOf(model, model.result(e.from, d.from));
      if (rare >= 0) for (let r = e.from; r <= e.to && v !== rare; r += 1) for (let c = d.from; c <= d.to; c += 1) if (toneOf(model, model.result(r, c)) === rare) { v = rare; break; }
      // Two stretches side by side keep a coloured thread between them where the gap is too narrow for its own.
      if (v === rare && i && out[j * down.length + i - 1] === rare && !runsOn(down[i - 1], d, e)) v = 5 - rare;
      set(i, j, v);
    }));
    return out;
  }
  const ix = model.index(plane.x), iy = plane.y ? model.index(plane.y) : -1;
  const panels = new Map();
  const valuesOf = (c, r) => { const key = r * columns.length + c; if (!panels.has(key)) panels.set(key, model.valuesOf(columns[c], rows[r])); return panels.get(key); };
  const tone = (E) => toneOf(model, model.answer(E).result);
  const reach = (list, k) => (k + 1 < list.length && list[k + 1].from === list[k].from ? Math.abs(list[k + 1].u - list[k].u) : k ? Math.abs(list[k].u - list[k - 1].u) : 1);
  down.forEach((d, i) => across.forEach((e, j) => {
    const E = valuesOf(d.from, e.from);
    if (plane.kind === 'line') {
      const v = plane.xScale.value(d.u);
      if (v === null) { set(i, j, -1); return; }
      E[ix] = v;
      set(i, j, e.u < Math.min(1, model.height(model.answer(E).result)) ? 5 : 0);
      return;
    }
    if (plane.kind === 'field') { E[ix] = plane.xScale.value(d.u); E[iy] = plane.yScale.value(e.u); set(i, j, tone(E)); return; }
    const c = plane.cells.find((k) => d.u < k.end) ?? plane.cells.at(-1), f = plane.cells.find((k) => e.u < k.end) ?? plane.cells.at(-1);
    E[ix] = c.from; E[iy] = f.from;
    if (c !== f || c.from === c.to) { set(i, j, tone(E)); return; }
    // On the diagonal of two inputs compared with each other: equal, x more, y more.
    const same = tone(E), apart = d.u - e.u;
    E[ix] = c.to; const more = tone(E);
    E[ix] = c.from; E[iy] = c.to; const less = tone(E);
    set(i, j, same !== more && same !== less && Math.abs(apart) <= Math.max(reach(down, i), reach(across, j)) * 0.51 ? same : apart > 0 ? more : apart < 0 ? less : same);
  }));
  return out;
}

/**
 * The picture as RGBA bytes, `w` by `h` device pixels. `unit` is device
 * pixels per CSS pixel; `palette` is { ground, ink, kind }; `examples` are
 * input sets.
 */
export function weavePicture(model, { w, h = w, unit = 1, palette, examples = [] }) {
  const inks = weaveInks(palette);
  const ramp = inks.ramp.map((list) => list.map(pack)), under = pack(inks.under);
  const out = new Uint32Array(w * h).fill(under);
  const pitch = threadPitch(w / unit) * unit, least = Math.max(2 * unit, 0.62 * Math.min(pitch, 3.4 * unit));
  const gap = Math.min(1.1 * unit, pitch * 0.17), seam = gap;
  const { plane } = model;
  const down = threadsAlong(model.columns, plane && stopsOf(plane, 'x'), w, pitch, least, seam);
  // Laid from the bottom up; pixel rows run the other way.
  const across = threadsAlong(model.rows, plane && (plane.y ? stopsOf(plane, 'y') : [0, 1]), h, pitch, least, seam);
  const field = tones(model, down, across);
  const at = (i, j) => field[j * down.length + i];

  // One stretch of thread: a bar with soft sides, and round ends where it is
  // thick enough to show them.
  const bar = (x0, y0, x1, y1, thick, colour) => {
    const thin = Math.min(x1 - x0, y1 - y0);
    const round = thick < 7 ? 0 : thin * (Math.max(x1 - x0, y1 - y0) < 2.5 * thick ? 0.16 : 0.42);
    const ax = Math.max(0, Math.floor(x0)), bx = Math.min(w, Math.ceil(x1)), ay = Math.max(0, Math.floor(y0)), by = Math.min(h, Math.ceil(y1));
    for (let y = ay; y < by; y += 1) {
      const cy = Math.min(y + 1, y1) - Math.max(y, y0);
      const ey = round ? Math.max(y0 + round - y - 0.5, y + 0.5 - (y1 - round), 0) : 0;
      for (let x = ax; x < bx; x += 1) {
        let cover = cy * (Math.min(x + 1, x1) - Math.max(x, x0));
        if (ey) {
          const ex = Math.max(x0 + round - x - 0.5, x + 0.5 - (x1 - round), 0);
          if (ex) cover = Math.min(cover, Math.max(0, round + 0.5 - Math.hypot(ex, ey)));
        }
        out[y * w + x] = over(out[y * w + x], colour, cover);
      }
    }
  };
  const joined = (list, k) => list[k].from === list[k + 1].from || !plane;   // no seam between them
  down.forEach((d, i) => {
    for (let j = 0; j < across.length;) {
      const v = at(i, j);
      let e = j;
      while (e + 1 < across.length && at(i, e + 1) === v && joined(across, e)) e += 1;
      if (v >= 0 && v < 3) bar(d.a + gap / 2, h - across[e].b, d.b - gap / 2, h - across[j].a, d.b - d.a, ramp[v][spin(i, 11)]);
      j = e + 1;
    }
  });
  // Under the light threads lies the kind's own colour, so that a yes reads
  // as light cloth over a coloured ground and not as a grey one.
  const bed = ramp[0][0];
  across.forEach((e, j) => {
    for (let i = 0; i < down.length;) {
      const v = at(i, j);
      let k = i;
      while (k + 1 < down.length && at(k + 1, j) === v && joined(down, k)) k += 1;
      if (v >= 3) for (let y = Math.max(0, h - e.b); y < Math.min(h, h - e.a); y += 1) out.fill(bed, y * w + down[i].a, y * w + Math.min(w, down[k].b));
      if (v >= 3) bar(down[i].a, h - e.b + gap / 2, down[k].b, h - e.a - gap / 2, e.b - e.a, ramp[v][spin(j, 3)]);
      i = k + 1;
    }
  });
  if (examples.length) dots(model, { w, h, unit, out, inks }, examples);
  return new Uint8ClampedArray(out.buffer);
}

/** Worked examples: one ringed dot for each place at least one of them stands. */
function dots(model, { w, h, unit, out, inks }, examples) {
  const fill = pack(inks.dot), ring = pack(inks.ring);
  const seen = new Set();
  for (const given of examples) {
    const p = model.place(given);
    if (!p.inside) continue;
    const css = Math.min(w, h) / unit;
    // Smaller where the cell is small, so that the answer round it still
    // shows; in the smallest a bare dot, in the other thread's colour.
    const room = model.plane ? css : Math.min((p.box.x1 - p.box.x0) * w, (p.box.y1 - p.box.y0) * h) / unit;
    const bare = room < 6;
    const r = unit * (bare ? 0.85 : Math.max(0.9, Math.min(4.2, css * 0.02 + 0.4, room * 0.19))), rim = bare ? 0 : r + unit * (r < 1.6 * unit ? 0.6 : 1.1);
    const on = bare && !model.plane && toneOf(model, model.run(given).result) >= 3 ? pack(inks.under) : fill;
    const edge = Math.max(r, rim), cx = Math.max(edge, Math.min(w - edge, p.x * w)), cy = Math.max(edge, Math.min(h - edge, h - p.y * h));
    const key = `${Math.round(cx * 2)},${Math.round(cy * 2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (let y = Math.max(0, Math.floor(cy - edge - 1)); y < Math.min(h, cy + edge + 1); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - edge - 1)); x < Math.min(w, cx + edge + 1); x += 1) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), i = y * w + x;
        if (d < edge + 0.5) out[i] = over(rim ? over(out[i], ring, rim + 0.5 - d) : out[i], on, r + 0.5 - d);
      }
    }
  }
}
