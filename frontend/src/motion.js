// One clock for everything the pages animate, and one place that knows when
// to hold still. A figure asks for a tween or a player here; it never keeps
// its own requestAnimationFrame loop.
//
// Motion on these pages always shows something: which line ran, where a
// value went, which part of a figure a sentence is about. Under "reduce
// motion" every tween jumps to its end and a player still steps by hand.

/** Durations in milliseconds, matching tokens.css where a token exists. */
export const MS = { fast: 140, state: 180, reveal: 320, move: 520, step: 900 };

export const EASE = {
  linear: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
  emph: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  move: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};

const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reduced = () => Boolean(still?.matches);

const live = new Set();
let frame = 0;
function turn(now) {
  frame = 0;
  for (const t of [...live]) t.step(now);
  if (live.size) frame = requestAnimationFrame(turn);
}
function wake() { if (!frame && live.size) frame = requestAnimationFrame(turn); }

/**
 * Run `draw(k)` with k from 0 to 1. Returns a handle: `cancel()` stops where
 * it is, `finish()` jumps to the end. `done` runs once at the end, never
 * after a cancel.
 */
export function tween(draw, { ms = MS.reveal, ease = EASE.out, delay = 0, done = null } = {}) {
  let start = null;
  const t = {
    step(now) {
      if (start === null) start = now;
      const at = now - start - delay;
      if (at < 0) return;
      const k = ms > 0 ? Math.min(1, at / ms) : 1;
      draw(k >= 1 ? 1 : ease(k));
      if (k >= 1) { live.delete(t); done?.(); }
    },
    cancel() { live.delete(t); },
    finish() { if (live.delete(t)) { draw(1); done?.(); } },
    get running() { return live.has(t); },
  };
  if (reduced() || document.hidden) { draw(1); done?.(); return t; }
  live.add(t);
  wake();
  return t;
}

/** From one number (or list of numbers) to another. */
export function tweenTo(from, to, set, options) {
  const many = Array.isArray(from);
  return tween((k) => set(many ? from.map((a, i) => a + (to[i] - a) * k) : from + (to - from) * k), options);
}

/**
 * A figure told in steps: play, pause, step either way, or jump. The figure
 * supplies `show(index, { animate })` and is drawn whole at every step, so
 * stopping anywhere leaves a finished picture.
 */
export function makePlayer({ count, show, ms = MS.step, onState = null, loop = false }) {
  let at = 0, timer = 0;
  const state = () => ({ at, count, playing: Boolean(timer), atEnd: at >= count - 1 });
  const tell = () => onState?.(state());
  const wait = () => (typeof ms === 'function' ? ms(at) : ms);
  const stop = () => { clearTimeout(timer); timer = 0; };
  function go(to, { animate = true } = {}) {
    at = Math.max(0, Math.min(count - 1, to));
    show(at, { animate: animate && !reduced() });
    tell();
  }
  function tick() {
    if (at >= count - 1) {
      if (!loop) { stop(); tell(); return; }
      go(0);
    } else go(at + 1);
    timer = setTimeout(tick, wait());
  }
  return {
    go(to, options) { stop(); go(to, options); },
    next() { stop(); go(at + 1); },
    back() { stop(); go(at - 1); },
    play() {
      if (timer) return;
      if (at >= count - 1) go(0);
      timer = setTimeout(tick, wait());
      tell();
    },
    pause() { stop(); tell(); },
    toggle() { if (timer) this.pause(); else this.play(); },
    recount(n, to = 0) { stop(); count = n; go(to, { animate: false }); },
    get state() { return state(); },
    destroy: stop,
  };
}

/** Call `enter` the first time the element is seen (a third of it, or any part that already shows). */
export function whenSeen(el, enter, { share = 0.3 } = {}) {
  if (typeof IntersectionObserver !== 'function') { enter(); return () => {}; }
  const seen = new IntersectionObserver((entries) => {
    const e = entries.at(-1);
    const onFirstScreen = scrollY < 4 && e.isIntersecting;
    if (onFirstScreen || e.intersectionRatio >= share) { seen.disconnect(); enter(); }
  }, { threshold: [0, share] });
  seen.observe(el);
  return () => seen.disconnect();
}

/**
 * Change the page inside one short cross-fade where the browser can, and
 * plainly where it cannot. `update` may return a promise.
 */
export function crossfade(update) {
  if (reduced() || document.hidden || typeof document.startViewTransition !== 'function') return update();
  const vt = document.startViewTransition(update);
  vt.finished.catch(() => {});
  vt.ready.catch(() => {});
  return vt.updateCallbackDone;
}
