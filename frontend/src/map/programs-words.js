// The words beside one program, as real text over the drawing: each
// contract's name, its sentence and its rule, level with its picture. They can
// be selected, copied and followed; the drawing says where they stand.

import { clear, h } from '../dom.js';
import { contractHref } from '../rattle.js';

const nf = new Intl.NumberFormat('en-GB');
const KIND = { decisions: 'Decision', predicates: 'Compiled predicate', outcomes: 'Outcome rule', values: 'Computed value', shared: 'Shared contract', dafny: 'Proved in Dafny', unknown: 'Contract' };

/** `changed` is called when words arrive that can change how tall a card is; `stage` tells the sizes of the pictures. */
export function createWords(host, changed, stage) {
  const root = h('div', { class: 'programs-words', hidden: true }), bench = h('div', { class: 'programs-words programs-words--bench', 'aria-hidden': 'true' });
  host.overlay?.append(root, bench);
  let shown = null, cards = new Map(), claims = null, pointed = null;
  // What the cards say is read by code that comes when the first card is made.
  let texts = false, read = null, asked = null, stop = () => {};
  const begin = () => (asked ||= new Promise((done) => requestAnimationFrame(done)).then(() => Promise.all([import('../thumbs.js'), import('../program.js'), import('../proofclauses.js')])).then(([thumbs, program, proof]) => {
    read = { ruleText: thumbs.ruleText, predicateTest: program.predicateTest, headline: proof.headline };
    const look = () => { if (host.model.programs && !texts) { texts = Boolean(read.ruleText(host.model.components[0]?.rattle?.rules[0]?.name)); if (texts) again(); } };
    stop = thumbs.whenReady(look); look(); if (!texts) again();
  }).catch(() => { asked = null; }));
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
    const claim = h('p', { class: 'pw-claim' }), rule = h('pre', { class: 'pw-rule' }), test = h('pre', { class: 'pw-test', hidden: true });
    const el = h('article', { class: `pw-card pw-card--${r.kind}` },
      h('p', { class: 'pw-head' }, name, ' ', h('span', { class: 'pw-kind' }, KIND[r.kind]), ' ', line, ' ', h('span', { class: 'pw-use' }, r.kind === 'predicates' ? 'this helper’s answer comes from the contract' : dafny ? 'runs the proved computation' : 'calls the contract')),
      claim, test, rule,
      dafny ? h('a', { class: 'pw-open', href: `/proofs/${encodeURIComponent(r.name)}`, 'data-route': true }, 'Open the proof') : h('a', { class: 'pw-open', href: contractHref(r.name), 'data-route': true }, 'Open the contract'));
    return { el, claim, test, rule, r };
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
  const tests = new Map();
  /** Read the Python test of each yes-or-no helper of a program; true when any is new. */
  function readTests(p, files) {
    let any = false; if (!read) { begin()?.then(() => { if (read && readTests(p, files)) again(); }); return false; }
    for (const r of p.items) if (r.kind === 'predicates' && !tests.has(r)) { const f = files.get(r.file), t = f && read.predicateTest(f.lines, r.fileLine, f.facts); if (t) { tests.set(r, t); any = true; } }
    return any;
  }
  /** The cards on show say what they have been given room for. */
  function refresh(p) { if (shown === p) for (const c of cards.values()) fill(c); }
  function fill(c) {
    const dafny = c.r.kind === 'dafny', t = dafny ? null : read?.ruleText(c.r.name); if (!read) begin();
    const said = dafny ? (host.model.kernelById.get(c.r.name) || host.model.cores.find((k) => k.proofId === c.r.name))?.statement : claims?.get(c.r.name);
    if (said && c.claim.textContent !== said) c.claim.textContent = said;
    if (tests.has(c.r)) { c.test.textContent = tests.get(c.r); c.test.hidden = false; }
    if (dafny && read && !c.rule.firstChild) c.rule.append(...read.headline(c.r.name).map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v.clause.replace(/\s+/g, ' ')}\n`)));
    if (t && !c.rule.firstChild) c.rule.append(...t.ensures.map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v}\n`)), h('span', { class: 'pw-body' }, t.body));
  }

  /**
   * How tall each card of a program is, and how much it says. `wide(lean)` is
   * the width there is when the source gives way by `lean`, 0 to 1. Beside the
   * text: everything. Beside the whole program: name and sentence always; the
   * widest source and the largest words in which every rule fits too, or else
   * as many rules as can be had; then the Python tests that still find room.
   */
  function fit(p, wide, space, all) {
    if (!p.items.length) return { tall: [], size: [], scale: 'plain', wide: wide(0) };
    clear(bench);
    const list = p.items.map((r) => { const c = card(p, r); fill(c); bench.append(c.el); return c.el; });
    const measure = (size) => { for (const el of list) el.dataset.size = size; return list.map((el) => Math.ceil(el.getBoundingClientRect().height)); };
    const total = (a) => a.reduce((n, v) => n + v, 0), wear = (scale, w) => { bench.classList.toggle('is-large', scale === 'large'); bench.classList.toggle('is-tight', scale === 'tight'); for (const el of list) el.style.width = `${Math.floor(w)}px`; };
    const { row, near, big } = stage();
    if (all) {
      const scale = big > 0.5 ? 'large' : 'plain', w = wide(0); wear(scale, w);
      const tall = measure('full').map((v) => Math.max(v, near) + 22); clear(bench);
      return { tall, size: tall.map(() => 'full'), scale, wide: w };
    }
    let best = null;
    search: for (const lean of [0, 0.5, 1]) for (const scale of big > 0.3 ? ['large', 'plain', 'tight'] : ['plain', 'tight']) {
      const w = wide(lean); wear(scale, w);
      const gap = { large: 14, plain: 9, tight: 7 }[scale], least = scale === 'large' ? row + gap : 27, high = (size) => measure(size).map((v) => Math.max(v + gap, least));
      const tall = high('said'), size = tall.map(() => 'said'); let left = space - total(tall);
      if (left < 0) {
        if (best || lean < 1 || scale !== 'tight') continue;
        left = Infinity; // it has to scroll in any case, so it says everything
      }
      const add = (more, name) => { for (const k of tall.map((v, i) => [more[i] - v, i]).sort((a, b) => a[0] - b[0]).map((v) => v[1])) { const d = more[k] - tall[k]; if (d > left) break; left -= d; tall[k] = more[k]; size[k] = name; } };
      add(high('rule'), 'rule');
      const rules = size.filter((v) => v === 'rule').length, whole = rules === size.length;
      if (whole) add(high('both'), 'both');
      if (whole || !best || rules > best.rules) best = { tall, size, scale, rules, lean, wide: w };
      if (whole) break search;
    }
    clear(bench);
    return best;
  }

  /**
   * Where the card in hand stands. Its name stays beside its picture; the rule
   * goes below, or above where the window ends, over the whole of each
   * neighbour it touches.
   */
  function raise(el, q, c, k, foot) {
    el.style.minHeight = ''; el.classList.remove('is-up');
    const high = el.offsetHeight, claim = cards.get(q.r).claim, own = claim.offsetTop + claim.offsetHeight, up = q.y + high > foot;
    el.classList.toggle('is-up', up);
    if (up) {
      const from = q.y + own - high - 4, top = c.reduce((y, v, i) => (i < k && v.y < from && v.y + v.h > from ? v.y : y), from);
      el.style.minHeight = `${Math.round(q.y + own - top)}px`;
      return top;
    }
    const to = q.y + high, end = c.reduce((y, v, i) => (i > k && v.y < to && v.y + v.h > to ? v.y + v.h : y), to);
    el.style.minHeight = `${Math.round(Math.min(end, foot) - q.y)}px`;
    return q.y;
  }
  /** Put every card beside its picture; `at` is null when no program is near. */
  function place(at) {
    if (!at || at.alpha <= 0.01) { root.hidden = true; return; }
    const { p, c, G, H, alpha, box, cards: now } = at, size = now.from || now, close = G.read > 0.5, plan = close ? size.read : size.row, side = close ? box.near + 18 : box.row + 14;
    if (shown !== p) { shown = p; build(p); }
    root.hidden = false;
    root.classList.toggle('is-tight', plan.scale === 'tight'); root.classList.toggle('is-large', plan.scale === 'large');
    const up = pointed || p.items.find((r) => r.key === host.hover || r.key === host.chosen) || null;
    let above = null, below = null, any = false;
    c.forEach((q, k) => {
      const { el } = cards.get(q.r), out = q.y > H || q.y + q.h < box.top;
      if (out) { if (q.y > H) below ??= q.r; else above = q.r; } else any = true;
      el.hidden = out;
      if (out) return;
      const wide = `${Math.floor(plan.wide)}px`, lift = q.r === up && !close && !(plan.size[k] === 'both' || (plan.size[k] === 'rule' && !tests.has(q.r))) && !host.moving;
      if (el.style.width !== wide) el.style.width = wide;
      const says = lift ? 'both' : plan.size[k];
      if (el.dataset.size !== says) el.dataset.size = says;
      el.classList.toggle('is-raised', lift);
      el.classList.toggle('is-chosen', host.chosen === q.r.key);
      const y = lift ? raise(el, q, c, k, H - box.bottom - 6) : q.y;
      if (!lift && el.style.minHeight) { el.style.minHeight = ''; el.classList.remove('is-up'); }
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
  return { place, fit, tests: readTests, refresh, say(m) { claims = m; again(); }, destroy() { stop(); root.remove(); bench.remove(); } };
}
