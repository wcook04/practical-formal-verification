// Turns a rule's layout (thumb-layout.js) into pixels. Plain arrays in and
// out: it runs the same in a worker, on the page and under Node.
//
//   true, or a high number   the contract kind's colour
//   false                    the text ink, faint: stronger the more inputs
//                            the function had read when it returned
//   a worked example         an ink dot with a ground-coloured ring

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pack = (c) => (0xff000000 | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0])) >>> 0;

/** The colours of one rule, from ground, ink and kind as [r, g, b]. */
export function inksOf(model, { ground, ink, kind }) {
  const n = Math.max(1, model.inputs.length);
  const quiet = Array.from({ length: n + 1 }, (_, k) => pack(mix(ground, ink, 0.07 + (n === 1 ? 0.03 : 0.2 * (k / n)))));
  const strong = Array.from({ length: 65 }, (_, k) => pack(mix(ground, kind, 0.16 + 0.84 * (k / 64) ** 0.9)));
  const zero = pack(mix(ground, ink, 0.08));
  // Sampled answers are drawn in twelve even steps, so that a slope shows as
  // stripes, as height does on a contour map, and a level part as one colour.
  const step = model.plane && !model.exact && model.plane.xScale.type === 'linear' ? 12 : 64;
  return {
    ground: pack(ground), ink: pack(ink), kind: pack(kind), zero,
    of: (value, read = n) => (value === true ? strong[64] : value === false ? quiet[read] : value === 0 ? zero : strong[Math.round((64 / step) * Math.ceil(step * Math.max(0, Math.min(1, model.height(value)))))]),
  };
}

/**
 * The picture as RGBA bytes, `px` a side. `css` is the size a reader sees it
 * at, which decides how fine its lines are; `examples` are input sets.
 */
export function rasterize(model, px, palette, { css = px, examples = [] } = {}) {
  const out = new Uint32Array(px * px);
  const inks = inksOf(model, palette);
  const unit = px / css;                                  // device pixels per CSS pixel
  const X = (t) => Math.round(t * px), Y = (t) => px - Math.round(t * px);
  const rect = (x0, y0, x1, y1, colour) => {
    const a = Math.max(0, x0), b = Math.min(px, x1);
    if (b <= a) return;
    for (let y = Math.max(0, y0); y < Math.min(px, y1); y += 1) out.fill(colour, y * px + a, y * px + b);
  };
  out.fill(inks.ground);
  const { columns, rows, plane } = model;

  if (!plane) {
    // The rarer of the two answers is never drawn smaller than it can be
    // seen: one true cell in 1,024 still shows on a picture 24 px wide.
    const total = model.results.length;
    let rare = null;
    if (model.type === 'bool') { let yes = 0; for (const v of model.results) yes += v; if (yes && yes < total) rare = yes <= total / 2; }
    const least = Math.max(2, Math.min((examples.length ? 4.5 : 2.5) * unit, px * 0.12));
    for (const pass of [0, 1]) {
      rows.forEach((row, r) => columns.forEach((column, c) => {
        const value = model.result(r, c);
        if ((value === rare ? 1 : 0) !== pass) return;
        let x0 = X(column.start), x1 = X(column.end), y0 = Y(row.end), y1 = Y(row.start);
        if (pass) {
          if (x1 - x0 < least) { const m = (column.start + column.end) / 2 * px; x0 = Math.round(Math.max(0, Math.min(px - least, m - least / 2))); x1 = Math.round(x0 + least); }
          if (y1 - y0 < least) { const m = px - (row.start + row.end) / 2 * px; y0 = Math.round(Math.max(0, Math.min(px - least, m - least / 2))); y1 = Math.round(y0 + least); }
        }
        rect(x0, y0, x1, y1, inks.of(value, model.read(r, c)));
      }));
      // Ground-coloured lines between cells, on every level whose cells are
      // wide enough to stand them.
      if (!pass) lines(model, px, unit, rect, inks.ground);
    }
    if (rare === null) lines(model, px, unit, rect, inks.ground);
  } else {
    const gap = columns.length * rows.length > 1 && px / Math.max(columns.length, rows.length) >= 7 * unit ? Math.max(1, Math.round(unit)) : 0;
    for (const row of rows) for (const column of columns) {
      const x0 = X(column.start) + (column.start ? gap : 0), x1 = X(column.end) - (column.end < 1 ? gap : 0);
      const y0 = Y(row.end) + (row.end < 1 ? gap : 0), y1 = Y(row.start) - (row.start ? gap : 0);
      const E = model.valuesOf(column, row);
      if (x1 > x0 && y1 > y0) panel(model, E, x0, y0, x1, y1, { out, px, unit, inks, rect });
    }
  }
  if (examples.length) dots(model, px, unit, out, palette, examples);
  return new Uint8ClampedArray(out.buffer);
}

