// A component's Python, drawn from its own text: one row of pixels for one
// line of code, the listed functions named where they stand, and every proved
// contract tied to the exact line that calls it, with the picture of its rule
// and the rule itself. Choosing a function opens its code between the two, at
// the size one reads. The drawing of the file is programpaint.js, the pictures
// are thumbs.js, and what stands where is program.js.

import { h, put, svg } from '../dom.js';
import { count, sourceHref } from '../evidence.js';
import { listbox } from '../controls.js';
import { term } from '../glossary.js';
import { EASE, MS, reduced, tween, whenSeen } from '../motion.js';
import { asksFor, asksWords, nameParts, partWords, predicateTest, programModel } from '../program.js';
import { COLS, WEIGHT, paintStrip, spread, tieData } from '../programpaint.js';
import { contractHref, kindOne } from '../rattle.js';
import { ruleText, thumbFor, whenReady } from '../thumbs.js';
import { codeName } from './contractparts.js';

const TERM_OF_KIND = { decisions: 'decision', predicates: 'predicate', outcomes: 'outcome', values: 'value' };
const TOKEN = ['', '', 'tok-c', 'tok-s', 'tok-k', 'tok-d', 'tok-n'];
const n0 = (n) => Number(n).toLocaleString('en-GB');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const FILE_GAP = 26;

/** The mark of a computation proved in Dafny, as on the map. */
export const dafnyMark = (cls = '') => svg('svg', { class: `prog-dafny ${cls}`.trim(), viewBox: '0 0 40 40', 'aria-hidden': 'true', focusable: 'false' },
  svg('circle', { cx: 20, cy: 20, r: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 5 }), svg('circle', { cx: 20, cy: 20, r: 7, fill: 'currentColor' }));

