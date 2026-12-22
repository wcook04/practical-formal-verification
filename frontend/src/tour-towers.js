// All the programs in one row, for a window too narrow for the map to show
// them at once: the walk's first two stops and its last on a phone. The same
// lines of Python, drawn by the same code as the map's towers
// (programpaint.js, map/programs-data.js), a few pixels wide each.
//
//   const row = makeTowers(model);
//   await row.ready;               // the shape of every line has come
//   row.stand({ width, height });
//   row.show('programs');          // the code, and faintly the lines that use a proved function
//   row.show('used');              // those lines, lit
//   row.show('limit');             // those lines, everything else as an outline, both counted

import { h } from './dom.js';
import { loadPrograms, rowsOf } from './map/programs-data.js';
import { COLUMNS, MAXN } from './map/programs-layout.js';
import { MS, tween } from './motion.js';
import { paintStrip } from './programpaint.js';

const nf = (v) => v.toLocaleString('en-GB');
const LOOK = { programs: { code: 1, lit: 0.22, bare: 0 }, used: { code: 0.4, lit: 1, bare: 0 }, limit: { code: 0, lit: 1, bare: 1 } };
/** Room at the left for the scale, at the foot for the families' names, over the towers for the longest one's bracket and for the two counts. */
const LEFT = 42, RIGHT = 12, OVER = 40, COUNTS = 104;

