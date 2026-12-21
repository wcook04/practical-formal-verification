// The geometry of the guide's clock and square: minutes to angles and back,
// the short way round, and where everything stands in the figure. No DOM, no
// state; tests/guide.test.mjs checks it.

/** Minutes in a day. A time of day is a whole number from 0 to 1,439. */
export const DAY = 1440;
const TURN = 2 * Math.PI;

/** 20 -> "00:20", 1440 -> "24:00". */
export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** 1 -> "1 minute", 719 -> "719 minutes". */
export const minutesOf = (m) => `${m} ${m === 1 ? 'minute' : 'minutes'}`;

/** Clockwise from the top of a 24-hour face, in radians. */
export const angleOf = (minute) => (minute / DAY) * TURN;
/** A point at `radius` from the centre, in the direction of `minute`. */
export const pointAt = (c, radius, minute) => [c + Math.sin(angleOf(minute)) * radius, c - Math.cos(angleOf(minute)) * radius];
/** The minute in the direction (dx, dy) from the centre; y grows downwards. */
export function minuteAt(dx, dy) {
  const turn = (Math.atan2(dx, -dy) / TURN + 1) % 1;
  return Math.round(turn * DAY) % DAY;
}
/** Minutes between two directions, never more than half a turn. */
export const apart = (a, b) => { const d = Math.abs(a - b) % DAY; return Math.min(d, DAY - d); };

/**
 * The short way from the first time to the second: how many minutes, which
 * way round (1 clockwise, -1 the other way), and whether it passes midnight.
 */
export function shortWay(a, b) {
  const ahead = (b - a + DAY) % DAY;
  const turn = ahead <= DAY / 2 ? 1 : -1;
  const minutes = turn === 1 ? ahead : DAY - ahead;
  return { minutes, turn, midnight: turn === 1 ? b < a : b > a };
}

/** An arc from `minute`, going `minutes` (signed: positive is clockwise). */
export function arcPath(c, radius, minute, minutes) {
  if (!minutes) return '';
  const [x0, y0] = pointAt(c, radius, minute);
  const [x1, y1] = pointAt(c, radius, minute + minutes);
  const f = (n) => n.toFixed(2);
  return `M${f(x0)} ${f(y0)}A${f(radius)} ${f(radius)} 0 ${Math.abs(minutes) > DAY / 2 ? 1 : 0} ${minutes > 0 ? 1 : 0} ${f(x1)} ${f(y1)}`;
}

/** Two label directions pushed apart until they are `need` minutes from each other. */
export function splay(a, b, need) {
  const { minutes, turn } = shortWay(a, b);
  if (minutes >= need) return [a, b];
  const push = (need - minutes) / 2;
  return [(a - turn * push + DAY) % DAY, (b + turn * push + DAY) % DAY];
}

// The square ---------------------------------------------------------------
// First time runs right, second time runs up, one unit a minute. A pair
// stands at the middle of its own cell.
export const pairToXY = (a, b, side) => [((a + 0.5) / DAY) * side, side - ((b + 0.5) / DAY) * side];
export function xyToPair(x, y, side) {
  const cell = (v) => Math.max(0, Math.min(DAY - 1, Math.floor((v / side) * DAY)));
  return [cell(x), cell(side - y)];
}

/** The width in kilometres of a square of every input pair, drawn at this scale. A CSS pixel is 1/96 inch. */
export const wholeWidthKm = (side) => (2 ** 32 / DAY) * side * (0.0254 / 96) / 1000;

// Where things stand -------------------------------------------------------
export const AXIS = { left: 58, bottom: 46, top: 8, right: 8 };
const HEAD = 44, GAP = 28, READ = 176;

/**
 * The figure in a box of `w` by `h`: the clock alone (`clock`), or the clock
 * beside the square. Below 600 pixels the clock goes under the square,
 * and `bar` leaves a second row above it for the switch.
 */
export function stageLayout(w, h, split, bar = false) {
  if (!split) {
    const line = h > 900 ? 146 : 124;   // a large window sets the lines under the clock larger
    const box = Math.round(Math.min(w, h - line, 1160));
    const top = Math.round((h - line - box) / 2);
    return { stacked: false, clock: { x: Math.round((w - box) / 2), y: Math.max(0, top), box, margin: Math.round(Math.max(38, Math.min(62 + Math.max(0, box - 760) * 0.08, box * 0.1))) } };
  }
  if (w < 600) {
    const side = w - AXIS.left - AXIS.right;
    const box = Math.round(Math.min(168, w * 0.44));
    const head = bar ? HEAD + 32 : HEAD - 8, y = head + AXIS.top + side + AXIS.bottom + 14;
    return { stacked: true, side, head, plane: { x: 0, y: head }, clock: { x: 0, y, box, margin: 14 }, read: { x: box + 16, y, w: w - box - 16 }, height: y + Math.max(box, READ) };
  }
  const chrome = AXIS.left + AXIS.right + GAP;
  const side = Math.round(Math.min(h - HEAD - AXIS.top - AXIS.bottom, (w - chrome) * 0.655));
  const left = w - side - chrome;
  const box = Math.round(Math.min(left, side * 0.6));
  const y = Math.round(Math.max(0, (h - HEAD - AXIS.top - side - AXIS.bottom) / 2));
  // The clock and what stands under it, halfway up a square that is taller than both.
  const down = Math.round(Math.max(0, (side - box - 18 - (side > 800 ? READ + 80 : READ)) / 2));
  return {
    stacked: false, side, head: HEAD,
    plane: { x: left + GAP, y: y + HEAD },
    clock: { x: Math.round((left - box) / 2), y: y + HEAD + AXIS.top + down, box, margin: 14 },
    read: { x: 0, y: y + HEAD + AXIS.top + down + box + 18, w: left },
    height: h,
  };
}

/** The height the figure takes in a column `w` wide, when nothing else fixes it. */
export function naturalHeight(w, split, bar = false) {
  if (!split) return Math.min(w, 460) + 124;
  if (w < 600) return stageLayout(w, 0, true, bar).height;
  return HEAD + AXIS.top + Math.round((w - AXIS.left - AXIS.right - GAP) * 0.655) + AXIS.bottom;
}
