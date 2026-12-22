// The square of every pair of times: 1,440 by 1,440 minutes, one picture
// element for each of the 2,073,600 pairs. Nothing here is a sample. The
// contract's own text, as the API serves it, is turned into a function once
// and run on every pair, a few thousand at a time so the page never stops.

import { DAY } from './guide-geometry.js';
import { U32_MAX } from './rattle-eval.js';

/** A result that does not exist: the arithmetic left the range 0 to 4,294,967,295. */
export const NONE = -1;

/**
 * A two-number contract's body, run for a whole row of pairs at once: every
 * first time from 0 to 1,439 against one second time. Each part of the text
 * is worked out for the full row before the next part, which is what makes
 * two million pairs quick. The rules are those of rattle-eval.js runContract,
 * and tests/guide.test.mjs compares the two.
 *
 *   const row = rowRunner(contract);
 *   row(b, into)   into[a] = the result for (a, b), or NONE
 */
export function rowRunner(contract) {
  const [first, second] = contract.inputs;
  if (contract.inputs.length !== 2 || contract.inputs.some((x) => x.type !== 'u32')) throw new TypeError('rowRunner takes a contract with two whole-number inputs');
  const across = Float64Array.from({ length: DAY }, (_, a) => a);
  const up = new Float64Array(DAY);
  const bad = new Uint8Array(DAY);
  const numbers = () => new Float64Array(DAY);
  const flags = () => new Uint8Array(DAY);
  // Every node becomes a function that fills and returns its own row. `on`
  // marks the pairs that reach it: only those can leave the 32-bit range.
  const COMPARE = {
    '==': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] === y[i] ? 1 : 0; },
    '!=': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] !== y[i] ? 1 : 0; },
    '<': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] < y[i] ? 1 : 0; },
    '<=': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] <= y[i] ? 1 : 0; },
    '>': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] > y[i] ? 1 : 0; },
    '>=': (x, y, out) => { for (let i = 0; i < DAY; i += 1) out[i] = x[i] >= y[i] ? 1 : 0; },
  };
  const node = (e) => {
    if (e.op === 'number') { const row = numbers().fill(e.value); return () => row; }
    if (e.op === 'name') { const row = e.name === first.name ? across : e.name === second.name ? up : null; if (row) return () => row; }
    if (e.op === '!') { const x = node(e.args[0]), out = flags(); return (on) => { const r = x(on); for (let i = 0; i < DAY; i += 1) out[i] = r[i] ? 0 : 1; return out; }; }
    if (e.op === '&&' || e.op === '||') {
      const x = node(e.args[0]), y = node(e.args[1]), out = flags(), reach = flags(), and = e.op === '&&';
      return (on) => {
        const l = x(on);
        for (let i = 0; i < DAY; i += 1) { out[i] = l[i]; reach[i] = on[i] && (and ? l[i] : !l[i]) ? 1 : 0; }
        const r = y(reach);
        for (let i = 0; i < DAY; i += 1) if (reach[i]) out[i] = r[i];
        return out;
      };
    }
    if (Object.hasOwn(COMPARE, e.op)) { const x = node(e.args[0]), y = node(e.args[1]), out = flags(), fill = COMPARE[e.op]; return (on) => { fill(x(on), y(on), out); return out; }; }
    if (e.op === '+' || e.op === '-') {
      const x = node(e.args[0]), y = node(e.args[1]), out = numbers(), sign = e.op === '+' ? 1 : -1;
      return (on) => {
        const l = x(on), r = y(on);
        for (let i = 0; i < DAY; i += 1) { const v = l[i] + sign * r[i]; out[i] = v; if (on[i] && (v < 0 || v > U32_MAX)) bad[i] = 1; }
        return out;
      };
    }
    throw new SyntaxError(`rowRunner has no rule for "${e.op}"`);
  };
  // `live` marks the pairs still running; a return takes them out of it.
  const block = (list) => {
    const steps = list.map((s) => {
      if (s.kind === 'return') {
        const value = node(s.value);
        return (live, into) => { const v = value(live); for (let i = 0; i < DAY; i += 1) if (live[i]) { into[i] = bad[i] ? NONE : v[i]; live[i] = 0; } };
      }
      const test = node(s.test), then = block(s.then), otherwise = s.otherwise ? block(s.otherwise) : null;
      const yes = flags(), no = flags();
      return (live, into) => {
        const t = test(live);
        for (let i = 0; i < DAY; i += 1) { yes[i] = live[i] && t[i] ? 1 : 0; no[i] = live[i] && !t[i] ? 1 : 0; }
        then(yes, into);
        otherwise?.(no, into);
        for (let i = 0; i < DAY; i += 1) live[i] = yes[i] || no[i];
      };
    });
    return (live, into) => steps.forEach((step) => step(live, into));
  };
  const body = block(contract.body), live = flags();
  return (b, into) => { up.fill(b); bad.fill(0); live.fill(1); into.fill(NONE); body(live, into); return into; };
}

