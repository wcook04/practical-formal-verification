// Coverage: what is checked in each of the 88 components, on one chart. A
// column is a component. Its proved contracts stand above the line, its
// Python functions hang below it with the ones that call a contract solid,
// and the checks that only some components have are marked underneath. Checks
// that every component has are said once in words and drawn nowhere.

import { segmented } from '../controls.js';
import { getModel } from '../data.js';
import { contractGlyph, h, put, svg } from '../dom.js';
import { TRACKS, count, familyName, setLabels } from '../evidence.js';
import { withTerms } from '../glossary.js';
import { byFamily, selectComponents, shareOf, sortChecks } from '../lists.js';
import { EASE, reduced, tween, whenSeen } from '../motion.js';
import { KINDS, kindCount, kindTitle, listWords } from '../rattle.js';
import { failure } from './component.js';

const number = (n) => Number(n ?? 0).toLocaleString('en-GB');
const hrefOf = (c) => `/components/${encodeURIComponent(c.id)}?${new URLSearchParams({ from: '/coverage' })}`;
const bodies = (c) => c.rattle?.functionBodies || 0;
const calling = (c) => c.rattle?.withContract || 0;
const contracts = (c) => c.rattle?.contracts || 0;
const sum = (list, of) => list.reduce((n, c) => n + of(c), 0);

export async function mountCoverage(root, { signal, memory = {} } = {}) {
  const page = h('div', { class: 'page page--wide cov' }, h('p', { class: 'muted', role: 'status' }, 'Loading the checks…'));
  root.append(page);
  let model;
  try {
    model = await getModel({ signal });
    setLabels(model.filters);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, 'coverage'));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  document.title = 'Coverage · Practical formal verification';

  const all = selectComponents(model.components, {}), total = all.length;
  const families = [...new Set(all.map((c) => c.family))].sort(byFamily);
  const checks = sortChecks(all, TRACKS);
  const dafny = all.filter((c) => c.checks.proof), lean = all.filter((c) => c.checks.lean), single = all.filter((c) => c.checks.backends === false);
  const functions = sum(all, bodies), called = sum(all, calling);
  const figure = coverageFigure({ all, families, model, memory });

  const recorded = checks.same.some((t) => t.id === 'replay') && checks.same.some((t) => t.id === 'saved') ? 'All have a {replay|rerun} set up and saved results from earlier runs.' : '';
  const names = (list) => h('ul', { class: 'cov-names' }, list.map((c) => h('li', {}, h('a', { href: hrefOf(c), 'data-route': '' }, c.title))));
  const few = (id, title, list, words) => (list.length ? h('section', { class: 'cov-few', id }, h('h3', {}, title), h('p', {}, withTerms(words)), names(list)) : null);

  put(page,
    h('header', { class: 'cov-head' },
      h('h1', { class: 'page-title' }, 'What is proved and checked in each component'),
      h('p', { class: 'page-lede' }, withTerms(`All ${total} components call small functions whose {contract|contracts} are {proved} in {rattle|Rattle}: ${number(called)} of their ${number(functions)} Python functions do so. The rest of the Python is tested and not proved. ${recorded}`))),
    figure.el,
    h('div', { class: 'cov-under' },
      h('section', { class: 'cov-families', 'aria-labelledby': 'h-fam' }, h('h2', { class: 'pg-h', id: 'h-fam' }, 'The same, family by family'), familyTable(all, families)),
      h('section', { class: 'cov-exceptions', 'aria-labelledby': 'h-few' }, h('h2', { class: 'pg-h', id: 'h-few' }, 'Where the components differ'),
        few('s-not-both', `${single.length} were not rerun with both versions of Rattle`, single, `The other ${total - single.length} were rerun twice, with the generated {generated|Python version} and with the {backend|compiled library}, and the result was accepted both times. For these the rerun covers only their recorded details or their build.`),
        few('s-dafny', `${dafny.length} also contain a computation proved in Dafny`, dafny, 'A larger piece of work, such as ranking or packing, written and proved in {dafny|Dafny}. The prover rejected every {mutant|broken copy} tried, and the component calls the Python generated from the proof.'),
        few('s-lean', `${lean.length} have a saved run of Lean`, lean, '{lean|Lean} checks mathematical proofs. These components run it on example proofs and save what it said, which is about the mathematics in the example.'))));
  figure.start();
  return () => figure.destroy();
}

