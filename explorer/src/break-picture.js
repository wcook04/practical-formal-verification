// The picture on /break: a window on every input there is, the worked
// examples as dots, and the flight from the examples out to the whole square
// and down to the inputs where a changed function is wrong. The painting is
// break-paint.js and the windows are break-camera.js; this file holds the
// canvas, the axes, the ladder of windows beside it, and what moves.

import { ALL, between, descent, downMs, rungOf, rungs, squareKm, ticks, widthWords } from './break-camera.js';
import { topIn } from './break-model.js';
import { MONO, css, inksFor, mix, paint, ramp } from './break-paint.js';
import { h, put } from './dom.js';
import { EASE, reduced, tween } from './motion.js';

const num = (n) => Math.round(n).toLocaleString('en-GB');
const SANS = '"Plectis Sans", "Plectis Sans Fallback", system-ui, sans-serif';
const CELL = 30;            // pixels to each input in the last window
const PAD = { left: 40, top: 9, right: 11, bottom: 42 };
const RUNG = 50;

export function breakPicture({ onPoint = null, scale = null } = {}) {
  const canvas = h('canvas', { class: 'bk-pic__canvas', role: 'img' });
  const dust = h('canvas', { class: 'bk-pic__dust', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'bk-pic__stage' }, canvas, dust);
  const wide = h('b', { class: 'bk-wide__n' }), wideWords = h('span', { class: 'bk-wide__words' });
  const each = h('span', { class: 'bk-wide__each' });
  const head = h('p', { class: 'bk-wide' }, h('span', { class: 'bk-wide__main' }, wide, wideWords), each, h('span', { class: 'bk-wide__rest' }, 'What the function returns'));
  const caption = h('p', { class: 'bk-ladder__name' }, 'Width of the picture');
  const ladder = h('div', { class: 'bk-ladder', role: 'group', 'aria-label': 'The same place at each width' });
  const marker = h('span', { class: 'bk-ladder__now', 'aria-hidden': 'true' });
  const el = h('div', { class: 'bk-pic' }, head, caption, stage, ladder);

  let given = null, model = null, side = 0, inks = null, moving = null, alive = true;
  let win = null, top = 1, wrong = 0, quiet = 0, frames = 0, found = false, away = false;
  let list = [], buttons = [], down = null, tops = null;
  const pulses = new Map(), results = new Map();

  /* What is drawn -------------------------------------------------------------- */
  /**
   * set({ model, home, target, kind, words, note })
   *   target  { x, y } the wrong input to go to, or null
   *   note    the words beside it when it is found, a list of lines
   */
  function set(next) {
    stop();
    const other = given?.model.contract !== next.model.contract;
    given = next; model = next.model;
    results.clear(); pulses.clear();
    wrong = next.target || next.caught ? wrong : 0; found = false; frames = 0;
    dive();
    if (other || !win) { win = next.home; away = false; }
    if (!away) top = topIn(model, win);
    rungsAgain();
    draw();
  }
  function cellsNow() { const n = Math.max(9, Math.floor(side / CELL)); return n % 2 ? n : n - 1; }
  function dive() {
    if (!side || !given) return;
    if (model.cols) { const all = given.home; down = { at: () => all, last: all, cells: all.w }; list = []; tops = () => topIn(model, all); return; }
    const t = given.target ?? given.look ?? { x: 0, y: 0 };
    down = descent({ target: t, cells: cellsNow(), rows: model.rows });
    list = rungs(down.cells);
    // The scale of light and dark follows the window, evenly, so that no step shows.
    const n = 48, lo = Math.log(down.cells), hi = Math.log(ALL);
    const raw = Array.from({ length: n + 1 }, (_, i) => Math.log(topIn(model, down.at(Math.exp(lo + ((hi - lo) * i) / n)))));
    const even = raw.map((_, i) => { let s = 0, k = 0; for (let d = -2; d <= 2; d += 1) if (raw[i + d] !== undefined) { s += raw[i + d]; k += 1; } return s / k; });
    even[0] = raw[0];
    tops = (w) => { const u = ((Math.log(w) - lo) / (hi - lo)) * n, i = Math.max(0, Math.min(n - 1, Math.floor(u))); return Math.exp(even[i] + (even[i + 1] - even[i]) * Math.max(0, Math.min(1, u - i))); };
  }
  /**
   * How far the inputs on which the two functions agree draw back, once a
   * symbol has changed: furthest at every input, less near the end, so that
   * what is wrong is the one strong colour. The proved function keeps its own.
   */
  const calm = (w) => (!given.changed ? 0 : model.cols ? 1 : 1 + 0.34 * ramp(Math.log10(w), 2, 7));
  function look(w) { win = down.at(w); top = tops(w); quiet = calm(w); away = true; }

  function size() {
    const room = stage.clientWidth;
    if (!room || !given) return;
    const next = Math.round(Math.min(room - PAD.left - PAD.right, el.style.getPropertyValue('--room') ? parseFloat(el.style.getPropertyValue('--room')) : Infinity));
    if (next === side) return;
    const resting = away && down && win.w <= down.cells;
    side = next;
    dive();
    if (resting) look(down.cells);
    for (const c of [canvas, dust]) {
      const dpr = scale ?? Math.min(2, window.devicePixelRatio || 1), W = c === canvas ? side + PAD.left + PAD.right : side, H = c === canvas ? side + PAD.top + PAD.bottom : side;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = `${W}px`; c.style.height = `${H}px`;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    el.style.setProperty('--side', `${side}px`);
    rungsAgain();
    draw();
  }

  const sx = (x) => ((x + 0.5 - win.x) / win.w) * side, sy = (y) => side - ((y + 0.5 - win.y) / win.h) * side;
  function draw() {
    if (!alive || !side || !model) return;
    inks ??= inksFor(el, given.kind);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, side + PAD.left + PAD.right, side + PAD.top + PAD.bottom);
    ctx.save();
    ctx.translate(PAD.left, PAD.top);
    paint(ctx, model, { win, w: side, h: side, inks, top, wrong, quiet, letters: true });
    if (frames > 0) nested(ctx);
    ctx.strokeStyle = css(inks.ink, 0.5); ctx.lineWidth = 1; ctx.strokeRect(-0.5, -0.5, side + 1, side + 1);
    axes(ctx);
    const box = found ? callout(ctx) : null;
    dots(ctx, box);
    ctx.restore();
    readouts();
    dust.hidden = model.cols ? false : win.w < ALL * 0.98;
  }

  function readouts() {
    el.classList.toggle('is-table', Boolean(model.cols));
    if (model.cols) { wide.textContent = num(model.cols * model.rows); wideWords.textContent = ' cases: every one there is'; each.textContent = ''; return; }
    wide.textContent = num(win.w);
    wideWords.textContent = ' numbers across';
    const per = win.w / side;
    // A phone has room for the short form, and for none beside the longest numbers.
    const slim = side < 420, km = num(Number(squareKm(side / win.w).toPrecision(2)));
    each.textContent = found ? (slim ? `whole square: ${km} km` : `at this size the whole square is ${km} km wide`) : slim && win.w > 3e5 ? '' : per > 1.05 ? `1 pixel covers ${per >= 100 ? num(per) : per.toFixed(per < 10 ? 1 : 0)} of them` : `1 number is ${num(1 / per)} pixel${Math.round(1 / per) === 1 ? '' : 's'} wide`;
    const at = rungOf(list, win.w);
    marker.style.setProperty('--at', at.toFixed(3));
    buttons.forEach((b, i) => b.classList.toggle('is-now', Math.abs(at - i) < 0.5));
  }

  /* The next windows down, each inside the last ---------------------------------- */
  function nested(ctx) {
    let named = false;
    for (const w of list) {
      if (w > win.w * 0.93) continue;
      const f = down.at(w), size1 = (w / win.w) * side;
      if (size1 < 4) break;
      const x = ((f.x - win.x) / win.w) * side, y = model.rows ? 0 : side - ((f.y + f.h - win.y) / win.h) * side, hh = model.rows ? side : size1;
      ctx.strokeStyle = css(inks.ink, frames * 0.92 * ramp(size1, 4, 14)); ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, size1, hh);
      if (!named && size1 > 74) {
        named = true;
        tag(ctx, `${widthWords(w)} wide`, Math.min(side - 4, Math.max(4, x + 6)), Math.max(16, y + 15), { alpha: frames * ramp(size1, 74, 110), left: true });
      }
    }
  }

  /* Words on the picture: on a small ground of their own, so that threads never cross them. */
  function tag(ctx, words, x, y, { alpha = 1, left = false, bold = false, red = false } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${bold ? 650 : 500} 12px ${SANS}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const w = ctx.measureText(words).width + 10, x0 = Math.max(2, Math.min(side - w - 2, left ? x : x - w / 2));
    ctx.fillStyle = css(inks.ground, 0.92); ctx.beginPath(); ctx.roundRect(x0, y - 9, w, 18, 4); ctx.fill();
    ctx.fillStyle = css(red ? inks.red : inks.ink); ctx.fillText(words, x0 + 5, y + 0.5);
    ctx.restore();
  }

  function axes(ctx) {
    ctx.save();
    ctx.font = `11.5px ${SANS}`; ctx.fillStyle = css(inks.muted); ctx.strokeStyle = css(inks.muted, 0.8); ctx.lineWidth = 1;
    const close = side / win.w > 9;
    const word = (v) => (win.w > 5e8 ? (v ? `${v / 1e9} billion` : '0') : num(v));
    const along = (from, size, across) => {
      const long = win.w > 1e4 ? 4 : 5;
      for (const v of ticks(from, size, side < 420 ? Math.min(3, long) : long)) {
        const p = ((v - from + (close ? 0.5 : 0)) / size) * side;
        if (p < 0 || p > side) continue;
        const words = word(v), half = ctx.measureText(words).width / 2;
        const q = Math.max(half - 4, Math.min(side - half + 6, p));
        if (across) { ctx.beginPath(); ctx.moveTo(p, side + 1); ctx.lineTo(p, side + 5); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(words, q, side + 7); }
        else { ctx.beginPath(); ctx.moveTo(-1, side - p); ctx.lineTo(-5, side - p); ctx.stroke(); ctx.save(); ctx.translate(-8, side - q); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(words, 0, 0); ctx.restore(); }
      }
    };
    if (model.cols) table(ctx);
    else { along(win.x, win.w, true); if (!model.rows) along(win.y, win.h, false); }
    const { x, y } = model.sides;
    const name = (code, words, cx, cy) => {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = `600 12px ${MONO}`; const a = ctx.measureText(code).width; ctx.font = `12px ${SANS}`; const rest = !words ? '' : code ? `, ${words}` : words, b = ctx.measureText(rest).width;
      ctx.fillStyle = css(inks.ink); ctx.font = `600 12px ${MONO}`; ctx.fillText(code, cx - (a + b) / 2, cy);
      ctx.fillStyle = css(inks.muted); ctx.font = `12px ${SANS}`; ctx.fillText(rest, cx - (a + b) / 2 + a, cy);
    };
    if (!model.cols) name(x, given.words?.[x] ?? 'a whole number', side / 2, side + 35);
    ctx.save(); ctx.translate(-26, side / 2); ctx.rotate(-Math.PI / 2);
    if (y) name(y, given.words?.[y] ?? 'a whole number', 0, 0);
    else if (!model.cols && model.rows > 1) name('', `the ${model.rows} settings of the yes-or-no inputs`, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  /** Each side of a table of cases: the inputs' names, and yes or no under each column. */
  function table(ctx) {
    const { across, down: up } = model.sides;
    ctx.font = `11.5px ${SANS}`; ctx.fillStyle = css(inks.muted); ctx.textAlign = 'center';
    const of = (names, n) => names.map((_, i) => ((n >> (names.length - 1 - i)) & 1 ? 'yes' : 'no')).join(', ');
    const fits = (names, cells) => ctx.measureText(of(names, 0)).width + 10 < side / cells;
    if (fits(across, model.cols)) for (let i = 0; i < model.cols; i += 1) { ctx.textBaseline = 'top'; ctx.fillText(of(across, i), ((i + 0.5) / model.cols) * side, side + 7); }
    if (up.length && fits(up, model.rows)) for (let i = 0; i < model.rows; i += 1) { ctx.save(); ctx.translate(-8, side - ((i + 0.5) / model.rows) * side); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'bottom'; ctx.fillText(of(up, i), 0, 0); ctx.restore(); }
    ctx.font = `600 12px ${MONO}`; ctx.fillStyle = css(inks.ink); ctx.textBaseline = 'alphabetic';
    const said = (names, room) => { let t = names.join(', '); while (t.length > 4 && ctx.measureText(t).width > room) t = `${t.slice(0, -2)}…`; return t; };
    ctx.fillText(said(across, side), side / 2, side + 35);
    ctx.save(); ctx.translate(-26, side / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(said(up, side), 0, 0); ctx.restore();
  }

  /** Worked examples that fall on one spot are drawn as one dot that says how many. */
  function groups() {
    // In a table and in a row the dot stands clear of the answer written in the middle of its square.
    const px = side / win.w, py = side / win.h, out = [];
    const aside = model.cols && px > 60 && py > 44 ? [16 - px / 2, 16 - py / 2] : model.rows && !model.cols && py > 60 ? [0, 26] : [0, 0];
    for (const s of model.spots) {
      const x = sx(s.x) + aside[0], y = sy(s.y) + aside[1];
      if (x < -6 || y < -6 || x > side + 6 || y > side + 6) continue;
      const near = out.find((g) => Math.hypot(g.x - x, g.y - y) < 11);
      if (near) near.of.push(s); else out.push({ x, y, of: [s] });
    }
    return out;
  }
  function dots(ctx, box) {
    const list1 = groups(), close = side / win.w > 9;
    for (const g of list1) {
      const fails = g.of.filter((s) => results.get(s.n) === false).length;
      const x = Math.max(1, Math.min(side - 1, g.x)), y = Math.max(1, Math.min(side - 1, g.y));
      const pulse = Math.max(0, ...g.of.map((s) => pulses.get(s.n) ?? 0));
      if (pulse > 0) { ctx.beginPath(); ctx.arc(x, y, 5 + 17 * (1 - pulse), 0, 7); ctx.strokeStyle = css(fails ? inks.red : inks.ink, pulse); ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, 6.6, 0, 7); ctx.fillStyle = css(fails ? inks.red : inks.ink); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fillStyle = css(inks.ground); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fillStyle = css(fails ? inks.red : inks.ink); ctx.fill();
    }
    if (close) { closeLabels(ctx, list1, box); return; }
    // Labels closer than their own height share one: "9 worked examples", and numbers when there is room.
    const heaps = [];
    for (const g of list1) {
      const joined = heaps.filter((o) => o.some((x) => Math.hypot(x.x - g.x, x.y - g.y) < 52));
      const all = [g, ...joined.flat()];
      for (const o of joined) heaps.splice(heaps.indexOf(o), 1);
      heaps.push(all);
    }
    for (const heap of heaps) {
      const g = { x: Math.max(...heap.map((o) => o.x)), y: heap.reduce((n, o) => n + o.y, 0) / heap.length, of: heap.flatMap((o) => o.of) };
      const many = g.of.length, numbers = g.of.map((s) => s.n).sort((a, b) => a - b), of = many === model.spots.length && many > 1 ? `worked ${given.word}s` : `${given.word}s`;
      const words = heap.length > 1 || many > 3 ? `${many} ${of}` : win.w > 1e5 ? `${given.word}${many > 1 ? 's' : ''} ${numbers.join(' and ')}` : numbers.join(', ');
      ctx.font = `500 12px ${SANS}`;
      const w = ctx.measureText(words).width + 10, leftward = g.x + w + 14 > side;
      const y = g.y > side - 20 ? g.y - 13 : g.y < 16 ? g.y + 13 : g.y;
      tag(ctx, words, leftward ? g.x - w - 11 : g.x + 11, y, { left: true });
    }
  }

  /**
   * Close to, each example says its number beside its square, where nothing
   * else stands: not the wrong square, its note, another example or another
   * label. In the last window it says "example 5", if the words fit.
   */
  function closeLabels(ctx, list1, box) {
    const px = side / win.w, py = side / win.h, t = found && given.target ? { x: sx(given.target.x), y: sy(given.target.y) } : null;
    const taken = list1.map((g) => [g.x - 7, g.y - 7, 14, 14]);
    if (t) taken.push([t.x - px / 2, t.y - py / 2, px, py]);
    if (box) taken.push(box);
    const free = (a) => a[0] > 1 && a[1] > 1 && a[0] + a[2] < side - 1 && a[1] + a[3] < side - 1 && taken.every((b) => a[0] >= b[0] + b[2] || b[0] >= a[0] + a[2] || a[1] >= b[1] + b[3] || b[1] >= a[1] + a[3]);
    const near = t ? [...list1].sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)) : list1;
    for (const g of near) {
      const numbers = g.of.map((s) => s.n), many = numbers.length > 3;
      const said = [t && !many ? `${given.word}${numbers.length > 1 ? 's' : ''} ${numbers.join(' and ')}` : null, many ? `${numbers.length} ${given.word}s` : numbers.join(', ')].filter(Boolean);
      const sides = t && g.x < t.x - 4 ? ['left', 'right'] : ['right', 'left'];
      ctx.font = `500 12px ${SANS}`;
      place: for (const words of said) {
        const w = ctx.measureText(words).width + 10;
        for (const where of [...sides, 'up', 'down']) {
          const x = where === 'right' ? g.x + 10 : where === 'left' ? g.x - w - 10 : g.x - w / 2, y = where === 'up' ? g.y - 19 : where === 'down' ? g.y + 19 : g.y;
          const a = [x, y - 9, w, 18];
          if (!free(a)) continue;
          taken.push(a); tag(ctx, words, x, y, { left: true });
          break place;
        }
      }
    }
  }

  /** The note beside the wrong input. Gives back the room it took. */
  function callout(ctx) {
    const { target, note } = given;
    if (!target || !note) return null;
    const px = side / win.w, py = side / win.h, x = sx(target.x), y = sy(target.y);
    if (px < 8) return null;
    ctx.save();
    ctx.strokeStyle = css(inks.ink); ctx.lineWidth = 2.5; ctx.strokeRect(x - px / 2, y - py / 2, px, py);
    ctx.font = `650 13px ${SANS}`; const w = Math.max(...note.map((n, i) => { ctx.font = `${i ? 500 : 650} 13px ${SANS}`; return ctx.measureText(n).width; })) + 22, hh = 14 + note.length * 19;
    const right = x + px / 2 + 34 + w < side, x0 = right ? x + px / 2 + 34 : Math.max(6, x - px / 2 - 34 - w), y0 = Math.max(8, Math.min(side - hh - 8, y - 96 < 8 ? y + 46 : y - 96));
    ctx.strokeStyle = css(inks.ink); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(right ? x + px / 2 : x - px / 2, y); ctx.lineTo(right ? x0 : x0 + w, y0 + hh / 2); ctx.stroke();
    ctx.fillStyle = css(inks.ground, 0.96); ctx.strokeStyle = css(inks.red); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x0, y0, w, hh, 7); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    note.forEach((n, i) => { ctx.font = `${i ? 500 : 650} 13px ${SANS}`; ctx.fillStyle = css(i === 1 ? inks.red : inks.ink); ctx.fillText(n, x0 + 11, y0 + 17 + i * 19); });
    ctx.restore();
    return [x0 - 3, y0 - 3, w + 6, hh + 6];
  }

  /* The ladder: the same place ten times closer each time -------------------------- */
  function rungsAgain() {
    if (!down || !model) return;
    if (buttons.length !== list.length) {
      buttons = list.map((w, i) => {
        const c = h('canvas', { width: RUNG * 2, height: RUNG * 2, 'aria-hidden': 'true' });
        const b = h('button', { type: 'button', class: 'bk-rung', onclick: () => go(list[i]), onkeydown: (e) => {
          const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          if (!by || !buttons[i + by]) return;
          e.preventDefault(); buttons[i + by].focus(); go(list[i + by]);
        } }, c, h('span', { class: 'bk-rung__w' }));
        b.canvas = c;
        return b;
      });
      put(ladder, buttons, marker);
      ladder.style.setProperty('--rungs', list.length);
    }
    inks ??= inksFor(el, given.kind);
    buttons.forEach((b, i) => {
      const w = list[i], ctx = b.canvas.getContext('2d'), f = down.at(w);
      b.lastChild.textContent = !i ? 'All' : i === list.length - 1 ? `${widthWords(w)} wide` : widthWords(w);
      b.setAttribute('aria-label', i ? `Show a part ${widthWords(w)} numbers wide` : 'Show every input');
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, RUNG, RUNG);
      paint(ctx, model, { win: f, w: RUNG, h: RUNG, inks, top: tops(w), wrong: given.target || given.caught ? 1 : 0, quiet: calm(w), fine: false });
      const next = list[i + 1];
      if (next) {
        const g = down.at(next), s = Math.max(3, (next / w) * RUNG);
        const x = Math.min(RUNG - s, ((g.x - f.x) / f.w) * RUNG), y = model.rows ? 0 : Math.max(0, RUNG - ((g.y - f.y) / f.h) * RUNG - s);
        ctx.strokeStyle = css(inks.ink); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, model.rows ? RUNG - 1 : s - 1);
      }
    });
  }

  /* Moving -------------------------------------------------------------------------- */
  function stop() { moving?.cancel(); moving = null; }
  const run = (step, ms, ease = EASE.move) => new Promise((done) => { stop(); moving = tween((k) => { step(k); draw(); }, { ms, ease, done: () => { moving = null; done(true); } }); });
  /** To one rung of the ladder, from wherever the window stands. */
  async function go(w) {
    if (!down) return;
    found = false;
    const from = win, back = Math.log(from.w), to = Math.log(w), wasTop = top, wasQuiet = quiet;
    if (given.target) wrong = 1;
    const same = away;
    const end = down.at(w);
    await run((k) => {
      const at = Math.exp(back + (to - back) * k);
      if (same) look(at); else { win = between(from, end, k); top = Math.exp(Math.log(wasTop) + (Math.log(tops(w)) - Math.log(wasTop)) * k); quiet = wasQuiet + (calm(w) - wasQuiet) * k; }
    }, same ? Math.min(2600, downMs(from.w, w, 420)) : 900);
    away = true; look(w);
    found = Boolean(given.target) && w <= down.cells;
    draw();
  }
  async function home() {
    const from = win, to = given.home, wasTop = top, wasQuiet = quiet, wasTops = topIn(model, to);
    found = false; frames = 0;
    const calmed = calm(to.w);
    if (from.w === to.w && from.x === to.x && from.y === to.y) { if (Math.abs(quiet - calmed) > 0.01) await run((k) => { quiet = wasQuiet + (calmed - wasQuiet) * k; }, 420); draw(); return; }
    await run((k) => { win = between(from, to, k); top = Math.exp(Math.log(wasTop) + (Math.log(wasTops) - Math.log(wasTop)) * k); quiet = wasQuiet + (calmed - wasQuiet) * k; }, Math.min(1900, 500 + 260 * Math.abs(Math.log10(from.w / to.w))));
    away = false; draw();
  }
  /** The worked examples run, one after another; `ok[n]` says how each came out. */
  async function test(ok, tell) {
    const order = model.spots.map((s) => s.n), all = Object.keys(ok).map(Number), gap = Math.min(110, 1100 / all.length);
    let done = 0;
    await run((k) => {
      const t = k * (all.length * gap + 420);
      all.forEach((n, i) => {
        if (t < i * gap) return;
        if (i >= done) { done = i + 1; results.set(n, ok[n]); tell?.(n, ok[n]); }
        if (order.includes(n)) pulses.set(n, Math.max(0, 1 - (t - i * gap) / 420));
      });
    }, all.length * gap + 420, EASE.linear);
    pulses.clear();
    draw();
  }
  const wait = (ms) => run(() => {}, ms, EASE.linear);
  /** Out to every input, then down to the ones that are wrong. `say` hears each stage begin. */
  async function flight(say) {
    const from = win, whole = down.at(ALL), wasTop = top, wasQuiet = quiet, topAll = tops(ALL), showing = given.showing;
    found = false; frames = 0; wrong = 0;
    if (model.cols) { say?.('down'); await run((k) => { wrong = k; quiet = calm(1); }, 900); arrive(); say?.('found'); return; }
    say?.('out');
    if (from.w < ALL) await run((k) => { win = between(from, whole, k); top = Math.exp(Math.log(wasTop) + (Math.log(topAll) - Math.log(wasTop)) * k); quiet = wasQuiet + (calm(ALL) - wasQuiet) * k; }, 2300);
    look(ALL);
    say?.('all');
    await run((k) => { wrong = showing ? k : 0; }, showing ? 700 : 300);
    // The next window, a small box in a corner of everything.
    await run((k) => { frames = Math.min(1, k * 3); }, showing ? 1300 : 1100, EASE.linear);
    wrong = 1;
    say?.('down');
    await run((k) => { frames = 1; look(Math.exp(Math.log(ALL) + (Math.log(down.cells) - Math.log(ALL)) * k)); }, downMs(ALL, down.cells), (t) => { const e = 0.13; return t < e ? (t * t) / (2 * e * (1 - e)) : t > 1 - e ? 1 - ((1 - t) ** 2) / (2 * e * (1 - e)) : (t - e / 2) / (1 - e); });
    arrive();
    say?.('found');
  }
  /** The end of the flight at once. */
  function arrive() { stop(); pulses.clear(); if (!down) { size(); if (!down) return; } wrong = 1; frames = 0; look(down.cells); found = true; draw(); }
  /** The wrong inputs marked where the picture stands. */
  const redden = () => run((k) => { wrong = k; }, 420);

  /* Random inputs, as they land -------------------------------------------------------- */
  function clearDust() { const c = dust.getContext('2d'); c.clearRect(0, 0, side, side); }
  function land(points) {
    const c = dust.getContext('2d');
    c.fillStyle = css(inks.ink, 0.62);
    for (let i = 0; i < points.length; i += 2) { const x = ((model.cols ? points[i] + Math.random() : points[i]) / (model.cols || ALL)) * side, y = side - ((model.rows ? points[i + 1] + Math.random() : points[i + 1]) / (model.rows || ALL)) * side; c.fillRect(x, y, 1.1, 1.1); }
  }

  /* Pointing --------------------------------------------------------------------------- */
  const pointAt = (e) => {
    const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left - PAD.left) / side, v = 1 - (e.clientY - r.top - PAD.top) / side;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
    return { x: Math.min((model.cols || ALL) - 1, Math.floor(win.x + u * win.w)), y: Math.min(model.rows ? model.rows - 1 : ALL - 1, Math.floor(win.y + v * win.h)) };
  };
  // A press keeps the reading of one place until the next press; the arrow keys move it.
  let kept = null;
  const keep = (p) => { kept = p; stage.toggleAttribute('data-kept', Boolean(p)); onPoint?.(p); };
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', 'Every input of the function. Arrow keys read the answer at a place; Escape stops.');
  stage.addEventListener('pointermove', (e) => { if (model && !moving && !kept) onPoint?.(pointAt(e)); });
  stage.addEventListener('pointerleave', () => { if (!kept) onPoint?.(null); });
  stage.addEventListener('click', (e) => { if (!model || moving) return; const p = pointAt(e); keep(kept && p && kept.x === p.x && kept.y === p.y ? null : p); });
  stage.addEventListener('blur', () => keep(null));
  stage.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === 'Escape' && kept) { e.preventDefault(); e.stopPropagation(); keep(null); return; }
    if (!by || !model || moving || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    const pace = (n, size) => (size ? 1 : Math.max(1, Math.round(n / (e.shiftKey ? 5 : 40)))), inside = (v, from, n, last) => Math.max(Math.ceil(from), Math.min(Math.min(last, Math.ceil(from + n) - 1), v));
    const p = kept ?? { x: Math.floor(win.x + win.w / 2), y: Math.floor(win.y + win.h / 2) };
    keep({ x: inside(p.x + by[0] * pace(win.w, model.cols), win.x, win.w, (model.cols || ALL) - 1), y: inside(p.y + by[1] * pace(win.h, model.rows), win.y, win.h, (model.rows || ALL) - 1) });
  });

  const theme = () => { inks = null; rungsAgain(); draw(); };
  document.addEventListener('plectis:theme', theme);
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  scheme.addEventListener?.('change', theme);
  document.fonts?.ready.then(() => draw());
  const watch = new ResizeObserver(() => size());
  watch.observe(stage);

  return {
    el, canvas, set: (next) => { kept = null; stage.removeAttribute('data-kept'); set(next); size(); }, test, flight, arrive, home, go, redden, stop, clearDust, land, size,
    mark(ok) { for (const [n, v] of Object.entries(ok)) results.set(Number(n), v); draw(); },
    get window() { return win; }, get cells() { return down?.cells ?? 0; }, get side() { return side; }, get found() { return found; }, get moving() { return Boolean(moving); },
    /** For the acceptance run: the drawn width in pixels of the wrong input that is marked. */
    get wrongPx() { return found ? side / win.w : 0; },
    still: () => reduced(),
    destroy() { alive = false; stop(); watch.disconnect(); document.removeEventListener('plectis:theme', theme); scheme.removeEventListener?.('change', theme); },
  };
}
export { mix };
