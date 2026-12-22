// The figure at the top of the contracts page: every contract drawn as the
// picture of its own rule, sorted by what the rule says. Most rules turn out
// to be built the same way, which no list shows. The same pictures can be
// stood by kind or by family; they walk there, so a reader sees one set
// counted three ways. Every heading is a filter, and a filter lights the
// pictures it keeps and quiets the rest.
//
// The pictures come from thumbs.js and are painted on one canvas. Positions
// come from field-layout.js. A real link lies over the picture under the
// pointer, so opening in a new tab and copying the address both work.

import { h, put } from '../dom.js';
import { segmented } from '../controls.js';
import { inAStrip, markAt, sideBySide, stepFrom, underneath, unsorted } from '../field-layout.js';
import { EASE, reduced, tween, whenSeen } from '../motion.js';
import * as thumbs from '../thumbs.js';

// While something is searched or filtered the figure is this high, and shows only what was found.
const STRIP = 72;

/**
 * `ways` is [{ id, label, axis, groups: [{ id, label, mark? }] }], the ways
 * the pictures can be stood; the first is by rule. `hrefOf(contract)` is
 * where a picture leads, `card(contract, same)` what is shown beside it,
 * with how many other contracts have the same picture, `how` says how to read one, `onGroup(way, id)` a
 * heading pressed. The contracts arrive with `start`:
 * [{ c, group: { [way]: group id }, run }], where `run` counts the rule's
 * conditions.
 */
