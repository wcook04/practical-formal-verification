// A component's Python beside what is proved in it, on one screen: the file as
// one row of pixels for each line of code, the code of the chosen call with
// the contract's own text over it, and every contract as one row with its
// question. One thread runs from the lit line to the chosen row. Choosing
// another row, line or name moves the thread and swaps the code; no row
// changes its size or its place. The drawing of the file is programpaint.js,
// the pictures are thumbs.js, and what stands where is program.js.

import { h, put, svg } from '../dom.js';
import { sourceHref } from '../evidence.js';
import { listbox } from '../controls.js';
import { term } from '../glossary.js';
import { codesNote } from '../instrument-plan.js';
import { EASE, MS, reduced, tween, whenSeen } from '../motion.js';
import { asksFor, asksWords, nameParts, partWords, programModel, sourceRules } from '../program.js';
import { COLS, WEIGHT, paintStrip, spread, tieData } from '../programpaint.js';
import { contractHref, kindOne } from '../rattle.js';
import { thumbFor } from '../thumbs.js';
import { codeBlock, codeName } from './contractparts.js';

const TERM_OF_KIND = { decisions: 'decision', predicates: 'predicate', outcomes: 'outcome', values: 'value' };
const TOKEN = ['', '', 'tok-c', 'tok-s', 'tok-k', 'tok-d', 'tok-n'];
const n0 = (n) => Number(n).toLocaleString('en-GB');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const FILE_GAP = 26;
const AROUND = 60;          // lines of the file shown before and after the chosen function
const PICTURE = [0, 22, 40, 58, 100];   // the square of a row, at each of its four sizes

/** The mark of a computation proved in Dafny, as on the map. */
export const dafnyMark = (cls = '') => svg('svg', { class: `prog-dafny ${cls}`.trim(), viewBox: '0 0 40 40', 'aria-hidden': 'true', focusable: 'false' },
  svg('circle', { cx: 20, cy: 20, r: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 5 }), svg('circle', { cx: 20, cy: 20, r: 7, fill: 'currentColor' }));

/**
 * `texts` holds the text of each Python file by path, `contracts` the text of
 * each contract by name. `records` maps a contract's name to its full record,
 * which says what the numbers in a compiled predicate stand for.
 */
