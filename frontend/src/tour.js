// The guided walk of the map: a big card and one lit thing at a time. The
// camera flies to each stop, everything else goes dark, and the card says in
// a few words what the light is on. The reader sets the pace: Next, Back,
// the arrow keys, or a press anywhere on the dark part. Closing puts the map
// back exactly as it was.
//
// Ported from Frontier Essay Reader (web/src/tour/Tour.tsx, tour.css), whose
// card moves about a page. Here the drawing moves and the card stays, so
// Next is always under the pointer. The map is reached only through the
// engine's own methods (light, flyTo, boxOf, hold, view, setView, clear).
//
//   const walk = mountTour(root, { engine, data });   // once the map is drawn
//   walk.start();   // or startTour(), from anywhere on the page
//   walk.destroy(); // when the page goes

import { apiPath, getEnvelope } from './api.js';
import { h, svg } from './dom.js';
import { closePop, term } from './glossary.js';
import { EASE, reduced, tween } from './motion.js';
import { thumbModel } from './thumbs.js';
import { EDGE, cardPlace, dimPath, isSheet, keyAction, leaderOf, litBox, roomOf, spring, stepFrom } from './tour-logic.js';
import { makeMistake } from './tour-mistake.js';
import { SHOWN, spoken, walkSteps } from './tour-steps.js';
import { makeTowers } from './tour-towers.js';

/** What the map can draw for one stop only: the towers as outlines, and each larger computation once. */
const LAYERS = ['limit', 'rings'];

let current = null;
/** Start the walk of the map now on the page. False when there is none. */
export const startTour = () => Boolean(current?.start());

/**
 * Make the walk ready for one map.
 *
 * root: the page's own element (holds the canvas). engine: createMap()'s
 * return value. data: the model the map was drawn from. onStart runs before
 * the first stop (bring the map into view, close a sheet) and onEnd({ left })
 * after the last, `left` true when the reader went to another page.
 */
export function mountTour(root, { engine, data, onStart = null, onEnd = null }) {
  let rule = null, asked = null, reading = false, run = null;
  const kept = {};
  // The one record the walk needs beyond the map's own data.
  const warm = () => {
    if (!asked) {
      reading = true;
      asked = getEnvelope(apiPath('rattle', 'rules', SHOWN.contract)).then(
        (env) => { if (!env.revision || !data.revision || env.revision === data.revision) rule = env.data; },
        () => { asked = null; },
      ).finally(() => { reading = false; });
    }
    return asked;
  };

  /**
   * The walk's own pictures, made once: the changed copy of the shown
   * contract, and on a phone all the programs in one row. Null when there is
   * nothing to draw one from; the map then stays in view.
   */
  function picture(id) {
    if (!(id in kept)) {
      if (id === 'mistake' && !rule) return null;
      try { kept[id] = id === 'mistake' ? makeMistake(rule) : makeTowers(data); kept[id].ready.catch(() => { delete kept[id]; }); } catch { kept[id] = null; }
    }
    return kept[id];
  }

  const walk = {
    get running() { return Boolean(run); },
    /** Read what the walk needs early, for instance when the pointer comes to its button. */
    warm,
    start() {
      if (run || !engine) return false;
      warm();
      onStart?.();
      run = open({ root, engine, steps: (giveUp) => walkSteps(data, rule, { pending: reading && !giveUp }), picture, record: reading ? asked : null, done: (left) => { run = null; onEnd?.({ left }); } });
      return true;
    },
    stop() { run?.close(); },
    destroy() { run?.close({ left: true }); for (const it of Object.values(kept)) it?.destroy(); if (current === walk) current = null; },
  };
  current = walk;
  return walk;
}

