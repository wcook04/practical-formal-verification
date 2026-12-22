// The picture of each contract's rule, for the map, the lists and any page
// that shows one: threads of the kind's colour running down where the answer
// is no (or a low number), light threads running across where it is yes (or
// a high number), ringed dots for worked examples.
//
// thumb-layout.js decides what stands where and thumb-weave.js draws it; this
// file loads the texts, keeps the finished pictures and hands them out.
// Drawing runs in a worker, so a frame of the map only copies pictures.
//
//   drawThumb(ctx, name, x, y, size, { height, px, ink, ground, kind })
//                            true once drawn, false while it is being made
//   whenReady(callback)      called, at most once a frame, when more are ready
//   prepare(names, { size }) asks for these before they are needed
//   ruleAtlas({ w, h })      all of them at one small size in one bitmap
//   thumbFor(name, { size }) a <canvas> that paints itself and follows the theme
//   describeThumb(name)      one plain sentence, or '' while the text is not here
//   thumbFacts(name)         { sentence, exact, sameAs, columns, rows, examples }
//   samePicture(name)        the names whose pictures are the same
//   ruleText(name)           { ensures, body, inputs }
//   contractTexts()          the texts as served
//
// Nothing is requested until one of these is first called.

import { apiPath, getEnvelope } from './api.js';
import { createStudio, normalText } from './thumb-studio.js';

const SIZES = [16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768];   // device pixels across
const DOTS_FROM = 48;                    // CSS pixels
const KEPT_PIXELS = 24e6;                // finished pictures held at once
const IN_FLIGHT = 24;
const TURN = 4;                          // milliseconds of drawing at a time on the page's own thread

const studio = createStudio();
const pictures = new Map();              // key -> { bitmap, w, h, owner }, oldest use first
const byName = new Map();                // `${name}|${colours}` -> set of keys in `pictures`
const wanted = new Map(), flying = new Map(), inFlight = new Set(), failed = new Set();   // inFlight: the keys in `flying`
const listeners = new Set();
let held = 0, sequence = 0, loading = null, oneByOne = false, served = null, prints = null, groups = null;

// ---------------------------------------------------------------------------
// Texts.

/** Every contract's text, in one request. Resolves to the number loaded. */
export function loadRuleTexts() {
  hands();                               // the worker starts while the texts are on their way
  loading ??= getEnvelope(apiPath('rattle', 'texts')).then(async ({ data }) => {
    await breath();                      // reading the reply was a turn's work
    const list = Object.entries(data.contracts).map(([name, record]) => normalText(name, record, data.helpers));
    served = data;
    studio.add(list);
    changed();
    hand(list);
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
/** The texts go to the worker a part at a time: copying them all at once takes half a frame. */
async function hand(list) {
  for (let i = 0; i < list.length; i += 80) {
    await breath();
    tell({ type: 'add', texts: list.slice(i, i + 80) });
  }
  tell({ type: 'compare' });
  handed = true;
  pump();
}
/** The served { contracts, helpers }, from the same request; null where the server has no combined route. */
export const contractTexts = () => loadRuleTexts().then(() => served);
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

// A worker takes a while to start on a busy machine. Until it says it is
// ready the page draws for itself, so the first pictures do not wait.
let worker, awake = false, handed = false;
const ready = () => awake && (handed || oneByOne);
/** Lets the page draw and answer before the next piece of work. */
const breath = () => new Promise((go) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); go(); }; port2.postMessage(0); });
function hands() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./thumb-worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'ready') { awake = true; pump(); return; }
      if (data.type === 'compare') { prints = data.prints; groups = null; changed(); return; }
      if (data.type === 'sheet') { sheets.get(data.id)?.(data.bitmap); sheets.delete(data.id); return; }
      finish(data.id, data.bitmap, data.problem);
    });
    // No module workers, or the file is blocked: go on without one.
    worker.addEventListener('error', () => {
      worker = null; awake = false;
      for (const [id, job] of flying) { flying.delete(id); wanted.set(job.key, job); }
      inFlight.clear();
      for (const [id, done] of sheets) { sheets.delete(id); done(null); }
      pump();
    });
  } catch { worker = null; }
  return worker;
}
const sheets = new Map();
const tell = (message) => { hands()?.postMessage(message); };

function finish(id, bitmap, problem) {
  const job = flying.get(id);
  flying.delete(id);
  if (job) inFlight.delete(job.key);
  if (job && bitmap) keep(job, bitmap);
  else if (job) { failed.add(job.name); console.warn(`No picture for ${job.name}: ${problem}`); }
  pump();
}