function lines(model, px, unit, rect, ground) {
  const w = Math.max(1, Math.round(unit * 0.75));
  for (const [axis, list] of [['x', model.columns], ['y', model.rows]]) {
    const deep = model.levels.map((l, i) => (l.axis === axis ? i : -1)).filter((i) => i >= 0);
    // A level is ruled when its cells are at least 8 px wide.
    for (const [d, i] of deep.entries()) {
      const outer = deep.slice(0, d);
      const cells = new Map();
      for (const p of list) {
        const key = [...outer, i].map((k) => p.picks[k]).join();
        const have = cells.get(key);
        if (have) { have[0] = Math.min(have[0], p.start); have[1] = Math.max(have[1], p.end); } else cells.set(key, [p.start, p.end]);
      }
      for (const [a, b] of cells.values()) {
        if ((b - a) * px < 8 * unit || a <= 0) continue;
        const at = Math.round(a * px) - (w >> 1);
        if (axis === 'x') rect(at, 0, at + w, px, ground); else rect(0, px - at - w, px, px - at, ground);
      }
    }
  }
}

/** One cell of the grid that holds a plane or a line. */
function panel(model, E, x0, y0, x1, y1, { out, px, unit, inks, rect }) {
  const { plane } = model;
  const w = x1 - x0, h = y1 - y0;
  const ix = model.index(plane.x), iy = plane.y ? model.index(plane.y) : -1;
  const shade = () => { const a = model.answer(E); let n = 0; for (let v = a.mask; v; v &= v - 1) n += 1; return inks.of(a.result, n); };
  if (plane.kind === 'order') {
    const cell = (c, x) => (x ? [x0 + Math.round(c.start * w), x0 + Math.round(c.end * w)] : [y1 - Math.round(c.end * h), y1 - Math.round(c.start * h)]);
    for (const c of plane.cells) for (const d of plane.cells) {
      const [a, b] = cell(c, true), [e, f] = cell(d, false);
      E[ix] = c.from; E[iy] = d.from;
      if (c !== d || c.from === c.to) { rect(a, e, b, f, shade()); continue; }
      const same = shade();
      E[ix] = c.to; const right = shade();                 // x > y, below the diagonal
      E[ix] = c.from; E[iy] = c.to; const left = shade();   // x < y, above it
      const band = same !== right && same !== left ? Math.max(1.1 * unit, 0.035 * Math.min(w, h)) : 0;
      const long = Math.hypot(b - a, f - e) || 1;
      for (let y = e; y < f; y += 1) for (let x = a; x < b; x += 1) {
        const side = ((x + 0.5 - a) * (f - e) - (f - y - 0.5) * (b - a)) / long;   // distance from the diagonal
        out[y * px + x] = band ? blend(side > 0 ? right : left, same, band + 0.5 - Math.abs(side)) : blend(left, right, side + 0.5);
      }
    }
    return;
  }
  const { xScale, yScale } = plane;
  if (plane.kind === 'line') {
    const steps = xScale.values ? xScale.values.map((v, i) => [v, ...xScale.cell(i)]) : Array.from({ length: w }, (_, i) => [xScale.value((i + 0.5) / w), i / w, (i + 1) / w]);
    const soft = blend(inks.ground, inks.kind, 0.5), edge = Math.max(1, Math.round(Math.max(1.4, 0.012 * px / unit) * unit));
    rect(x0, y0, x1, y1, inks.zero);
    if (xScale.gap) rect(x0 + Math.round(xScale.gap[0] * w), y0, x0 + Math.round(xScale.gap[1] * w), y1, blend(inks.ground, inks.zero, 0.45));
    const seam = xScale.values && w / xScale.values.length >= 6 * unit ? 1 : 0;
    for (const [v, a, b] of steps) {
      E[ix] = v;
      const up = Math.max(0, Math.min(1, model.height(model.answer(E).result)));
      const xa = x0 + Math.round(a * w), xb = x0 + Math.round(b * w) - seam, top = y1 - Math.round(up * h);
      rect(xa, top, xb, y1, soft);
      if (up) rect(xa, top, xb, Math.min(y1, top + edge), inks.kind);
    }
    return;
  }
  // A field: every whole number its own square when there are few, else one
  // sample for each pixel up to 96 a side, 192 on the largest pictures.
  const most = px >= 256 ? 192 : 96;
  const nx = xScale.values?.length ?? Math.min(w, most), ny = yScale.values?.length ?? Math.min(h, most);
  const seam = xScale.values && yScale.values && Math.min(w / nx, h / ny) >= 6 * unit ? 1 : 0;
  for (let j = 0; j < ny; j += 1) {
    E[iy] = yScale.values ? yScale.values[j] : yScale.value((j + 0.5) / ny);
    const top = y1 - Math.round((j + 1) / ny * h), bottom = y1 - Math.round(j / ny * h) - seam;
    for (let i = 0; i < nx; i += 1) {
      E[ix] = xScale.values ? xScale.values[i] : xScale.value((i + 0.5) / nx);
      rect(x0 + Math.round(i / nx * w), top, x0 + Math.round((i + 1) / nx * w) - seam, bottom, shade());
    }
  }
}

