// The map's engine. It holds the canvas, the one frame loop, the pointer,
// wheel and keys, what is chosen and lit, the flights between two views,
// the way back out and the place in the address. What stands where, and how
// it is drawn, is the scene's business (programs.js): this file would serve
// another drawing with the same methods.
//
// Five levels, each adding something:
//   whole     88 programs, their proved lines, their contracts
//   family    one group, names in full
//   program   one program: its source, its functions, its contracts beside it
//   lines     the Python itself, at a line
//   contract  one contract: its picture, its rule, inputs to try
//
// The page owns every word about the thing under the pointer, and Escape
// (it calls `up()`). Methods return promises where the view moves: true when
// it arrived, false when another move took over.

import { announce } from '../dom.js';
import { KIND_ORDER, TRACKS, count, familyName } from '../evidence.js';
import { EASE, MS, reduced, tween } from '../motion.js';
import { isDark, mixOklab, parseColor, rgbText } from './color.js';
import { PHONE, hashOf, keyOf, placeOf, samePlace, trailOf } from './place.js';
import { things } from './things.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const HOVER_REST = 0.3;
const LEVEL_NUMBER = { whole: 0, family: 1, program: 2, lines: 3, contract: 4 };
const MAC = /Mac|iP/.test(globalThis.navigator?.platform || '');
const nameOfLevel = (l) => (typeof l === 'number' ? Object.keys(LEVEL_NUMBER)[l] : l) || undefined;

/** The maker of the drawing for a phone, or for a wider window, read when it is first wanted. */
const makerFor = (phone) => (phone ? import('./cloth-phone.js').then((m) => m.createPhoneScene) : import('./programs.js').then((m) => m.createScene));