/** One row for each family: its size, its contracts by kind on one scale, and the part of its functions that call one. */
function familyTable(all, families) {
  const rows = families.map((f) => { const list = all.filter((c) => c.family === f); return { f, list, n: sum(list, contracts), bodies: sum(list, bodies), calling: sum(list, calling) }; });
  const most = Math.max(...rows.map((r) => r.n));
  return [h('p', { class: 'cov-key cov-key--line' }, h('span', { class: 'cov-key__lead' }, 'Proved contracts:'), KINDS.map((k) => h('span', { class: `kind--${k}` }, contractGlyph(k), kindTitle(k).toLowerCase())),
    h('span', { class: 'cov-key__phone' }, 'The thin bar is the part of its Python functions that call one.')),
  h('table', { class: 'covtab' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Family'), h('th', { scope: 'col', class: 'covtab__wide' }, 'Proved contracts, by kind'), h('th', { scope: 'col' }, 'Python functions that call one'))),
    h('tbody', {}, rows.map((r) => {
      const by = Object.fromEntries(KINDS.map((k) => [k, sum(r.list, (c) => c.rattle?.byKind[k] || 0)]));
      return h('tr', {},
        h('th', { scope: 'row' }, h('a', { href: `/catalogue?family=${encodeURIComponent(r.f)}`, 'data-route': '' }, familyName(r.f)), h('span', { class: 'covtab__sub figures' }, count(r.list.length, 'component'))),
        h('td', { class: 'covtab__wide' }, h('span', { class: 'covbar', role: 'img', 'aria-label': `${r.n} contracts: ${listWords(KINDS.filter((k) => by[k]).map((k) => kindCount(k, by[k])))}` },
          KINDS.map((k) => h('span', { class: `covbar__part kind--${k}`, style: `width:${((100 * by[k]) / most).toFixed(2)}%`, title: kindCount(k, by[k]) }, by[k] / most > 0.05 ? h('span', { class: 'figures' }, String(by[k])) : null)),
          h('span', { class: 'covbar__n figures' }, String(r.n)))),
        h('td', {}, h('span', { class: 'cov-share' }, h('span', { class: 'cov-share__track', 'aria-hidden': 'true' }, h('span', { class: 'cov-share__part', style: `width:${((100 * r.calling) / r.bodies).toFixed(1)}%` })),
          h('span', { class: 'cov-share__n figures' }, `${number(r.calling)} of ${number(r.bodies)} functions`))));
    })))];
}

/* ---- The chart ---------------------------------------------------------------- */

const SORTS = [
  { value: 'family', label: 'Family' },
  { value: 'contracts', label: 'Contracts', said: 'most contracts first', compare: (a, b) => contracts(b) - contracts(a) },
  { value: 'functions', label: 'Functions', said: 'most Python functions first', compare: (a, b) => bodies(b) - bodies(a) },
  { value: 'share', label: 'Share calling a contract', said: 'largest share of functions calling a contract first', compare: (a, b) => shareOf(b) - shareOf(a) },
];

function coverageFigure({ all, families, model, memory }) {
  const total = all.length, most = Math.max(...all.map(contracts)), mostBodies = Math.max(...all.map(bodies));
  const kernel = (c) => (c.kernelId ? model.kernelById.get(c.kernelId) : null);
  let sort = SORTS.some((s) => s.value === memory.sort) ? memory.sort : 'family';
  let at = [], place = [], geo = null, now = -1, row = 0, keyed = false, moving = null, heads = [];

  const ROWS = [
    { id: 'contracts', name: 'Proved contracts', sub: `${number(sum(all, contracts))} in all`,
      say: (c) => `${count(contracts(c), 'proved contract')}: ${listWords(KINDS.filter((k) => c.rattle?.byKind[k]).map((k) => kindCount(k, c.rattle.byKind[k])))}.` },
    { id: 'functions', name: 'Python functions', sub: `${number(sum(all, calling))} of ${number(sum(all, bodies))} call a contract`,
      say: (c) => `${calling(c)} of its ${count(bodies(c), 'Python function')} ${calling(c) === 1 ? 'calls' : 'call'} a proved contract.` },
    { id: 'dafny', name: 'Computation proved in Dafny', on: (c) => c.checks.proof === true,
      say: (c) => { const k = kernel(c); return k ? `A larger computation is proved in Dafny${k.mutants.length ? `; the prover rejected ${count(k.mutants.length, 'broken copy', 'broken copies')} of it` : ''}.` : 'No computation proved in Dafny.'; } },
    { id: 'both', tall: 1.5, name: 'Rerun with both versions', on: (c) => c.checks.backends !== false,
      say: (c) => (c.checks.backends === false ? 'Not rerun with both versions of Rattle.' : 'Rerun with the generated Python version and with the compiled library. Both results were accepted.') },
    { id: 'lean', name: 'Saved run of Lean', on: (c) => c.checks.lean === true, say: (c) => (c.checks.lean ? 'Has a saved run of Lean on example proofs.' : 'No saved run of Lean.') },
    { id: 'whole', name: 'Proved end to end', sub: `0 of ${total}`, words: 'No component. The Python around the proved functions is tested and not proved.',
      say: () => 'It is not proved end to end: the Python around its proved functions is tested and not proved.' },
  ];
  const MARKS = ROWS.slice(2);
  for (const r of ROWS) if (r.on) r.sub = `${all.filter(r.on).length} of ${total}`;

  const readout = h('div', { class: 'cov-read', role: 'status', 'aria-live': 'polite' });
  const labels = h('div', { class: 'cov-labels' });
  const under = h('div', { class: 'cov-heads', 'aria-hidden': 'true' });
  const xTitle = h('p', { class: 'fld__xtitle' });
  const go = h('a', { class: 'cov-go', 'data-route': '', tabindex: '-1', 'aria-hidden': 'true', hidden: true });
  const drawing = svg('svg', { class: 'cov-svg', 'aria-hidden': 'true', focusable: 'false' });
  const plot = h('div', { class: 'cov-plot', tabindex: '0', role: 'application', 'aria-roledescription': 'chart of components',
    'aria-label': `The checks of all ${total} components, one column each. Left and Right move from component to component, Up and Down from check to check, Enter opens the component. The components page lists the same facts as rows.` }, drawing, go);
  const arrange = segmented({ value: sort, label: 'Sort the components by', options: SORTS.map(({ value, label }) => ({ value, label })), onChange: (v) => { sort = v; memory.sort = v; hold(-1); positions(); walk(); } });
  const el = h('figure', { class: 'covfig', 'aria-labelledby': 'cov-title' },
    h('figcaption', { class: 'covfig__top' }, h('h2', { class: 'fld__title', id: 'cov-title' }, `The ${total} components, one column each`),
      h('div', { class: 'fld__sort' }, h('span', { class: 'fld__sortlabel', 'aria-hidden': 'true' }, 'Sorted by'), arrange)),
    readout, h('div', { class: 'covfig__stage' }, labels, plot, under, xTitle));

  /** Where each row stands, from the room there is. */
  function measure() {
    const width = plot.clientWidth, room = Math.max(360, Math.min(760, window.innerHeight - (plot.getBoundingClientRect().top + window.scrollY) - 74));
    const one = width > 1700 ? 30 : 24, tops = [0];
    for (const m of MARKS) tops.push(tops.at(-1) + one * (m.tall || 1));
    const line = tops.at(-1) + 14;
    const unit = (room - line - 16) / (most + mostBodies * 0.21);
    const up = most * unit, down = mostBodies * unit * 0.21;
    const base = 8 + up, marks = base + 6 + down + 14;
    return { width, unit, per: unit * 0.21, base, top: 8, floor: base + 6, down, marks, tops, height: marks + tops.at(-1) };
  }
  const rowSpan = (i) => (i === 0 ? [geo.top - 6, geo.base + 3] : i === 1 ? [geo.base + 3, geo.marks - 7] : [geo.marks + geo.tops[i - 2], geo.marks + geo.tops[i - 1]]);

  function positions() {
    const s = SORTS.find((x) => x.value === sort), gap = sort === 'family' ? Math.max(10, geo.width * 0.013) : 0;
    const list = s.compare ? [...all].sort((a, b) => s.compare(a, b) || a.title.localeCompare(b.title, 'en-GB')) : all;
    // A small family keeps room for its name.
    const sizes = sort === 'family' ? families.map((f) => all.filter((c) => c.family === f).length) : [];
    const loose = Math.min(26, (geo.width - gap * (families.length - 1)) / total), extra = sizes.map((n) => Math.max(0, 50 - gap - n * loose));
    const pitch = Math.min(26, (geo.width - gap * (families.length - 1) - extra.reduce((a, b) => a + b, 0)) / total);
    geo.pitch = pitch;
    const stretch = sort === 'family' && pitch === 26 ? (geo.width - gap * (families.length - 1) - 26 * total) / (families.length - 1) : 0;
    let x = 0, last = null;
    place = new Array(total);
    geo.order = [];
    heads = [];
    for (const c of list) {
      if (sort === 'family' && c.family !== last) { if (last !== null) x += gap + stretch + extra[families.indexOf(last)]; last = c.family; heads.push({ f: c.family, x, w: 0 }); }
      const i = all.indexOf(c);
      place[i] = x;
      geo.order.push(i);
      x += pitch;
      if (heads.length) heads.at(-1).w = x - heads.at(-1).x;
    }
    put(under, heads.map((g, i) => h('span', { class: `cov-heads__one${i === heads.length - 1 ? ' is-last' : ''}`, style: `left:${g.x.toFixed(1)}px;width:${(i === heads.length - 1 ? g.w : heads[i + 1].x - g.x - 6).toFixed(1)}px` }, familyName(g.f), ' ', h('span', { class: 'figures' }, `${all.filter((c) => c.family === g.f).length}`))));
    under.classList.toggle('is-sorted', sort !== 'family');
    xTitle.textContent = sort === 'family' ? 'Components, by family; in each family the one with most contracts first' : `Components, ${s.said}`;
  }

  let columns = [];
  const band = svg('rect', { class: 'cov-band' }), stripe = svg('rect', { class: 'cov-stripe' });
  function build() {
    geo = measure();
    positions();
    at = [...place];
    drawing.setAttribute('viewBox', `0 0 ${geo.width} ${geo.height}`);
    drawing.setAttribute('width', geo.width);
    drawing.setAttribute('height', geo.height);
    const w = Math.max(4, geo.pitch - Math.max(1.5, geo.pitch * 0.18)), { unit, per } = geo;
    const line = (y, cls = '') => svg('line', { x1: 0, x2: geo.width, y1: y, y2: y, class: `cov-line ${cls}` });
    columns = all.map((c, i) => {
      const by = c.rattle?.byKind || {}, parts = [];
      let y = geo.base;
      for (const k of KINDS) for (let n = 0; n < (by[k] || 0); n += 1) { y -= unit; parts.push(svg('rect', { x: 0, y: y + 0.75, width: w, height: unit - 1.5, rx: Math.min(2, unit / 5), class: `cov-cell kind--${k}` })); }
      parts.push(svg('rect', { x: 0, y: geo.floor, width: w, height: bodies(c) * per, class: 'cov-body' }), svg('rect', { x: 0, y: geo.floor, width: w, height: Math.max(1, calling(c) * per), class: 'cov-calls' }));
      MARKS.forEach((r, k) => {
        if (!r.on) return;
        const mid = geo.marks + (geo.tops[k] + geo.tops[k + 1]) / 2, s = Math.min(w, 13), on = r.on(c);
        if (r.id === 'both') parts.push(on ? svg('rect', { x: 0, y: mid - 1.5, width: geo.pitch, height: 3, class: 'cov-ran cov-ran--line' }) : svg('circle', { cx: w / 2, cy: mid, r: Math.max(3.5, s / 2 - 1), class: 'cov-hole' }));
        else if (on) parts.push(svg('rect', { x: (w - s) / 2, y: mid - s / 2, width: s, height: s, rx: 1.5, class: 'cov-ran' }));
      });
      return svg('g', { class: 'cov-col', transform: `translate(${place[i].toFixed(2)} 0)` }, parts);
    });
    put(drawing, stripe, band,
      [10, 20].filter((v) => v <= most).map((v) => line(geo.base - v * unit, 'is-grid')), [40, 80].filter((v) => v <= mostBodies + 4).map((v) => line(geo.floor + v * per, 'is-grid')),
      line(geo.base, 'is-base'), line(geo.floor, 'is-base'), MARKS.map((r, k) => line(geo.marks + geo.tops[k], 'is-row')), columns,
      // Nothing is known here: an open, dashed row that says so.
      svg('rect', { x: 0.5, y: geo.marks + geo.tops.at(-2) + 3, width: geo.width - 1, height: geo.tops.at(-1) - geo.tops.at(-2) - 4, rx: 3, class: 'cov-unknown' }),
      svg('text', { x: geo.width / 2, y: geo.marks + (geo.tops.at(-2) + geo.tops.at(-1)) / 2 + 1, class: 'cov-unknown__say' }, MARKS.at(-1).words));
    put(labels, ROWS.map((r, i) => { const [a, b] = rowSpan(i); return h('div', { class: `cov-label cov-label--${r.id}`, 'data-row': String(i), style: `top:${a.toFixed(1)}px;height:${(b - a).toFixed(1)}px` }, h('span', { class: 'cov-label__name' }, r.name), h('span', { class: 'cov-label__sub figures' }, r.sub),
      r.id === 'contracts' ? h('span', { class: 'cov-key' }, [...KINDS].reverse().map((k) => h('span', { class: `kind--${k}` }, contractGlyph(k), `${kindTitle(k)} `, h('span', { class: 'figures' }, number(sum(all, (c) => c.rattle?.byKind[k] || 0)))))) : null,
      r.id === 'functions' ? h('span', { class: 'cov-key' }, h('span', {}, h('i', { class: 'cov-chip cov-chip--calls' }), 'calls a proved contract'), h('span', {}, h('i', { class: 'cov-chip' }), 'does not')) : null,
      r.id === 'both' ? h('span', { class: 'cov-label__key' }, svg('svg', { viewBox: '0 0 12 12', width: 11, height: 11, 'aria-hidden': 'true' }, svg('circle', { cx: 6, cy: 6, r: 4.4, class: 'cov-hole' })), 'no such rerun') : null); }),
      [[0, geo.base], [10, geo.base - 10 * unit], [20, geo.base - 20 * unit]].filter(([v]) => v <= most).map(([v, y]) => h('span', { class: 'cov-tick figures', style: `top:${y.toFixed(1)}px` }, String(v))),
      [40, 80].filter((v) => v <= mostBodies + 4).map((v) => h('span', { class: 'cov-tick figures', style: `top:${(geo.floor + v * per).toFixed(1)}px` }, String(v))));
    plot.style.height = labels.style.height = `${geo.height}px`;
    hold(-1);
  }
  const still = () => { at = [...place]; columns.forEach((g, i) => g.setAttribute('transform', `translate(${at[i].toFixed(2)} 0)`)); };
  /** The columns walk to their new order; the ones bound for the left go first. */
  function walk() {
    moving?.cancel();
    if (reduced()) { still(); return; }
    const from = [...at];
    moving = tween((k) => {
      for (let i = 0; i < total; i += 1) {
        at[i] = from[i] + (place[i] - from[i]) * EASE.move(Math.max(0, Math.min(1, k * 1.5 - 0.5 * (place[i] / geo.width))));
        columns[i].setAttribute('transform', `translate(${at[i].toFixed(2)} 0)`);
      }
    }, { ms: 900, ease: EASE.linear, done: () => { moving = null; still(); } });
  }

  /* ---- Pointing, choosing, opening ------------------------------------------------- */
  function rest() {
    put(readout, h('p', { class: 'cov-read__title' }, 'Above the line, its proved contracts. Below it, its Python functions.'),
      h('p', { class: 'cov-read__say' }, 'Point at a column, or use the arrow keys, to read one component. Press it to open the component.'));
  }
  function hold(i, r = row) {
    if (i === now && r === row && i >= 0) return;
    now = i; row = r;
    el.classList.toggle('has-one', i >= 0);
    for (const l of labels.querySelectorAll('.cov-label')) l.classList.toggle('is-on', i >= 0 && Number(l.dataset.row) === row);
    go.hidden = i < 0;
    if (i < 0) { rest(); return; }
    const c = all[i], [a, b] = rowSpan(row), w = geo.pitch;
    for (const [k, v] of Object.entries({ x: place[i] - w * 0.09, y: 0, width: w, height: geo.height })) band.setAttribute(k, v);
    for (const [k, v] of Object.entries({ x: 0, y: a, width: geo.width, height: b - a })) stripe.setAttribute(k, v);
    go.setAttribute('href', h('a', { href: hrefOf(c) }).getAttribute('href'));
    Object.assign(go.style, { left: `${place[i] - 1}px`, width: `${Math.max(w, 12)}px`, height: `${geo.height}px` });
    put(readout, h('p', { class: 'cov-read__title' }, h('strong', {}, c.title), ' ', h('span', { class: 'cov-read__family' }, familyName(c.family))),
      h('p', { class: 'cov-read__say' }, h('span', { class: 'cov-read__row' }, `${ROWS[row].name}. `), ROWS[row].say(c)));
  }
  function columnAt(x) {
    let best = -1, d = Infinity;
    place.forEach((p, i) => { const e = Math.abs(p + geo.pitch / 2 - x); if (e < d) { d = e; best = i; } });
    return d < geo.pitch * 0.5 + 9 ? best : -1;
  }
  const rowAt = (y) => { for (let i = 0; i < ROWS.length; i += 1) if (y < rowSpan(i)[1]) return i; return ROWS.length - 1; };
  plot.addEventListener('pointermove', (e) => { if (!geo || moving || e.pointerType === 'touch') return; keyed = false; const r = plot.getBoundingClientRect(); hold(columnAt(e.clientX - r.left), rowAt(e.clientY - r.top)); });
  plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !keyed) hold(-1); });
  // By touch the first press reads the column and the second, on the same one, opens it.
  plot.addEventListener('click', (e) => {
    if (e.pointerType !== 'touch') return;
    const r = plot.getBoundingClientRect(), i = columnAt(e.clientX - r.left), k = rowAt(e.clientY - r.top);
    if (i >= 0 && i === now) return;
    e.preventDefault(); e.stopPropagation();
    hold(i, k);
  }, true);
  plot.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !geo) return;
    if (e.key === 'Escape') { if (now < 0) return; e.stopPropagation(); hold(-1); return; }
    if (e.key === 'Enter' && now >= 0) { e.preventDefault(); go.click(); return; }
    const where = geo.order.indexOf(now), step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], turn = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (step === undefined && turn === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    keyed = true;
    if (now < 0) { hold(geo.order[0], 0); return; }
    if (turn) hold(now, Math.max(0, Math.min(ROWS.length - 1, row + turn)));
    else hold(geo.order[e.key === 'Home' ? 0 : e.key === 'End' ? total - 1 : Math.max(0, Math.min(total - 1, where + step))], row);
  });
  plot.addEventListener('blur', () => { if (keyed) { keyed = false; hold(-1); } });

  let size = '';
  const watch = new ResizeObserver(() => { const next = `${plot.clientWidth}x${window.innerHeight}`; if (plot.clientWidth && next !== size) { size = next; moving?.cancel(); moving = null; build(); } });
  let unseen = () => {};
  return {
    el,
    start() {
      rest();
      watch.observe(plot);
      // Once, when first seen: the functions that call a contract are drawn over all of them.
      unseen = whenSeen(plot, () => {
        if (memory.seen || reduced()) { memory.seen = true; return; }
        memory.seen = true;
        tween((k) => { columns.forEach((g, i) => g.querySelector('.cov-calls').setAttribute('height', Math.max(1, calling(all[i]) * geo.per * k))); }, { ms: 900, ease: EASE.out });
      }, { share: 0.3 });
    },
    destroy() { watch.disconnect(); unseen(); moving?.cancel(); },
  };
}
