// Which stretch of the whole numbers the picture of a contract opens on. The
// layout (thumb-layout.js) picks the stretch where the function's constants
// lie; this moves or widens it so that the input in the table is always in it,
// with as many of the worked examples as fit. No DOM.
//
//   freeOf(contract)                          the inputs drawn as axes, or held still
//   heldFor(contract, examples, given)        which of them to hold when there are more than two
//   windowFor(contract, examples, given, held)   { x: [lo, hi], y: [lo, hi] }, or null for the layout's own

import { U32_MAX } from './rattle-eval.js';
import { ruleModel } from './thumb-layout.js';

// Up to this many numbers along an axis, each still has a pixel or more.
const ROOM = 400;

export function freeOf(contract) {
  const { plane } = ruleModel(contract);
  return plane && plane.kind !== 'order' ? [plane.x, plane.y, ...(plane.held ?? [])].filter(Boolean) : [];
}

const pick = (inputs, names) => Object.fromEntries(names.map((n) => [n, inputs[n]]));
const agrees = (inputs, held) => Object.entries(held).every(([n, v]) => inputs[n] === v);

/** The names to hold still: those whose value now is shared by the most examples. */
export function heldFor(contract, examples, given) {
  const free = freeOf(contract);
  if (free.length < 3) return null;
  let best = null, most = -1;
  // The last pairs first, so that a tie leaves the first two inputs as the axes.
  for (let i = 0; i < free.length; i += 1) for (let j = i + 1; j < free.length; j += 1) {
    const names = free.filter((_, k) => k !== i && k !== j), held = pick(given, names);
    const n = examples.filter((e) => agrees(e, held)).length;
    if (n > most) { most = n; best = names; }
  }
  return best;
}

const within = (r, v) => v >= r[0] && v <= r[1];
const long = (r) => r[1] - r[0] + 1;
const cover = (r, v) => [Math.min(r[0], v), Math.max(r[1], v)];

/** `ahead`: how far past the outermost number to go, as a part of the length. */
export function windowFor(contract, examples, given, held = {}, ahead = 1 / 24) {
  const model = ruleModel(contract, { held }), { plane } = model;
  if (!plane || plane.kind === 'order') return null;
  const names = [plane.x, plane.y].filter(Boolean), scale = plane.xScale;
  const points = examples.filter((e) => agrees(e, held)).map((e) => names.map((n) => e[n]));
  const now = names.map((n) => given[n]);
  if (scale.type === 'ends') {
    // One number, drawn at its two ends. A number between them gets the line from 0 up to it.
    if (scale.pos(now[0]) !== null) return null;
    const x = [0, Math.min(U32_MAX, now[0] + Math.ceil(now[0] / 12))];
    return { x, y: x };
  }
  const base = [scale.lo, scale.hi];
  const most = Math.max(ROOM, 2 * long(base));
  // First the number in the table: the layout's stretch widened to it, or one of the same length moved to it.
  let box = now.map((v) => {
    const wide = cover(base, v);
    if (names.length === 1 || long(wide) <= most) return wide;
    const half = Math.max(12, Math.floor(long(base) / 2)), lo = Math.max(0, Math.min(U32_MAX - 2 * half, v - half));
    return [lo, lo + 2 * half];
  });
  // Then the examples, those that widen it least first.
  const rest = points.filter((p) => !p.every((v, i) => within(box[i], v)));
  while (rest.length) {
    const cost = (p) => p.reduce((n, v, i) => n + long(cover(box[i], v)) / long(box[i]), 0);
    rest.sort((a, b) => cost(b) - cost(a));
    const p = rest.pop(), next = box.map((r, i) => cover(r, p[i]));
    if (next.every((r) => long(r) <= most)) box = next;
  }
  if (box.every((r) => r[0] === base[0] && r[1] === base[1])) return null;
  // A little beyond the last number, so that it is seen that the pattern goes on.
  const out = box.map((r) => [r[0] && Math.max(0, r[0] - Math.ceil(long(r) * ahead)), Math.min(U32_MAX, r[1] === base[1] ? r[1] : r[1] + Math.ceil(long(r) * ahead))]);
  return { x: out[0], y: out[1] ?? out[0] };
}
