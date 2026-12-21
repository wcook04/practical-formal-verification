// The axes of one contract's picture, drawn large: which inputs split it
// across and which split it upwards, and the word or number each stretch
// stands for. Sums only: a layout (thumb-layout.js) and a box go in, places
// come out. cloth-contract.js draws them.

import { U32_MAX } from '../rattle-eval.js';

const num = (n) => Number(n).toLocaleString('en-GB');
const ROW = 23, STACK = 37, NAME = 18, KEY = 30;

/** The words for one stretch of an axis, the longest first; the first that fits is drawn. */
export function cellWords(cell, kind) {
  if (kind !== 'cut' && kind !== 'order' && kind !== 'held') return [cell.label];
  const { from, to } = cell;
  if (from === to) return [num(from)];
  if (to === U32_MAX) return [`${num(from)} or more`, `${num(from)}+`];
  return [`${num(from)} to ${num(to)}`, `${num(from)}–${num(to)}`];
}

/** Every stretch of one axis, level by level, outermost first: { name, kind, cells: [{ a, b, words }] }, a and b from 0 to 1. */
export function axisOf(model, axis) {
  const out = [];
  let spans = [[0, 1]];
  for (const l of model.levels.filter((q) => q.axis === axis)) {
    const next = spans.flatMap(([a, b]) => l.cells.map((c) => [a + (b - a) * c.start, a + (b - a) * c.end, cellWords(c, l.kind)]));
    out.push({ name: l.name, kind: l.kind, cells: next.map(([a, b, words]) => ({ a, b, words })) });
    spans = next;
  }
  const { plane } = model, name = plane?.[axis];
  if (plane?.kind === 'order' && plane.cells.length === 1) out.push({ name, kind: 'scale', cells: spans.map(([a, b]) => ({ a, b, ends: ['0', num(U32_MAX)] })) });
  else if (plane?.kind === 'order') out.push({ name, kind: 'order', cells: spans.flatMap(([a, b]) => plane.cells.map((c) => ({ a: a + (b - a) * c.start, b: a + (b - a) * c.end, words: cellWords(c, 'order') }))) });
  else if (name) {
    const s = axis === 'x' ? plane.xScale : plane.yScale;
    out.push({ name, kind: 'scale', cells: spans.map(([a, b]) => ({ a, b, ends: [num(s.lo), num(s.hi)], broken: Boolean(s.gap) })) });
  } else if (plane?.kind === 'line' && axis === 'y') out.push({ name: 'the answer', kind: 'answer', cells: spans.map(([a, b]) => ({ a, b, ends: ['0', model.type === 'bool' ? 'yes' : num(model.codes.length ? model.codes.at(-1) : model.top)] })) });
  return out;
}

/**
 * Where the picture and its axes stand in a box. `measure(text, mono)` is a
 * width in pixels. On a phone each name stands over its row; elsewhere it
 * stands to the left of it.
 */
export function pictureLayout(model, box, { narrow = false, measure, most = 620 } = {}) {
  const across = axisOf(model, 'x'), up = axisOf(model, 'y');
  const wide = (l) => Math.max(...l.cells.flatMap((c) => (c.ends ?? [c.words.at(-1)]).map((w) => measure(w, false))), 20);
  const columns = up.map((l) => ({ ...l, w: NAME + Math.min(92, wide(l) + 12) }));
  const names = narrow ? 0 : Math.max(0, ...across.map((l) => measure(l.name, true))) + 12;
  const gutter = Math.max(columns.reduce((n, c) => n + c.w, 0) + (columns.length ? 6 : 0), names);
  const rows = across.length * (narrow ? STACK : ROW) + 6;
  const size = Math.max(80, Math.floor(Math.min(most, box.w - gutter, narrow ? Infinity : box.h - KEY - rows)));
  const x = Math.round(box.x + gutter), y = Math.round(box.y + KEY);
  const pic = { x, y, w: size, h: size };
  // The innermost level stands next to the picture, the outermost farthest.
  let at = y + size + 6;
  const below = [...across].reverse().map((l) => { const r = { ...l, y: at + (narrow ? 15 : 0), h: 18, label: narrow ? { x, y: at + 11, align: 'left' } : { x: x - 10, y: at + 13, align: 'right' } }; at += narrow ? STACK : ROW; return r; });
  let left = x - 6;
  const beside = [...columns].reverse().map((l) => { left -= l.w; return { ...l, x: left + NAME, w: l.w - NAME - 4, label: { x: left + 12 } }; });
  return { pic, below, beside, key: { x, y: box.y }, right: x + size, bottom: at, gutter };
}

/** The next place along one side for an arrow key, as new inputs. */
export function step(model, given, dx, dy) {
  const { plane } = model, here = model.place(given), size = { x: dx, y: dy };
  const axis = dx ? 'x' : 'y', by = size[axis], name = plane?.[axis];
  if (name) {
    const values = stops(plane, axis), v = given[name];
    const next = by > 0 ? values.find((q) => q > v) : values.findLast((q) => q < v);
    if (next !== undefined) return { ...given, [name]: next };
  }
  const list = axis === 'x' ? model.columns : model.rows, t = name ? here[axis] : (here.box[`${axis}0`] + here.box[`${axis}1`]) / 2;
  const spans = [...new Map(list.map((c) => [c.start, c])).values()].sort((a, b) => a.start - b.start);
  const k = spans.findIndex((c) => t < c.end), to = spans[k + by];
  if (!to) return given;
  // Into the next cell: in the middle of a grid, at the near edge of a plane.
  const mid = name ? (by > 0 ? to.start + 1e-6 : to.end - 1e-6) : (to.start + to.end) / 2;
  const still = (a) => (plane?.[a] ? here[a] : (here.box[`${a}0`] + here.box[`${a}1`]) / 2);
  const next = model.at(axis === 'x' ? mid : still('x'), axis === 'y' ? mid : still('y'));
  const other = plane?.[axis === 'x' ? 'y' : 'x'];
  return other ? { ...next, [other]: given[other] } : next;
}
function stops(plane, axis) {
  if (plane.kind === 'order') return [...new Set(plane.cells.flatMap((c) => [c.from, Math.min(c.to, c.from + 1), c.to]))].sort((a, b) => a - b);
  const s = axis === 'x' ? plane.xScale : plane.yScale;
  return s.values ?? Array.from({ length: 41 }, (_, i) => Math.round(s.lo + ((s.hi - s.lo) * i) / 40));
}
