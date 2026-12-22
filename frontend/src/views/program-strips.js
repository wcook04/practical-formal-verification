// The programs of the component list, each drawn as one strip: its lines from
// first to last, the lines that call a proved function in the colour of its
// kind, and under each such line the picture of the function's rule. One
// canvas to a row, painted when it comes near the window.

import { h } from '../dom.js';
import { EASE, reduced, tween } from '../motion.js';
import { COLS, paintStrip } from '../programpaint.js';
import { foldStrip, lineRows, markUnder } from '../strip-layout.js';
import { drawThumb, whenReady } from '../thumbs.js';

/** Lines to the full width: all but three of the 88 programs fit; those go on in another strip below, which says from which line. */
export const PER = 3700;
// Between two strips of one program: room for the words that say it goes on.
const BETWEEN = 30;

/**
 * `programs` by component ID, `kindOf(name)` a contract's kind. `sizes()` gives
 * { strip, size, gap, tie } in pixels for the window as it is.
 */
export function programStrips({ programs, kindOf, sizes }) {
  let near = new Set(), inks = null, first = true;
  const pictures = new Map(), moving = new Set();
  const stepOf = (s) => s.strip + s.tie + s.size + BETWEEN;
  const heightOf = (p, s) => Math.max(1, Math.ceil(p.lines / PER)) * stepOf(s) - BETWEEN;

  function colours(el) {
    const s = getComputedStyle(el), get = (n) => s.getPropertyValue(n).trim();
    inks = { ink: get('--ink'), muted: get('--muted'), face: s.fontFamily, page: get('--page'), rule: get('--rule-strong'), dafny: get('--weave-red-glow') };
    for (const k of ['decisions', 'predicates', 'outcomes', 'values']) inks[k] = get(`--ct-${k}`);
    inks.dark = parseInt(inks.page.slice(1, 3), 16) < 128;
  }
  // The program as written, one pixel a line, kept until the theme changes.
  function picture(id, p) {
    if (!pictures.has(id)) pictures.set(id, paintStrip(lineRows(p), { ink: inks.ink, dark: inks.dark }));
    return pictures.get(id);
  }

  function paint(el, k = 1) {
    if (!el.isConnected) return;
    if (!inks) colours(el);
    const p = programs.get(el.program), s = el.sizes, width = el.clientWidth;
    if (!width) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1), tall = heightOf(p, s);
    if (el.width !== Math.round(width * ratio)) { el.width = Math.round(width * ratio); el.height = Math.round(tall * ratio); el.folds = null; }
    el.folds ??= foldStrip(p, { width, per: PER, size: s.size, gap: s.gap });
    const pen = el.getContext('2d'), art = picture(el.program, p);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, tall);
    el.folds.forEach((f, i) => {
      const top = i * stepOf(s), foot = top + s.strip, upto = f.w * k;
      if (i) {
        pen.globalAlpha = 1; pen.fillStyle = inks.muted; pen.font = `13px ${inks.face}`; pen.textBaseline = 'alphabetic';
        pen.fillText(`the same program, from line ${(f.from + 1).toLocaleString('en-GB')}`, 0, top - 8);
      }
      // The text turned on its side: its first line at the left, each line reading upwards.
      pen.save();
      pen.beginPath(); pen.rect(0, top, upto, s.strip); pen.clip();
      pen.globalAlpha = 0.07; pen.fillStyle = inks.ink; pen.fillRect(0, top, f.w, s.strip); pen.globalAlpha = 1;
      pen.imageSmoothingQuality = 'high';
      pen.translate(0, foot); pen.rotate(-Math.PI / 2);
      pen.drawImage(art, 0, f.from, COLS, f.to - f.from, 0, 0, s.strip, f.w);
      pen.restore();
      // Where one file ends and the next begins.
      for (const file of p.files) if (file.from > f.from && file.from < f.to) { const x = ((file.from - f.from) / PER) * width; if (x < upto) { pen.fillStyle = inks.page; pen.fillRect(x - 1.5, top, 3, s.strip); } }
      for (const m of f.marks) {
        if (m.x > upto) continue;
        const on = el.now === m, quiet = el.now && !on, ink = m.dafny ? inks.dafny : inks[kindOf(m.name)] || inks.ink;
        pen.globalAlpha = quiet ? 0.35 : 1;
        if (m.dafny) continue;
        pen.fillStyle = ink; pen.fillRect(m.x - (on ? 1.75 : 1), top, on ? 3.5 : 2, s.strip);
        pen.strokeStyle = ink; pen.lineWidth = on ? 2.5 : 1.25;
        pen.beginPath(); pen.moveTo(m.x, foot); pen.bezierCurveTo(m.x, foot + s.tie * 0.6, m.at, foot + s.tie * 0.4, m.at, foot + s.tie); pen.stroke();
        const x = Math.round((m.at - s.size / 2) * ratio) / ratio, y = foot + s.tie;
        if (!drawThumb(pen, m.name, x, y, s.size, { px: true })) { pen.globalAlpha *= 0.55; pen.fillRect(x, y, s.size, s.size); }
        if (on) { pen.globalAlpha = 1; pen.strokeStyle = inks.ink; pen.lineWidth = 1.5; pen.strokeRect(x - 1.25, y - 1.25, s.size + 2.5, s.size + 2.5); }
      }
      // A computation proved in Dafny: a ring on its line.
      for (const m of f.marks) if (m.dafny && m.x <= upto) {
        const r = Math.min(8, s.strip * 0.24), y = top + s.strip / 2;
        pen.globalAlpha = el.now && el.now !== m ? 0.35 : 1;
        pen.beginPath(); pen.arc(m.x, y, r + 3, 0, 7); pen.fillStyle = inks.page; pen.fill();
        pen.beginPath(); pen.arc(m.x, y, r, 0, 7); pen.strokeStyle = inks.dafny; pen.lineWidth = el.now === m ? 4 : 2.75; pen.stroke();
        pen.beginPath(); pen.arc(m.x, y, r * 0.36, 0, 7); pen.fillStyle = inks.dafny; pen.fill();
      }
      pen.globalAlpha = 1;
    });
  }

  const watch = new IntersectionObserver((entries) => {
    const came = [];
    for (const e of entries) if (e.isIntersecting) { near.add(e.target); came.push(e.target); } else near.delete(e.target);
    if (!came.length) return;
    // Once, on arrival, the programs are drawn from their first line to their last.
    if (first && !reduced()) {
      let t = null;
      t = tween((k) => came.forEach((el) => paint(el, k)), { ms: 900, ease: EASE.out, done: () => { moving.delete(t); if (t) all(); } });
      if (t.running) moving.add(t);
    } else came.forEach((el) => paint(el));
    first = false;
  }, { rootMargin: '250px' });
  const all = () => { if (moving.size) return; near = new Set([...near].filter((c) => c.isConnected)); near.forEach((c) => paint(c)); };
  const stop = whenReady(all);
  const themes = new MutationObserver(() => { inks = null; pictures.clear(); all(); });
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const scheme = window.matchMedia('(prefers-color-scheme: dark)'), swap = () => { inks = null; pictures.clear(); all(); };
  scheme.addEventListener('change', swap);
  const widths = new ResizeObserver(() => all());

  return {
    /** The drawing of one program, its height known before anything is painted. */
    strip(id, label) {
      const s = sizes(), p = programs.get(id);
      const el = h('canvas', { class: 'cat-strip', role: 'img', 'aria-label': label, style: `height:${heightOf(p, s)}px` });
      el.program = id; el.sizes = s;
      watch.observe(el); widths.observe(el);
      return el;
    },
    /** What stands at a point of the window, on this drawing: a mark with the box of its picture, or null. */
    find(el, clientX, clientY) {
      const box = el.getBoundingClientRect(), s = el.sizes, x = clientX - box.left, y = clientY - box.top, step = stepOf(s);
      const i = Math.floor(y / step), low = y - i * step, f = el.folds?.[i];
      if (!f || x < 0 || x > box.width || low < 0) return null;
      const m = markUnder(f, x, low > s.strip + s.tie / 2, s.size);
      return m && { mark: m, x: m.dafny ? m.x : m.at, top: i * step, foot: (i + 1) * step - BETWEEN };
    },
    light(el, mark) { if (el && el.now !== mark) { el.now = mark; paint(el); } },
    destroy() { watch.disconnect(); widths.disconnect(); themes.disconnect(); scheme.removeEventListener('change', swap); stop(); for (const t of moving) t.cancel(); },
  };
}
