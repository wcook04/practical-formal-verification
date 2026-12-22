// The plait: two cables of twisted strands. As a band it carries the shared
// code, standing open round each file and crossing between two files; closed
// into a ring it is the mark of a computation proved in Dafny.
//
// The drawing is the one on the Plectis front page (sites/microcosm/assets/
// art.js there: drawCable, drawContour, drawCore, eraseUnder and the two
// palettes): eight strands wound round each cable, a contour, a core line in
// the other cable's ink, and the nearer cable cut free of the farther one.
// Only the path is new. Geometry first, canvas after; no state.

const INKS = {
  dark: {
    warm: [[160, 63, 60], [230, 123, 109], [225, 115, 102]], cool: [[53, 96, 143], [147, 197, 230], [123, 178, 217]],
    strand: 0.5, blend: 'lighter', core: 1.35, coreAlpha: 0.88, channel: 0.8, edge: 0.95, edgeAlpha: 0.78, width: 1,
  },
  light: {
    warm: [[209, 137, 128], [147, 43, 39], [154, 50, 44]], cool: [[124, 156, 185], [37, 83, 124], [42, 89, 130]],
    strand: 0.52, blend: 'source-over', core: 1.25, coreAlpha: 0.83, channel: 0.85, edge: 0.9, edgeAlpha: 0.82, width: 0.95,
  },
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Where the shared code stands in a band. `groups` are { key, items: [key],
 * round, min } in order; a round group holds computations, and `min` is the
 * least width that leaves room for its name. Returns the crossings
 * of the two cables and a box for every item, inside { x, y, w, h }.
 */
export function bandLayout(groups, { x, y, w, h }) {
  const rope = clamp(h * 0.062, 1.6, 6), spread = h / 2 - rope - 1;
  const n = groups.reduce((s, g) => s + g.items.length, 0), high = Math.max(2, 2 * (spread - rope) - Math.max(3, h * 0.09));
  const turn = Math.min(clamp(h * 0.3, 6, 30), (w * 0.4) / (2 * groups.length));
  // A group is as wide as its cells and its two crossings, or as its name.
  const taken = (cell) => groups.reduce((s, g) => s + Math.max(g.items.length * cell + 2 * turn, g.min ?? 0), 0);
  let cell = 0, top = high * 1.12;
  if (taken(top) <= w) cell = top;
  else for (let k = 0; k < 30; k += 1) { const m = (cell + top) / 2; if (taken(m) > w) top = m; else cell = m; }
  const spare = Math.max(0, w - taken(cell)) / groups.length;
  const crossings = [x], items = [], eyes = [];
  let at = x;
  for (const g of groups) {
    const inner = cell * g.items.length, wide = Math.max(inner + 2 * turn, g.min ?? 0) + spare, from = at + (wide - inner) / 2;
    g.items.forEach((key, i) => items.push({ key, group: g.key, round: Boolean(g.round), x: from + i * cell, y: y + (h - high) / 2, w: cell, h: high }));
    eyes.push({ key: g.key, x: at, y, w: wide, h });
    at += wide;
    crossings.push(at);
  }
  return { crossings, items, eyes, rope, spread, turn, mid: y + h / 2, cell };
}

/** The two cables of a band as tables, one entry for each pixel along it. */
function tables({ crossings, rope, spread, turn, mid }) {
  const x0 = crossings[0], n = Math.ceil(crossings.at(-1) - x0) + 2, reach = Math.min(turn * 0.62, spread * 0.75);
  const ys = [new Float32Array(n), new Float32Array(n)], z = [new Float32Array(n), new Float32Array(n)], arc = [new Float32Array(n), new Float32Array(n)];
  let c = 0;
  for (let i = 0; i < n; i += 1) {
    const x = x0 + i;
    while (c + 1 < crossings.length && Math.abs(crossings[c + 1] - x) < Math.abs(crossings[c] - x)) c += 1;
    const d = x - crossings[c], side = (c % 2 ? -1 : 1) * Math.tanh(d / reach);
    // Which cable is nearer runs smoothly from one crossing to the next.
    const near = Math.cos((Math.min(1, Math.abs(d) / (reach * 3)) * Math.PI) / 2) * (c % 2 ? 1 : -1);
    for (const k of [0, 1]) {
      ys[k][i] = mid + (k ? -1 : 1) * side * spread;
      z[k][i] = 0.86 + 0.14 * near * (k ? 1 : -1);
      arc[k][i] = i ? arc[k][i - 1] + Math.hypot(1, ys[k][i] - ys[k][i - 1]) : 0;
    }
  }
  const read = (t, x) => { const p = clamp(x - x0, 0, n - 1.001), i = Math.floor(p); return t[i] + (t[i + 1] - t[i]) * (p - i); };
  return { read, ys, z, arc };
}

/** One cable along `path(s)` -> { x, y, nx, ny, z, arc }, s from 0 to `length`. */
function cable(g, path, length, { rope, twist, strands, ink, other, pal, scale }) {
  const step = Math.max(0.6, rope * 0.3), stops = Math.max(2, Math.ceil(length / step));
  const points = Array.from({ length: stops + 1 }, (_, i) => path((i / stops) * length));
  const [back, front] = ink;
  g.lineCap = 'butt';
  const stroke = (buckets, style) => buckets.forEach((list, b) => {
    if (!list.length) return;
    style((b + 0.5) / buckets.length);
    g.beginPath();
    for (let i = 0; i < list.length; i += 4) { g.moveTo(list[i], list[i + 1]); g.lineTo(list[i + 2], list[i + 3]); }
    g.stroke();
  });
  g.globalCompositeOperation = pal.blend;
  const depth = Array.from({ length: 6 }, () => []);
  for (let j = 0; j < strands; j += 1) {
    let px = 0, py = 0;
    points.forEach((p, i) => {
      const a = Math.PI * 2 * (p.arc / twist + j / strands), r = rope * Math.cos(a), x = p.x + p.nx * r, y = p.y + p.ny * r;
      if (i) depth[Math.min(5, Math.floor(((Math.sin(a) + 1) / 2) ** 1.6 * p.z * 6))].push(px, py, x, y);
      px = x; py = y;
    });
  }
  stroke(depth, (t) => { g.strokeStyle = `rgba(${mix(back, front, t)},${pal.strand * (0.14 + 0.86 * t)})`; g.lineWidth = scale * pal.width * (0.55 + 0.75 * t); });
  const edge = Array.from({ length: 5 }, () => []);
  for (const side of [-1, 1]) {
    let px = 0, py = 0;
    points.forEach((p, i) => {
      const r = side * (rope + 0.35 * scale), x = p.x + p.nx * r, y = p.y + p.ny * r;
      if (i) edge[clamp(Math.floor(((p.z - 0.72) / 0.28) * 5), 0, 4)].push(px, py, x, y);
      px = x; py = y;
    });
  }
  stroke(edge, (t) => { const z = 0.72 + 0.28 * t; g.strokeStyle = `rgba(${mix(back, front, 0.45 + 0.4 * z)},${pal.edgeAlpha * (0.4 + 0.6 * z)})`; g.lineWidth = scale * pal.edge; });
  const trace = () => { g.beginPath(); points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); };
  g.lineJoin = 'round';
  g.globalCompositeOperation = 'destination-out'; g.strokeStyle = `rgba(0,0,0,${pal.channel})`; g.lineWidth = scale * (pal.core + 1.6); trace();
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = `rgba(${other[2].join(',')},${pal.coreAlpha})`; g.lineWidth = scale * pal.core; trace();
}