export function makeTowers(model) {
  const canvas = h('canvas', { class: 'tour-towers__canvas' }), el = h('div', { class: 'tour-towers', 'aria-hidden': 'true' }, canvas);
  const ctx = canvas.getContext('2d');
  let D = null, size = { width: 0, height: 0 }, kind = 'programs', now = { ...LOOK.programs }, run = null, code = null;
  const ready = loadPrograms(model).then((data) => { D = data; });

  const css = getComputedStyle(document.documentElement), ink = (name) => css.getPropertyValue(name).trim();
  const words = (s, x, y, { px = 13, weight = 400, face = '--font-sans', color = '--ink-soft', align = 'left' } = {}) => {
    ctx.font = `${weight} ${px}px ${ink(face)}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(color); ctx.fillText(s, x, y);
  };

  /** Where each program stands: `u` is the width of one column of lines. */
  function layout() {
    const families = D.families.filter((f) => !f.aside), columns = families.reduce((n, f) => n + f.list.reduce((k, p) => k + p.m, 0), 0), programs = families.reduce((n, f) => n + f.list.length, 0);
    const u = (size.width - LEFT - RIGHT) / (columns + programs * 0.18 + (families.length - 1) * 1.5);
    // The names stand upright under their families, in one line or two.
    ctx.font = `600 13px ${ink('--font-sans')}`;
    let x = LEFT;
    const groups = families.map((f) => {
      const from = x, list = f.list.map((p) => { const at = { p, x }; x += (p.m + 0.18) * u; return at; });
      const wide = x - from; x += 1.5 * u;
      const parts = f.name.split(' '); let lines = [f.name];
      if (wide > 30 && parts.length > 2) for (let k = 1, least = Infinity; k < parts.length; k += 1) { const two = [parts.slice(0, k).join(' '), parts.slice(k).join(' ')], w = Math.max(...two.map((s) => ctx.measureText(s).width)); if (w < least) { least = w; lines = two; } }
      return { f, list, from, wide, lines, long: Math.max(...lines.map((s) => ctx.measureText(s).width)) };
    });
    const top = kind === 'limit' ? COUNTS : OVER, foot = size.height - Math.max(...groups.map((g) => g.long)) - 26;
    return { u, groups, top, foot, sy: (foot - top) / MAXN };
  }

  function draw() {
    if (!D || !size.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(size.width * dpr); canvas.height = Math.round(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = layout(), { u, sy, foot, top } = L, snap = (v) => Math.round(v * dpr) / dpr;
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    const id = `${canvas.width}|${canvas.height}|${top}|${dark}`;
    for (let n = 1000; n < MAXN; n += 1000) { ctx.fillStyle = ink('--rule'); ctx.fillRect(LEFT, Math.round(foot - n * sy), size.width - LEFT - RIGHT, 1); words(nf(n), LEFT - 6, foot - n * sy + 4, { px: 12, color: '--muted', align: 'right' }); }
    words('Lines', LEFT - 6, foot - 3300 * sy, { px: 12, weight: 600, align: 'right' });
    // The code of all the programs once, then only the lines over it as they brighten.
    if (code?.id !== id && now.code > 0) {
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
      const g = c.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
      for (const { list } of L.groups) for (const { p, x } of list) {
        const strip = paintStrip(rowsOf(p), { cols: COLUMNS, ink: ink('--ink'), dark });
        for (let j = 0; j < p.m; j += 1) { const n = Math.min(MAXN, p.n - j * MAXN); g.globalAlpha = 0.14; g.fillStyle = ink('--ink'); g.fillRect(x + j * u, foot - Math.min(p.n, MAXN) * sy, u * 0.9, n * sy); g.globalAlpha = 1; g.drawImage(strip, 0, j * MAXN, COLUMNS, n, x + j * u, foot - Math.min(p.n, MAXN) * sy, u * 0.9, n * sy); }
      }
      code = { id, c };
    }
    if (now.code > 0) { ctx.globalAlpha = now.code; ctx.drawImage(code.c, 0, 0, size.width, size.height); ctx.globalAlpha = 1; }
    for (const g of L.groups) {
      for (const { p, x } of g.list) {
        const y0 = foot - Math.min(p.n, MAXN) * sy;
        if (now.bare > 0) for (let j = 0; j < p.m; j += 1) { const n = Math.min(MAXN, p.n - j * MAXN), l = snap(x + j * u), r = snap(x + (j + 0.9) * u); ctx.globalAlpha = now.bare; ctx.strokeStyle = ink('--muted'); ctx.lineWidth = 1 / Math.min(dpr, 2); ctx.strokeRect(l + 0.25, snap(y0) + 0.25, r - l - 0.5, snap(n * sy) - 0.5); }
        ctx.globalAlpha = now.lit;
        for (const r of p.stack) { const j = Math.floor((r.line - 1) / MAXN); ctx.fillStyle = ink(`--kind-${r.kind}`) || ink('--ink'); ctx.fillRect(snap(x + j * u), snap(y0 + (r.line - 1 - j * MAXN) * sy - 1), snap(u * 0.9), 2); }
        ctx.globalAlpha = 1;
        if (p.m > 1 && kind !== 'limit') { const y = y0 - 5, w = (p.m - 0.1) * u; ctx.fillStyle = ink('--muted'); ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, 3); ctx.fillRect(x + w - 1, y, 1, 3); }
      }
      ctx.save(); ctx.translate(g.from + (g.wide - 0.18 * u) / 2, foot + 12); ctx.rotate(-Math.PI / 2);
      g.lines.forEach((s, k) => words(s, 0, (k - (g.lines.length - 1) / 2) * 15 + 4.5, { weight: 600, align: 'right' }));
      ctx.restore();
    }
    ctx.fillStyle = ink('--muted'); ctx.fillRect(LEFT, Math.round(foot) + 1, size.width - LEFT - RIGHT, 1);
    if (kind === 'limit') counts();
    else {
      // The longest program, whose columns are one program and not several.
      const all = L.groups.flatMap((g) => g.list), most = all.reduce((a, b) => (b.p.n > a.p.n ? b : a)), s = `One program of ${nf(most.p.n)} lines, in ${nf(most.p.m)} columns`;
      ctx.font = `400 13px ${ink('--font-sans')}`; const w = ctx.measureText(s).width;
      words(s, Math.max(LEFT, Math.min(size.width - RIGHT - w, most.x + (most.p.m * u) / 2 - w / 2)), top - 12);
    }
  }
  /** What is proved and what is not, in lines of Python. */
  function counts() {
    const { lines, lit } = D.facts, x = 18, mark = 20;
    ['decisions', 'predicates', 'outcomes', 'values'].forEach((k, i) => { ctx.fillStyle = ink(`--kind-${k}`); ctx.fillRect(x, 19 + i * 5, 11, 2.5); });
    ctx.strokeStyle = ink('--muted'); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, 50.5, 10, 19);
    words(`${nf(lit)} lines use a proved function`, x + mark, 35, { px: 20, weight: 600, face: '--font-serif', color: '--ink' });
    words(`The other ${nf(lines - lit)} lines don\u2019t`, x + mark, 67, { px: 20, weight: 600, face: '--font-serif', color: '--ink' });
  }

  return {
    el, ready, get kind() { return kind; },
    stand(next) { size = next; canvas.style.width = `${size.width}px`; canvas.style.height = `${size.height}px`; draw(); },
    show(next, { animate = true } = {}) {
      const from = { ...now }, to = LOOK[next], same = kind === next;
      kind = next; run?.cancel();
      if (same || !animate || !D) { now = { ...to }; if (animate) draw(); return; }
      run = tween((t) => { for (const k of Object.keys(to)) now[k] = from[k] + (to[k] - from[k]) * t; draw(); }, { ms: MS.reveal });
    },
    destroy() { run?.cancel(); },
  };
}