function blend(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  const part = (s) => Math.round(((a >>> s) & 255) + ((((b >>> s) & 255) - ((a >>> s) & 255)) * k)) << s;
  return (0xff000000 | part(16) | part(8) | part(0)) >>> 0;
}

/** Worked examples: one dot for each place at least one of them stands. */
function dots(model, px, unit, out, palette, examples) {
  const css = px / unit;
  const ink = pack(palette.ink), ground = pack(palette.ground);
  const seen = new Set();
  for (const given of examples) {
    const p = model.place(given);
    if (!p.inside) continue;
    // In a cell too small for a ringed dot, a bare one a quarter of its width.
    const room = model.plane ? Infinity : Math.min(p.box.x1 - p.box.x0, p.box.y1 - p.box.y0) * css;
    const small = room < 9;
    const r = unit * (small ? Math.max(Math.min(1.2, 0.3 + css * 0.012), room * 0.17) : Math.max(1.5, Math.min(3.4, css * 0.024))), ring = small ? r : r + Math.max(0.8 * unit, 0.35 * r);
    const cx = Math.max(ring, Math.min(px - ring, p.x * px)), cy = Math.max(ring, Math.min(px - ring, px - p.y * px));
    const key = `${Math.round(cx * 2)},${Math.round(cy * 2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (let y = Math.max(0, Math.floor(cy - ring - 1)); y < Math.min(px, cy + ring + 1); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - ring - 1)); x < Math.min(px, cx + ring + 1); x += 1) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), i = y * px + x;
        if (d < ring + 0.5) out[i] = blend(blend(out[i], ground, ring + 0.5 - d), ink, r + 0.5 - d);
      }
    }
  }
}