function keep(job, bitmap) {
  const { key, name, colours, w, h } = job;
  const owner = `${name}|${colours}`;
  pictures.set(key, { bitmap, w, h, owner });
  held += w * h;
  if (!byName.has(owner)) byName.set(owner, new Set());
  byName.get(owner).add(key);
  for (const [old, p] of pictures) {
    if (held <= KEPT_PIXELS || old === key) break;
    pictures.delete(old); byName.get(p.owner)?.delete(old); held -= p.w * p.h; p.bitmap.close?.();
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
    if (ready()) {
      job.id = ++sequence;
      flying.set(job.id, job); inFlight.add(job.key);
      worker.postMessage({ type: 'draw', id: job.id, ...part(job) });
    } else { wanted.set(job.key, job); turn(); return; }
  }
}
const part = ({ name, w, h, unit, palette }) => ({ name, w, h, unit, palette, dots: Math.min(w, h) / unit >= DOTS_FROM });
let turning = false;
function turn() {
  if (turning) return;
  turning = true;
  (globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 16)))(() => {
    turning = false;
    if (ready()) { pump(); return; }
    const until = performance.now() + TURN;
    for (const job of [...wanted.values()].reverse()) {
      if (performance.now() > until) break;
      if (!studio.has(job.name)) continue;
      wanted.delete(job.key);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = job.w; canvas.height = job.h;
        canvas.getContext('2d').putImageData(new ImageData(studio.draw(part(job)), job.w, job.h), 0, 0);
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
/** The page's own inks, from the tokens; the kinds found only in shared code share one colour. */
function pageInks() {
  if (!tokens) {
    const style = getComputedStyle(document.documentElement);
    const of = (token) => toRgb(style.getPropertyValue(token).trim());
    const kinds = Object.fromEntries(['decisions', 'predicates', 'outcomes', 'values'].map((k) => [k, of(`--kind-${k}`)]));
    tokens = { ground: of('--page'), ink: of('--ink'), kinds: { ...kinds, other: of('--kind-shared') } };
  }
  return tokens;
}
const kindInk = (name) => { const { kinds } = pageInks(); return kinds[studio.text(name)?.kind] ?? kinds.other; };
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

/** The finished picture nearest to w by h device pixels, asking for the right one if it is not here. */
function picture(name, w, h, ratio, given) {
  begin();
  if (failed.has(name)) return null;
  const job = wish(name, w, h, ratio, given);          // before the text is here too: the picture follows it
  const exact = pictures.get(job.key);
  if (exact) { pictures.delete(job.key); pictures.set(job.key, exact); return exact.bitmap; }
  let best = null;
  for (const key of byName.get(`${name}|${job.colours}`) ?? []) {
    const p = pictures.get(key), off = Math.abs(Math.log(p.w / job.w)) + Math.abs(Math.log(p.h / job.h));
    if (!best || off < best.off) best = { off, bitmap: p.bitmap };
  }
  return best?.bitmap ?? null;
}
function wish(name, w, h, ratio, given = {}) {
  const page = given.ink && given.ground && given.kind ? null : pageInks();
  const palette = { ground: given.ground ? toRgb(given.ground) : page.ground, ink: given.ink ? toRgb(given.ink) : page.ink, kind: given.kind ? toRgb(given.kind) : kindInk(name) };
  // Off the ladder of sizes only on request: while a camera moves, one
  // picture serves every size near its own.
  const W = given.px ? Math.max(2, Math.round(w)) : SIZES.find((s) => s >= w * 0.95) ?? SIZES.at(-1);
  const H = Math.max(2, given.px ? Math.round(h) : Math.round((W * h) / w));
  const colours = `${palette.ground}/${palette.ink}/${palette.kind}/${ratio}`;
  const job = { key: `${name}|${W}x${H}|${colours}`, name, w: W, h: H, unit: ratio, palette, colours, own: !given.kind };
  if (!pictures.has(job.key) && !inFlight.has(job.key)) {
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
 * Draw one picture as a filled rectangle, x, y, size and `height` (else
 * square) in the context's own units, whatever its scale. `px: true` asks
 * for the very size, for a picture at rest. False while nothing of it is ready;
 * it has then been asked for, and whenReady tells when to try again.
 */
export function drawThumb(ctx, name, x, y, size, options = {}) {
  const t = ctx.getTransform(), height = options.height ?? size;
  const bitmap = picture(name, size * Math.hypot(t.a, t.b), height * Math.hypot(t.c, t.d), ratioNow(), options);
  if (!bitmap) return false;
  ctx.drawImage(bitmap, x, y, size, height);
  return true;
}

/** Ask for pictures ahead of time, the last named first. */
export function prepare(names, { size = 48, height = size, ...options } = {}) {
  begin();
  const ratio = ratioNow();
  for (const name of names) if (!failed.has(name)) wish(name, size * ratio, height * ratio, ratio, options);
}

const atlases = new Map();
/**
 * Every contract's picture at one size, w by h CSS pixels, in one bitmap, for
 * a view that shows them all at once. Resolves to { bitmap, at(name) } with
 * at(name) = { sx, sy, sw, sh } for drawImage, or null for a name it does not
 * have. The colours are the page's; ask again when the theme changes.
 */
export function ruleAtlas({ w, h = w, ratio = ratioNow() }) {
  const dw = Math.max(2, Math.round(w * ratio)), dh = Math.max(2, Math.round(h * ratio));
  watchTheme();
  const inks = pageInks(), key = [dw, dh, ratio, inks.ground, Object.values(inks.kinds)].join();
  if (!atlases.has(key)) {
    if (atlases.size >= 6) atlases.delete(atlases.keys().next().value);
    atlases.set(key, loadRuleTexts().then(async () => {
      const names = studio.names(), across = Math.max(1, Math.round(Math.sqrt(names.length * (dh / dw))));
      const palettes = Object.fromEntries(Object.entries(inks.kinds).map(([kind, colour]) => [kind, { ground: inks.ground, ink: inks.ink, kind: colour }]));
      const order = { names, w: dw, h: dh, unit: ratio, palettes, across };
      let bitmap;
      if (ready()) {
        const id = ++sequence;
        bitmap = await new Promise((done) => { sheets.set(id, done); worker.postMessage({ type: 'sheet', id, ...order }); });
      }
      bitmap ??= await sheetHere(order);
      const place = new Map(names.map((name, i) => [name, { sx: (i % across) * (dw + 1), sy: Math.floor(i / across) * (dh + 1), sw: dw, sh: dh }]));
      return { bitmap, at: (name) => place.get(name) ?? null };
    }).catch((error) => { atlases.delete(key); throw error; }));
  }
  return atlases.get(key);
}
/** The same sheet on this thread, in short turns between frames. */
async function sheetHere(order) {
  const { names, across, w, h } = order;
  const canvas = document.createElement('canvas');
  canvas.width = across * (w + 1); canvas.height = Math.ceil(names.length / across) * (h + 1);
  const ctx = canvas.getContext('2d');
  for (let at = 0; at < names.length;) {
    await breath();
    const until = performance.now() + TURN;
    for (; at < names.length && performance.now() < until; at += 1) {
      const one = studio.sheet({ ...order, names: [names[at]], across: 1 });
      ctx.putImageData(new ImageData(one.bytes, one.W, one.H), (at % across) * (w + 1), Math.floor(at / across) * (h + 1));
    }
  }
  return canvas;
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
export function thumbFor(name, { size = 48, height = size, label = true, ...options } = {}) {
  watchTheme();
  const canvas = document.createElement('canvas');
  canvas.className = 'rule-thumb';
  canvas.style.width = `${size}px`; canvas.style.height = `${height}px`;
  canvas.dataset.rule = name;
  if (label) { canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', name); } else canvas.setAttribute('aria-hidden', 'true');
  let seen = !('IntersectionObserver' in globalThis), drawn = null;
  const paint = () => {
    if (!seen) return;
    const ratio = ratioNow(), w = Math.round(size * ratio), h = Math.round(height * ratio);
    const bitmap = picture(name, w, h, ratio, { px: true, ...options });
    if (label && studio.has(name)) canvas.setAttribute('aria-label', describeThumb(name));
    if (!bitmap || bitmap === drawn) return;
    drawn = bitmap;
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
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
  const on = (axis) => [...m.levels.filter((l) => l.axis === axis).map((l) => l.name), ...(m.plane?.[axis] ? [m.plane[axis]] : [])];
  const given = studio.examples(name);
  return {
    sentence: m.coverage.sentence, exact: m.exact, sameAs: samePicture(name) ? samePicture(name).length - 1 : null,
    columns: on('x'), rows: on('y'),
    examples: { shown: given.filter((x) => m.place(x).inside).length, outside: given.filter((x) => !m.place(x).inside).length },
  };
}

/** The names whose pictures, colour and dots aside, are the same, this one included; null until they are compared. */
export function samePicture(name) {
  begin();
  if (!prints?.[name]) return null;
  if (!groups) { groups = {}; for (const [n, p] of Object.entries(prints)) (groups[p] ??= []).push(n); }
  return groups[prints[name]];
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
