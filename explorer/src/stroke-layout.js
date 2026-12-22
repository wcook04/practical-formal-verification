// Where each stroke of the "every Python function" bar stands. Pure geometry:
// given how many functions each family has and how many of them call a proved
// contract, it returns one place for every function. views/function-bar.js
// draws them.
//
// The bar is one scale: every function takes the same room, whatever it does,
// so the length of a part is its number of functions. Functions fill columns
// from the top down, and columns from left to right.

/** The functions in the bar's order: by family, then those that call a contract, then by component. */
export function strokeOrder(components, families) {
  const out = [];
  for (const family of families) {
    const own = components.filter((c) => c.family === family);
    for (const calls of [true, false]) for (const c of own) {
      const n = calls ? c.calling : c.functions - c.calling;
      for (let k = 0; k < n; k += 1) out.push({ id: c.id, family, calls, k });
    }
  }
  return out;
}

/**
 * Places for the strokes in groups. `groups` is [{ id, marks: [index, ...] }].
 * A group narrower than `least` keeps that much room for its name, and the
 * room beside it stays empty: its strokes are never drawn wider.
 */
export function strokePlaces(groups, width, { want = 3.4, tall = 12, gap = 10, least = 0, rows: few = 4 } = {}) {
  const total = groups.reduce((n, g) => n + g.marks.length, 0), gaps = gap * (groups.length - 1);
  const rows = Math.max(few, Math.ceil((total * want) / Math.max(1, width - gaps)));
  const columns = groups.map((g) => Math.ceil(g.marks.length / rows));
  // The widest pitch at which everything fits, the kept room included.
  const need = (pitch) => columns.reduce((n, c) => n + Math.max(least, c * pitch), gaps);
  let low = 0, high = width / Math.max(1, columns.reduce((a, b) => a + b, 0));
  if (need(high) > width) for (let i = 0; i < 40; i += 1) { const mid = (low + high) / 2; if (need(mid) > width) high = mid; else low = mid; } else low = high;
  const pitch = low, at = new Map(), placed = [];
  let x = 0;
  groups.forEach((g, i) => {
    g.marks.forEach((m, k) => at.set(m, { x: x + Math.floor(k / rows) * pitch, y: (k % rows) * tall }));
    const w = Math.max(least, columns[i] * pitch);
    placed.push({ id: g.id, x, w, drawn: columns[i] * pitch });
    x += w + gap;
  });
  return { rows, pitch, tall, height: rows * tall, at, groups: placed };
}

/** The stroke under a point, or -1. */
export function strokeAt(layout, x, y) {
  const g = layout.groups.find((p) => x >= p.x && x < p.x + p.drawn);
  if (!g || y < 0 || y >= layout.height) return -1;
  const wx = g.x + Math.floor((x - g.x) / layout.pitch) * layout.pitch, wy = Math.floor(y / layout.tall) * layout.tall;
  for (const [m, p] of layout.at) if (Math.abs(p.x - wx) < layout.pitch / 2 && p.y === wy) return m;
  return -1;
}
