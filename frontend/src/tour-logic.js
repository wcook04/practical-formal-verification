// The walk's pure parts: which stop comes next, which key does what, where
// the card stands, how much of the drawing it covers, and the shape of the
// light. tour.js only measures the page and draws. Tested in
// tests/tour.test.mjs.
//
// stepFrom, keyAction, overlap and the lit hole are ported from Frontier
// Essay Reader (web/src/tour/logic.ts, Tour.tsx). There the card moves to
// each thing on the page; here the camera brings each thing to the card, so
// the card and its buttons keep one place for the whole walk.

/** Space kept between the card and the window's edge, and between it and what is lit. */
export const EDGE = 12;
export const GAP = 16;
/** Room for the ring's own line at an edge. */
const LINE = 5;

/**
 * The stop `by` places on from `index` (1 forward, -1 back), passing over
 * those `skip` says cannot be shown. Null when there is none that way.
 */
export function stepFrom(steps, index, by, skip = () => false) {
  for (let next = index + by; next >= 0 && next < steps.length; next += by) if (!skip(steps[next])) return next;
  return null;
}

/** What a key does during the walk: 'next', 'back', 'close', or null. */
export function keyAction(key) {
  if (key === 'Escape') return 'close';
  if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown') return 'next';
  if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') return 'back';
  return null;
}

/** Whether two boxes share any ground. */
export const overlap = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

const within = (value, low, high) => Math.max(low, Math.min(value, Math.max(low, high)));

/**
 * Where the card stands and how much of the canvas it covers.
 *
 * view: { width, height, top } (top: the foot of the bar above the page).
 * canvas: the drawing's box in the window. card: { width, height }, with
 * `tallest` the height its bottom edge is set for, so the buttons stay put.
 *
 * An upright narrow window gets a sheet at the foot, and one too narrow for
 * the card and the whole map side by side a low, wide card there (isFoot).
 * Otherwise the card
 * stands to the left of the drawing, over the panel where the panel is wide
 * enough, and over the canvas's own left edge where it is not. `insets` are
 * the sides of the canvas the camera must keep clear.
 */
export function cardPlace(view, canvas, card) {
  const { width: w, height: h, tallest = h } = card;
  if (isSheet(view)) {
    const top = view.height - h;
    const covered = Math.max(0, canvas.top + canvas.height - top);
    return { mode: 'sheet', left: Math.round((view.width - w) / 2), top: Math.round(top), insets: { top: 0, right: 0, bottom: Math.round(covered), left: 0 } };
  }
  if (isFoot(view)) {
    const top = view.height - EDGE - h; // the drawing ends above it where tour.js has made that room
    return { mode: 'foot', left: Math.round((view.width - w) / 2), top: Math.round(top), insets: { top: 0, right: 0, bottom: Math.max(0, Math.round(canvas.top + canvas.height - (view.height - EDGE - tallest) + GAP / 2)), left: 0 } };
  }
  const beside = canvas.left >= w + 2 * EDGE;
  const left = beside ? canvas.left - w - EDGE : canvas.left + EDGE;
  const foot = within((view.top + view.height + tallest) / 2, view.top + EDGE + h, view.height - EDGE);
  return {
    mode: 'side', left: Math.round(left), top: Math.round(foot - h),
    insets: { top: 0, right: 0, bottom: 0, left: beside ? 0 : Math.round(left + w - canvas.left + GAP / 2) },
  };
}
/** An upright window too narrow for the panel and the drawing side by side. */
export const isSheet = (view) => view.width < 900 && view.height > view.width;
/**
 * A window where a card at the side would leave the map less width than its
 * families' names take, so that the programs would be squeezed to slivers and
 * the last of them cut off: the card lies along the foot instead.
 */
export const isFoot = (view) => view.width >= 900 && view.width < FOOT_UNDER && view.height >= 600;
const FOOT_UNDER = 1360;

/** The light round a thing: `pad` outside its box, at least `least` across, kept inside `room`. */
export function litBox(box, room, { pad = 10, least = 56 } = {}) {
  if (!box) return null;
  const width = Math.max(least, box.width + 2 * pad), height = Math.max(least, box.height + 2 * pad);
  const left = Math.max(room.left, box.left + box.width / 2 - width / 2);
  const top = Math.max(room.top, box.top + box.height / 2 - height / 2);
  const right = Math.min(room.left + room.width, box.left + box.width / 2 + width / 2);
  const bottom = Math.min(room.top + room.height, box.top + box.height / 2 + height / 2);
  if (right - left < 8 || bottom - top < 8) return null;
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * The part of the canvas the light may use: what `insets` leaves, with a
 * little kept at each edge for the ring's own line. A `rim` below zero lets
 * the ring stand that far outside the canvas, but never outside the window.
 */
export function roomOf(canvas, insets, view, rim = LINE) {
  const left = Math.max(0, canvas.left + insets.left) + LINE, top = Math.max(view.top + LINE, canvas.top + insets.top + rim);
  const right = Math.min(view.width - LINE, canvas.left + canvas.width - insets.right - rim);
  const bottom = Math.min(view.height - LINE, canvas.top + canvas.height - insets.bottom - rim);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

const n = (v) => Math.round(v * 10) / 10;
/** One rounded hole as a path. */
export function holePath(box, radius = 14) {
  const r = Math.min(radius, box.width / 2, box.height / 2);
  const { left: x, top: y, width: w, height: h } = box;
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`;
}
/** The dimming: the whole window with the hole cut out (fill-rule evenodd). */
export const dimPath = (view, box) => `M0 0H${view.width}V${view.height}H0Z${box ? holePath(box) : ''}`;

/** A line from the card's edge to the lit thing, level, or null when they stand too close or not side by side. */
export function leaderOf(card, box) {
  const from = card.left + card.width, to = box.left;
  if (to - from < 28) return null;
  const low = Math.max(card.top + 24, box.top + 14), high = Math.min(card.top + card.height - 24, box.top + box.height - 14);
  if (high < low) return null;
  const y = within(box.top + box.height / 2, low, high);
  return { x1: Math.round(from), x2: Math.round(to), y: Math.round(y) };
}

/** One edge of the light carried towards its place on a spring (the reader's own: 230, 23). */
export function spring(at, to, speed, dt) {
  const v = speed + ((to - at) * 230 - speed * 23) * dt;
  return [at + v * dt, v];
}
