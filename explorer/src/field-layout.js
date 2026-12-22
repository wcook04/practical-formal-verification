// Where each picture of the "every rule" figure stands. Pure geometry: given
// groups of marks and a size, it returns positions. The figure draws them
// (views/contract-field.js).
//
// groups: [{ id, runs: [{ label, marks: [index, ...] }] }]. A run is a part of
// a group that starts on a column (or a line) of its own.

/**
 * Groups side by side, filled in columns from the base line up, at the largest
 * pitch at which they fit the width and the height. A group is as wide as its
 * marks, and never narrower than `minGroup`, so that its heading has room: a
 * small group then stands low and fills that width. Null when the marks would
 * be smaller than `minPitch`.
 */
export function sideBySide(groups, width, height, { gap = 18, minGroup = 62, minPitch = 14, maxPitch = 48 } = {}) {
  if (!groups.length) return null;
  for (let pitch = maxPitch; pitch >= minPitch; pitch -= 0.25) {
    const rows = Math.floor(height / pitch);
    if (!rows) continue;
    const least = Math.floor(minGroup / pitch);
    const plans = groups.map((g) => {
      const full = g.runs.map((r) => Math.ceil(r.marks.length / rows)), across = full.reduce((a, b) => a + b, 0);
      // One run can spread out; several keep a column each for their names.
      const columns = g.runs.length === 1 ? [Math.max(across, Math.min(least, g.runs[0].marks.length))] : full;
      return { columns, rows: g.runs.length === 1 ? Math.ceil(g.runs[0].marks.length / columns[0]) : rows, w: Math.max(minGroup, columns.reduce((a, b) => a + b, 0) * pitch) };
    });
    const need = plans.reduce((n, p) => n + p.w, 0) + gap * (groups.length - 1);
    if (need > width) continue;
    // The little room that is left goes between the groups.
    const spare = groups.length > 1 ? (width - need) / (groups.length - 1) : 0;
    const at = new Map(), placed = [];
    let x = 0;
    groups.forEach((g, k) => {
      const plan = plans[k], runs = [];
      let left = x;
      g.runs.forEach((r, j) => {
        r.marks.forEach((m, i) => at.set(m, { x: left + (Math.floor(i / plan.rows) + 0.5) * pitch, y: height - ((i % plan.rows) + 0.5) * pitch }));
        runs.push({ label: r.label, x: left, w: plan.columns[j] * pitch });
        left += plan.columns[j] * pitch;
      });
      placed.push({ id: g.id, x, w: plan.w, runs });
      x += plan.w + gap + spare;
    });
    return { mode: 'side', pitch, rows, height, at, groups: placed };
  }
  return null;
}

/** For a narrow window: each group a heading and wrapped lines, one group under another. */
export function underneath(groups, width, { pitch = 17, heading = 30, gap = 16 } = {}) {
  const across = Math.max(1, Math.floor(width / pitch));
  const at = new Map(), placed = [];
  let y = 0;
  for (const g of groups) {
    const top = y + heading, marks = g.runs.flatMap((r) => r.marks);
    marks.forEach((m, i) => at.set(m, { x: ((i % across) + 0.5) * pitch, y: top + (Math.floor(i / across) + 0.5) * pitch }));
    placed.push({ id: g.id, x: 0, y, w: width, runs: [] });
    y = top + Math.ceil(marks.length / across) * pitch + gap;
  }
  return { mode: 'under', pitch, rows: 0, height: y - gap, at, groups: placed };
}

/** The marks that a filter keeps, as large as fits a low strip, in lines from the left. */
export function inAStrip(marks, width, height, { maxPitch = 36 } = {}) {
  let pitch = maxPitch;
  while (pitch > 5 && Math.ceil(marks.length / Math.floor(width / pitch)) * pitch > height) pitch -= 0.25;
  const across = Math.max(1, Math.floor(width / pitch)), lines = Math.ceil(marks.length / across);
  const at = new Map(marks.map((m, i) => [m, { x: ((i % across) + 0.5) * pitch, y: (Math.floor(i / across) + 0.5) * pitch + (height - lines * pitch) / 2 }]));
  return { mode: 'strip', pitch, rows: lines, height, at, groups: [] };
}

/** All the marks as one even field of the same size as `like`, in the order given: how they stand before they are sorted. */
export function unsorted(count, width, like) {
  const at = new Map();
  if (like.mode === 'side') {
    const columns = Math.ceil(count / like.rows), step = width / columns;
    for (let i = 0; i < count; i += 1) at.set(i, { x: (Math.floor(i / like.rows) + 0.5) * step, y: like.height - ((i % like.rows) + 0.5) * like.pitch });
  } else {
    const across = Math.max(1, Math.floor(width / like.pitch)), step = like.height / Math.ceil(count / across);
    for (let i = 0; i < count; i += 1) at.set(i, { x: ((i % across) + 0.5) * like.pitch, y: (Math.floor(i / across) + 0.5) * step });
  }
  return at;
}

/** The mark under a point, or -1. */
export function markAt(layout, x, y, allowed = () => true, reach = 0) {
  const r = layout.pitch / 2 + reach;
  let best = -1, d = Infinity;
  for (const [i, p] of layout.at) {
    const dx = Math.abs(p.x - x), dy = Math.abs(p.y - y);
    if (dx > r || dy > r || !allowed(i)) continue;
    if (dx + dy < d) { d = dx + dy; best = i; }
  }
  return best;
}

/** The mark an arrow key moves to, among those allowed: the nearest that way; the same mark when there is none. */
export function stepFrom(layout, now, key, allowed = () => true) {
  const here = layout.at.get(now);
  const marks = [...layout.at].filter(([m]) => allowed(m));
  if (!marks.length) return now;
  if (!here) return marks[0][0];
  if (key === 'Home') return marks[0][0];
  if (key === 'End') return marks.at(-1)[0];
  const [ax, ay] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key] || [0, 0];
  let best = now, d = Infinity;
  for (const [m, p] of marks) {
    const along = (p.x - here.x) * ax + (p.y - here.y) * ay, aside = Math.abs((p.x - here.x) * ay) + Math.abs((p.y - here.y) * ax);
    if (along <= 0.5) continue;
    const far = along + 6 * aside;
    if (far < d) { d = far; best = m; }
  }
  return best;
}
