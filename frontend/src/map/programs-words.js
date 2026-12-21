// The words beside one program, as real text over the drawing: each
// contract's name, its sentence and its rule, level with its picture. They can
// be selected, copied and followed; the drawing says where they stand.

import { clear, h } from '../dom.js';
import { contractHref } from '../rattle.js';
import { ruleText, whenReady } from '../thumbs.js';
import { READ_PICTURE, ROW_PICTURE } from './programs-layout.js';

const nf = new Intl.NumberFormat('en-GB');
const KIND = { decisions: 'Decision', predicates: 'Compiled predicate', outcomes: 'Outcome rule', values: 'Computed value', shared: 'Shared contract', dafny: 'Proved in Dafny', unknown: 'Contract' };

/** `changed` is called when words arrive that can change how tall a card is. */
export function createWords(host, changed = () => {}) {
  const root = h('div', { class: 'programs-words', hidden: true }), bench = h('div', { class: 'programs-words programs-words--bench', 'aria-hidden': 'true' });
  host.overlay?.append(root, bench);
  let shown = null, cards = new Map(), claims = null, pointed = null;
  const stop = whenReady(() => { if (host.model.programs && !texts) { texts = Boolean(ruleText(host.model.components[0]?.rattle?.rules[0]?.name)); if (texts) { again(); } } });
  let texts = false;
  const again = () => { if (shown) for (const c of cards.values()) fill(c); changed(); };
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
    line.addEventListener('click', () => host.go(r.key, { level: 'lines' }));
    const claim = h('p', { class: 'pw-claim' }), rule = h('pre', { class: 'pw-rule' });
    const el = h('article', { class: `pw-card pw-card--${r.kind}` },
      h('p', { class: 'pw-head' }, name, ' ', h('span', { class: 'pw-kind' }, KIND[r.kind]), ' ', line, ' ', h('span', { class: 'pw-use' }, r.kind === 'predicates' ? 'this helper’s answer comes from the contract' : dafny ? 'runs the proved computation' : 'calls the contract')),
      claim, rule,
      dafny ? h('a', { class: 'pw-open', href: `/proofs/${encodeURIComponent(r.name)}`, 'data-route': true }, 'Open the proof') : h('a', { class: 'pw-open', href: contractHref(r.name), 'data-route': true }, 'Open the contract'));
    return { el, claim, rule, r };
  }
  function build(p) {
    clear(root); cards = new Map(); pointed = null;
    for (const r of p.items) {
      const c = card(p, r); fill(c); cards.set(r, c); root.append(c.el);
      c.el.addEventListener('pointerenter', () => { pointed = r; host.request(); });
      c.el.addEventListener('pointerleave', () => { if (pointed === r) { pointed = null; host.request(); } });
      c.el.addEventListener('focusin', () => { pointed = r; host.request(); });
      c.el.addEventListener('focusout', () => { if (pointed === r) { pointed = null; host.request(); } });
    }
    root.append(...more);
  }
  function fill(c) {
    const dafny = c.r.kind === 'dafny', t = dafny ? null : ruleText(c.r.name);
    const said = dafny ? (host.model.kernelById.get(c.r.name) || host.model.cores.find((k) => k.proofId === c.r.name))?.statement : claims?.get(c.r.name);
    if (said && c.claim.textContent !== said) c.claim.textContent = said;
    if (t && !c.rule.firstChild) c.rule.append(...t.ensures.map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v}\n`)), h('span', { class: 'pw-body' }, t.body));
  }

  /**
   * How tall each card of a program is at this width, and how much it says.
   * Beside the text: everything. Beside the whole program: name and sentence
   * always, and the rule in as many as the height allows, shortest first.
   */
  function fit(p, wide, space, all) {
    if (!p.items.length) return { tall: [], size: [], tight: false };
    clear(bench);
    const list = p.items.map((r) => { const c = card(p, r); fill(c); c.el.style.width = `${Math.floor(wide)}px`; bench.append(c.el); return c.el; });
    const measure = (size) => { for (const el of list) el.dataset.size = size; return list.map((el) => Math.ceil(el.getBoundingClientRect().height)); };
    const total = (a) => a.reduce((n, v) => n + v, 0);
    if (all) { const tall = measure('full').map((v) => Math.max(v, 150) + 22); clear(bench); return { tall, size: tall.map(() => 'full'), tight: false }; }
    const gap = 9; let tight = false, tall = measure('said').map((v) => v + gap);
    if (total(tall) > space) { tight = true; bench.classList.add('is-tight'); tall = measure('said').map((v) => v + 7); }
    const more = measure('rule').map((v) => v + (tight ? 7 : gap)), size = tall.map(() => 'said');
    let left = space - total(tall);
    for (const k of more.map((v, i) => [v - tall[i], i]).sort((a, b) => a[0] - b[0]).map((v) => v[1])) { const add = more[k] - tall[k]; if (add > left) break; left -= add; tall[k] = more[k]; size[k] = 'rule'; }
    bench.classList.remove('is-tight'); clear(bench);
    return { tall: tall.map((v) => Math.max(v, 27)), size, tight };
  }

  /** Put every card beside its picture; `at` is null when no program is near. */
  function place(at) {
    if (!at || at.alpha <= 0.01) { root.hidden = true; return; }
    const { p, c, G, H, alpha, box, cards: size } = at, close = G.read > 0.5, plan = close ? size.read : size.row, side = close ? READ_PICTURE + 16 : ROW_PICTURE + 14;
    if (shown !== p) { shown = p; build(p); }
    root.hidden = false;
    root.classList.toggle('is-tight', !close && plan.tight);
    const up = pointed || p.items.find((r) => r.key === host.hover || r.key === host.chosen) || null;
    let above = null, below = null, any = false;
    c.forEach((q, k) => {
      const { el } = cards.get(q.r), out = q.y > H || q.y + q.h < box.top;
      if (out) { if (q.y > H) below ??= q.r; else above = q.r; } else any = true;
      el.hidden = out;
      if (out) return;
      const wide = `${Math.floor(plan.wide)}px`, lift = q.r === up && !close && plan.size[k] !== 'rule' && !host.moving;
      if (el.style.width !== wide) el.style.width = wide;
      const says = lift ? 'rule' : plan.size[k];
      if (el.dataset.size !== says) el.dataset.size = says;
      el.classList.toggle('is-raised', lift);
      el.classList.toggle('is-chosen', host.chosen === q.r.key);
      const y = lift ? Math.min(q.y, H - box.bottom - el.offsetHeight - 6) : q.y;
      el.style.transform = `translate(${(q.x + side).toFixed(1)}px,${y.toFixed(1)}px)`;
      el.style.opacity = (alpha * host.lit(q.r.key)).toFixed(3);
    });
    // Reading where no contract is in view: say where the nearest ones are.
    [above, below].forEach((r, k) => {
      const b = more[k], show = !any && r && close;
      b.hidden = !show;
      if (show && b.dataset.key !== r.key) { b.dataset.key = r.key; b.textContent = `${k ? 'Next contract, line' : 'Contract before, line'} ${nf.format(r.fileLine)}: ${r.label}`; }
      if (show) b.style.transform = `translate(${c[0].x}px,${k ? H - 60 : box.top + 14}px)`;
    });
  }
  return { place, fit, say(m) { claims = m; again(); }, destroy() { stop(); root.remove(); bench.remove(); } };
}