export const SAME = 0, WRONG = 1, STOPS = 2;

/**
 * Work out every pair, one row (one second time) at a step.
 *   answers[b * DAY + a]  what the function as written returns
 *   changed[b * DAY + a]  what the changed function returns, 0 where it stops
 *   marks[b * DAY + a]    SAME, WRONG (another answer) or STOPS (no answer)
 */
export function* sampleDay(written, changed, out) {
  const right = new Float64Array(DAY), got = new Float64Array(DAY);
  for (let b = 0; b < DAY; b += 1) {
    written(b, right);
    changed(b, got);
    for (let a = 0, i = b * DAY; a < DAY; a += 1, i += 1) {
      out.answers[i] = right[a];
      out.changed[i] = got[a] === NONE ? 0 : got[a];
      out.marks[i] = got[a] === right[a] ? SAME : got[a] === NONE ? STOPS : WRONG;
    }
    yield b;
  }
}
export const emptyDay = () => ({ answers: new Uint16Array(DAY * DAY), changed: new Uint16Array(DAY * DAY), marks: new Uint8Array(DAY * DAY) });

/** How many pairs carry each mark. */
export function countMarks(marks) {
  const n = [0, 0, 0];
  for (let i = 0; i < marks.length; i += 1) n[marks[i]] += 1;
  return { same: n[SAME], wrong: n[WRONG], stops: n[STOPS] };
}

/** Run a generator in slices of about `ms`, giving the page its turn between them. */
export function inSlices(steps, done, ms = 7) {
  let timer = 0;
  const turn = () => {
    const end = performance.now() + ms;
    for (;;) {
      if (steps.next().done) { done(); return; }
      if (performance.now() > end) break;
    }
    timer = setTimeout(turn, 0);
  };
  timer = setTimeout(turn, 0);
  return () => clearTimeout(timer);
}

// A picture's rows run down and the second time runs up, so row 0 is 23:59.
const rowOf = (y) => (DAY - 1 - y) * DAY;
const rgba = ([r, g, b], alpha) => (Math.round(alpha * 255) << 24) | (b << 16) | (g << 8) | r;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** 256 inks from `low` through `middle` to `high`: the lighter, the larger the number. */
export function ramp(low, middle, high) {
  return Int32Array.from({ length: 256 }, (_, i) => { const t = i / 255; return rgba((t < 0.5 ? mix(low, middle, t * 2) : mix(middle, high, t * 2 - 1)).map(Math.round), 1); });
}
const shadeOf = (minutes) => Math.round((minutes / (DAY / 2)) * 255);

/** The answer to every pair: dark for 0 minutes, light for 720. */
export function paintAnswers(pixels, { answers }, inks) {
  for (let y = 0; y < DAY; y += 1) for (let x = 0, from = rowOf(y), to = y * DAY; x < DAY; x += 1) pixels[to + x] = inks[shadeOf(answers[from + x])];
}
/** Only the pairs a changed function gets wrong: its own answer in the inks given, and a hatched hole where it has none. */
export function paintMarks(pixels, { changed, marks }, inks, hole, hatch) {
  const empty = rgba(hole, 1), line = rgba(hatch, 1);
  for (let y = 0; y < DAY; y += 1) {
    for (let x = 0, from = rowOf(y), to = y * DAY; x < DAY; x += 1) {
      const m = marks[from + x];
      pixels[to + x] = m === SAME ? 0 : m === WRONG ? inks[shadeOf(changed[from + x])] : (x + y) % 36 < 6 ? line : empty;
    }
  }
}