export function programFigure(rattle, { componentId, source, here, texts = {}, contracts = {}, records = new Map(), proofs = [], memory = {}, still = false }) {
  const program = programModel(rattle, { componentId, texts, proofs });
  const { files, functions, items } = program;
  const kept = (memory.program ??= { item: null, fn: null, ask: 'calls' });
  const own = files[0];
  const fileOf = (f) => files.find((x) => x.path === f.file);
  let chosen = null, shownFn = null, lit = null, litItem = null, seen = still || reduced() ? 1 : 0;

  // ---- The parts --------------------------------------------------------------
  const strip = h('canvas', { class: 'prog__strip', 'aria-hidden': 'true' });
  const under = svg('svg', { class: 'prog__svg', 'aria-hidden': 'true', focusable: 'false' });
  const over = svg('svg', { class: 'prog__svg prog__svg--over', 'aria-hidden': 'true', focusable: 'false' });
  const tip = h('div', { class: 'prog__tip', hidden: true });
  const rulesBox = h('div', { class: 'prog__contract' }), codeBox = h('div', { class: 'prog__python' });
  const pane = h('section', { class: 'prog__code', id: 'prog-code', 'aria-label': 'The chosen contract, and the code that calls it' }, rulesBox, codeBox);

  const wrappable = (name) => name.split(/(?<=_)(?=[^_])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
  const says = (f) => [`line ${n0(f.line)}`, f.items ? `calls ${f.items.length === 1 ? '1 proved function' : `${f.items.length} proved functions`}` : 'calls nothing proved', ...(f.listed ? partWords(f) : [])].join(', ');
  const names = h('ol', { class: 'prog__names', 'aria-label': `Functions of ${own.name}, from the top of the file` }, functions.map((f) => {
    const { own: name, inside } = nameParts(f.name);
    f.button = h('button', { type: 'button', class: `prog__fn${f.items ? ' has-items' : ''}`, id: f.key, tabindex: '-1', 'aria-pressed': 'false', 'aria-label': `${name}${inside ? `, inside ${inside}` : ''}: ${says(f)}` }, wrappable(name));
    f.button.addEventListener('click', () => choose(f.items?.[0] ?? null, f));
    f.button.addEventListener('focus', () => { setStop(f); light(f); });
    f.button.addEventListener('blur', () => light(null));
    f.button.addEventListener('pointerenter', () => light(f));
    f.button.addEventListener('pointerleave', () => light(null));
    return f.el = h('li', {}, f.button);
  }));

  const kindWords = (it) => (it.kind === 'dafny' ? 'Dafny computation' : kindOne(it.kind));
  const clausesOf = (it) => (it.kind === 'dafny' ? (it.proof.rules || []).map((c) => `ensures ${c}`) : it.own?.clauses ?? []);
  const rows = h('ol', { class: 'prog__items', 'aria-label': 'What is proved, in the order of the lines that call it' }, items.map((it) => {
    const dafny = it.kind === 'dafny', text = contracts[it.name]?.text;
    it.own = !dafny && text ? sourceRules(text) : null;
    it.dot = h('span', { class: 'prog__pic' }, dafny ? dafnyMark() : thumbFor(it.name, { size: 128, label: false }));
    it.row = h('button', { type: 'button', class: 'prog__row', id: it.key, tabindex: '-1', 'aria-pressed': 'false', 'aria-label': `${it.question || it.title}. ${kindWords(it)}, line ${n0(it.line)}` }, it.dot,
      h('span', { class: 'prog__words' }, h('span', { class: 'prog__q' }, it.question || it.title),
        h('span', { class: 'prog__sub' }, h('span', { class: 'prog__name' }, it.question ? it.title : ''), h('span', { class: 'prog__kind' }, kindWords(it)), h('span', { class: 'prog__at' }, `line ${n0(it.line)}`))));
    it.row.addEventListener('click', () => choose(it));
    it.el = h('li', { class: `prog__item kind--${it.kind}` }, it.row);
    it.el.addEventListener('pointerenter', () => lightItem(it));
    it.el.addEventListener('pointerleave', () => lightItem(null));
    it.el.addEventListener('focusin', () => lightItem(it));
    it.el.addEventListener('focusout', () => lightItem(null));
    return it.el;
  }));

  // ---- What stands where -------------------------------------------------------
  const stage = h('div', { class: 'prog__stage' }, under, strip, over, names, rows, pane, tip);
  let W = 0, H = 0, wide = false, phone = false, geo = null, scale = 1, nameW = 200;
  const top = 2;
  const yOf = (file, line) => file.y + (line - 1) * scale;
  const askKeys = () => new Set(asks.find((a) => a.id === kept.ask)?.keys ?? []);
  const asks = asksFor(functions);

  function layout() {
    W = stage.clientWidth;
    if (!W) return;
    wide = W >= 1750; phone = W < 860;
    figure.dataset.size = wide ? 'wide' : phone ? 'phone' : 'mid';
    // Every asked-for name in one piece: the column is as wide as the longest, up to a limit where it wraps at an underscore.
    const asked = askKeys(), long = Math.max(0, ...functions.filter((f) => asked.has(f.key)).map((f) => nameParts(f.name).own.length));
    nameW = Math.round(clamp(long * (wide ? 7.85 : 7.25) + 18, 120, wide ? 330 : W < 1240 ? 164 : 200));
    // A small laptop with many contracts: the rows need the width of the names, which then stand over the code and under the pointer only.
    const bare = !wide && W < 1240 && items.length > 12;
    figure.classList.toggle('is-bare', bare);
    if (bare) nameW = -14;
    geo = columns();
    if (phone && pane.parentElement === stage) stage.after(pane); else if (!phone && pane.parentElement !== stage) stage.insertBefore(pane, tip);
    ground();
    if (phone) {
      figure.dataset.rows = '2'; figure.style.setProperty('--pic', '40px');
      for (const it of items) { it.el.style.cssText = ''; }
      stage.style.height = ''; rows.style.cssText = names.style.cssText = pane.style.cssText = '';
      H = Math.max(200, rows.offsetHeight);
      for (const it of items) it.cy = it.el.offsetTop + it.el.offsetHeight / 2;
    } else {
      names.style.width = `${Math.max(0, geo.nw)}px`;
      // The whole figure ends where the window does, on arrival.
      const from = stage.getBoundingClientRect().top + window.scrollY;
      H = Math.round(clamp(window.innerHeight - from - 12, 400, Math.max(560, items.length * 150)));
      seatRows();
      ground();
      rows.style.left = `${geo.ix}px`;
      pane.style.left = `${geo.cx}px`; pane.style.width = `${geo.cw}px`;
      stage.style.height = `${H}px`;
      pane.style.height = `${H}px`;
    }
    rulesBox.style.height = `${rulesHeight()}px`;
    const spare = H - top * 2 - FILE_GAP * (files.length - 1);
    scale = Math.min(9, spare / program.lines);
    let y = top;
    for (const f of files) { f.y = y; y += f.lines * scale + FILE_GAP; }
    // Two calls on neighbouring lines keep two marks.
    geo.mark = clamp(scale, phone ? 3 : 4, 9);
    const at = spread(items.map((it) => yOf(it.file, it.line) + scale / 2), geo.mark + 1, 0, H);
    items.forEach((it, i) => { it.my = at[i]; });
    paint();
    label();
    if (figure.dataset.drawn !== figure.dataset.size && shownFn) { figure.dataset.drawn = figure.dataset.size; put(rulesBox, contractPart(chosen)); put(codeBox, pythonPart(shownFn)); }
    wholeLines();
    showCall();
    settle();
    frame();
  }
  // Where the rows start: the words over them, and the counts at the head of the page, start there too.
  function ground() { for (const el of [figure, figure.closest('.pc')]) el?.style.setProperty('--ix', `${geo.ix}px`); }
  // `share` is how much of the room beside the file the code takes; the rows take the rest.
  function columns(share = 0.5) {
    if (phone) return { nw: 0, sx: 0, sw: 40, cx: 0, cw: W, ix: 64, iw: W - 64 };
    const nw = nameW, sx = nw + 14;
    if (wide) { const sw = Math.round(W * 0.15), cx = sx + sw + 54, cw = Math.round(W * 0.3), ix = cx + cw + 74; return { nw, sx, sw, cx, cw, ix, iw: W - ix }; }
    const sw = W < 1240 ? 64 : 84, cx = sx + sw + 32, cw = Math.round((W - cx - 46) * share), ix = cx + cw + 46;
    return { nw, sx, sw, cx, cw, ix, iw: W - ix };
  }
  // The largest of four sizes at which every row fits. What is left over is shared, so the rows fill the height.
  function seatRows() {
    let need = [];
    for (const [size, share] of wide ? [[4], [3], [2], [1]] : [[3, 0.5], [2, 0.5], [2, 0.45], [1, 0.5], [1, 0.43]]) {
      geo = columns(share);
      rows.style.width = `${geo.iw}px`;
      figure.dataset.rows = String(size);
      figure.style.setProperty('--pic', `${Math.round(clamp(H / items.length - 12, 20, PICTURE[size]))}px`);
      for (const it of items) it.el.style.height = 'auto';
      need = items.map((it) => it.el.offsetHeight);
      if (need.reduce((a, v) => a + v, 0) <= H) break;
    }
    const total = need.reduce((a, v) => a + v, 0);
    H = Math.max(H, Math.ceil(total));
    const more = (H - total) / items.length;
    let y = 0;
    items.forEach((it, i) => { const tall = need[i] + more; it.el.style.transform = `translateY(${y.toFixed(2)}px)`; it.el.style.height = `${tall.toFixed(2)}px`; it.cy = y + tall / 2; y += tall; });
  }
  // The rule as its file has it: every clause, without the function's body, and from the first clause where the panel is narrow.
  const textOf = (it) => { const text = (it.own?.text ?? '').split(/\n\{/)[0]; if (wide) return text; const at = text.search(/^[ \t]*ensures\b/m); return at < 0 ? text : text.slice(at).replace(/^ {4}/gm, ''); };
  // Tall enough for every clause of the longest contract here, up to a share of the panel: the code under it keeps its place.
  const lineOf = () => (wide ? 20 : 19);
  function rulesHeight() {
    const letter = wide ? 7.85 : 7.25, row = lineOf(), across = Math.max(20, Math.floor((geo.cw - 30) / letter));
    const need = items.map((it) => {
      const lines = it.kind === 'dafny' ? clausesOf(it) : textOf(it).split('\n');
      // A number of a compiled predicate has what it stands for written after it.
      const rule = lines.reduce((n, l) => n + Math.max(1, Math.ceil((l.length + (it.kind === 'predicates' ? 14 : 0)) / across)), 0);
      return { rule, note: it.kind === 'predicates' && !phone ? Math.ceil(210 * 6.3 / (geo.cw - 28)) * 18 + 13 : 0 };
    });
    const share = phone ? 0.5 : 0.46, room = phone ? pane.offsetHeight : H, head = phone ? 84 : 38;
    return Math.round(clamp(Math.max(...need.map((n) => n.rule * row + n.note)) + head + 14, 96, room * share));
  }
  // Each box of code is as tall as a whole number of its lines, so that none is cut through at its foot.
  function wholeLines() {
    rulesBox.classList.remove('has-more');
    for (const box of [rulesBox.querySelector('.prog__ens'), box_()]) {
      if (!box) continue;
      box.style.maxHeight = '';
      const row = lineOf(), room = box.clientHeight;
      if (room > row) box.style.maxHeight = `${Math.floor(room / row) * row}px`;
    }
    const ens = rulesBox.querySelector('.prog__ens'), row = lineOf();
    if (!ens || ens.scrollHeight - ens.clientHeight <= 4) return;
    // A rule longer than its box says so in the place of its last line.
    rulesBox.classList.add('has-more');
    ens.style.maxHeight = '';
    ens.style.maxHeight = `${Math.max(1, Math.floor(ens.clientHeight / row)) * row}px`;
  }

  // The file itself. Small lines are averaged from the one-pixel drawing; large ones are drawn as bars.
  function paint() {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1), css = getComputedStyle(stage);
    const ink = css.getPropertyValue('--ink').trim(), dark = css.getPropertyValue('--prog-dark').trim() === '1';
    const w = geo.sw;
    strip.width = Math.round(w * dpr); strip.height = Math.round(H * dpr);
    strip.style.height = `${H}px`; strip.style.width = `${w}px`; strip.style.left = `${geo.sx}px`;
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

  // The functions asked for are named beside their lines; the rest are named under the pointer.
  let shown = new Set();
  function label() {
    if (phone) return;
    const keys = askKeys(), want = nameW < 0 ? [] : functions.filter((f) => keys.has(f.key));
    const mid = (f) => { const file = fileOf(f); return yOf(file, f.line) + Math.min(9, (f.end - f.line + 1) * scale / 2); };
    for (const f of functions) { f.lh = f.button.offsetHeight - 7; f.ly = mid(f); }
    const sum = (list) => list.reduce((n, f) => n + f.lh, 0);
    let first = want;
    if (sum(want) > H) { const by = want.slice().sort((a, b) => (b.end - b.line) - (a.end - a.line)); while (by.length && sum(by) > H) by.pop(); first = by.sort((a, b) => files.indexOf(fileOf(a)) - files.indexOf(fileOf(b)) || a.line - b.line); }
    spread(first.map(mid), first.map((f) => f.lh), 0, H).forEach((y, i) => { first[i].ly = y; });
    shown = new Set(first);
    for (const f of functions) {
      f.el.style.top = `${f.ly}px`;
      f.button.classList.toggle('is-shown', shown.has(f));
      f.button.classList.toggle('is-asked', keys.has(f.key));
    }
  }

  // ---- One frame -----------------------------------------------------------------
  // The three heights the thread passes: its line in the file, that line in the code, its row.
  let thread = null, moving = null;
  const goal = () => { if (!chosen) return null; const l = lineInPane(chosen); return { my: chosen.my, ly: l.at, hidden: l.hidden, cy: chosen.cy }; };
  function settle() { moving?.cancel(); moving = null; thread = goal(); }

  function frame() {
    if (!geo) return;
    const c = geo, edge = c.sx + c.sw, now = lit, keys = kept.ask === 'calls' ? null : askKeys();
    if (!moving) thread = goal();
    strip.style.clipPath = seen < 1 ? `inset(0 0 ${(1 - seen) * 100}% 0)` : '';
    const back = [], front = [];
    for (const el of [under, over]) { el.setAttribute('width', W); el.setAttribute('height', H); el.setAttribute('viewBox', `0 0 ${W} ${H}`); }
    for (const f of files) back.push(svg('rect', { class: 'prog__file', x: c.sx, y: f.y - 2, width: c.sw, height: f.lines * scale + 4 }));
    if (!phone) for (const [i, f] of files.entries()) if (i) front.push(svg('text', { class: 'prog__filename', x: edge, 'text-anchor': 'end', y: f.y - 8 }, f.name));
    for (const f of functions) {
      const y = yOf(fileOf(f), f.line), hh = Math.max(1, (f.end - f.line + 1) * scale), on = f === now || f === shownFn, asked = keys?.has(f.key);
      if (f.items || on || asked) back.push(svg('rect', { class: `prog__span${on ? ' is-on' : ''}${asked ? ' is-asked' : ''}`, x: c.sx, y, width: c.sw, height: hh }));
      if (!phone && (shown.has(f) || on)) {
        front.push(svg('path', { class: `prog__brace${f.items || asked ? ' has-items' : ''}${on ? ' is-on' : ''}`, d: `M${c.sx - 6} ${y + 0.5}V${y + Math.max(2, hh - 0.5)}` }));
        if (shown.has(f) && Math.abs(f.ly - clamp(f.ly, y, y + hh)) > 1) front.push(svg('path', { class: 'prog__brace', d: `M${c.sx - 11} ${f.ly}L${c.sx - 6} ${clamp(f.ly, y, y + hh)}` }));
      }
    }
    // The part of the file that the code panel shows, and where it opens out to.
    const part = phone ? null : linesInView();
    if (part) {
      const y1 = yOf(part.file, part.first), y2 = Math.max(y1 + 3, yOf(part.file, part.last + 1)), m = (edge + c.cx) / 2, p1 = codeBox.offsetTop, p2 = p1 + codeBox.offsetHeight;
      back.push(svg('path', { class: 'prog__lens', d: `M${edge} ${y1}C${m} ${y1} ${m} ${p1} ${c.cx} ${p1}V${p2}C${m} ${p2} ${m} ${y2} ${edge} ${y2}Z` }));
      front.push(svg('rect', { class: 'prog__view', x: c.sx - 0.5, y: y1, width: c.sw + 1, height: y2 - y1 }));
    }
    const reached = seen * H, last = [];
    for (const it of items) {
      if (it.my > reached) continue;
      const mine = it === chosen, on = mine || it === litItem || (it.fn === now && Boolean(now)), cls = `kind--${it.kind}${on ? ' is-on' : ''}`, list = mine ? last : front;
      if (it.kind === 'dafny') list.push(svg('circle', { class: `prog__ring ${cls}`, cx: edge, cy: it.my, r: 5.5 }), svg('circle', { class: `prog__mark ${cls}`, cx: edge, cy: it.my, r: 2.2 }));
      else list.push(svg('rect', { class: `prog__mark ${cls}`, x: c.sx, y: it.my - geo.mark / 2 - (on ? 1 : 0), width: c.sw + 5, height: geo.mark + (on ? 2 : 0) }));
      const drawn = clamp((reached - it.my) / (H * 0.12) + (seen >= 1 ? 1 : 0), 0, 1);
      if (!mine || phone) (mine ? last : back).push(svg('path', { class: `prog__tie ${cls}${mine ? '' : ' is-behind'}`, 'data-item': it.key, d: tieData(edge + 6, it.my, c.ix - (phone ? 3 : 8), it.cy), pathLength: 1, 'stroke-dasharray': drawn < 1 ? `${drawn} 1` : null }));
    }
    if (chosen && thread && !phone && seen >= 1) {
      const cls = `prog__tie is-thread kind--${chosen.kind}${thread.hidden ? ' is-off' : ''}`;
      last.push(svg('path', { class: cls, d: tieData(edge + 6, thread.my, c.cx - 1, thread.ly) }), svg('path', { class: cls, 'data-item': chosen.key, d: tieData(c.cx + c.cw + 1, thread.ly, c.ix - 8, thread.cy) }));
    }
    for (const it of items) it.el.classList.toggle('is-lit', it === litItem || (it.fn === now && Boolean(now)));
    put(under, back);
    put(over, front, last);
  }

  // ---- Hover, on the names, the file and the contracts -------------------------------
  function showTip(f) {
    // The function whose code is open is named over its code already.
    tip.hidden = !f || phone || f === shownFn;
    if (tip.hidden) return;
    const { own: name, inside } = nameParts(f.name), c = geo;
    const parts = f.listed ? partWords(f).slice(0, 4) : [];
    put(tip, codeName(name), inside ? h('span', {}, 'inside ', codeName(inside)) : null,
      h('span', {}, `lines ${n0(f.line)} to ${n0(f.end)}`), parts.length ? h('span', {}, parts.join(', ')) : null);
    tip.style.left = `${c.sx + 10}px`;
    const y = yOf(fileOf(f), f.line);
    tip.style.top = `${y > 60 ? y - 6 : y + Math.max(14, (f.end - f.line) * scale) + 8}px`;
    tip.classList.toggle('is-under', y <= 60);
  }
  function light(f) { if (lit === f) return; lit = f; showTip(f); frame(); }
  function lightItem(it) { if (litItem === it) return; litItem = it; frame(); }
  const under_ = (e) => {
    const box = stage.getBoundingClientRect(), y = e.clientY - box.top;
    const near = items.filter((it) => Math.abs(it.my - y) <= 5).sort((a, b) => Math.abs(a.my - y) - Math.abs(b.my - y))[0];
    if (near) return { it: near, f: near.fn };
    let best = null, d = 7;
    for (const f of functions) {
      const y1 = yOf(fileOf(f), f.line), y2 = y1 + Math.max(1, (f.end - f.line + 1) * scale);
      const far = y < y1 ? y1 - y : y > y2 ? y - y2 : 0;
      if (far < d || (far === 0 && d === 0 && f.end - f.line < best.end - best.line)) { d = far; best = f; }
    }
    return best ? { it: null, f: best } : null;
  };
  strip.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const at = under_(e); lightItem(at?.it ?? null); light(at?.f ?? null); });
  strip.addEventListener('pointerleave', () => { lightItem(null); light(null); });
  strip.addEventListener('click', (e) => { const at = under_(e); if (at) choose(at.it ?? at.f.items?.[0] ?? null, at.f); });

  // ---- One tab stop for the names and one for the rows, arrow keys between them ----------
  let stop = null;
  function setStop(f) { if (stop) stop.button.tabIndex = -1; stop = f; if (f) f.button.tabIndex = 0; }
  const stepOf = (key, at, n) => ({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: n - 1 })[key];
  names.addEventListener('keydown', (e) => {
    const all = functions.filter((f) => shown.has(f) || f.button === e.target), at = all.findIndex((f) => f.button === e.target), to = stepOf(e.key, at, all.length);
    if (e.key === 'ArrowRight' && all[at]?.items) { e.preventDefault(); all[at].items[0].row.focus({ preventScroll: true }); return; }
    if (to === undefined || at < 0) return;
    e.preventDefault();
    all[clamp(to, 0, all.length - 1)].button.focus({ preventScroll: true });
  });
  rows.addEventListener('keydown', (e) => {
    const at = items.findIndex((it) => it.row === e.target), to = stepOf(e.key, at, items.length);
    if (e.key === 'ArrowLeft' && items[at]?.fn && !phone) { e.preventDefault(); items[at].fn.button.focus({ preventScroll: true }); return; }
    if (to === undefined || at < 0) return;
    e.preventDefault();
    const it = items[clamp(to, 0, items.length - 1)];
    it.row.focus({ preventScroll: !phone });
    choose(it);
  });

  // ---- The chosen contract and the code that calls it ------------------------------------------
  function contractPart(it) {
    if (!it) return h('p', { class: 'prog__none' }, `${nameParts(shownFn.name).own} calls no proved function.`);
    const dafny = it.kind === 'dafny', text = dafny ? clausesOf(it).join('\n') : textOf(it);
    const href = dafny ? it.proof.href : contractHref(it.name, `${here}#${it.key}`);
    const note = it.kind === 'predicates' && !phone ? codesNote(records.get(it.name)) : null;
    const block = text ? codeBlock(text, { name: it.name, rule: records.get(it.name) ?? null, label: `${dafny ? 'Rules' : 'Rattle text'} of ${it.title}` }) : h('p', { class: 'prog__none' }, 'Fetching the rule…');
    if (text) block.classList.add('prog__ens');
    return [h('header', { class: 'prog__codehead' },
      phone ? h('p', { class: 'prog__ask-now' }, it.question || it.title) : null,
      phone ? h('button', { type: 'button', class: 'textbtn prog__close', onclick: () => { figure.classList.remove('is-docked'); it.row.focus({ preventScroll: true }); } }, 'Close') : null,
      h('p', { class: `prog__which kind--${it.kind}` }, h('strong', {}, it.title), h('span', { class: 'prog__kind' }, dafny ? term('dafny', 'Dafny computation') : term(TERM_OF_KIND[it.kind], kindOne(it.kind))),
        it.rule?.in_ordinary_replay === false ? h('span', { class: 'prog__off' }, 'not called in the standard rerun') : null),
      h('a', { class: 'prog__open', href, 'data-route': '' }, dafny ? 'Open the proof' : 'Open the contract')), block, note ? h('p', { class: 'prog__codes' }, note) : null, h('p', { class: 'prog__more' }, 'Scroll the rule to read the rest of it.')];
  }
  let linesShown = [];
  function pythonPart(f) {
    const file = fileOf(f), { own: name, inside } = nameParts(f.name), href = sourceHref(source, f.file, [f.line]);
    const where = wide || files.length > 1 ? [`lines ${n0(f.line)} to ${n0(f.end)} of `, h('span', { class: 'nowrap' }, `${file.name}${href ? '\u00a0↗' : ''}`)] : `lines ${n0(f.line)} to ${n0(f.end)}${href ? '\u00a0↗' : ''}`;
    const head = h('header', { class: 'prog__codehead' }, h('p', { class: 'prog__which' }, codeName(name), inside ? h('span', {}, 'inside ', codeName(inside)) : null, f.entry ? h('span', {}, 'the run starts here') : null),
      href ? h('a', { class: 'prog__open', href, title: `${file.name}, on GitHub`, target: '_blank', rel: 'noopener' }, where) : h('span', { class: 'prog__open' }, where));
    linesShown = [];
    if (!file.facts) return [head, h('p', { class: 'prog__none' }, 'The text of this file is not in this snapshot.')];
    const calls = new Map();
    for (const it of items) if (it.file === file) (calls.get(it.line) ?? calls.set(it.line, []).get(it.line)).push(it);
    const lines = [];
    for (let l = Math.max(1, f.line - AROUND); l <= Math.min(file.lines, f.end + AROUND); l += 1) {
      const text = file.text[l - 1], here_ = calls.get(l), call = here_?.includes(chosen) ? chosen : here_?.[0], body = [];
      let at = 0;
      for (const [a, k, c] of file.facts.runs[l - 1]) { if (a > at) body.push(text.slice(at, a)); body.push(TOKEN[c] ? h('span', { class: TOKEN[c] }, text.slice(a, a + k)) : text.slice(a, a + k)); at = a + k; }
      const el = h('span', { class: `dafny__line${l < f.line || l > f.end ? ' is-out' : ''}${call ? ` is-call kind--${call.kind}` : ''}${call && call === chosen ? ' is-now' : ''}` }, h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(l)), h('span', { class: 'dafny__text' }, body.length ? body : ' '));
      if (call && call !== chosen) el.addEventListener('click', () => { if (!String(getSelection())) choose(call); });
      lines.push(el); linesShown.push({ l, el, file });
    }
    const box = h('pre', { class: 'dafny rt-code prog__box', tabindex: '0', 'aria-label': `Python code of ${name}` }, h('code', {}, lines));
    box.addEventListener('scroll', () => { if (!moving) frame(); }, { passive: true });
    return [head, box];
  }
  const box_ = () => codeBox.querySelector('.prog__box');
  // The calling line stands a little above the middle of the code, with the function's first line in view where both fit.
  function showCall() {
    const box = box_();
    if (!box || !linesShown.length || !shownFn) return;
    const at = (l) => linesShown.find((x) => x.l === l)?.el, first = at(shownFn.line), call = at(chosen?.line ?? shownFn.line) ?? first, room = box.clientHeight;
    const middle = call.offsetTop + Math.min(call.offsetHeight, 40) / 2 - room * 0.42;
    const to = first && call.offsetTop - first.offsetTop < room * 0.62 ? Math.min(middle, first.offsetTop) : middle;
    // The top of the box falls between two lines.
    box.scrollTop = Math.round(Math.max(0, to) / lineOf()) * lineOf();
  }
  function lineInPane(it) {
    const box = box_(), el = linesShown.find((x) => x.l === it.line && x.file === it.file)?.el;
    if (!box || !el) return { at: codeBox.offsetTop + codeBox.offsetHeight / 2, hidden: true };
    const y = el.offsetTop + Math.min(el.offsetHeight, 20) / 2 - box.scrollTop, lo = 8, hi = box.clientHeight - 8;
    return { at: codeBox.offsetTop + box.offsetTop + clamp(y, lo, hi), hidden: y < lo - 4 || y > hi + 4 };
  }
  function linesInView() {
    const box = box_();
    if (!box || !linesShown.length) return null;
    const from = box.scrollTop, to = from + box.clientHeight, inside = linesShown.filter(({ el }) => el.offsetTop + el.offsetHeight > from + 4 && el.offsetTop < to - 4);
    return inside.length ? { file: inside[0].file, first: inside[0].l, last: inside.at(-1).l } : null;
  }

  function choose(it, f = it?.fn, { quiet = false } = {}) {
    // On a phone the code stands under the rows, and comes to the foot of the window when a reader asks for it.
    if (!quiet) figure.classList.add('is-docked');
    if (!f || (it === chosen && f === shownFn)) return;
    const from = thread;
    for (const x of items) { x.row.setAttribute('aria-pressed', String(x === it)); x.row.tabIndex = x === it ? 0 : -1; x.el.classList.toggle('is-chosen', x === it); }
    if (!it) items[0].row.tabIndex = 0;
    shownFn?.button.setAttribute('aria-pressed', 'false');
    f.button.setAttribute('aria-pressed', 'true');
    chosen = it; shownFn = f;
    kept.item = it?.key ?? null; kept.fn = f.key;
    setStop(shown.has(f) || !shown.size ? f : stop ?? f);
    if (lit === f) tip.hidden = true;
    put(rulesBox, contractPart(it));
    put(codeBox, pythonPart(f));
    if (!geo) return;
    wholeLines();
    showCall();
    settle();
    if (from && thread && !quiet && !reduced() && !phone) {
      const to = thread;
      thread = { ...to, ...from };
      moving = tween((k) => { thread = { hidden: to.hidden, my: mix(from.my, to.my, k), ly: mix(from.ly, to.ly, k), cy: mix(from.cy, to.cy, k) }; frame(); }, { ms: 240, ease: EASE.move, done: () => { moving = null; frame(); } });
    }
    frame();
  }

  // ---- Assembly ---------------------------------------------------------------------------
  const picker = asks.length > 1 ? listbox({
    value: asks.some((a) => a.id === kept.ask) ? kept.ask : asks[0].id, label: 'Name the functions that', prefix: 'Name the functions that', className: 'prog__ask',
    options: asks.map((a) => ({ value: a.id, label: a.words, count: a.keys.length })), onChange: (id) => { kept.ask = id; label(); frame(); },
  }) : null;
  const asked = asksWords(items), proved = items.filter((i) => i.kind !== 'dafny').length;
  const figure = h('figure', { class: 'prog', 'aria-label': `${own.name}, drawn line by line, with the proved functions it calls` },
    h('figcaption', { class: 'prog__heads' },
      h('div', { class: 'prog__head prog__head--py' }, h('p', {}, h('strong', {}, `${n0(program.lines)} lines of Python`), files.length > 1 ? ` in ${files.length} files` : null, h('span', { class: 'prog__sayso' }, 'not itself proved')), picker),
      h('div', { class: 'prog__head prog__head--rt' }, h('p', {}, h('strong', {}, asked ? asked.head : proved === 1 ? '1 contract' : `${proved} contracts`), asked ? [proved === 1 ? ', answered by the ' : ', one for each ', term('contract'), items.length > proved ? `, and ${items.length - proved} answered in Dafny` : null] : ' proved in Rattle for every input'))),
    stage);

  let size = null, unseen = null, width = 0, height = 0, theme = null;
  const onResize = () => { if (!phone && innerHeight !== height) { height = innerHeight; layout(); } };
  function mount() {
    const asked_ = decodeURIComponent(location.hash.slice(1)).replace(/^at-(?!dafny$)/, 'c-');
    const back = [kept.item, asked_].map((k) => items.find((it) => it.key === k)).find(Boolean), fn = functions.find((f) => f.key === (kept.item ? null : kept.fn ?? asked_));
    // The page opens at the first computed value, whose code and rule say the most, or else at the first contract.
    const first = back ?? fn?.items?.[0] ?? items.find((it) => it.kind === 'values' && it.fn) ?? items.find((it) => it.fn);
    if (fn && !back) choose(fn.items?.[0] ?? null, fn, { quiet: true }); else choose(first, first?.fn, { quiet: true });
    layout();
    if (seen < 1) unseen = whenSeen(stage, () => { unseen = tween((k) => { seen = k; frame(); }, { ms: MS.move, ease: EASE.move }); }, { share: 0.05 });
    width = stage.clientWidth; height = innerHeight;
    size = new ResizeObserver(() => { if (stage.clientWidth !== width || (phone && Math.abs(rows.offsetHeight - H) > 1)) { width = stage.clientWidth; layout(); } });
    size.observe(stage); size.observe(rows);
    addEventListener('resize', onResize);
    theme = new MutationObserver(() => { if (geo) { paint(); frame(); } });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.fonts?.ready.then(() => { if (figure.isConnected) layout(); });
  }
  return { el: figure, mount, program, choose: (name) => { const it = items.find((x) => x.name === name); if (it) choose(it); }, destroy() { if (typeof unseen === 'function') unseen(); else unseen?.cancel?.(); size?.disconnect(); theme?.disconnect(); removeEventListener('resize', onResize); moving?.cancel(); } };
}