export function contractField({ total, ways, how: explain, hrefOf, card, onGroup, memory = {} }) {
  let how = ways.some((w) => w.id === memory.arrange) ? memory.arrange : ways[0].id;
  let marks = [], spot = [];
  let layout = null, lit = null, now = -1, kin = new Set(), moving = null, keyed = false, touched = false, ready = false;
  let state = {};

  const canvas = h('canvas', { class: 'fld__canvas', 'aria-hidden': 'true' });
  const go = h('a', { class: 'fld__go', 'data-route': '', tabindex: '-1', 'aria-hidden': 'true', hidden: true });
  const box = h('div', { class: 'fld__card', hidden: true });
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const heads = h('div', { class: 'fld__heads' });
  const plot = h('div', {
    class: 'fld__plot', tabindex: '0', role: 'application', 'aria-roledescription': 'chart of contracts',
    'aria-label': `The rules of all ${total} contracts, one picture each. Arrow keys move from picture to picture, Enter opens the contract, Escape lets go. The same contracts are listed below as rows.`,
  }, canvas, go, box);
  const xTitle = h('p', { class: 'fld__xtitle' });
  const arrange = segmented({ value: how, label: 'Sort the pictures by', options: ways.map((w) => ({ value: w.id, label: w.label })), onChange: (v) => { how = v; memory.arrange = v; settle({ walk: true }); } });
  // The sentence comes once the rules are sorted. Until then its place is held by one as long, so nothing below moves.
  const finding = h('p', { class: 'fld__finding' }, h('span', { style: 'visibility: hidden', 'aria-hidden': 'true' }, `${total} of them have the same form: the answer is yes only when every condition is true. The other ${total} have a different form.`));
  const example = h('div', { class: 'fld__how' }, explain);
  const el = h('figure', { class: 'fld', 'aria-labelledby': 'fld-title' },
    h('figcaption', { class: 'fld__top' },
      h('div', { class: 'fld__words' }, h('h2', { class: 'fld__title', id: 'fld-title' }, `All ${total} contracts, one picture each`), finding),
      example,
      h('div', { class: 'fld__sort' }, h('span', { class: 'fld__sortlabel', 'aria-hidden': 'true' }, 'Sorted by'), arrange)),
    h('div', { class: 'fld__stage' }, plot, heads, xTitle), live);

  const way = () => ways.find((w) => w.id === how), folded = () => Boolean(lit);
  function groupsNow() {
    const by = new Map(way().groups.map((g) => [g.id, new Map()]));
    for (const [i, m] of order()) {
      const runs = by.get(m.group[how]);
      if (!runs) continue;
      const run = m.group[how] === ways[0].groups[0].id ? m.run : '';
      if (!runs.has(run)) runs.set(run, []);
      runs.get(run).push(i);
    }
    return [...by].filter(([, runs]) => runs.size).map(([id, runs]) => ({ id, runs: [...runs].map(([label, list_]) => ({ label, marks: list_ })) }));
  }
  /**
   * By rule, the pictures stand in order of the number of conditions, then by
   * kind, then the pictures that most contracts share first, so equal ones
   * lie together. Otherwise they stand as in the list below.
   */
  function order() {
    const list = [...marks.entries()];
    if (how !== ways[0].id) return list;
    const kinds = ways.find((w) => w.id === 'kind')?.groups.map((g) => g.id) ?? [], kindRank = (m) => kinds.indexOf(m.group.kind);
    const key = new Map(list.map(([, m]) => { const p = thumbs.samePicture(m.c.name); return [m, { kind: kindRank(m), n: p?.length ?? 0, id: p?.[0] ?? '' }]; }));
    return list.sort(([i, a], [j, b]) => {
      const x = key.get(a), y = key.get(b);
      return a.run - b.run || x.kind - y.kind || y.n - x.n || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0) || i - j;
    });
  }
  /** As tall as leaves the heading and the key on the first screen. */
  const roomy = () => Math.round(Math.max(270, Math.min(700, window.innerHeight - (plot.getBoundingClientRect().top + window.scrollY) - 122)));

  function settle({ walk = false } = {}) {
    const width = plot.clientWidth;
    if (!width || !ready) return;
    const had = layout;
    const strip = folded();
    el.classList.toggle('is-folded', strip);
    layout = strip ? inAStrip(order().filter(([, m]) => lit.has(m.c)).map(([i]) => i), width, STRIP) : (width >= 900 && sideBySide(groupsNow(), width, roomy())) || underneath(groupsNow(), width, { pitch: width < 500 ? 17.8 : 21 });
    moving?.cancel();
    moving = null;
    letGo();
    size(width);
    plot.style.height = `${layout.height}px`;
    el.dataset.mode = layout.mode;
    headings();
    axisWords();
    if (el.style.minHeight) el.style.minHeight = '';
    if (!strip) memory.tall = [window.innerWidth, Math.round(el.getBoundingClientRect().height)];
    if (walk && had && !strip && had.mode !== 'strip' && !reduced()) travel(spot.map((p) => ({ ...p })), 950);
    else { still(); paint(); }
  }
  /** Under the figure: what the columns are, and how many of the pictures differ. */
  function axisWords() {
    const all = new Map(marks.map((m) => { const p = thumbs.samePicture(m.c.name); return [p?.[0], p?.length]; }));
    const once = [...all.values()].filter((n) => n === 1).length;
    put(xTitle, layout.mode !== 'side' ? null : `${way().axis}, one square to a rule. `,
      all.has(undefined) ? null : `The ${total} rules make ${all.size} different pictures, and ${once} of those belong to one contract alone.`);
  }
  const tile = () => layout.pitch - Math.max(1.5, Math.min(3, layout.pitch * 0.1));
  function still() { const s = tile(); for (const [i, p] of layout.at) spot[i] = { x: p.x, y: p.y, s }; }
  function travel(from, ms) {
    const s = tile(), far = Math.max(1, plot.clientWidth);
    moving = tween((k) => {
      for (const [i, to] of layout.at) {
        // Pictures bound for the left arrive first, so the eye can follow the groups filling.
        const own = EASE.move(Math.max(0, Math.min(1, k * 1.5 - 0.5 * (to.x / far))));
        const a = from[i];
        spot[i] = { x: a.x + (to.x - a.x) * own, y: a.y + (to.y - a.y) * own, s: a.s + (s - a.s) * own };
      }
      paint();
    }, { ms, ease: EASE.linear, done: () => { moving = null; still(); paint(); again(); } });
  }

  /* ---- Painting ---------------------------------------------------------------- */
  const pen = canvas.getContext('2d');
  let ratio = 1, inks = null;
  function size(width) {
    ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(layout.height * ratio);
    canvas.style.height = `${layout.height}px`;
  }
  function colours() {
    const s = getComputedStyle(el);
    inks = { page: s.getPropertyValue('--page').trim(), ink: s.getPropertyValue('--ink').trim(), blank: s.getPropertyValue('--surface-sunk').trim() };
  }
  function paint() {
    if (!layout) return;
    if (!inks) colours();
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const snap = (v) => Math.round(v * ratio) / ratio;
    for (let i = 0; i < marks.length; i += 1) {
      if (layout.mode === 'strip' && !layout.at.has(i)) continue;
      const p = spot[i], x = snap(p.x - p.s / 2), y = snap(p.y - p.s / 2), s = snap(p.s);
      pen.globalAlpha = !lit || lit.has(marks[i].c) ? 1 : 0.14;
      if (!thumbs.drawThumb(pen, marks[i].c.name, x, y, s, { px: !moving })) { pen.fillStyle = inks.blank; pen.fillRect(x, y, s, s); }
    }
    pen.globalAlpha = 1;
    if (now < 0 || moving) return;
    const outline = (i, w, out) => { const p = spot[i]; pen.lineWidth = w; pen.strokeRect(p.x - p.s / 2 - out, p.y - p.s / 2 - out, p.s + 2 * out, p.s + 2 * out); };
    pen.strokeStyle = inks.ink;
    for (const i of kin) if (i !== now) outline(i, 1.25, 0.4);
    pen.strokeStyle = inks.page; outline(now, 5, 1.6);
    pen.strokeStyle = inks.ink; outline(now, 2.25, 1.6);
  }
  let asked = false;
  // Which pictures are the same is known a moment after the first of them:
  // then the equal ones are put together, once, unless one is being read.
  let grouped = false;
  const again = () => {
    if (!grouped && layout && layout.mode !== 'strip' && !moving && now < 0 && thumbs.samePicture(marks[0].c.name)) { grouped = true; settle(); return; } if (asked || moving) return; asked = true; requestAnimationFrame(() => { asked = false; paint(); });
  };
  const stopReady = thumbs.whenReady(again);
  const themes = new MutationObserver(() => { inks = null; again(); });
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---- Headings ------------------------------------------------------------------ */
  function headings() {
    const names = new Map(way().groups.map((g) => [g.id, g]));
    const held = document.activeElement?.closest?.('.fld__head')?.dataset.id;
    const kept = (list) => (lit ? list.filter((m) => lit.has(m.c)).length : list.length);
    put(heads, layout.groups.map((g) => {
      const mine = marks.filter((m) => m.group[how] === g.id), n = kept(mine), on = state[how] === g.id;
      const runs = g.runs.filter((r) => r.label);
      return [
        // How many conditions each run of columns has, along the base line.
        runs.length > 1 ? runs.map((r) => h('span', { class: 'fld__run figures', style: `left:${r.x.toFixed(1)}px;width:${r.w.toFixed(1)}px` }, r.w > 78 ? `${r.label} conditions` : r.label)) : null,
        h('button', {
          type: 'button', class: `fld__head${n ? '' : ' is-empty'}`, 'aria-pressed': String(on), 'data-id': g.id,
          style: `left:${g.x.toFixed(1)}px;${layout.mode === 'under' ? `top:${g.y.toFixed(1)}px` : `width:${Math.min(g.w + 12, plot.clientWidth - g.x).toFixed(1)}px`}`,
          onclick: () => onGroup(how, on ? '' : g.id),
        }, h('span', {}, names.get(g.id)?.mark?.() || null, h('span', { class: 'fld__headname' }, names.get(g.id)?.label || g.id), ' ',
          h('span', { class: 'fld__headn figures' }, n === mine.length ? String(n) : `${n} of ${mine.length}`))),
      ];
    }));
    if (held) heads.querySelector(`button[data-id="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
    heads.classList.toggle('fld__heads--over', layout.mode === 'under');
    heads.classList.toggle('has-runs', layout.mode === 'side' && layout.groups.some((g) => g.runs.filter((r) => r.label).length > 1));
    // As high as its tallest heading, in this and every other way of standing.
    heads.style.height = layout.mode !== 'side' ? '' : `${Math.max(...[...heads.querySelectorAll('.fld__head')].map((b) => b.offsetTop + b.offsetHeight))}px`;
  }

  /* ---- Pointing, choosing, opening ------------------------------------------------- */
  const indexOf = new Map();
  const allowed = (i) => !lit || lit.has(marks[i].c);
  function choose(i) {
    if (i === now) return;
    if (i < 0) { letGo(); paint(); return; }
    now = i;
    const c = marks[i].c, p = layout.at.get(i), reach = Math.max(24, layout.pitch);
    const same = thumbs.samePicture?.(c.name) || [];
    kin = new Set(same.map((n) => indexOf.get(n)).filter((k) => k !== undefined));
    go.hidden = false;
    go.setAttribute('href', h('a', { href: hrefOf(c) }).getAttribute('href'));
    Object.assign(go.style, { left: `${p.x - reach / 2}px`, top: `${p.y - reach / 2}px`, width: `${reach}px`, height: `${reach}px` });
    const others = same.length ? same.length - 1 : thumbs.thumbFacts(c.name)?.sameAs;
    put(box, card(c, others), touched ? h('a', { class: 'btn fld__open', href: hrefOf(c), 'data-route': '' }, 'Open this contract') : null);
    box.hidden = false;
    box.classList.toggle('is-touch', touched);
    const W = plot.clientWidth, w = box.offsetWidth, tall = box.offsetHeight, off = layout.pitch / 2 + 9;
    if (W < 700) {
      box.style.left = `${Math.max(0, Math.min(W - w, p.x - w / 2))}px`;
      box.style.top = `${p.y - off - tall > -40 ? p.y - off - tall : p.y + off}px`;
    } else {
      box.style.left = `${p.x + off + w <= W + 8 ? p.x + off : p.x - off - w}px`;
      box.style.top = `${Math.max(-60, Math.min(layout.height - tall + 40, p.y - tall / 2))}px`;
    }
    if (keyed) live.textContent = box.textContent.replace(/\s+/g, ' ');
    paint();
  }
  function letGo() { now = -1; kin = new Set(); go.hidden = true; box.hidden = true; }
  const under = (e, reach) => { const r = plot.getBoundingClientRect(); return markAt(layout, e.clientX - r.left, e.clientY - r.top, allowed, reach); };
  plot.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || moving || !layout) return; keyed = touched = false; choose(under(e, 3)); });
  plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !keyed && now >= 0) { letGo(); paint(); } });
  // On a touch screen the first press chooses and shows the rule; the card's
  // button opens it, so a near miss costs nothing.
  plot.addEventListener('click', (e) => {
    if (box.contains(e.target) || e.pointerType !== 'touch') return;
    e.preventDefault();
    e.stopPropagation();
    touched = true;
    keyed = false;
    now = -1;
    choose(under(e, 12));
  }, true);
  plot.addEventListener('keydown', (e) => {
    if (e.target !== plot || !layout) return;
    if (e.key === 'Escape') { if (now < 0) return; e.stopPropagation(); letGo(); paint(); return; }
    if (e.key === 'Enter' && now >= 0) { e.preventDefault(); go.click(); return; }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    keyed = true;
    touched = false;
    choose(now < 0 ? [...layout.at.keys()].find(allowed) ?? -1 : stepFrom(layout, now, e.key, allowed));
  });
  plot.addEventListener('blur', () => { if (keyed) { letGo(); paint(); } });

  /* ---- Size and first sight ----------------------------------------------------------- */
  let last = '';
  const watch = new ResizeObserver(() => {
    const at = `${plot.clientWidth}x${folded() ? STRIP : roomy()}`;
    if (ready && at !== last) { last = at; settle(); }
  });
  watch.observe(plot);
  // Before the rules are sorted the figure already has its final height on a wide window.
  plot.style.height = `${roomy()}px`;
  // On a page the reader comes back to, the figure takes the height it had, so the saved place is the same place.
  const kept0 = memory.tall?.[0] === window.innerWidth && !folded() ? memory.tall[1] : 0;
  if (kept0) el.style.minHeight = `${kept0}px`;
  let unseen = () => {};
  /** Once, when first seen: the pictures stand in the order of the components, then sort themselves. */
  function reveal() {
    if (memory.seen || reduced() || folded()) { memory.seen = true; return; }
    memory.seen = true;
    const mixed = unsorted(marks.length, plot.clientWidth, layout), s = tile();
    const from = marks.map((_, i) => ({ ...mixed.get(i), s }));
    for (let i = 0; i < marks.length; i += 1) spot[i] = from[i];
    travel(from, 1300);
  }

  return {
    el,
    /** Light the contracts in `kept` (a Set, or null for all) and press the headings that are filters. */
    update(kept, next) {
      const was = folded();
      lit = kept;
      state = next;
      // A search folds the figure to a strip of what it found, so that the first result is in view.
      el.classList.toggle('is-folded', folded());
      if (folded()) el.style.minHeight = '';
      if (ready && (was || folded())) { settle(); return; }
      if (!ready) plot.style.height = `${folded() ? STRIP : roomy()}px`;
      if (now >= 0 && !allowed(now)) letGo();
      if (layout) { headings(); paint(); }
    },
    fail() { el.style.minHeight = ''; put(finding, 'The pictures could not be loaded. The list below is complete.'); plot.style.height = '0'; },
    /** The rules are sorted and the figure is in the page. */
    start(list, words) {
      marks = list;
      spot = marks.map(() => ({ x: 0, y: 0, s: 0 }));
      list.forEach((m, i) => indexOf.set(m.c.name, i));
      put(finding, words);
      ready = true;
      last = `${plot.clientWidth}x${roomy()}`;
      settle();
      unseen = whenSeen(plot, reveal, { share: 0.2 });
    },
    destroy() { watch.disconnect(); themes.disconnect(); stopReady(); unseen(); moving?.cancel(); },
  };
}
