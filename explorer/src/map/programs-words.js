// The words beside one program, as real text over the drawing: the question
// each contract answers, its name and its rule, level with its picture. They can
// be selected, copied and followed; the drawing says where they stand.

import { clear, h } from '../dom.js';
import { contractHref } from '../rattle.js';

/** A card narrower than this says the question, the line and what is proved, and leaves the rule to the contract's own view. */
const SLIM = 380;
const nf = new Intl.NumberFormat('en-GB');
const KIND = { decisions: 'Decision', predicates: 'Compiled predicate', outcomes: 'Outcome rule', values: 'Computed value', shared: 'Shared contract', dafny: 'Proved in Dafny', unknown: 'Contract' };

/** `changed` is called when words arrive that can change how tall a card is; `stage` tells the sizes of the pictures. */
export function createWords(host, changed, stage) {
  const root = h('div', { class: 'programs-words', hidden: true }), bench = h('div', { class: 'programs-words programs-words--bench', 'aria-hidden': 'true' });
  host.overlay?.append(root, bench);
  let shown = null, cards = new Map(), claims = null, questions = null, pointed = null;
  // What the cards say is read by code that comes when the first card is made.
  let texts = false, read = null, asked = null, stop = () => {};
  const begin = () => (asked ||= new Promise((done) => requestAnimationFrame(done)).then(() => Promise.all([import('../thumbs.js'), import('../program.js'), import('../proofclauses.js'), import('../views/contractparts.js')])).then(([thumbs, program, proof, parts]) => {
    read = { ruleText: thumbs.ruleText, predicateTest: program.predicateTest, headline: proof.headline, rattleLine: parts.rattleLine };
    const look = () => { if (host.model.programs && !texts) { texts = Boolean(read.ruleText(host.model.components[0]?.rattle?.rules[0]?.name)); if (texts) again(); } };
    stop = thumbs.whenReady(look); look(); if (!texts) again();
  }).catch(() => { asked = null; }));
  const again = () => { if (shown) for (const c of cards.values()) fill(c); changed(); };
  const more = ['up', 'down'].map((way) => {
    const b = h('button', { type: 'button', class: `pw-more pw-more--${way}`, hidden: true });
    b.addEventListener('click', () => b.dataset.key && host.go(b.dataset.key, { level: 'lines' }));
    return b;
  });

  function card(p, r) {
    const f = p.files.find((v) => v.id === r.file), dafny = r.kind === 'dafny';
    const name = h('button', { type: 'button', class: 'pw-name' }), own = h('span', { class: 'pw-own' });
    const line = h('button', { type: 'button', class: 'pw-line' }, `line ${nf.format(r.fileLine)}${p.files.length > 1 ? ` of ${f.name}` : ''}`);
    const claim = h('p', { class: 'pw-claim' }), rule = h('pre', { class: 'pw-rule' }), test = h('pre', { class: 'pw-test', hidden: true });
    const el = h('article', { class: `pw-card pw-card--${r.kind}` },
      h('p', { class: 'pw-ask' }, name), h('p', { class: 'pw-head' }, h('span', { class: 'pw-kind' }, KIND[r.kind]), ' ', own, ' ', line),
      claim, test, rule,
      dafny ? h('a', { class: 'pw-open', href: `/proofs/${encodeURIComponent(r.name)}`, 'data-route': true }, 'Open the proof') : h('a', { class: 'pw-open', href: contractHref(r.name), 'data-route': true }, 'Open the contract'));
    // The whole card opens its contract, but for its links and a stretch of text being selected. The keys then belong to the map.
    el.addEventListener('click', (e) => {
      if (e.target.closest('a') || (!e.target.closest('button') && !window.getSelection()?.isCollapsed)) return;
      host.go(r.key, line.contains(e.target) ? { level: 'lines' } : {});
      host.canvas.focus?.({ preventScroll: true });
    });
    return { el, name, own, claim, test, rule, r };
  }
  const dress = (el, scale) => { for (const v of ['grand', 'large', 'tight', 'least']) el.classList.toggle(`is-${v}`, scale === v); };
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
    const proof = dafny ? host.model.kernelById.get(c.r.name) || host.model.cores.find((k) => k.proofId === c.r.name) : null;
    const said = dafny ? proof?.statement : claims?.get(c.r.name);
    // The question leads and the name follows; without a question the name leads.
    const asks = (dafny ? proof?.question : questions?.get(c.r.name)) || '', lead = asks || c.r.label;
    if (c.name.textContent !== lead) { c.name.textContent = lead; c.own.textContent = asks ? c.r.label : ''; c.el.classList.toggle('pw-card--asks', Boolean(asks)); }
    if (said && c.claim.textContent !== said) c.claim.textContent = said;
    if (tests.has(c.r)) { c.test.textContent = tests.get(c.r); c.test.hidden = false; }
    if (dafny && read && !c.rule.firstChild) c.rule.append(...read.headline(c.r.name).map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v.clause.replace(/\s+/g, ' ')}\n`)));
    if (t && !c.rule.firstChild) c.rule.append(...t.ensures.map((v) => h('span', { class: 'pw-ensures' }, `ensures ${v}\n`)), h('span', { class: 'pw-body' }, t.body.split('\n').flatMap((line, i) => [i ? '\n' : '', ...read.rattleLine(line)])));
  }

  /**
   * How tall each card of a program is, and how much it says. `wide(lean)` is
   * the width there is when the source gives way by `lean`, 0 to 1. Beside the
   * text: everything. Beside the whole program: the largest words in which
   * every question fits with its name and line; with very many contracts, the
   * question and the line alone. All the cards of a program say the same
   * things, and only the one pointed at says its rule and its Python test.
   */
  function fit(p, wide, space, all) {
    if (!p.items.length) return { tall: [], size: [], scale: 'plain', wide: wide(0) };
    clear(bench);
    const list = p.items.map((r) => { const c = card(p, r); fill(c); bench.append(c.el); return c.el; });
    const measure = (size) => { for (const el of list) el.dataset.size = size; return list.map((el) => Math.ceil(el.getBoundingClientRect().height)); };
    const total = (a) => a.reduce((n, v) => n + v, 0), wear = (scale, w) => { dress(bench, scale); for (const el of list) { el.style.width = `${Math.floor(w)}px`; el.classList.toggle('is-slim', w < SLIM); } };
    const { row, near, big } = stage();
    if (all) {
      const scale = big > 0.5 ? 'large' : 'plain', w = wide(0); wear(scale, w);
      const tall = measure('full').map((v) => Math.max(v, near) + 22); clear(bench);
      return { tall, size: tall.map(() => 'full'), scale, wide: w };
    }
    const scales = big > 0.3 ? ['grand', 'large', 'plain', 'tight'] : ['large', 'plain', 'tight'];
    const GAP = { grand: 18, large: 14, plain: 10, tight: 7, least: 4 }, LEAST = { grand: row, large: row, plain: 36, tight: 20, least: 17 };
    const say = (scale, lean, size) => { const w = wide(lean); wear(scale, w); return { tall: measure(size).map((v) => Math.max(v, LEAST[scale]) + GAP[scale]), size: p.items.map(() => size), scale, lean, wide: w }; };
    const fits = (v) => total(v.tall) <= space;
    let best = null;
    search: for (const scale of scales) for (const lean of [0, 0.5, 1]) {
      // Where there is room each question stands apart by the height of its own
      // rule and test, so that pointing at it covers no other.
      const v = say(scale, lean, 'said');
      for (const open of ['both', 'rule']) { const wide = { ...say(scale, lean, open), size: v.size }; if (fits(wide)) { best = wide; break search; } }
      if (fits(v)) { best = v; break search; }
    }
    for (const [scale, size] of [['least', 'said'], ['tight', 'asked'], ['least', 'asked']]) for (const lean of [0, 0.5, 1]) if (!best) { const v = say(scale, lean, size); if (fits(v)) best = v; }
    best ||= say('plain', 1, 'said'); // it has to scroll in any case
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
    const high = el.offsetHeight, head = el.querySelector('.pw-head'), own = head.offsetTop + head.offsetHeight, up = q.y + high > foot;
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
    dress(root, plan.scale);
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
      el.classList.toggle('is-slim', plan.wide < SLIM);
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
      if (show && b.dataset.key !== r.key) { b.dataset.key = r.key; b.textContent = `${k ? 'Next contract, line' : 'Contract before, line'} ${nf.format(r.fileLine)}: ${questions?.get(r.name) || r.label}`; }
      if (show) b.style.maxWidth = `${Math.max(180, host.size.w - c[0].x - 24)}px`;
      if (show) b.style.transform = `translate(${c[0].x}px,${k ? H - 60 : box.top + 14}px)`;
    });
  }
  return { place, fit, tests: readTests, refresh, say(m) { ({ claims, questions } = m); again(); }, destroy() { stop(); root.remove(); bench.remove(); } };
}
