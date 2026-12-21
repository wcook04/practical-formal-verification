// The small picture of each contract's rule, for the map, its panel and the
// lists. thumb-layout.js decides what stands where, thumb-raster.js colours
// it; this file loads the texts, keeps the finished pictures and hands them
// out. Drawing runs in a worker, so a frame of the map only copies pictures.
//
//   drawThumb(ctx, name, x, y, size, { ink, ground, kind })   true once drawn
//   whenReady(callback)      called, at most once a frame, when more are ready
//   prepare(names, { size }) asks for these before they are needed
//   thumbFor(name, { size }) a <canvas> that paints itself and follows the theme
//   describeThumb(name)      one plain sentence, or '' while the text is not here
//   thumbFacts(name)         { sentence, exact, sameAs, columns, rows, examples }
//   ruleText(name)           { ensures, body, inputs }
//
// Nothing is requested until one of these is first called.

import { apiPath, getEnvelope } from './api.js';
import { createStudio, normalText } from './thumb-studio.js';

const SIZES = [16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768];   // device pixels a side
const DOTS_FROM = 48;                    // CSS pixels
const KEPT_PIXELS = 24e6;                // finished pictures held at once
const IN_FLIGHT = 24;

const studio = createStudio();
const pictures = new Map();              // `${name}|${px}|${colours}` -> { bitmap, px }, oldest use first
const byName = new Map();                // `${name}|${colours}` -> set of keys in `pictures`
const wanted = new Map(), flying = new Map(), failed = new Set();
const listeners = new Set();
let held = 0, sequence = 0, loading = null, oneByOne = false, prints = null, sameCount = null;

// ---------------------------------------------------------------------------
// Texts.

/** Every contract's text, in one request. Resolves to the number loaded. */
export function loadRuleTexts() {
  hands();                               // the worker starts while the texts are on their way
  loading ??= getEnvelope(apiPath('rattle', 'texts')).then(({ data }) => {
    const list = Object.entries(data.contracts).map(([name, record]) => normalText(name, record, data.helpers));
    studio.add(list);
    tell({ type: 'add', texts: list });
    tell({ type: 'compare' });
    changed();
    pump();
    return list.length;
  }).catch((error) => {
    // A server without the combined route: ask for each rule as it is wanted.
    if (error.kind === 'not_found') { oneByOne = true; pump(); return 0; }
    loading = null;
    throw error;
  });
  return loading;
}
const begin = () => { loadRuleTexts().catch(() => { /* pages show their own loading errors; a picture stays blank */ }); };

const asked = new Set();
let asking = 0;
function askFor(name) {
  if (asked.has(name) || asking >= 6) return;
  asked.add(name); asking += 1;
  getEnvelope(apiPath('rattle', 'rules', name)).then(({ data }) => {
    const text = normalText(name, data.rule ?? data);
    studio.add([text]);
    tell({ type: 'add', texts: [text] });
    changed();
  }).catch(() => { failed.add(name); }).finally(() => { asking -= 1; pump(); });
}

// ---------------------------------------------------------------------------
// The worker, or the same work in short turns on this thread.

let worker;
function hands() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./thumb-worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'compare') { prints = data.prints; sameCount = null; changed(); return; }
      finish(data.id, data.bitmap, data.problem);
    });
    // No module workers, or the file is blocked: go on without one.
    worker.addEventListener('error', () => {
      worker = null;
      for (const [id, job] of flying) { flying.delete(id); wanted.set(job.key, job); }
      pump();
    });
  } catch { worker = null; }
  return worker;
}
const tell = (message) => { hands()?.postMessage(message); };

function finish(id, bitmap, problem) {
  const job = flying.get(id);
  flying.delete(id);
  if (job && bitmap) keep(job, bitmap);
  else if (job) { failed.add(job.name); console.warn(`No picture for ${job.name}: ${problem}`); }
  pump();
}

function keep(job, bitmap) {
  const { key, name, colours, px } = job;
  pictures.set(key, { bitmap, px, owner: `${name}|${colours}` });
  held += px * px;
  const owner = `${name}|${colours}`;
  if (!byName.has(owner)) byName.set(owner, new Set());
  byName.get(owner).add(key);
  for (const [old, p] of pictures) {
    if (held <= KEPT_PIXELS || old === key) break;
    pictures.delete(old); byName.get(p.owner)?.delete(old); held -= p.px * p.px; p.bitmap.close?.();
  }
  changed();
}