export function createMap(canvas, model, hooks = {}) {
  const ctx = canvas.getContext('2d');
  const all = things(model);
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  let destroyed = false, frameId = 0, held = false;
  let cam = null, fitted = true, flight = null;
  let selected = null, hover = null, hoverLine = null, hoverBy = 'pointer';
  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let opening = hooks.skipReveal || reduced() ? 1 : 0, openRun = null;
  const stats = { paints: 0, last: 0, worst: 0, total: 0 };

  /* ---- The page's colours and faces ---------------------------------------- */
  let inks = null, fonts = null;
  function readInks() {
    const css = getComputedStyle(document.documentElement);
    const get = (name, other) => (css.getPropertyValue(name) || '').trim() || other;
    const ground = parseColor(get('--page', get('--m-ground', '#1c1526'))) || [28, 21, 38, 1], page = rgbText(ground), dark = isDark(page);
    const ink = get('--ink', dark ? '#f2e6d4' : '#15120f');
    const toward = (t) => mixOklab(ink, page, t, ground) || ink;
    inks = {
      dark, page, ink, soft: get('--ink-soft', ink), muted: get('--muted', ink), faint: get('--faint', ink),
      line: toward(0.78), hair: toward(0.87), plate: toward(0.945), card: get('--surface', page), accent: get('--accent', ink),
      red: dark ? get('--weave-red-glow', '#e67b6d') : get('--weave-red', '#9a322c'),
      kind: Object.fromEntries([...KIND_ORDER.map((id) => [id, get(`--kind-${id}`, ink)]), ['unknown', get('--ink-soft', ink)]]),
    };
    fonts = { serif: get('--font-serif', 'Georgia, serif'), sans: get('--font-sans', 'sans-serif'), mono: get('--font-mono', 'monospace') };
  }

  /* ---- Size ------------------------------------------------------------------ */
  // `l` and `r` are what a card beside the phone's drawing takes of its width.
  let size = { w: 1, h: 1, dpr: 1, l: 0, r: 0 }, corner = null;
  function measure() {
    size = { ...size, w: canvas.clientWidth || 1, h: canvas.clientHeight || 1, dpr: Math.min(window.devicePixelRatio || 1, 2) };
    corner = null;
  }
  const origin = () => (corner ||= canvas.getBoundingClientRect());

  /* ---- Brightness: one number for each key ------------------------------------- */
  const seat = new Map(all.list.map((o, i) => [o.key, i]));
  const now = new Float32Array(all.list.length).fill(1), goal = new Float32Array(all.list.length).fill(1);
  const layers = { connections: 0, checks: 0, limit: 0, rings: 0 }, layerRuns = {};
  let wanted = null, rest = 0.14, matches = null, kind = null, check = null, fade = null;
  const lit = (key) => { const i = seat.get(key); return i === undefined ? 1 : now[i]; };
  // How far the rest has stepped back while something is lit: 1 at rest.
  const least = () => { let v = 1; for (let i = 0; i < now.length; i += 1) if (now[i] < v) v = now[i]; return v; };
  const mark = (keys, set = new Set()) => { for (const key of keys) for (const k of all.covers(key)) { const i = seat.get(k); if (i !== undefined) set.add(i); } return set; };
  function aim() {
    goal.fill(1);
    const dim = (keep, to) => { for (let i = 0; i < goal.length; i += 1) if (!keep.has(i)) goal[i] = Math.min(goal[i], to); };
    if (wanted) dim(mark(wanted), rest);
    else {
      if (matches) dim(mark([...matches].map((id) => `comp:${id}`)), 0.14);
      if (check) dim(mark([`check:${check}`]), 0.14);
      if (spotKey && !matches && !kind && !check && !selected) dim(mark([spotKey]), HOVER_REST);
      if (kind) dim(mark([kind === 'dafny' ? 'dafny' : `kind:${kind}`]), 0.14);
      const o = selected && all.get(selected);
      if (o) {
        const around = o.comp && o.type !== 'component' ? [`comp:${o.comp.id}`] : o.host && o.type === 'contract' ? [`host:${o.host.id}`] : [o.key];
        if (layers.connections && o.type === 'component') for (const id of wired(o.id)) around.push(`comp:${id}`);
        dim(mark(around), o.type === 'family' ? 0.16 : 0.24);
      }
    }
    let still = true;
    for (let i = 0; i < goal.length && still; i += 1) still = Math.abs(goal[i] - now[i]) < 0.004;
    fade?.cancel();
    fade = null;
    if (still) { now.set(goal); request(); return; }
    const from = Float32Array.from(now);
    fade = tween((t) => { for (let i = 0; i < now.length; i += 1) now[i] = from[i] + (goal[i] - from[i]) * t; request(); }, { ms: MS.state });
  }
  // From afar the thing under the pointer lights its whole program, and the
  // rest steps back. Going from one program to the next the rest stays back;
  // it comes up again shortly after the pointer has left the drawing's things.
  let spotKey = null, spotTimer = 0;
  function aimHover() {
    const o = hover && LEVEL_NUMBER[place().level] < 2 ? all.get(hover) : null;
    const next = !o ? null : o.comp && o.type !== 'component' ? `comp:${o.comp.id}` : o.host && o.type === 'contract' ? `host:${o.host.id}` : o.key;
    clearTimeout(spotTimer);
    if (next === spotKey) return;
    const put = () => { spotKey = next; if (!destroyed) aim(); };
    if (next) put(); else spotTimer = setTimeout(put, 90);
  }
  const wired = (id) => (model.wires || []).filter(([a, b]) => a === id || b === id).map(([a, b]) => (a === id ? b : a));

  /* ---- The scene ------------------------------------------------------------------ */
  const overlay = document.createElement('div');
  overlay.className = 'map-overlay';
  if (overlay.style) Object.assign(overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' });
  canvas.after?.(overlay);
  // Named for a screen reader here, so the keys it tells of are the keys below.
  const help = document.createElement('p');
  help.className = 'sr-only';
  help.id = 'map-keys';
  help.textContent = 'Left and right arrows go from one program to the next, up and down along its contracts. Enter goes closer, and then opens the page of the chosen thing. Escape goes back up. Plus and minus zoom, and 0 shows the whole map. The slider called How close the map is goes from the whole map to the last line of a program. A question mark opens the list of controls. The Programs and Contracts pages list everything that is drawn here.';
  for (const [name, value] of [['tabindex', '0'], ['role', 'application'], ['aria-roledescription', 'map'], ['aria-describedby', help.id], ['aria-label', `Map of ${count(model.components.length, 'Python program')} and the proved contracts they call`]]) canvas.setAttribute?.(name, value);
  overlay.after?.(help);
  const host = {
    canvas, ctx, overlay, model, programs: hooks.programs || null, rattle: hooks.rattle || null, signal: stop?.signal, lit, wired, request,
    go: (key, how = {}) => go(key, { source: 'pointer', ...how }),
    layer: (name) => layers[name] || 0,
    get size() { return size.l || size.r ? { ...size, w: size.w - size.l - size.r } : size; }, get insets() { return insets; }, get narrow() { return isPhone; },
    get inks() { return inks; }, get fonts() { return fonts; },
    get chosen() { return selected; }, get hover() { return hover; }, get hoverLine() { return hoverLine; }, get spot() { return spotKey; }, get rest() { return least(); },
    get opening() { return opening; }, get moving() { return Boolean(flight); },
  };
  measure();
  readInks();
  // A phone has a drawing of its own, so crossing to its size makes the other one.
  const phone = window.matchMedia?.(PHONE);
  let isPhone = Boolean(phone?.matches), maker = hooks.scene, given = null, cover = null;
  let scene = maker(host);
  cam = scene.home();

  /* ---- One frame at most ------------------------------------------------------------ */
  function request() { if (!destroyed && !frameId) frameId = requestAnimationFrame(paint); }
  function paint() {
    frameId = 0;
    if (destroyed || !scene) return;
    const t0 = performance.now(), { w, h, dpr } = size, bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (size.l) ctx.setTransform(dpr, 0, 0, dpr, Math.round(size.l * dpr), 0);
    scene.draw(cam);
    stats.last = performance.now() - t0; stats.paints += 1; stats.total += stats.last; stats.worst = Math.max(stats.worst, stats.last);
  }

  /* ---- Where the reader is ------------------------------------------------------------ */
  let told = null, opened = null;   // `opened`: the family the reader went to, on the way in
  const placeAt = (c = cam) => {
    const p = { level: 'whole', family: null, comp: null, contract: null, line: null, owner: null, ...scene.placeOf(c) };
    const host = !p.owner && p.contract ? all.get(`contract:${p.contract}`)?.host : null;
    if (host) p.owner = `host:${host.id}`;
    return { ...p, trail: trailOf(p) };
  };
  /** The place, or the one a flight is going to. */
  const place = () => placeAt(flight?.to || cam);
  let lineTimer = 0;
  function tellPlace({ step = false } = {}) {
    if (held) return;
    const p = place();
    if (!samePlace(p, told)) {
      told = p;
      if (p.level === 'whole') opened = null; else if (p.level === 'family' && step) opened = p.family;
      aimHover();
      hooks.onPlace?.(p, { step });
    } else if (p.line !== told.line) {
      told = p;
      clearTimeout(lineTimer);
      lineTimer = setTimeout(() => { if (!destroyed) hooks.onPlace?.(told, { step: false }); }, 250);
    }
  }
  const tellView = () => hooks.onView?.(view());
  const view = () => ({ cam: { ...cam }, phone: isPhone, k: scene.scaleOf?.(cam) ?? 1, fitted, ...pickOf(placeAt(), 'level', 'family', 'comp', 'contract', 'line', 'owner') });
  const pickOf = (o, ...names) => Object.fromEntries(names.map((n) => [n, o[n]]));

  /* ---- Moving ----------------------------------------------------------------------------- */
  function stopFlight() { stopGlide(); if (!flight) return; const f = flight; flight = null; f.run.cancel(); f.landed(false); }
  function move(to, { ms = 0, whole = false, step = true } = {}) {
    stopFlight();
    if (!to || destroyed) return Promise.resolve(false);
    endOpening();
    const arrive = () => { cam = to; fitted = whole; tellView(); request(); };
    if (reduced() || document.hidden || size.w < 2) { arrive(); tellPlace({ step }); return Promise.resolve(true); }
    const way = scene.between(cam, to);
    fitted = whole;
    return new Promise((landed) => {
      const f = { to, landed, run: null };
      flight = f;
      tellPlace({ step });
      // The tween may finish within this call, so the flight stands first.
      f.run = tween((t) => { if (flight !== f && t < 1) return; cam = way.at(t); tellView(); request(); }, { ms: ms || way.ms, ease: EASE.linear, done: () => { flight = null; arrive(); landed(true); } });
    });
  }
  /** A move made by hand: at once, and the reader's own. */
  function handMove(to) {
    if (!to) return;
    stopFlight(); endOpening();
    cam = to; fitted = scene.isHome?.(cam) || false;
    tellView(); tellPlace(); request(); settle();
  }
  // A finger that lets go while still moving: the drawing runs on and slows.
  const GLIDE = 325;
  let glide = null, trail = [];
  const stopGlide = () => { glide?.cancel(); glide = null; };
  function runOn(e) {
    const now = e.timeStamp, from = trail.find((q) => now - q[0] <= 80), end = trail.at(-1);
    if (!from || reduced() || document.hidden || end[0] - from[0] < 8 || now - end[0] > 40) return;
    const dt = end[0] - from[0], vx = (end[1] - from[1]) / dt, vy = (end[2] - from[2]) / dt;
    if (Math.hypot(vx, vy) < 0.15) return;
    let gone = 0;
    const ms = GLIDE * 5;
    const run = tween((k) => {
      if (glide !== run && glide) return;
      const at = GLIDE * (1 - Math.exp(-k * ms / GLIDE)), by = at - gone, to = scene.panned(cam, vx * by, vy * by);
      gone = at;
      if (by > 0.01 && Object.keys(to).every((n) => to[n] === cam[n])) { stopGlide(); settle(); return; }
      cam = to; fitted = scene.isHome?.(cam) || false;
      tellView(); tellPlace(); request();
    }, { ms, ease: EASE.linear, done: () => { glide = null; settle(); } });
    glide = run;
  }
  // Which way the hand last zoomed, and what was chosen when it came all the way out.
  let settling = 0, outward = false, left = null;
  function settle() {
    clearTimeout(settling);
    settling = setTimeout(() => {
      if (destroyed || flight || glide || towed || pointers.size) return;
      const to = scene.rested?.(cam, { out: outward, insets });
      if (to) move(to, { ms: 320, whole: scene.isHome?.(to) || false, step: false });
      if (outward && selected && scene.isHome?.(to || cam)) { left = selected; select(null, { camera: false, source: 'view' }); }
      followPlace();
    }, 180);
  }
  // Someone who has travelled by hand into another program is no longer
  // looking at the chosen one, so the choice goes with them.
  function followPlace() {
    const p = place(), o = selected && all.get(selected);
    if (o && p.contract && o.id !== p.contract) { select(`contract:${p.contract}`, { camera: false, source: 'view' }); return; }
    if (!o || !p.comp || LEVEL_NUMBER[p.level] < 2 || all.owner(o) === p.comp) return;
    select(`comp:${p.comp}`, { camera: false, source: 'view' });
  }
  function targetFor(key, { level, line, share, inputs, insets: over, pad } = {}) {
    const list = typeof key === 'string' ? all.proper(key) : [...key].map(all.proper);
    const one = Array.isArray(list) && list.length === 1 ? list[0] : list;
    const how = { level: nameOfLevel(level), line, share, inputs, insets: { ...insets, ...(over || pad) } };
    if (one === 'all' || level === 'whole') return scene.home(how);
    // A principle has no place of its own: it lights the programs that cite it.
    if (typeof one === 'string' && one.startsWith('rule:')) return scene.home(how);
    return scene.cameraFor(one, how);
  }
  // Asked to go somewhere before the drawing has read its data: it opens there.
  let isReady = false, later = null;
  function flyTo(key, { ms = 0, ...how } = {}) {
    if (!isReady) return new Promise((ok) => { later?.ok(false); later = { key, how, ok }; });
    turn = { at: turn.at, asked: turn.asked, does: null, zoomed: -1e9, sum: 0 };   // what the wheel was doing is over
    makeRoom(how.insets);
    const to = targetFor(key, how);
    if (to) give(key, how.inputs);
    return to ? move(to, { ms, whole: key === 'all' || scene.isHome?.(to) || false }) : Promise.resolve(false);
  }
  function give(key, inputs) {
    if (!inputs) return;
    given = { name: String(all.proper(key)).replace('contract:', ''), inputs };
    scene.give?.(given.name, inputs);
  }
  const fit = (how) => flyTo('all', how);
  /** A card beside the phone's drawing takes part of its width; the wide drawing keeps clear of it by its camera. */
  function makeRoom(over = null) {
    cover = over;
    const more = (side) => (isPhone ? Math.max(0, (over?.[side] || 0) - insets[side]) : 0), l = more('left'), r = more('right');
    if (l === size.l && r === size.r) return;
    const p = place(), whole = fitted;
    stopFlight();
    size = { ...size, l, r };
    if (overlay.style) Object.assign(overlay.style, { left: `${l}px`, right: `${r}px` });
    relay(p, whole);
  }

  /* ---- Choosing ---------------------------------------------------------------------------- */
  const cellOf = (o) => (o?.type === 'contract' ? { index: o.contract.index, name: o.id, kind: o.contract.kind, componentId: o.comp?.id || null } : null);
  function select(key, { camera = true, emit = true, source = 'api', level, line } = {}) {
    const o = key ? all.get(key) : null, same = Boolean(o) && o.key === selected;
    selected = o ? o.key : null;
    aim();
    if (emit) hooks.onSelect?.(o, { key: selected, contract: cellOf(o), same, source, level, line });
    if (o && camera) flyTo(o.key, { level, line });
    else if (!o && camera === 'fit') fit();
    if (o ? source === 'key' : source === 'key' || source === 'up') announce(o ? say(o) : `The whole map, ${count(model.components.length, 'program')}`);
    request();
    return o;
  }
  const go = (key, how) => select(key, how);
  /** What a screen reader hears when a thing is reached by key. */
  function say(o) {
    if (o.type === 'contract') {
      const at = model.programs?.line?.(o.id)?.line;
      return `${o.id.replaceAll('_', ' ')}, contract${at ? ` at line ${at.toLocaleString('en-GB')}` : ''} in ${o.comp?.title || o.host?.label}`;
    }
    if (o.type === 'component') return `${o.comp.title}, ${count(o.comp.rattle?.rules.length || 0, 'contract')}`;
    if (o.type === 'family') return `${familyName(o.family)}, ${count(o.members.length, 'program')}`;
    return o.kernel?.label || o.core?.label || o.host?.label || o.id;
  }

  /** What a press on a hit does: closer, one level at a time. */
  function press(hit) {
    if (!hit) {
      const { level } = place();
      // Beside a program there is nothing but the way out; a contract is left by its own controls.
      if (!isPhone && (level === 'program' || level === 'lines')) up(); else if (selected && level !== 'contract') select(null, { source: 'pointer' });
      return;
    }
    const o = all.get(hit.key), here = place();
    if (!o) return;
    const inside = here.comp && all.owner(o) === here.comp && LEVEL_NUMBER[here.level] >= 2;
    if (o.type === 'contract') { select(o.key, { source: 'pointer', level: inside || !o.comp ? 'contract' : 'program' }); return; }
    if (o.type === 'component' && inside) { if (hit.line) select(o.key, { source: 'pointer', level: 'lines', line: hit.line }); return; }
    if (o.type === 'kernel' && inside && hit.line) { select(o.key, { source: 'pointer', level: 'lines', line: hit.line }); return; }
    select(o.key, { source: 'pointer' });
  }
  /**
   * Where one step out goes: the key of the thing around this one, or '' for
   * the whole map. A program opened straight from the whole map goes back
   * there; its family comes between only when the reader opened the family.
   */
  function outOf(p = place()) {
    if (p.level === 'contract' || p.level === 'lines') { const from = p.comp ? `comp:${p.comp}` : p.owner; return from && scene.cameraFor(from, { insets }) ? from : ''; }
    return p.level === 'program' && p.family && (isPhone || opened === p.family) ? `family:${p.family}` : '';
  }
  /** One level back out. False when there is nowhere further to go. */
  function up() {
    const p = place(), to = outOf(p), mine = selected && all.get(selected);
    // The contract just left stays chosen beside its program.
    if (to && mine?.type === 'contract' && p.comp && all.owner(mine) === p.comp && LEVEL_NUMBER[p.level] > 2) { select(selected, { source: 'up', level: 'program' }); return true; }
    if (to) { select(to, { source: 'up' }); return true; }
    // Out of a level, a map that scrolls comes back where the reader left it.
    const above = p.level !== 'whole' ? scene.above?.(flight?.to || cam) : null;
    if (above) { select(null, { source: 'up' }); move(above, { whole: scene.isHome?.(above) || false }); return true; }
    if (p.level !== 'whole' || selected || !fitted) { select(null, { camera: 'fit', source: 'up' }); return true; }
    return false;
  }
  function step(dx, dy, how = {}) {
    const from = selected && all.get(selected) ? selected : keyOf(place()) || left;
    const to = scene.next(flight?.to || cam, from, dx, dy, how);
    if (!to || to === from) return false;
    const p = place(), o = all.get(to);
    // On the whole map and at a family a key lights the next thing where it
    // stands; Enter goes to it. Closer in, the view goes along and the level stays.
    select(to, { source: 'key', camera: !['whole', 'family'].includes(p.level) || o?.type === 'family', level: o?.type === 'contract' ? (p.level === 'lines' || p.level === 'contract' ? p.level : 'program') : undefined });
    return true;
  }
  const along = (by) => { const p = place(); return p.level === 'contract' && p.comp ? [0, Math.sign(by)] : [Math.sign(by), 0]; };
  function goTo(where, { animate = true } = {}) {
    const p = typeof where === 'string' ? placeOf(where) : where?.key ? where : where ? { key: keyOf(where), level: where.level, line: where.line } : null;
    if (!p?.key || !all.get(p.key)) { selected = null; aim(); if (animate || !isReady) return fit(); makeRoom(); return jump(scene.home(), true); }
    selected = all.get(p.key).key;
    aim();
    if (!isReady) return flyTo(p.key, { level: p.level || undefined, line: p.line || undefined });
    makeRoom();
    const to = targetFor(p.key, { level: p.level || undefined, line: p.line || undefined });
    const whole = p.level === 'whole';
    return animate ? move(to, { step: false, whole }) : jump(to, whole);
  }
  function jump(to, whole) { stopFlight(); if (!to) return Promise.resolve(false); cam = to; fitted = whole; tellView(); tellPlace(); request(); return Promise.resolve(true); }

  /* ---- Under the pointer ---------------------------------------------------------------------- */
  /** The cursor over empty ground: a press there goes back out, or a drag moves the drawing. */
  function resting() {
    const { level } = place();
    return isPhone || level === 'contract' ? '' : level === 'program' || level === 'lines' ? 'zoom-out' : fitted ? '' : 'grab';
  }
  function setHover(o, source, at = null, hit = null) {
    const key = o ? o.key : null, line = hit?.line || null;
    if (key === hover && line === (hoverLine?.line || null)) { if (!key && canvas.style && source === 'pointer' && !drag) canvas.style.cursor = resting(); return; }
    const same = key === hover;
    hover = key; hoverBy = source;
    hoverLine = line && o ? { comp: all.owner(o), file: hit.file || null, line } : null;
    if (canvas.style && source === 'pointer') canvas.style.cursor = key ? 'pointer' : resting();
    // A note drawn on the map already says what a label at the pointer would.
    hooks.onHover?.(hit?.part === 'callout' ? null : o, { x: at?.x ?? null, y: at?.y ?? null, box: key ? boxOf(key) : null, cell: cellOf(o), line, file: hit?.file || null, part: hit?.part || null, source, same });
    if (!same) aimHover();
    request();
  }

  /* ---- Pointer, wheel and keys ------------------------------------------------------------------ */
  const undo = [];
  const on = (target, type, fn, opts) => { target?.addEventListener?.(type, fn, opts); undo.push(() => target?.removeEventListener?.(type, fn, opts)); };
  const pointers = new Map();
  let drag = null, pinch = null, pinched = false, moved = false, last = { t: -1e9, key: null };
  const spot = (e) => { const r = origin(); return [e.clientX - r.left - size.l, e.clientY - r.top]; };
  const used = (e, phase) => Boolean(scene.input?.(e, cam, phase, spot(e)));
  on(canvas, 'pointerdown', (e) => {
    corner = null;
    if (held || (e.button && e.button !== 0)) return;
    if (used(e, 'down')) return;
    endOpening();
    canvas.setPointerCapture?.(e.pointerId);
    const [x, y] = spot(e);
    // A touch on a drawing that is running on stops it, and presses nothing.
    const caught = Boolean(glide);
    stopGlide();
    trail = [[e.timeStamp, x, y]];
    pointers.set(e.pointerId, [x, y]);
    moved = pointers.size > 1 || caught;
    drag = pointers.size === 1 ? { x, y, x0: x, y0: y } : null;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }
  });
  on(canvas, 'pointermove', (e) => {
    if (held) return;
    const [x, y] = spot(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      if (Math.abs(d - pinch.d) > 0.5) outward = d < pinch.d;
      handMove(scene.panned(scene.zoomed(cam, d / Math.max(1, pinch.d), cx, cy), cx - pinch.x, cy - pinch.y));
      pinch = { d, x: cx, y: cy }; moved = pinched = true;
      return;
    }
    if (drag) {
      if (!moved && Math.hypot(x - drag.x0, y - drag.y0) <= 4) return;
      if (!moved) { moved = true; drag.x = x; drag.y = y; setHover(null, 'pointer'); if (canvas.style) canvas.style.cursor = 'grabbing'; }
      const dx = x - drag.x, dy = y - drag.y;
      drag.x = x; drag.y = y;
      trail.push([e.timeStamp, x, y]);
      if (trail.length > 24) trail.shift();
      if (dx || dy) handMove(scene.panned(cam, dx, dy));
      return;
    }
    if (used(e, 'move')) { setHover(null, 'pointer'); if (canvas.style) canvas.style.cursor = 'crosshair'; return; }
    if (e.pointerType === 'touch' || flight) return;
    const hit = scene.pick(cam, x, y, 3);
    setHover(hit ? all.get(hit.key) : null, 'pointer', { x: e.clientX, y: e.clientY }, hit);
  });
  const release = (e) => {
    pointers.delete(e.pointerId);
    pinch = null;
    drag = null;
    if (pointers.size === 1) { const [x, y] = [...pointers.values()][0]; drag = { x, y, x0: x, y0: y }; moved = true; }
    if (!pointers.size && canvas.style) canvas.style.cursor = hover ? 'pointer' : resting();
  };
  on(canvas, 'pointerup', (e) => {
    if (used(e, 'up') || !pointers.has(e.pointerId)) return;
    const was = moved, [x, y] = spot(e);
    release(e);
    if (was) { if (e.pointerType === 'touch' && !pointers.size && !pinched) runOn(e); pinched = pinched && pointers.size > 0; if (!glide) settle(); return; }
    // During a flight a press means what stands there now.
    const hit = scene.pick(cam, x, y, e.pointerType === 'touch' ? 12 : 4);
    const again = hit && last.key === hit.key && e.timeStamp - last.t < 380;
    last = { t: e.timeStamp || 0, key: hit?.key || null };
    if (hit && (e.metaKey || (e.ctrlKey && !MAC))) { openAside(hit); return; }
    // Two presses on a line of code choose a word there, as in an editor, and leave the page alone.
    if (again && hit.part === 'source' && LEVEL_NUMBER[place().level] >= 2) return;
    if (again) { const o = all.get(hit.key); if (o) hooks.onOpen?.(o); return; }
    press(hit);
  });
  /** A press with the middle button, or with Command or Ctrl held: the thing's page, in a tab of its own. */
  function openAside(hit) { const o = hit && all.get(hit.key); if (o) hooks.onOpen?.(o, { aside: true }); }
  on(canvas, 'auxclick', (e) => { if (held || e.button !== 1) return; e.preventDefault?.(); openAside(scene.pick(cam, ...spot(e), 4)); });
  on(canvas, 'pointercancel', release);
  on(canvas, 'pointerleave', (e) => { used(e, 'leave'); if (!pointers.size && hoverBy === 'pointer') setHover(null, 'pointer'); });
  // One turn of the wheel, or one stroke of two fingers, does one thing until
  // it pauses: it zooms, or it scrolls the text. Zooming in therefore stops at
  // the text and never runs on into it, and turning back soon after comes back
  // out. A turn that opened or left a contract is spent.
  const PAUSE = 240, TURN_BACK = 2500, FIRM = 130, CLICKS = 1500;   // single clicks of a wheel add up
  let turn = { at: -1e9, does: null, zoomed: -1e9, sum: 0 };
  /** The scrolling box of the page under the wheel, when it can still go that way. */
  const boxUnder = (e, dy) => { const box = e.target?.closest?.('.cloth-view'); return box && (dy > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0) ? box : null; };
  function wheel(e) {
    if (held) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1, dx = (e.deltaX || 0) * unit, dy = e.deltaY * unit, [x, y] = spot(e);
    const at = e.timeStamp || performance.now(), asked = Boolean(e.ctrlKey || e.metaKey), fresh = !turn.does || at - turn.at > PAUSE || asked !== turn.asked;
    if (!asked && (fresh || turn.does === 'box') && boxUnder(e, dy)) { turn = { ...turn, at, asked, does: 'box', sum: 0 }; return; }
    if (e.cancelable !== false) e.preventDefault();
    setHover(null, 'pointer');
    if (isPhone) { outward = dy > 0; handMove((!asked && scene.scrolled?.(cam, dx, dy, x, y)) || scene.zoomed(cam, Math.exp(-clamp(dy, -160, 160) * (e.ctrlKey ? 0.011 : 0.003)), x, y)); return; }
    if (flight && (fresh || turn.does !== 'spent')) { cam = flight.to; stopFlight(); }   // a new turn starts from where the view was going
    const { level } = place(), text = !asked && (level === 'lines' || level === 'program') ? scene.scrolled?.(cam, dx, dy, x, y) : null;
    if (fresh) {
      const back = dy > 0 && !outward && at - turn.zoomed < TURN_BACK;
      turn = { at, asked, zoomed: turn.zoomed, sum: at - turn.at < CLICKS ? turn.sum : 0, does: text && !back ? 'read' : 'zoom' };
    }
    turn.at = at;
    if (turn.does === 'spent' || turn.does === 'box') return;
    if (turn.does === 'read') {
      const still = !text || text === cam;
      if (!still) { turn.moved = true; turn.zoomed = -1e9; turn.sum = 0; handMove(text); return; }
      // At the foot of the file a new turn goes on out of it.
      if (dy <= 0 || turn.moved) return;
      turn.sum += dy;
      if (turn.sum >= FIRM) { up(); turn.does = 'spent'; }
      return;
    }
    // A stroke sideways moves the drawing along, near or far.
    if (!asked && Math.abs(dx) > Math.abs(dy) * 1.2) { handMove(scene.panned(cam, -dx, 0)); return; }
    outward = dy > 0;
    turn.zoomed = at;
    if (level === 'contract') { turn.sum = outward ? turn.sum + dy : 0; if (turn.sum >= FIRM) { up(); turn.does = 'spent'; } return; }
    // Beside a program, in on a contract opens it.
    if (level === 'program' && !outward) {
      const hit = scene.pick(cam, x, y, 0), o = hit && ['cell', 'callout'].includes(hit.part) ? all.get(hit.key) : null;
      if (o?.type === 'contract' && all.owner(o) === place().comp) { turn.sum -= dy; if (turn.sum >= FIRM) { select(o.key, { source: 'pointer', level: 'contract' }); turn.does = 'spent'; } return; }
    }
    handMove(scene.zoomed(cam, Math.exp(-clamp(dy, -160, 160) * (e.ctrlKey ? 0.011 : 0.004)), x, y));
  }
  on(canvas, 'wheel', wheel, { passive: false });
  on(overlay, 'wheel', wheel, { passive: false });
  on(canvas, 'keydown', (e) => {
    if (held || e.metaKey || e.ctrlKey || e.altKey) return;
    if (used(e, 'key')) { e.preventDefault(); return; }
    const arrow = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    const middle = [size.w / 2, size.h / 2];
    // At a contract the arrows set its inputs, so one pressed before its picture is ready goes nowhere else.
    if (arrow && place().level === 'contract') { /* not yet */ }
    else if (arrow) step(...arrow);
    else if (e.key === 'Enter') closer();
    else if (e.key === '+' || e.key === '=') zoomBy(1.5);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.5);
    else if ((e.key === 'Home' || e.key === 'End') && place().comp && LEVEL_NUMBER[place().level] >= 2) {
      // The first or the last line of the program; at a contract neither means anything.
      const { comp, level } = place(), facts = scene.lift?.(cam, `comp:${comp}`);
      if (level !== 'contract' && facts) travel(e.key === 'Home' ? facts.stops.lines : 1, { key: `comp:${comp}`, animate: true, step: true });
    } else if (e.key === '0' || e.key === 'Home') select(null, { camera: 'fit', source: 'key' });
    else if (e.key === 'PageDown' || e.key === 'PageUp') { const to = scene.scrolled?.(cam, 0, (e.key === 'PageDown' ? 0.8 : -0.8) * size.h, ...middle); if (!to) return; handMove(to); } else return;
    e.preventDefault();
  });
  /** Enter goes one level closer; on a contract already open it opens its page. */
  function closer() {
    const p = place(), o = selected && all.get(selected);
    if (!o) { step(1, 0); return; }
    if (o.type === 'contract') { if (p.level === 'contract') hooks.onOpen?.(o); else select(o.key, { source: 'key', level: ['whole', 'family'].includes(p.level) && o.comp ? 'program' : 'contract' }); return; }
    if (o.type === 'component' && p.comp === o.id && LEVEL_NUMBER[p.level] >= 2) { hooks.onOpen?.(o); return; }
    if (o.type === 'family') { step(1, 0); return; }
    if (o.type === 'component') { select(o.key, { source: 'key' }); return; }
    hooks.onOpen?.(o);
  }
  function zoomBy(f, { x = size.w / 2, y = size.h / 2 } = {}) {
    outward = f < 1;
    if (outward && place().level === 'contract') { up(); return Promise.resolve(true); }
    const to = scene.zoomed(flight?.to || cam, f, x, y);
    return move(to, { ms: 260, whole: scene.isHome?.(to) || false, step: false }).then((ok) => { if (ok) settle(); return ok; });
  }

  /* ---- The lift ------------------------------------------------------------------------------------- */
  let towed = 0;
  const lift = () => (isPhone ? null : scene.lift?.(cam, selected || left) || null);
  /** Go to a place on the lift's rail, 0 the whole map to 1 the last line of `key`. */
  function travel(v, { key, animate = false, step = false } = {}) {
    const to = scene.liftCam?.(v, key, insets);
    if (!to) return;
    outward = false;
    if (scene.isHome?.(to) && selected) { left = selected; select(null, { camera: false, source: 'view' }); }
    clearTimeout(towed); towed = 0;
    if (animate) { move(to, { whole: scene.isHome?.(to) || false, step }).then((ok) => { if (ok) followPlace(); }); return; }
    // Under the hand it goes at once, and nothing else moves the view until the hand rests.
    towed = setTimeout(() => { towed = 0; if (!destroyed && !flight) followPlace(); }, 320);
    handMove(to);
  }

  /* ---- Boxes, layers ------------------------------------------------------------------------------ */
  function boxOf(key, { end = false } = {}) {
    const c = (end && flight?.to) || cam, k = all.proper(key);
    let b = scene.boxOf(c, k);
    if (!b) {
      const parts = (k === 'all' || !all.byKey.has(k) ? all.covers(k) : []).map((q) => scene.boxOf(c, q)).filter(Boolean);
      if (!parts.length) return null;
      const x = Math.min(...parts.map((p) => p.x)), y = Math.min(...parts.map((p) => p.y));
      b = { x, y, w: Math.max(...parts.map((p) => p.x + p.w)) - x, h: Math.max(...parts.map((p) => p.y + p.h)) - y };
    }
    corner = null;
    const r = origin();
    return { left: r.left + size.l + b.x, top: r.top + b.y, width: b.w, height: b.h };
  }
  function setLayer(name, state) {
    if (name === 'checks') { check = state ? (typeof state === 'string' ? state : 'backends') : null; aim(); return; }
    if (!(name in layers)) return;
    const from = layers[name], to = state ? 1 : 0;
    if (from === to && !layerRuns[name]?.running) return;
    layerRuns[name]?.cancel();
    layerRuns[name] = tween((t) => { layers[name] = from + (to - from) * t; request(); }, { ms: MS.reveal, done: aim });
  }

  /* ---- Life ------------------------------------------------------------------------------------------ */
  // A change of size keeps the reader where they are.
  function resize() {
    if (destroyed) return;
    const p = place(), whole = fitted, was = size;
    measure();
    choose();
    // The observer tells of a size again one frame after it was read here.
    if (size.w === was.w && size.h === was.h && size.dpr === was.dpr) return;
    relay(p, whole);
  }
  /** The drawing for this size of window. While the other one is read, this one stays. */
  let choosing = 0;
  function choose() {
    const want = Boolean(phone?.matches), mine = ++choosing;
    if (want === isPhone && settled) return;
    settled = false;
    (hooks.makerFor || makerFor)(want).then((next) => {
      if (destroyed || mine !== choosing) return;
      settled = true;
      if (next === maker) { isPhone = want; return; }
      redraw(next, want);
    }, () => { settled = true; });
  }
  /** How close a place is. The line belongs to the source alone: a contract and a program are places of their own. */
  const depth = (p) => ({ level: keyOf(p) ? p.level : undefined, line: p.level === 'lines' && p.line || undefined });
  /** The other drawing, at the same place, with the card and the inputs that were there. */
  function redraw(next, want) {
    const p = place(), key = fitted ? '' : keyOf(p);
    stopFlight();
    maker = next; isPhone = want;
    size = { ...size, l: 0, r: 0 };
    if (overlay.style) Object.assign(overlay.style, { left: '0', right: '0' });
    scene.destroy?.();
    isReady = false;
    scene = maker(host);
    cam = scene.home();
    fitted = true;
    later ||= { key: key || 'all', how: { ...depth(p), insets: cover || undefined, inputs: given && p.contract === given.name ? given.inputs : undefined }, ok() {} };
    begin();
    request();
  }
  /**
   * The view that keeps the reader at a place after the drawing was laid out
   * anew. Part of the way down or into the whole map there is no thing to go
   * back to, so the view itself is kept, brought inside the new limits.
   */
  function stay(p, whole, from) {
    if (whole) return null;
    const key = keyOf(p);
    return key ? scene.cameraFor(key, { ...depth(p), insets }) : scene.panned(from, 0, 0);
  }
  function relay(p, whole) {
    // A flight under way arrives: it lands where it was going, laid out anew.
    const f = flight, from = f?.to || cam;
    flight = null;
    f?.run.cancel();
    stopGlide();
    scene.resize();
    const to = stay(p, whole, from);
    cam = to || scene.home();
    fitted = !to;
    f?.landed(true);
    tellView();
    request();
  }
  function repaint() { if (destroyed) return; readInks(); scene.palette?.(); request(); }
  function endOpening() { if (openRun) { const r = openRun; openRun = null; r.finish(); } }
  function open() {
    if (destroyed || opening === 1) return;
    openRun = tween((t) => { opening = t; request(); }, { ms: hooks.openingMs || 900, ease: EASE.linear, done: () => { opening = 1; openRun = null; request(); } });
  }
  const observer = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(resize) : null;
  observer?.observe(canvas);
  on(window, 'resize', resize);
  on(window, 'scroll', () => { corner = null; }, { passive: true });
  on(document, 'plectis:theme', repaint);
  on(window.matchMedia?.('(prefers-color-scheme: dark)'), 'change', repaint);
  on(window.matchMedia?.('(prefers-reduced-motion: reduce)'), 'change', (e) => { if (!(e?.matches ?? true)) return; flight?.run.finish(); fade?.finish(); endOpening(); });
  on(document, 'visibilitychange', () => { if (!document.hidden) request(); });
  const facesIn = () => { if (!destroyed) relay(place(), fitted); };
  document.fonts?.ready?.then(facesIn);
  on(document.fonts, 'loadingdone', facesIn);
  request();
  /** What waits for the drawing's data: the opening, or the place asked for. */
  function begin() {
    const mine = scene;
    const arrive = () => {
      if (destroyed || mine !== scene) return;
      isReady = true;
      relay(place(), fitted);
      const first = later;
      later = null;
      if (first) makeRoom(first.how.insets);
      const to = first && targetFor(first.key, first.how);
      if (to) give(first.key, first.how.inputs);
      if (!to || scene.isHome?.(to)) { cam = to || cam; first?.ok(Boolean(to)); request(); open(); return; }
      opening = 1;
      jump(to, false).then(first.ok);
    };
    if (scene.ready?.then) scene.ready.then(arrive, () => { opening = 1; request(); }); else arrive();
  }
  // The page gives the drawing it chose; on a phone it is made sure of.
  let settled = !isPhone;
  begin();
  choose();
  on(phone, 'change', () => { measure(); choose(); });
  told = place();

  const address = () => hashOf(place(), selected || '');

  return {
    /** The whole map, where the reader left it when the drawing scrolls. */
    home() { const to = place().level !== 'whole' ? scene.above?.(flight?.to || cam) : null; return to ? move(to, { whole: scene.isHome?.(to) || false, step: false }) : fit(); },
    select, flyTo, fit, up, outOf, goTo, place, lift, travel, boxOf, setLayer, zoomBy, view,
    /** The one before or after: the next family, the next program or, at a contract, the next contract of its program. */
    step: (by) => step(...along(by), { wide: true }),
    /** What a step before or after would reach, or null at an end. */
    beside(by) { const from = selected && all.get(selected) ? selected : keyOf(place()) || left, to = scene.next(cam, from, ...along(by), { wide: true }), p = place(); return to && to !== from && to !== keyOf({ ...p, contract: null }) && to !== `comp:${p.comp}` ? to : null; },
    address, hash: address,
    focus: (key) => flyTo(key),
    ready: Promise.resolve(scene.ready),
    selectedKey: () => selected,
    hoverKey: (key) => setHover(key ? all.get(key) : null, 'panel'),
    hoveredKey: () => hover, previewKey: () => hover,
    hoverContract(id, index) { const r = model.byId.get(id)?.rattle?.rules[index]; setHover(id ? all.get(r ? `contract:${r.name}` : `comp:${id}`) : null, 'panel'); },
    light(keys, { rest: r = 0.14 } = {}) { wanted = typeof keys === 'string' ? [keys] : [...keys]; rest = r; aim(); },
    clear() { wanted = null; aim(); },
    setMatches(set) { matches = set || null; aim(); },
    emphasiseKind(id) { kind = id || null; aim(); },
    emphasise(id) { check = TRACKS.some((t) => t.id === id && t.ink !== 'unknown') ? id : null; aim(); },
    showWiring(state) { setLayer('connections', state); return Boolean(state); },
    layer: (name) => (name === 'checks' ? check || false : layers[name] > 0.5),
    insets: () => ({ ...insets }),
    setInsets(next) {
      const to = { top: 0, right: 0, bottom: 0, left: 0, ...next };
      if (['top', 'right', 'bottom', 'left'].every((s) => to[s] === insets[s])) return;
      const p = place(), whole = fitted;
      const from = flight?.to || cam;
      insets = to;
      stopFlight();
      scene.resize();
      const kept = stay(p, whole, from);
      move(kept || scene.home(), { whole: !kept, step: false, ms: 260 });
    },
    level: () => LEVEL_NUMBER[placeAt().level], isFitted: () => fitted,
    setView(v, { animate = true } = {}) { if (!v?.cam) return Promise.resolve(false); if (v.phone !== undefined && v.phone !== isPhone) return goTo(v.fitted ? null : { ...v, ...depth(v) }, { animate }); makeRoom(); return animate ? move({ ...v.cam }, { whole: Boolean(v.fitted), step: false }) : jump({ ...v.cam }, Boolean(v.fitted)); },
    hold(state) { held = Boolean(state); if (held) { stopGlide(); setHover(null, 'pointer'); pointers.clear(); drag = pinch = null; } else { clearTimeout(settling); settling = setTimeout(() => { if (!destroyed) tellPlace(); }, 250); } },
    objectFor: (key) => all.get(key),
    resize, refreshPalette: repaint,
    paintStats: () => ({ ...stats, mean: stats.paints ? stats.total / stats.paints : 0 }),
    hasHalo: false,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopFlight();
      for (const r of [fade, openRun, ...Object.values(layerRuns)]) r?.cancel();
      clearTimeout(settling); clearTimeout(lineTimer); clearTimeout(spotTimer); clearTimeout(towed);
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      observer?.disconnect();
      for (const f of undo) f();
      scene.destroy?.();
      stop?.abort();
      overlay.remove?.(); help.remove?.();
    },
  };
}