/** Draw the band on a transparent canvas context. */
export function drawBand(g, layout, dark) {
  const { crossings, rope } = layout, pal = dark ? INKS.dark : INKS.light, scale = clamp(rope / 3.4, 0.8, 1.5);
  const t = tables(layout), cuts = [crossings[0], ...crossings.slice(1, -1).flatMap((c, i, all) => (i ? [(c + all[i - 1]) / 2] : [])), crossings.at(-1)];
  // One piece round each inner crossing; the front cable changes every time.
  cuts.slice(0, -1).forEach((a, i) => {
    const b = cuts[i + 1], front = i % 2 ? 0 : 1;
    const path = (k) => (s) => { const x = a + s, y = t.read(t.ys[k], x), dy = (t.read(t.ys[k], x + 1) - t.read(t.ys[k], x - 1)) / 2, l = Math.hypot(1, dy); return { x, y, nx: -dy / l, ny: 1 / l, z: t.read(t.z[k], x), arc: t.read(t.arc[k], x) }; };
    const lay = (k) => cable(g, path(k), b - a, { rope, twist: rope * 14, strands: 8, ink: k ? pal.cool : pal.warm, other: k ? pal.warm : pal.cool, pal, scale });
    lay(1 - front);
    // The nearer cable is cut free of the one behind it.
    const p = path(front), up = [], lo = [], length = b - a, gap = Math.max(1.2, 2.2 * scale);
    for (let s = 1; s <= length - 1; s += 1.5) { const f = p(s), r = rope + gap * Math.min(1, 1.8 * Math.sin((Math.PI * s) / length)); up.push([f.x + f.nx * r, f.y + f.ny * r]); lo.push([f.x - f.nx * r, f.y - f.ny * r]); }
    if (up.length > 1) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.94)'; g.beginPath(); [...up, ...lo.reverse()].forEach((q, j) => (j ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); }
    lay(front);
  });
  g.globalCompositeOperation = 'source-over';
}

/**
 * The Dafny mark: the plait's red cable closed into a ring round a red
 * centre. Where it is too small for strands the ring is one plain stroke.
 */
export function drawRing(g, x, y, r, dark, { red, ground }) {
  const pal = dark ? INKS.dark : INKS.light, disc = (radius, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, radius, 0, 7); g.fill(); };
  disc(r + Math.max(1, Math.min(2.5, r * 0.18)), ground);
  if (r < 30) {
    const wide = Math.max(1.3, r * 0.36);
    g.strokeStyle = red; g.lineWidth = wide; g.beginPath(); g.arc(x, y, r - wide / 2, 0, 7); g.stroke();
    disc(Math.max(1, r * 0.27), red);
    return;
  }
  // The ring is cut out of a canvas of its own: its channel must not cut the page.
  const rope = r * 0.18, R = r - rope - 0.5, turns = Math.max(3, Math.round((2 * Math.PI * R) / (rope * 13)));
  const length = 2 * Math.PI * R;
  g.strokeStyle = red; g.globalAlpha *= 0.8; g.lineWidth = rope * 2; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.globalAlpha /= 0.8;
  cable(g, (s) => { const a = s / R; return { x: x + R * Math.cos(a), y: y + R * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), z: 1, arc: s }; }, length,
    { rope, twist: length / turns, strands: 8, ink: pal.warm, other: pal.cool, pal, scale: clamp(rope / 4.4, 0.6, 2.4) });
  disc(r * 0.24, red);
}