/** Send the most recently wanted pictures first: they are the ones in view. */
function pump() {
  if (!wanted.size) return;
  const jobs = [...wanted.values()].reverse();
  for (const job of jobs) {
    if (flying.size >= IN_FLIGHT) return;
    if (failed.has(job.name)) { wanted.delete(job.key); continue; }
    if (!studio.has(job.name)) { if (oneByOne) askFor(job.name); continue; }
    wanted.delete(job.key);
    if (hands()) {
      job.id = ++sequence;
      flying.set(job.id, job);
      worker.postMessage({ type: 'draw', id: job.id, name: job.name, px: job.px, css: job.css, palette: job.palette, dots: job.css >= DOTS_FROM });
    } else { wanted.set(job.key, job); turn(); return; }
  }
}
let turning = false;
function turn() {
  if (turning) return;
  turning = true;
  (globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 16)))(() => {
    turning = false;
    const until = performance.now() + 6;
    for (const job of [...wanted.values()].reverse()) {
      if (performance.now() > until) break;
      if (!studio.has(job.name)) continue;
      wanted.delete(job.key);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = job.px;
        canvas.getContext('2d').putImageData(new ImageData(studio.draw({ ...job, dots: job.css >= DOTS_FROM }), job.px, job.px), 0, 0);
        keep(job, canvas);
      } catch { failed.add(job.name); }
    }
    if ([...wanted.values()].some((job) => studio.has(job.name))) turn();
  });
}

let pending = false;
function changed() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; for (const f of [...listeners]) f(); });
}
/** Call `callback` whenever more pictures or facts are ready. Returns a function that stops it. */
export function whenReady(callback) { listeners.add(callback); return () => listeners.delete(callback); }

// ---------------------------------------------------------------------------
// Colours.

const rgb = new Map();
let probe = null;
function toRgb(colour) {
  if (Array.isArray(colour)) return colour;
  if (!rgb.has(colour)) {
    const hex = /^#([0-9a-f]{6})$/i.exec(colour);
    if (hex) rgb.set(colour, [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)));
    else {
      probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      probe.clearRect(0, 0, 1, 1); probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1);
      rgb.set(colour, [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)]);
    }
  }
  return rgb.get(colour);
}
let tokens = null;
/** The page's own inks. Contracts of the shared code's own kinds have no hue: they take the text ink. */
function pageInks(name) {
  if (!tokens) {
    const style = getComputedStyle(document.documentElement);
    const of = (token) => style.getPropertyValue(token).trim();
    tokens = { ground: of('--page'), ink: of('--ink'), kinds: Object.fromEntries(['decisions', 'predicates', 'outcomes', 'values'].map((k) => [k, of(`--kind-${k}`)])) };
    const ground = toRgb(tokens.ground);
    tokens.other = toRgb(tokens.ink).map((v, i) => Math.round(v * 0.72 + ground[i] * 0.28));
  }
  return { ground: tokens.ground, ink: tokens.ink, kind: tokens.kinds[studio.text(name)?.kind] || tokens.other };
}
let watching = false;
function watchTheme() {
  if (watching) return;
  watching = true;
  const again = () => { tokens = null; changed(); };
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
}

// ---------------------------------------------------------------------------
// Handing out.

/** The finished picture nearest to `device` pixels, asking for the right one if it is not here. */
function picture(name, device, ratio, given) {
  begin();
  if (!studio.has(name) || failed.has(name)) {
    // Remember the wish: the picture follows the text.
    if (!failed.has(name)) wish(name, device, ratio, given);
    return null;
  }
  const job = wish(name, device, ratio, given);
  const exact = pictures.get(job.key);
  if (exact) { pictures.delete(job.key); pictures.set(job.key, exact); return exact.bitmap; }
  let best = null;
  for (const key of byName.get(`${name}|${job.colours}`) ?? []) {
    const p = pictures.get(key);
    if (!best || Math.abs(p.px - job.px) < Math.abs(best.px - job.px)) best = p;
  }
  return best?.bitmap ?? null;
}
function wish(name, device, ratio, given = {}) {
  const inks = given.ink && given.ground && given.kind ? given : { ...pageInks(name), ...Object.fromEntries(Object.entries(given).filter(([, v]) => v)) };
  const px = SIZES.find((s) => s >= device * 0.95) ?? SIZES.at(-1);
  const palette = { ground: toRgb(inks.ground), ink: toRgb(inks.ink), kind: toRgb(inks.kind) };
  const colours = `${palette.ground}/${palette.ink}/${palette.kind}/${ratio}`;
  const job = { key: `${name}|${px}|${colours}`, name, px, css: px / ratio, palette, colours };
  if (!pictures.has(job.key) && ![...flying.values()].some((f) => f.key === job.key)) {
    wanted.delete(job.key); wanted.set(job.key, job);
    schedule();
  }
  return job;
}
let scheduled = false;
function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; pump(); });
}