export function programFigure(rattle, { componentId, source, here, texts = {}, proofs = [], memory = {}, still = false }) {
  const program = programModel(rattle, { componentId, texts, proofs });
  const { files, functions, items } = program;
  const kept = (memory.program ??= { chosen: null, ask: 'calls' });
  const own = files[0];
  let chosen = null, lit = null, litItem = null, open = 0, seen = still || reduced() ? 1 : 0;

  // ---- The parts --------------------------------------------------------------
  const strip = h('canvas', { class: 'prog__strip', 'aria-hidden': 'true' });
  const under = svg('svg', { class: 'prog__svg', 'aria-hidden': 'true', focusable: 'false' });
  const over = svg('svg', { class: 'prog__svg prog__svg--over', 'aria-hidden': 'true', focusable: 'false' });
  const tip = h('div', { class: 'prog__tip', hidden: true });
  const pane = h('section', { class: 'prog__code', id: 'prog-code', 'aria-label': 'The code of the chosen function', hidden: true });

  const wrappable = (name) => name.split(/(?<=_)(?=[^_])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
  const says = (f) => [`line ${n0(f.line)}`, f.items ? `calls ${count(f.items.length, 'proved item').replace('proved item', f.items.length === 1 ? 'proved function' : 'proved function')}` : 'calls nothing proved', ...(f.listed ? partWords(f) : [])].join(', ');
  const names = h('ol', { class: 'prog__names', 'aria-label': `Functions of ${own.name}, from the top of the file` }, functions.map((f) => {
    const { own: name, inside } = nameParts(f.name);
    f.button = h('button', { type: 'button', class: `prog__fn${f.items ? ' has-items' : ''}`, id: f.key, tabindex: '-1', 'aria-pressed': 'false', 'aria-label': `${name}${inside ? `, inside ${inside}` : ''}: ${says(f)}` }, wrappable(name));
    f.button.addEventListener('click', () => choose(chosen === f && !wide ? null : f));
    f.button.addEventListener('focus', () => { setStop(f); light(f); });
    f.button.addEventListener('blur', () => light(null));
    f.button.addEventListener('pointerenter', () => light(f));
    f.button.addEventListener('pointerleave', () => light(null));
    return f.el = h('li', {}, f.button);
  }));

  const kindEl = (it) => h('span', { class: 'prog__kind' }, it.kind === 'dafny' ? term('dafny', 'Dafny computation') : term(TERM_OF_KIND[it.kind], kindOne(it.kind)));
  const rows = h('ol', { class: 'prog__items', 'aria-label': 'What is proved, each at the line that calls it' }, items.map((it) => {
    const dafny = it.kind === 'dafny';
    const href = dafny ? it.proof.href : contractHref(it.name, `${here}#${it.key}`);
    it.dot = h('span', { class: 'prog__pic' }, dafny ? dafnyMark() : thumbFor(it.name, { size: 128, label: false }));
    // A compiled predicate is a Python test: that test first, then its rule.
    const test = it.kind === 'predicates' && it.file?.text ? predicateTest(it.file.text, it.line, it.file.facts) : null;
    it.testEl = test ? h('code', { class: 'prog__test' }, test) : null;
    it.ruleEl = h('code', { class: 'prog__rule' }, dafny ? ruleLines(it.proof.rules || []) : '\u00a0');
    it.fnEl = h('button', { type: 'button', class: 'prog__at', 'aria-label': `Line ${n0(it.line)}: open the code of ${it.fn?.name}`, title: `Open the code of ${it.fn?.name}` }, `line ${n0(it.line)}`);
    it.fnEl.addEventListener('click', () => choose(it.fn));
    it.el = h('li', { class: `prog__item kind--${dafny ? 'dafny' : it.kind}` }, it.dot,
      h('div', { class: 'prog__words' },
        // The question it answers leads; its name, kind and line stand under it.
        h('p', { class: `prog__title${it.question ? ' is-question' : ''}` }, h('a', { href, 'data-route': '', id: it.key, title: it.name }, it.question || it.title), it.question ? null : [kindEl(it), it.fnEl]),
        it.question ? h('p', { class: 'prog__sub' }, h('span', { class: 'prog__name' }, it.title), kindEl(it), it.fnEl) : h('p', { class: 'prog__claim' }, it.claim), it.testEl, it.ruleEl));
    it.el.addEventListener('pointerenter', () => lightItem(it));
    it.el.addEventListener('pointerleave', () => lightItem(null));
    it.el.addEventListener('focusin', () => lightItem(it));
    it.el.addEventListener('focusout', () => lightItem(null));
    return it.el;
  }));
  // The rule exactly as the prover checked it, every clause of it.
  function ruleLines(clauses) { return clauses.map((c) => h('span', { class: 'prog__clause' }, h('b', {}, 'ensures'), ` ${c}`)); }
  function fillRules() {
    let left = 0;
    for (const it of items) {
      if (it.kind === 'dafny' || it.ruled) continue;
      const r = ruleText(it.name);
      if (!r) { left += 1; continue; }
      it.ruled = true;
      put(it.ruleEl, ruleLines(r.ensures.map((e) => `{ ${e.trim()} }`)));
    }
    return left === 0;
  }
  let stopRules = null;
  if (!fillRules()) stopRules = whenReady(() => { if (fillRules()) { stopRules?.(); stopRules = null; if (geo) layout(); } });

  // ---- What stands where -------------------------------------------------------
  const stage = h('div', { class: 'prog__stage' }, under, strip, over, names, pane, rows, tip);
  // D is the height of the drawing, H of everything beside it; `slide` moves the rows from where they stood to where they go.
  let W = 0, D = 0, H = 0, wide = false, phone = false, geo = null, scale = 1, nameW = 200, slide = 1;
  const top = 6;
  const yOf = (file, line) => file.y + (line - 1) * scale;
  const colour = (f) => files.find((x) => x.path === f.file);
  const askKeys = () => new Set(asks.find((a) => a.id === kept.ask)?.keys ?? []);
  const asks = asksFor(functions);

  function layout() {
    W = stage.clientWidth;
    if (!W) return;
    wide = W >= 1750; phone = W < 700;
    figure.dataset.size = wide ? 'wide' : phone ? 'phone' : 'mid';
    // Every asked-for name in one piece: the column is as wide as the longest, up to a limit where it wraps at an underscore.
    const asked = askKeys(), long = Math.max(0, ...functions.filter((f) => asked.has(f.key)).map((f) => nameParts(f.name).own.length));
    nameW = Math.round(clamp(long * (wide ? 7.85 : 7.25) + 18, 130, wide ? 330 : W < 1000 ? 190 : 270));
    if (phone) { stage.style.height = ''; H = D = Math.max(360, rows.offsetHeight); } else {
      // The rows take the height their words need, and the file is drawn as tall as they are.
      const need = measure(false).reduce((a, v) => a + v, 0);
      D = Math.round(Math.max(wide ? 640 : 480, need, Math.min(window.innerHeight - (wide ? 300 : 268), items.length * 124)));
    }
    const spare = D - top * 2 - FILE_GAP * (files.length - 1);
    scale = Math.min(9, spare / program.lines);
    let y = top;
    for (const f of files) { f.y = y; y += f.lines * scale + FILE_GAP; }
    // Two calls on neighbouring lines keep two marks.
    const mark = clamp(scale, phone ? 3 : 4, 9);
    const at = spread(items.map((it) => yOf(it.file, it.line) + scale / 2), mark + 1, 0, D);
    items.forEach((it, i) => { it.my = at[i]; });
    geo = { mark, rest: columns(0), open: columns(1) };
    place();
    figure.style.setProperty('--ix', `${geo.rest.ix}px`);
    seatRows(true);
    paint();
    label();
    pane.style.top = ''; if (chosen) seatPane();
    frame();
  }
  // What each row needs with the code closed or open: beside open code the rows of other functions keep their name only.
  const nearShort = (it, isOpen) => isOpen && !wide && it.fn !== chosen;
  function measure(isOpen) {
    const c = columns(isOpen ? 1 : 0), was = [rows.style.width, figure.classList.contains('is-tight')];
    rows.style.width = `${c.iw}px`;
    figure.classList.toggle('is-tight', isOpen && !wide);
    for (const it of items) it.el.classList.toggle('is-short', nearShort(it, isOpen));
    const out = items.map((it) => it.el.offsetHeight + (wide ? 20 : 14));
    rows.style.width = was[0]; figure.classList.toggle('is-tight', was[1]);
    return out;
  }
  function seatRows(now) {
    if (phone) { for (const it of items) { it.el.style.transform = ''; it.cy = it.el.offsetTop + it.dot.offsetTop + it.dot.offsetHeight / 2; } H = D; stage.style.height = ''; return; }
    const isOpen = Boolean(chosen), tall = measure(isOpen);
    H = Math.max(D, tall.reduce((a, v) => a + v, 0));
    spread(items.map((it) => yOf(it.file, it.line)), tall, 0, H).forEach((c, i) => {
      const it = items[i];
      it.from = now ? c - tall[i] / 2 : rowY(it); it.to = c - tall[i] / 2; it.half = it.dot.offsetTop + it.dot.offsetHeight / 2;
    });
    slide = now ? 1 : 0;
    stage.style.height = `${Math.round(H)}px`;
  }
  const rowY = (it) => mix(it.from ?? 0, it.to ?? 0, slide);
  // The columns with the code closed (0) and open (1).
  function columns(t) {
    if (phone) return { nw: 0, sx: 0, sw: 62, cx: 0, cw: 0, ix: 92, iw: W - 92 };
    if (wide) { const nw = nameW, sx = nw + 16, sw = Math.round(W * 0.17), cx = sx + sw + 58, cw = Math.round(W * 0.285), ix = cx + cw + 88; return { nw, sx, sw, cx, cw, ix, iw: W - ix }; }
    const nw = nameW, sx = nw + 14;
    if (!t) { const sw = Math.round(clamp(W - sx - 72 - W * 0.54, 130, W * 0.24)), ix = sx + sw + 72; return { nw, sx, sw, cx: sx + sw, cw: 0, ix, iw: W - ix }; }
    const sw = Math.round(W * 0.05), cx = sx + sw + 34, cw = Math.round((W - cx - 48) * 0.57), ix = cx + cw + 48;
    return { nw, sx, sw, cx, cw, ix, iw: W - ix };
  }
  const cols = () => { const a = geo.rest, b = geo.open, t = open; return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], t)])); };
  // Text takes the width it will have at once, and slides there.
  function place() {
    const to = chosen ? geo.open : geo.rest;
    names.style.width = `${to.nw}px`;
    if (!phone) { rows.style.left = `${to.ix}px`; rows.style.width = `${to.iw}px`; pane.style.left = `${geo.open.cx}px`; pane.style.width = `${geo.open.cw}px`; }
    figure.classList.toggle('is-open', Boolean(chosen) && !phone);
    figure.classList.toggle('is-tight', Boolean(chosen) && !wide && !phone);
  }

  // The file itself. Small lines are averaged from the one-pixel drawing; large ones are drawn as bars.
  function paint() {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1), css = getComputedStyle(stage);
    const ink = css.getPropertyValue('--ink').trim(), dark = css.getPropertyValue('--prog-dark').trim() === '1';
    const w = geo.rest.sw;
    strip.width = Math.round(w * dpr); strip.height = Math.round(D * dpr);
    strip.style.height = `${D}px`; strip.style.width = `${w}px`;
    const g = strip.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingQuality = 'high';
    for (const f of files) {
      if (!f.facts) continue;
      const fh = f.lines * scale;
      if (scale < 1.15) g.drawImage(paintStrip(f.facts.runs, { ink, dark }), 0, f.y, w, fh);
      else { g.fillStyle = ink; f.facts.runs.forEach((r, l) => { for (const [a, k, c] of r) if (a < COLS) { g.globalAlpha = WEIGHT[c] * (dark ? 0.78 : 0.72); g.fillRect(a * w / COLS, f.y + (l + 0.2) * scale, Math.min(k, COLS - a) * w / COLS, scale * 0.6); } }); g.globalAlpha = 1; }
    }
  }

  // Names stand at their function where there is room: those asked for first, then the longest.
  let shown = new Set();
  function label() {
    if (phone) return;
    const keys = askKeys(), want = functions.filter((f) => keys.has(f.key)), taken = [];
    const mid = (f) => { const file = colour(f); return yOf(file, f.line) + Math.min(9, (f.end - f.line + 1) * scale / 2); };
    shown = new Set();
    names.style.width = `${geo.rest.nw}px`;
    for (const f of functions) f.lh = f.button.offsetHeight - 7;
    const sum = (list) => list.reduce((n, f) => n + f.lh, 0);
    let first = want;
    if (sum(want) > D) { const by = want.slice().sort((a, b) => (b.end - b.line) - (a.end - a.line)); while (by.length && sum(by) > D) by.pop(); first = by.sort((a, b) => mid(a) - mid(b)); }
    spread(first.map(mid), first.map((f) => f.lh), 0, D).forEach((y, i) => { first[i].ly = y; taken.push(first[i]); shown.add(first[i]); });
    for (const f of functions.filter((x) => !shown.has(x)).sort((a, b) => (b.end - b.line) - (a.end - a.line))) {
      const y = f.ly = mid(f);
      if ((f.end - f.line + 1) * scale > 5 && taken.every((o) => Math.abs(o.ly - y) >= (o.lh + f.lh) / 2 + 1) && y > f.lh / 2 && y < D - f.lh / 2) { taken.push(f); shown.add(f); }
    }
    for (const f of functions) {
      f.el.style.top = `${f.ly}px`;
      f.button.classList.toggle('is-shown', shown.has(f));
      f.button.classList.toggle('is-asked', keys.has(f.key));
    }
  }

  // ---- One frame -----------------------------------------------------------------
  function frame() {
    if (!geo) return;
    const c = cols(), edge = c.sx + c.sw, now = lit || null, keys = kept.ask === 'calls' ? null : askKeys();
    strip.style.transform = `translateX(${c.sx}px) scaleX(${c.sw / geo.rest.sw})`;
    strip.style.clipPath = seen < 1 ? `inset(0 0 ${(1 - seen) * 100}% 0)` : '';
    if (!phone) for (const it of items) { const y = rowY(it); it.cy = y + it.half; it.el.style.transform = `translate(${(c.ix - (chosen ? geo.open : geo.rest).ix).toFixed(1)}px,${y.toFixed(1)}px)`; }
    const back = [], front = [];
    for (const el of [under, over]) { el.setAttribute('width', W); el.setAttribute('height', H); el.setAttribute('viewBox', `0 0 ${W} ${H}`); }
    for (const f of files) back.push(svg('rect', { class: 'prog__file', x: c.sx, y: f.y - 2, width: c.sw, height: f.lines * scale + 4 }));
    if (!phone) for (const [i, f] of files.entries()) if (i || files.length > 1) front.push(svg('text', { class: 'prog__filename', x: c.sx + 2, y: f.y - 8, opacity: i ? 1 : 0 }, f.name));
    for (const f of functions) {
      const file = colour(f), y = yOf(file, f.line), hh = Math.max(1, (f.end - f.line + 1) * scale), on = f === now || f === chosen;
      const asked = keys?.has(f.key);
      if (f.items || on || asked) back.push(svg('rect', { class: `prog__span${on ? ' is-on' : ''}${asked ? ' is-asked' : ''}`, x: c.sx, y, width: c.sw, height: hh }));
      if (!phone && (shown.has(f) || on)) {
        front.push(svg('path', { class: `prog__brace${f.items || asked ? ' has-items' : ''}${on ? ' is-on' : ''}`, d: `M${c.sx - 6} ${y + 0.5}V${y + Math.max(2, hh - 0.5)}` }));
        if (Math.abs(f.ly - clamp(f.ly, y, y + hh)) > 1) front.push(svg('path', { class: 'prog__brace', d: `M${c.sx - 11} ${f.ly}L${c.sx - 6} ${clamp(f.ly, y, y + hh)}` }));
      }
    }
    if (chosen && !phone && open > 0) {
      const file = colour(chosen), y1 = yOf(file, chosen.line), y2 = y1 + Math.max(2, (chosen.end - chosen.line + 1) * scale), m = (edge + c.cx) / 2, p1 = pane.offsetTop, p2 = p1 + pane.offsetHeight;
      back.push(svg('path', { class: 'prog__lens', opacity: open, d: `M${edge} ${y1}C${m} ${y1} ${m} ${p1} ${c.cx} ${p1}V${p2}C${m} ${p2} ${m} ${y2} ${edge} ${y2}Z` }));
    }
    const reached = seen * H;
    for (const it of items) {
      const mineOpen = chosen && it.fn === chosen && !phone, on = it === litItem || it.fn === now, dim = chosen && !mineOpen && !phone && !wide;
      if (it.my > reached) continue;
      const cls = `kind--${it.kind}${on || mineOpen ? ' is-on' : ''}${dim ? ' is-dim' : ''}`;
      const reach = phone ? 5 : 5;
      if (it.kind === 'dafny') front.push(svg('circle', { class: `prog__ring ${cls}`, cx: edge, cy: it.my, r: 5.5 }), svg('circle', { class: `prog__mark ${cls}`, cx: edge, cy: it.my, r: 2.2 }));
      else front.push(svg('rect', { class: `prog__mark ${cls}`, x: c.sx, y: it.my - geo.mark / 2 - (on ? 1 : 0), width: c.sw + reach, height: geo.mark + (on ? 2 : 0) }));
      const end = c.ix - (phone ? 5 : 8), drawn = clamp((reached - it.my) / (H * 0.12) + (seen >= 1 ? 1 : 0), 0, 1);
      const fade = dim ? 1 - open : 1;
      // In a wide window the code is always open, and the other ties run on behind it.
      const behind = wide && chosen && !mineOpen;
      if (fade > 0.02 && !(mineOpen && open > 0.6)) (behind ? back : front).push(svg('path', { class: `prog__tie ${cls}${behind ? ' is-behind' : ''}`, 'data-item': it.key, d: tieData(edge + reach + 1, it.my, end, it.cy), opacity: mineOpen ? 1 - open / 0.6 : fade, pathLength: 1, 'stroke-dasharray': drawn < 1 ? `${drawn} 1` : null }));
      if (mineOpen && open > 0.6) {
        const y = lineInPane(it);
        front.push(svg('path', { class: `prog__tie ${cls}`, 'data-item': it.key, d: tieData(c.cx + c.cw + 1, y.at, end, it.cy), opacity: (open - 0.6) / 0.4 * (y.hidden ? 0.45 : 1), 'stroke-dasharray': y.hidden ? '3 4' : null }));
      }
    }
    for (const it of items) { it.el.classList.toggle('is-lit', it === litItem || (it.fn === now && Boolean(now)) || (Boolean(chosen) && it.fn === chosen)); it.el.classList.toggle('is-dim', Boolean(chosen) && !wide && !phone && it.fn !== chosen && it !== litItem); }
    put(under, back);
    const token = over.querySelector('.prog__token');
    put(over, front, token);
  }

  // ---- Hover, on the names, the file and the contracts -------------------------------
  function showTip(f) {
    tip.hidden = !f;
    if (!f || phone) { tip.hidden = true; return; }
    const { own: name, inside } = nameParts(f.name), c = cols();
    const parts = f.listed ? partWords(f).slice(0, 4) : [];
    put(tip, codeName(name), inside ? h('span', {}, 'inside ', codeName(inside)) : null,
      h('span', {}, `lines ${n0(f.line)} to ${n0(f.end)}`), parts.length ? h('span', {}, parts.join(', ')) : null);
    tip.style.left = `${c.sx + 10}px`;
    const y = yOf(colour(f), f.line);
    tip.style.top = `${y > 60 ? y - 6 : y + Math.max(14, (f.end - f.line) * scale) + 8}px`;
    tip.classList.toggle('is-under', y <= 60);
  }
  function light(f) { if (lit === f) return; lit = f; showTip(f); frame(); }
  function lightItem(it) { if (litItem === it) return; litItem = it; frame(); }
  const under_ = (e) => {
    const box = stage.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top, c = cols();
    if (!geo || x < c.sx - 4 || x > c.sx + c.sw + 6) return null;
    let best = null, d = 7;
    for (const f of functions) {
      const y1 = yOf(colour(f), f.line), y2 = y1 + Math.max(1, (f.end - f.line + 1) * scale);
      const far = y < y1 ? y1 - y : y > y2 ? y - y2 : 0;
      if (far < d || (far === 0 && d === 0 && f.end - f.line < best.end - best.line)) { d = far; best = f; }
    }
    return best;
  };
  strip.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') light(under_(e)); });
  strip.addEventListener('pointerleave', () => light(null));
  strip.addEventListener('click', (e) => { const f = under_(e); if (f) choose(f === chosen && !wide ? null : f); });

  // ---- One tab stop for the names, arrow keys between them ----------------------------
  let stop = null;
  function setStop(f) { if (stop) stop.button.tabIndex = -1; stop = f; if (f) f.button.tabIndex = 0; }
  names.addEventListener('keydown', (e) => {
    const all = functions, at = all.findIndex((f) => f.button === e.target);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === 'ArrowRight' && all[at]?.items) { e.preventDefault(); all[at].items[0].el.querySelector('a').focus(); return; }
    if (to === undefined || at < 0) return;
    e.preventDefault();
    all[clamp(to, 0, all.length - 1)].button.focus({ preventScroll: true });
  });
  figure_keys();
  function figure_keys() {
    stage.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !chosen || wide) return;
      e.stopPropagation();
      const f = chosen; choose(null); f.button.focus({ preventScroll: true });
    });
  }

  // ---- The code of one function --------------------------------------------------------
  function codeOf(f) {
    const file = colour(f);
    const where = `${n0(f.line)} to ${n0(f.end)}`, href = sourceHref(source, f.file, [f.line]);
    const { own: name, inside } = nameParts(f.name);
    const parts = f.listed ? partWords(f) : [];
    const head = h('header', { class: 'prog__codehead' },
      h('h3', {}, codeName(name)),
      wide ? null : h('button', { type: 'button', class: 'prog__close', 'aria-label': 'Close the code', onclick: () => { choose(null); f.button.focus({ preventScroll: true }); } }, svg('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }, svg('path', { d: 'M2 2l8 8M10 2l-8 8', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' }))),
      h('p', {}, inside ? ['Inside ', codeName(inside), '. '] : null, f.entry ? 'The run starts here. ' : null, href ? h('a', { href, target: '_blank', rel: 'noopener' }, `Lines ${where} of `, h('span', { class: 'nowrap' }, `${file.name}\u00a0↗`)) : `Lines ${where} of ${file.name}`, '. ',
        parts.length ? `Its text has ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.` : null));
    if (!file.facts) return [head, h('p', { class: 'state' }, 'The text of this file is not in this snapshot.')];
    const first = file.facts.runs[f.line - 1][0]?.[0] ?? 0, lines = [];
    const calls = new Map((f.items || []).map((it) => [it.line, it]));
    for (let l = f.line; l <= f.end; l += 1) {
      const text = file.text[l - 1], call = calls.get(l);
      let at = Math.min(first, text.length - text.trimStart().length);
      const body = [];
      for (const [a, k, c] of file.facts.runs[l - 1]) { if (a > at) body.push(text.slice(at, a)); body.push(TOKEN[c] ? h('span', { class: TOKEN[c] }, text.slice(a, a + k)) : text.slice(a, a + k)); at = a + k; }
      const el = h('span', { class: `dafny__line${call ? ` is-call kind--${call.kind}` : ''}` }, h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(l)), h('span', { class: 'dafny__text' }, body.length ? body : ' '));
      if (call) for (const it of f.items) if (it.line === l) it.line_ = el;
      lines.push(el);
    }
    const box = h('pre', { class: 'dafny rt-code prog__box', tabindex: '0', 'aria-label': `Python code of ${name}` }, h('code', {}, lines));
    box.addEventListener('scroll', frame, { passive: true });
    return [head, box];
  }
  function seatPane() {
    if (phone) { pane.style.cssText = ''; showCalls(); return; }
    const file = colour(chosen), mid = yOf(file, (chosen.line + chosen.end) / 2);
    // Beside its function, and within the window: a tall file runs on past it.
    const at = stage.getBoundingClientRect().top, view = 110 - at, room = window.innerHeight - 24 - clamp(at, 110, 330);
    pane.style.maxHeight = `${Math.min(H, Math.max(380, room), wide ? 940 : 680)}px`;
    const tall = pane.offsetHeight, lowest = Math.max(0, Math.min(window.innerHeight - 24 - at, H) - tall);
    pane.style.top = `${Math.round(clamp(mid - tall / 2, clamp(view, 0, lowest), lowest))}px`;
    showCalls();
  }
  // Scrolls the code to the lines that call something proved.
  function showCalls() {
    const box = pane.querySelector('.prog__box'), calls = (chosen.items || []).map((it) => it.line_).filter(Boolean);
    if (box && calls.length) {
      const a = calls[0].offsetTop, b = calls.at(-1).offsetTop + calls.at(-1).offsetHeight, seen_ = box.clientHeight;
      box.scrollTop = b - a < seen_ * 0.8 ? (a + b) / 2 - seen_ / 2 : a - 48;
    }
  }
  function lineInPane(it) {
    const box = pane.querySelector('.prog__box'), el = it.line_;
    if (!box || !el) return { at: pane.offsetTop + pane.offsetHeight / 2, hidden: false };
    const y = el.offsetTop + Math.min(el.offsetHeight, 20) / 2 - box.scrollTop, lo = 8, hi = box.clientHeight - 8;
    return { at: pane.offsetTop + box.offsetTop + clamp(y, lo, hi), hidden: y < lo - 4 || y > hi + 4 };
  }

  let moving = null, call = null;
  function choose(f, { quiet = false } = {}) {
    if (f === chosen) return;
    const was = chosen;
    if (was) was.button.setAttribute('aria-pressed', 'false');
    chosen = f;
    kept.chosen = f?.key ?? null;
    call?.cancel(); over.querySelector('.prog__token')?.remove();
    if (f) {
      f.button.setAttribute('aria-pressed', 'true');
      setStop(f);
      put(pane, codeOf(f));
      pane.hidden = false;
      if (phone) (f.items?.[0]?.el ?? rows.lastElementChild)?.append(pane);
      else if (pane.parentElement !== stage) stage.insertBefore(pane, rows);
    }
    if (!geo) return;
    if (phone) { if (!f) pane.hidden = true; layout(); if (f) requestAnimationFrame(showCalls); return; }
    moving?.cancel();
    place();
    seatRows(false);
    if (f) seatPane();
    const target = f ? 1 : 0, from = open;
    const end = () => { open = target; slide = 1; if (!f) { pane.hidden = true; put(pane); } frame(); if (f && !quiet) playCall(f); };
    if (quiet || reduced()) { pane.style.opacity = ''; end(); return; }
    moving = tween((k) => { open = mix(from, target, k); slide = k; if (from !== target) pane.style.opacity = clamp((open - 0.35) / 0.5, 0, 1); frame(); }, { ms: MS.move, ease: EASE.move, done: () => { pane.style.opacity = ''; end(); } });
  }
  // One call, once: the inputs go across to the contract, its answer comes back.
  function playCall(f) {
    if (!f.items?.length || reduced()) return;
    const paths = f.items.map((it) => over.querySelector(`[data-item="${CSS.escape(it.key)}"]`)).filter(Boolean);
    if (!paths.length) return;
    const token = svg('g', { class: 'prog__token' }, paths.map(() => svg('circle', { r: 4.5 })));
    over.append(token);
    const go = (a, b, done) => tween((k) => paths.forEach((p, i) => { const at = p.getPointAtLength(p.getTotalLength() * mix(a, b, k)); token.children[i].setAttribute('cx', at.x); token.children[i].setAttribute('cy', at.y); }), { ms: MS.move, ease: EASE.move, done });
    call = go(0, 1, () => { token.classList.add('is-answer'); call = tween(() => {}, { ms: 160, done: () => { call = go(1, 0, () => token.remove()); } }); });
  }

  // ---- Assembly ---------------------------------------------------------------------------
  const picker = asks.length > 1 ? listbox({
    value: asks.some((a) => a.id === kept.ask) ? kept.ask : asks[0].id, label: 'Light the functions that', prefix: 'Light functions that', className: 'prog__ask',
    options: asks.map((a) => ({ value: a.id, label: a.words, count: a.keys.length })), onChange: (id) => { kept.ask = id; layout(); },
  }) : null;
  const asked = asksWords(items);
  const proved = items.filter((i) => i.kind !== 'dafny').length;
  const figure = h('figure', { class: 'prog', 'aria-label': `${own.name}, drawn line by line, with the proved functions it calls` },
    h('figcaption', { class: 'prog__heads' },
      h('div', { class: 'prog__head prog__head--py' }, h('p', {}, h('strong', {}, `${n0(program.lines)} lines of Python`), files.length > 1 ? ` in ${files.length} files` : null, h('span', { class: 'prog__sayso' }, 'not itself proved')), picker),
      h('div', { class: 'prog__head prog__head--rt' }, h('p', {}, h('strong', {}, asked ? asked.head : proofs.length ? 'What it calls that is proved' : `${proved === 1 ? 'The proved contract' : `The ${proved} proved contracts`} it calls`), h('span', { class: 'prog__sayso' }, asked ? `${asked.by}. Press ` : 'each tied to the line that calls it. Press ', 'a line number to read the code')))),
    stage);

  let size = null, unseen = null, width = 0, height = 0, theme = null;
  function mount() {
    layout();
    const back = functions.find((f) => f.key === (kept.chosen ?? decodeURIComponent(location.hash.slice(1))));
    // A wide window opens the code of the busiest function whose contracts stand on the first screen.
    const near = (f) => f.items.every((it) => it.to < 620);
    const busiest = [...functions].filter((f) => f.items).sort((a, b) => near(b) - near(a) || b.items.length - a.items.length || (b.end - b.line) - (a.end - a.line))[0];
    setStop(functions.find((f) => f.items) ?? functions[0]);
    if (back || (wide && busiest)) { choose(back ?? busiest, { quiet: true }); }
    if (seen < 1) unseen = whenSeen(stage, () => tween((k) => { seen = k; frame(); }, { ms: MS.step, ease: EASE.move }), { share: 0.05 });
    size = new ResizeObserver(() => {
      if (stage.clientWidth === width && (phone ? rows.offsetHeight === height : true)) return;
      const was = wide;
      width = stage.clientWidth; height = rows.offsetHeight;
      moving?.finish?.();
      layout();
      if (wide && !was && !chosen && busiest) choose(busiest, { quiet: true });
    });
    width = stage.clientWidth; height = rows.offsetHeight;
    size.observe(stage); size.observe(rows);
    theme = new MutationObserver(() => { if (geo) { paint(); frame(); } });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.fonts?.ready.then(() => { if (figure.isConnected) layout(); });
  }
  return { el: figure, mount, program, destroy() { stopRules?.(); unseen?.(); size?.disconnect(); theme?.disconnect(); call?.cancel(); moving?.cancel(); } };
}