function open({ root, engine, steps: read, picture, record, done }) {
  const doc = document.documentElement;
  const canvas = root.querySelector('canvas');
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const began = { view: engine.view(), scroll: window.scrollY, width: innerWidth, height: innerHeight };
  let steps = read(), at = 0, shut = false, place = null, box = null, speeds = [0, 0, 0, 0], tallest = 0, common = 0;
  let clock = null, then = 0, flight = 0, settle = 0, landedAt = -1, way = '', landed = null, shown = null;

  /* ---- What stands on the page ------------------------------------------- */
  const shade = svg('path', { class: 'tour-dim__shade', 'fill-rule': 'evenodd' });
  const lead = svg('path', { class: 'tour-lead', pathLength: 1 });
  const dim = svg('svg', { class: 'tour-dim', 'aria-hidden': 'true' }, shade, lead);
  const ring = h('div', { class: 'tour-ring', 'aria-hidden': 'true', hidden: '' });
  const own = h('div', { class: 'tour-own', hidden: '' });   // a picture of the walk's own, over the map

  const title = h('h2', { id: 'tour-title', class: 'tour__title' });
  const caption = h('p', { class: 'tour__caption' });
  const say = h('p', { class: 'tour__say' });
  const code = h('p', { class: 'tour__code', hidden: '' });
  const doors = h('p', { class: 'tour__doors', hidden: '' });
  const dots = h('p', { class: 'tour__dots', 'aria-hidden': 'true' });
  const back = h('button', { type: 'button', class: 'tour__btn tour__back', onclick: () => move(-1) }, 'Back');
  const next = h('button', { type: 'button', class: 'tour__btn tour__next', onclick: () => move(1) }, 'Next');
  const shutBtn = h('button', { type: 'button', class: 'tour__close', 'aria-label': 'Close the walk', title: 'Close (Esc)', onclick: () => close() },
    svg('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true' }, svg('path', { d: 'M3 3l8 8M11 3l-8 8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' })));
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const text = h('div', { class: 'tour__text', id: 'tour-text' }, caption, say);
  const card = h('div', { class: 'tour', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text', tabindex: '-1', 'data-waiting': '' },
    h('div', { class: 'tour__head' }, title, shutBtn), text, code, doors, h('div', { class: 'tour__foot' }, dots, back, next), live);

  // A phone's map shows a family or two at a time, whichever way the phone is held.
  const compact = () => isSheet(view()) || (engine.view().phone ?? canvas.clientWidth < 700);
  /** A stop as it is on this window. */
  const stop = (i) => ({ ...steps[i], ...(compact() ? steps[i].small : null) });

  /* ---- Words -------------------------------------------------------------- */
  function write(step) {
    title.textContent = step.title;
    caption.textContent = step.caption;
    say.replaceChildren(...step.say.map((part) => (typeof part === 'string' ? document.createTextNode(part)
      : Array.isArray(part) ? term(part[0], part[1]) : h('b', { class: 'tour__number' }, part.number))));
    code.hidden = !step.code;
    code.replaceChildren(...(step.code ? [['del', step.code.from, '\u2212'], ['ins', step.code.to, '+']].map(([tag, sign, side]) => h('code', { class: `is-${tag}` }, h('span', { class: 'tour__side' }, side), step.code.before, h(tag, {}, sign), step.code.after)) : []));
    doors.hidden = !step.doors?.length;
    doors.replaceChildren(...(step.doors || []).map((d) => h('a', { class: `tour__door${d.main ? ' tour__door--main' : ''}`, href: d.href, 'data-route': '', onclick: (e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) close({ left: true }); } }, d.words)));
    const last = stepFrom(steps, at, 1) === null;
    dots.replaceChildren(...steps.map((_, i) => h('span', { 'data-on': i === at, 'data-done': i < at })));
    // A hidden Back keeps its place, so Next is where it was.
    back.style.visibility = stepFrom(steps, at, -1) === null ? 'hidden' : '';
    next.textContent = last ? 'Finish' : 'Next';
    next.classList.toggle('tour__next--quiet', last);
  }
  /** The card's own height in whole pixels: its style, since its rectangle is scaled while it arrives. */
  const tall = () => Math.ceil(parseFloat(getComputedStyle(card).height) || card.offsetHeight);
  /** The card's bottom edge is set for its tallest stop, and short stops keep the common height. */
  function measure() {
    const now = at;
    card.style.minHeight = '';
    card.style.width = '';
    card.dataset.mode = isSheet(view()) ? 'sheet' : 'side';
    const rect = canvas.getBoundingClientRect();
    // Over the panel the card is never wider than the panel leaves it.
    if (rect.left > 330 && rect.left < card.offsetWidth + 2 * EDGE) card.style.width = `${Math.floor(rect.left - 2 * EDGE)}px`;
    // A stop whose record is still on the way is measured with words of its length,
    // so the card does not grow under the reader when they come.
    const heights = steps.map((_, i) => { const step = stop(i); at = i; write(step.say.length ? step : { ...step, say: ['Eighteen words to stand in for those not yet read, so that this card already has its height.'], code: { before: 'x', from: '-', to: '+', after: 'x' } }); return tall(); });
    at = now;
    write(stop(at));
    tallest = Math.max(...heights);
    common = Math.max(...heights.slice(0, -1), 0);
    card.style.minHeight = `${common}px`;
  }

  // On a small window the drawing takes all of it for the length of the walk. The
  // page's own head covers none of it then, so whatever room the page asks for,
  // before or during the walk, waits until the end.
  const small = matchMedia('(max-width: 899px), (max-height: 560px)');
  const none = { top: 0, right: 0, bottom: 0, left: 0 }, { setInsets } = engine;
  let spreads = false, covered = null;
  function spread(on) {
    if (on === spreads) return;
    spreads = on;
    doc.classList.toggle('is-touring-wide', on);
    engine.resize?.();
    if (on) {
      covered = engine.insets?.() || none;
      setInsets?.(none);
      engine.setInsets = (next) => { covered = { ...none, ...next }; };
    } else {
      engine.setInsets = setInsets;
      setInsets?.(covered);
    }
  }

  /* ---- The light ----------------------------------------------------------- */
  const view = () => ({ width: innerWidth, height: innerHeight, top: spreads ? 0 : Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) });
  const area = () => { const r = canvas.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
  // The frame stands a little outside the drawing where the page leaves room for it, so that nothing drawn at an edge touches it.
  const rim = () => (spreads ? 5 : -7);
  /** Where the light should be. The whole drawing is lit with its scales and names, and so is anything that has landed with no place of its own. */
  function wanted() {
    if (!place) return null;
    const room = roomOf(area(), place.insets, view(), rim());
    if (steps[at].ring === 'all') return litBox(room, room);
    return litBox(engine.boxOf(steps[at].ring), room) || (landedAt === at ? room : null);
  }

  function draw(glide) {
    const now = performance.now();
    const dt = Math.min(0.032, (now - then) / 1000);
    then = now;
    const to = wanted(), v = view();
    if (!to || !box || !glide) { box = to; speeds = [0, 0, 0, 0]; } else {
      const out = ['left', 'top', 'width', 'height'].map((side, i) => { const [x, s] = spring(box[side], to[side], speeds[i], dt); speeds[i] = s; return x; });
      box = { left: out[0], top: out[1], width: Math.max(0, out[2]), height: Math.max(0, out[3]) };
    }
    shade.setAttribute('d', dimPath(v, box));
    ring.hidden = !box;
    if (box) {
      Object.assign(ring.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    }
    const line = box && place?.mode === 'side' ? leaderOf({ left: place.left, top: place.top, width: card.offsetWidth, height: card.offsetHeight }, box) : null;
    lead.setAttribute('d', line ? `M${line.x1} ${line.y}H${line.x2}` : '');
  }
  /** Follow the thing while the camera and the light are moving, then stop. */
  function follow(ms) {
    clock?.cancel();
    then = performance.now();
    clock = tween(() => draw(!reduced()), { ms, ease: EASE.linear, done: () => draw(false) });
  }

  /* ---- Moving -------------------------------------------------------------- */
  function stand() {
    // Whole pixels, so a sheet ends exactly at the bottom of the window.
    card.style.minHeight = `${common}px`;
    card.style.minHeight = `${tall()}px`;
    place = cardPlace(view(), area(), { width: card.offsetWidth, height: card.offsetHeight, tallest });
    Object.assign(card.style, { left: `${place.left}px`, top: `${place.top}px` });
    card.dataset.mode = place.mode;
    if (shown) fitOwn(shown.it, shown.id);
  }
  function show({ jump = false } = {}) {
    const step = stop(at);
    write(step);
    stand();
    engine.light(step.light);
    for (const layer of LAYERS) engine.setLayer?.(layer, step.layer === layer);
    if (step.picture !== shown?.id) unveil();
    // Made while the stop before is read, so it is there on time.
    if (steps[at + 1]?.picture) picture(steps[at + 1].picture);
    const mine = ++flight;
    landedAt = -1;
    const how = { insets: place.insets, ...(step.share ? { share: step.share } : {}), ...(step.level ? { level: step.level } : {}), ...(step.inputs ? { inputs: step.inputs } : {}) };
    // Two stops at one place are one flight.
    const to = JSON.stringify([step.fly, how]);
    if (jump || to !== way) { way = to; landed = Promise.resolve(engine.flyTo(step.fly, { ...how, ...(jump ? { ms: 0 } : {}) })); }
    if (step.picture === 'towers') veil(step, mine, jump);
    follow(jump ? 60 : 1400);
    landed.then(() => {
      if (shut || mine !== flight) return;
      landedAt = at;
      if (step.picture === 'mistake') veil(step, mine, jump);
      follow(jump ? 0 : 520);
      ring.replaceChildren(h('span', { class: 'tour-ring__pulse' }));
    });
    delete card.dataset.waiting;
    live.textContent = `Stop ${at + 1} of ${steps.length}. ${step.title}, ${step.caption}. ${spoken(step)}`;
  }
  /* ---- The walk's own pictures ---------------------------------------------- */
  function unveil() { shown = null; own.hidden = true; own.replaceChildren(); }
  /** Give the picture the lit part as it is now; drawn anew only when that has another size. */
  function fitOwn(it, id) {
    const room = roomOf(area(), place.insets, view(), rim()), map = id === 'mistake' ? drawn(room) : null, size = JSON.stringify([room.width, room.height, map]);
    Object.assign(own.style, { left: `${room.left}px`, top: `${room.top}px`, width: `${room.width}px`, height: `${room.height}px` });
    if (shown?.it !== it || shown.size !== size) it.stand({ width: room.width, height: room.height }, map);
    shown = { id, it, size };
  }
  /** Where the map's own picture of the contract stands in the lit part, and how much one side of it covers. */
  function drawn(room) {
    const it = root.querySelector('.cloth-view[data-picture]'), over = it?.parentElement.getBoundingClientRect(), covers = thumbModel(SHOWN.contract)?.plane?.xScale;
    if (!it || !covers) return null;
    const [x, y, side] = it.dataset.picture.split(' ').map(Number);
    return { x: over.left + x - room.left, y: over.top + y - room.top, side, covers: covers.hi - covers.lo + 1 };
  }
  async function veil(step, mine, jump) {
    const it = picture(step.picture);
    if (!it) return;
    await it.ready.catch(() => null);
    // The map draws where it has just landed first, since this picture takes its place from it.
    if (step.picture === 'mistake') await new Promise((go) => { requestAnimationFrame(() => requestAnimationFrame(go)); });
    if (shut || mine !== flight) return;
    const first = shown?.it !== it;
    if (first) { own.replaceChildren(it.el); own.hidden = false; }
    if (step.look) it.show(step.look, { animate: !first });
    fitOwn(it, step.picture);
    if (first && !jump) it.play?.();
  }
  /** The shown contract's record has come, or will not: its stop is filled in, or dropped. */
  function reread(giveUp = false) {
    const { id } = steps[at];
    steps = read(giveUp);
    at = Math.max(0, steps.findIndex((s) => s.id === id));
    measure();
    stand();
    follow(1400);
  }
  record?.then(() => { if (!shut) reread(); });
  async function move(by) {
    if (shut) return;
    closePop();
    let to = stepFrom(steps, at, by);
    if (to !== null && !steps[to].say.length) {
      // Its record is still on the way: a second and a half for it, then on without it.
      const from = at;
      await Promise.race([record, new Promise((go) => { setTimeout(go, 1500); })]);
      if (shut || at !== from) return;
      if (!steps[to].say.length) reread(true);
      to = stepFrom(steps, at, by);
    }
    if (to === null) { if (by === 1) close(); return; }
    at = to;
    show();
    next.focus({ preventScroll: true });
  }

  /* ---- Keys, focus, the window --------------------------------------------- */
  const stops = () => [...card.querySelectorAll('a[href], button, [tabindex="0"]')].filter((el) => el.offsetParent && el.style.visibility !== 'hidden');
  function onKey(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const inPop = document.querySelector('.pop');
    if (event.key === 'Tab') {
      const all = stops(), i = all.indexOf(document.activeElement);
      event.preventDefault(); event.stopPropagation();
      all[(i + (event.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      return;
    }
    event.stopPropagation();
    if (event.key === 'Escape' && inPop) { event.preventDefault(); closePop(); return; }
    if ((event.key === 'Enter' || event.key === ' ') && card.contains(document.activeElement) && document.activeElement !== card) return;
    const action = event.key === 'Enter' ? 'next' : keyAction(event.key);
    event.preventDefault();
    if (!action || (event.repeat && action !== 'close')) return;
    if (action === 'close') close(); else move(action === 'next' ? 1 : -1);
  }
  const onFocus = (event) => { if (!card.contains(event.target) && !event.target.closest?.('.pop')) next.focus({ preventScroll: true }); };
  function onResize() {
    clearTimeout(settle);
    spread(small.matches);
    draw(false);
    // The drawing refits itself to the new window first.
    settle = setTimeout(() => { if (!shut) { measure(); show({ jump: true }); } }, 140);
  }
  const onScroll = () => draw(false);
  const away = () => close({ left: true });
  const held = [...document.querySelectorAll('.topbar, main, .skip-link')].filter((el) => !el.inert);

  dim.addEventListener('pointerdown', (e) => e.preventDefault());
  dim.addEventListener('click', (e) => { if (document.querySelector('.pop')) { closePop(); return; } ripple(e.clientX, e.clientY); move(1); });

  /* ---- Open and close ------------------------------------------------------- */
  function close({ left = false } = {}) {
    if (shut) return;
    shut = true;
    clock?.cancel();
    clearTimeout(settle);
    closePop();
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll, true);
    removeEventListener('popstate', away);
    document.removeEventListener('focusin', onFocus);
    for (const el of held) el.inert = false;
    doc.classList.remove('is-touring');
    const resized = spreads;
    if (root.isConnected) spread(false); else { doc.classList.remove('is-touring-wide'); engine.setInsets = setInsets; }
    engine.hold(false);
    for (const layer of LAYERS) engine.setLayer?.(layer, false);
    const parts = [own, dim, ring, card];
    if (left || reduced()) for (const el of parts) el.remove();
    else {
      for (const el of parts) el.dataset.leaving = '';
      setTimeout(() => { for (const el of parts) el.remove(); }, 260);
    }
    if (!left) {
      engine.clear();
      // The saved view is put back as it was, not fitted: on a phone the whole map also
      // remembers how far down it was, and there the page's head, with the button that
      // opened the walk, is folded away. It belongs to the window it was saved in.
      const same = began.width === innerWidth && began.height === innerHeight;
      const back = () => (same ? engine.setView(began.view) : engine.fit());
      // Where the drawing had the whole window it is laid out again for its own size one
      // frame later, which would stop a flight already on its way: the return waits for that.
      const home = resized ? sized(canvas).then(() => (root.isConnected && !current?.running ? back() : false)) : back();
      if (window.scrollY !== began.scroll) window.scrollTo(0, began.scroll);
      const refocus = () => (opener?.isConnected ? opener : canvas)?.focus({ preventScroll: true });
      refocus();
      // A button folded away cannot take the keyboard until the map is home.
      Promise.resolve(home).then(() => { if (document.activeElement === document.body) refocus(); });
    }
    done(left);
  }

  doc.classList.add('is-touring');
  spread(small.matches);
  // Under full screen only what is inside the shown element can be seen.
  (document.fullscreenElement || document.body).append(own, dim, ring, card);
  const top = canvas.getBoundingClientRect();
  if (top.top < 0 || top.bottom > innerHeight) window.scrollTo(0, Math.max(0, window.scrollY + top.top - view().top - 1));
  for (const el of held) el.inert = true;
  engine.hold(true);
  measure();
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  addEventListener('scroll', onScroll, true);
  addEventListener('popstate', away);
  document.addEventListener('focusin', onFocus);
  shade.setAttribute('d', dimPath(view(), null));
  show();
  next.focus({ preventScroll: true });
  return { close };
}

/** Once the page has been laid out and everyone who watches the element's size has been told. */
const sized = (el) => new Promise((ok) => { const seen = new ResizeObserver(() => { seen.disconnect(); ok(); }); seen.observe(el); });

/** A ring where the reader pressed, so the press is seen to have counted. */
function ripple(x, y) {
  if (reduced() || (!x && !y)) return;
  const mark = h('div', { class: 'tour-click', style: `left:${Math.round(x)}px;top:${Math.round(y)}px` });
  document.body.append(mark);
  setTimeout(() => mark.remove(), 520);
}