const ratioNow = () => globalThis.devicePixelRatio || 1;

/**
 * Draw one picture as a filled square, x, y and size in the context's own
 * units. False while it is not ready; it has then been asked for, and
 * whenReady tells when to try again.
 */
export function drawThumb(ctx, name, x, y, size, inks = {}) {
  const t = ctx.getTransform();
  const bitmap = picture(name, size * Math.hypot(t.a, t.b), ratioNow(), inks);
  if (!bitmap) return false;
  ctx.drawImage(bitmap, x, y, size, size);
  return true;
}

/** Ask for pictures ahead of time, the last named first. */
export function prepare(names, { size = 48, ...inks } = {}) {
  begin();
  for (const name of names) if (!failed.has(name)) wish(name, size * ratioNow(), ratioNow(), inks);
}

const canvases = new Set();
let stopCanvases = null;
function repaint() {
  for (const ref of canvases) {
    const paint = ref.deref();
    if (paint) paint(); else canvases.delete(ref);
  }
}
/**
 * A <canvas> of the picture, `size` CSS pixels a side, that fills itself in
 * when ready, only while on screen, and follows the theme. It is an image
 * with the sentence of describeThumb as its name; `label: false` hides it
 * from screen readers where the text beside it already says the same.
 */
export function thumbFor(name, { size = 48, label = true, ...inks } = {}) {
  watchTheme();
  const canvas = document.createElement('canvas');
  canvas.className = 'rule-thumb';
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.dataset.rule = name;
  if (label) { canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', name); } else canvas.setAttribute('aria-hidden', 'true');
  let seen = !('IntersectionObserver' in globalThis), drawn = null;
  const paint = () => {
    if (!seen) return;
    const ratio = ratioNow(), px = Math.round(size * ratio);
    const bitmap = picture(name, px, ratio, inks);
    if (label && studio.has(name)) canvas.setAttribute('aria-label', describeThumb(name));
    if (!bitmap || bitmap === drawn) return;
    drawn = bitmap;
    canvas.width = canvas.height = px;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, px, px);
  };
  canvas.repaint = paint;                 // keeps `paint` alive as long as the canvas
  canvases.add(new WeakRef(paint));
  stopCanvases ??= whenReady(repaint);
  if (!seen) {
    const watcher = new IntersectionObserver((entries) => { seen = entries.at(-1).isIntersecting; if (seen) paint(); }, { rootMargin: '200px' });
    watcher.observe(canvas);
  } else paint();
  return canvas;
}

// ---------------------------------------------------------------------------
// Words.

const model = (name) => { try { return studio.model(name); } catch { failed.add(name); return null; } };

/** One plain sentence saying what the picture shows: "All 16 combinations of four yes-or-no inputs; true on 3." */
export function describeThumb(name) {
  begin();
  return studio.has(name) ? model(name)?.coverage.sentence ?? '' : '';
}

/**
 * What a caption needs. `sameAs` is how many other contracts have the same
 * picture (null until all are compared); `columns` and `rows` name the inputs
 * that split each axis, outermost first; `examples` counts the dots' inputs
 * and those that stand outside a sampled stretch. Null while not loaded.
 */
export function thumbFacts(name) {
  begin();
  const m = studio.has(name) ? model(name) : null;
  if (!m) return null;
  if (prints && !sameCount) { sameCount = {}; for (const p of Object.values(prints)) sameCount[p] = (sameCount[p] ?? 0) + 1; }
  const on = (axis) => [...m.levels.filter((l) => l.axis === axis).map((l) => l.name), ...(m.plane?.[axis] ? [m.plane[axis]] : [])];
  const given = studio.examples(name);
  return {
    sentence: m.coverage.sentence, exact: m.exact, sameAs: prints?.[name] ? sameCount[prints[name]] - 1 : null,
    columns: on('x'), rows: on('y'),
    examples: { shown: given.filter((x) => m.place(x).inside).length, outside: given.filter((x) => !m.place(x).inside).length },
  };
}

/** The rule and the function as written, or null while not loaded. */
export function ruleText(name) {
  begin();
  if (!studio.has(name)) return null;
  const c = studio.contractOf(name);
  const open = c.body[0].at, text = c.text;
  return {
    ensures: c.ensures.map((e) => (e.name ? `${e.name}: ${e.text}` : e.text)),
    body: text.slice(text.lastIndexOf('{\n', open), text.lastIndexOf('}') + 1),
    inputs: c.inputs.map(({ name: n, type }) => ({ name: n, type })),
  };
}

/** The layout of one rule (thumb-layout.js), for a page that draws it large; null while not loaded. */
export const thumbModel = (name) => { begin(); return studio.has(name) ? model(name) : null; };
