// The words beside one program, as real text over the drawing: each
// contract's name, its sentence and its rule, level with its picture. They can
// be selected, copied and followed; the drawing says where they stand.

import { clear, h } from '../dom.js';
import { contractHref } from '../rattle.js';
import { ruleText, whenReady } from '../thumbs.js';

const nf = new Intl.NumberFormat('en-GB');
const KIND = { decisions: 'Decision', predicates: 'Compiled predicate', outcomes: 'Outcome rule', values: 'Computed value', shared: 'Shared contract', dafny: 'Proved in Dafny', unknown: 'Contract' };
/** From the fullest card to the shortest: the first that fits its place is shown. */
const SIZES = ['full', 'rule', 'said', 'line'];

export function createWords(host) {
  const root = h('div', { class: 'programs-words', hidden: true });
  host.overlay?.append(root);
  const stop = whenReady(() => { fits.clear(); host.request(); });
  let shown = null, cards = new Map(), told = null;
  const fits = new Map();
  const more = ['up', 'down'].map((way) => {
    const b = h('button', { type: 'button', class: `pw-more pw-more--${way}`, hidden: true });
    b.addEventListener('click', () => b.dataset.key && host.go(b.dataset.key, { level: 'lines' }));
    return b;
  });
  // A wheel over the words moves the drawing under them.
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    host.canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, ctrlKey: e.ctrlKey, metaKey: e.metaKey, clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true }));
  }, { passive: false });

  function card(p, r) {
    const f = p.files.find((v) => v.id === r.file), dafny = r.kind === 'dafny';
    const name = h('button', { type: 'button', class: 'pw-name' }, r.label);
    name.addEventListener('click', () => host.go(r.key));
    const line = h('button', { type: 'button', class: 'pw-line' }, `line ${nf.format(r.fileLine)}${p.files.length > 1 ? ` of ${f.name}` : ''}`);
    line.title = r.kind === 'predicates' ? 'This helper’s answer comes from the contract' : dafny ? 'Runs the proved computation' : 'Calls the contract';
    line.addEventListener('click', () => host.go(r.key, { level: 'lines' }));
    const claim = h('p', { class: 'pw-claim' }), rule = h('pre', { class: 'pw-rule' });
    const el = h('article', { class: `pw-card pw-card--${r.kind}` },
      h('p', { class: 'pw-head' }, name, ' ', h('span', { class: 'pw-kind' }, KIND[r.kind]), ' ', line),
      claim, rule,
      dafny ? h('a', { class: 'pw-open', href: `/proofs/${encodeURIComponent(r.name)}`, 'data-route': true }, 'Open the proof') : h('a', { class: 'pw-open', href: contractHref(r.name), 'data-route': true }, 'Open the contract'));
    return { el, claim, rule, r };
  }
  function build(p) {
    clear(root); cards = new Map(); fits.clear(); told = null;
    for (const r of p.items) { const c = card(p, r); cards.set(r, c); root.append(c.el); }
    root.append(...more);
  }
  function fill(p, claims) {
    for (const c of cards.values()) {
      const t = c.r.kind === 'dafny' ? null : ruleText(c.r.name);
      const said = c.r.kind === 'dafny' ? (host.model.kernelById.get(c.r.name) || host.model.cores.find((k) => k.proofId === c.r.name))?.statement : claims?.get(c.r.name);
      if (said && c.claim.textContent !== said) { c.claim.textContent = said; fits.clear(); }
      if (t && !c.rule.firstChild) { c.rule.append(...t.ensures.map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v}\n`)), h('span', { class: 'pw-body' }, t.body)); fits.clear(); }
    }
  }

  /** Put every card beside its picture; `at` is null when no program is near. */
  function place(at) {
    if (!at || at.alpha <= 0.01) { root.hidden = true; return; }
    const { p, c, G, H, alpha, box } = at;
    if (shown !== p) { shown = p; build(p); }
    if (told !== at.claims) told = at.claims;
    fill(p, at.claims);
    root.hidden = false;
    let above = null, below = null, any = false;
    for (const q of c) {
      const { el } = cards.get(q.r), pic = Math.min(q.h, q.w * 0.42, 190), y = at.stay(q), x = q.x + pic + Math.min(18, 6 + q.h * 0.12), w = Math.max(60, q.w - pic - 14), tall = Math.round(q.h - (y - q.y));
      const out = q.y > H || q.y + q.h < box.top;
      if (out) { if (q.y > H) below ??= q.r; else above = q.r; } else any = true;
      el.hidden = out;
      if (out) continue;
      el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;
      el.style.opacity = (alpha * host.lit(q.r.key)).toFixed(3);
      el.classList.toggle('is-chosen', host.chosen === q.r.key);
      const wide = Math.round(w), key = `${q.r.key}|${wide}|${tall}`;
      if (el.dataset.at !== key) { el.style.width = `${wide}px`; el.style.height = `${tall}px`; el.dataset.at = key; }
      if (!host.moving || !el.dataset.size) {
        let size = fits.get(key);
        if (!size) {
          for (size of SIZES) { el.dataset.size = size; if ((size !== 'full' || tall >= 170) && el.scrollHeight <= tall + 1) break; }
          fits.set(key, size);
        }
        el.dataset.size = size;
      }
    }
    // Reading where no contract is in view: say where the nearest ones are.
    [above, below].forEach((r, k) => {
      const b = more[k], show = !any && r && G.read > 0.5;
      b.hidden = !show;
      if (show && b.dataset.key !== r.key) { b.dataset.key = r.key; b.textContent = `${k ? 'Next contract, line' : 'Contract before, line'} ${nf.format(r.fileLine)}: ${r.label}`; }
      if (show) b.style.transform = `translate(${c[0].x}px,${k ? H - 60 : box.top + 14}px)`;
    });
  }
  return { place, destroy() { stop(); root.remove(); } };
}
