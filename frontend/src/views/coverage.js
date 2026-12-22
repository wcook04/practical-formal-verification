// Coverage: what is proved, what is only run, and what is taken on trust.
// First every Python function of the components on one scale, with the ones
// that call a proved contract lit and the sentence that none of them is
// itself proved. Then the four standings, each with its own number, mark and
// picture: a filled mark is a proof, an outlined one something that was run,
// a dashed one nothing at all. Then the contracts of each component on an
// axis of their own, and the components that differ. What may be said is set
// down in docs/guides/what-is-proved.md; every number is counted from the
// served records.

import { segmented } from '../controls.js';
import { getModel } from '../data.js';
import { h, put, svg } from '../dom.js';
import { count, setLabels } from '../evidence.js';
import { withTerms } from '../glossary.js';
import { byFamily, selectComponents } from '../lists.js';
import { EASE, reduced, tween } from '../motion.js';
import { loadRattle } from '../rattle.js';
import { failure } from './component.js';
import { functionBar } from './function-bar.js';
import { dafnyRing, familyWords } from './listparts.js';

const number = (n) => Number(n ?? 0).toLocaleString('en-GB');
const hrefOf = (c) => `/components/${encodeURIComponent(c.id)}?${new URLSearchParams({ from: '/coverage' })}`;
const proofHref = (id) => `/proofs/${encodeURIComponent(id)}?${new URLSearchParams({ from: '/coverage' })}`;
const bodies = (c) => c.rattle?.functionBodies || 0;
const calling = (c) => c.rattle?.withContract || 0;
const contracts = (c) => c.rattle?.contracts || 0;
const sum = (list, of) => list.reduce((n, c) => n + of(c), 0);

export async function mountCoverage(root, { signal, memory = {} } = {}) {
  const page = h('div', { class: 'page page--wide cov' }, h('p', { class: 'muted', role: 'status' }, 'Loading the checks…'));
  root.append(page);
  let model, rules;
  try {
    const [m, rattle] = await Promise.all([getModel({ signal }), loadRattle({ signal })]);
    model = m;
    rules = rattle?.data?.rule_index || [];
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
  const rule = new Map(rules.map((r) => [r.name, r]));
  // Of each component's contracts, the ones that the rerun of its public example reached.
  const reached = new Map();
  for (const r of rules) if (r.owner_type === 'component' && r.in_ordinary_replay === true) reached.set(r.owner_id, (reached.get(r.owner_id) || 0) + 1);
  const n = {
    functions: sum(all, bodies), calling: sum(all, calling), component: sum(all, contracts), contracts: model.rattle?.totals?.contracts ?? rules.length,
    reached: [...reached.values()].reduce((a, b) => a + b, 0), kernels: model.kernels.length, cores: model.cores.length,
  };
  n.shared = n.contracts - n.component;
  const dafny = all.filter((c) => c.checks.proof), lean = all.filter((c) => c.checks.lean), single = all.filter((c) => c.checks.backends === false);
  const twice = total - single.length;

  const bar = functionBar({
    components: all.map((c) => ({ id: c.id, title: c.title, family: c.family, functions: bodies(c), calling: calling(c) })), families, memory, signal, hrefOf,
    asked: (name) => rule.get(name)?.question || '', kindOf: (name) => rule.get(name)?.kind || 'shared',
  });
  const chart = contractChart({ all, families, reached, memory, n });

  /* ---- The four standings ------------------------------------------------------ */
  const way = (id, mark, name, figure, unit, words, picture) => h('li', { class: `way way--${id}` },
    h('span', { class: 'way__mark', 'aria-hidden': 'true' }, mark),
    h('div', { class: 'way__name' }, h('h2', { class: 'way__title' }, name)),
    h('p', { class: 'way__n' }, h('b', { class: 'figures' }, figure), h('span', {}, unit)),
    words ? h('p', { class: 'way__words' }, words) : null, picture);
  const square = (cls) => h('i', { class: `covm ${cls}` });
  const ways = h('ol', { class: 'ways', 'aria-label': 'What is proved, what is run and what is trusted, with counts' },
    way('rattle', square('is-proof'), 'Proved in Rattle', number(n.contracts), 'contracts',
      withTerms(`Each {contract} holds for every Boolean and every whole number up to 4,294,967,295 (u32) it can be given, with no {precondition}. ${number(n.component)} are in components, ${n.shared} in shared code.`),
      dots(n.contracts, { split: n.component, cls: 'is-proof', label: '' })),
    way('dafny', dafnyRing(18), 'Proved in Dafny', String(n.kernels + n.cores), 'computations',
      withTerms(`Larger pieces of work, such as ranking or packing, proved in {dafny|Dafny}. ${n.kernels} are in components and ${n.cores} in shared code. Some have preconditions.`),
      h('span', { class: 'way__rings', 'aria-hidden': 'true' }, Array.from({ length: n.kernels }, () => dafnyRing(18)), h('i', { class: 'way__gap' }), Array.from({ length: n.cores }, () => dafnyRing(18)))),
    way('run', square('is-run'), 'Run and compared', String(twice), `of ${total} components`,
      withTerms(`Each was {replay|rerun} twice, with the generated {generated|Python version} and with the {backend|compiled library}, and accepted both times. In one recorded run the public examples reached ${number(n.reached)} of the ${number(n.component)} contracts in components. Only tests reach the other ${number(n.component - n.reached)}.`),
      h('span', { class: 'way__runs' }, dots(total, { split: total, cls: 'is-run', not: single.length }),
        h('span', { class: 'way__share', role: 'img', 'aria-label': `${n.reached} contracts reached by the public examples, ${n.component - n.reached} only by tests` },
          h('span', { style: `flex-grow:${n.reached}` }, `${number(n.reached)} by public examples`), h('span', { class: 'is-less', style: `flex-grow:${n.component - n.reached}` }, `${number(n.component - n.reached)} by tests`)))),
    way('trust', square('is-none'), 'Trusted without proof', String(TRUSTED.length), 'parts of the system',
      null,
      h('ul', { class: 'way__trust' }, TRUSTED.map((t) => h('li', {}, t)))),
    h('li', { class: 'way way--whole' }, h('span', { class: 'way__mark', 'aria-hidden': 'true' }, square('is-none')), h('h2', { class: 'way__title' }, 'Proved end to end'), h('p', { class: 'way__none' }, h('b', {}, 'None.'), ' No component is proved from the files it opens to the result it writes.')));

  /* ---- The components that differ ------------------------------------------------- */
  const names = (list) => h('ul', { class: 'cov-names' }, list.map((c) => h('li', {}, h('a', { href: hrefOf(c), 'data-route': '' }, c.title), does(c) ? h('span', { class: 'cov-names__does' }, does(c)) : null)));
  const few = (id, title, words, list) => h('section', { class: 'cov-few', id }, h('h3', {}, title), h('p', {}, withTerms(words)), list);

  put(page,
    h('header', { class: 'cov-head' },
      h('h1', { class: 'page-title' }, 'What is proved, what is run and what is trusted'),
      h('p', { class: 'page-lede cov-lede' }, h('strong', {}, 'No Python function body is itself proved.'), ...[withTerms(` The ${total} {component|components} hold ${number(n.functions)} {function|Python functions}, and some of them call small functions that are {proved}.`)].flat())),
    h('div', { class: 'cov-first' }, bar.el, ways),
    chart.el,
    h('p', { class: 'cov-shared' }, 'Shared code has ', h('a', { href: '/contracts?family=shared', 'data-route': '' }, `${n.shared} more contracts`), ` and ${n.cores} more Dafny proofs: `,
      model.cores.map((c, i) => [i ? ', ' : '', h('a', { href: proofHref(c.proofId || c.id), 'data-route': '' }, CORES[c.id.split('::').at(-1)] || c.id.split('::').at(-1).replaceAll('_', ' '))]), '.'),
    h('section', { class: 'cov-exceptions', 'aria-labelledby': 'h-few' }, h('h2', { class: 'pg-h', id: 'h-few' }, 'Where the components differ'),
      h('div', { class: 'cov-fews' },
        few('s-dafny', `${dafny.length} also contain a computation proved in Dafny`, 'The prover rejected every {mutant|broken copy} tried, and the component calls the Python that Dafny generated from the proof.', names(dafny)),
        h('div', {}, few('s-not-both', `${single.length} were not rerun with both versions of Rattle`, `For these ${single.length}, the rerun covers only their recorded details or their build.`, names(single)),
          few('s-lean', `${lean.length} ran Lean on example proofs`, '{lean|Lean} checks mathematical proofs. Its result is saved with the component. The proof is about the mathematics in the example, so it does not cover the component’s own code.', names(lean))))));
  bar.start();
  chart.start();
  return () => { bar.destroy(); chart.destroy(); };
}

/** What a reader has to take as correct. Tests cover part of the first two. */
const TRUSTED = ['The Python that opens files, reads the inputs and calls the contracts', 'The script that translates the proved functions into Python', 'Rattle’s compiler and its proof checker', 'Dafny, its solver and its compiler to Python'];

/** The four Dafny proofs of the shared code, by what they work out. */
const CORES = { compatibility: 'whether an interface stays compatible', repair: 'which repair to choose', replay_admission: 'whether to accept a rerun', views: 'what a public view may show' };

/** The one sentence of what a component does, where its record has one. */
const does = (c) => (c.does && c.does !== c.summary ? c.does : '');

/** A field of small squares, one for each thing counted: `split` starts a second part, the last `not` are dashed. */
function dots(total, { split = total, cls, not = 0 }) {
  const small = total > 200, pitch = small ? 5 : 11, side = small ? 3.6 : 7.5, wide = 420, across = Math.floor(wide / pitch), gap = split < total ? 2 : 0;
  // Columns fill from the top, so a part's width is its share.
  const rows = small ? 11 : 3, place = (i) => { const late = i >= split, k = late ? i - split : i; return { x: ((late ? Math.ceil(split / rows) + gap : 0) + Math.floor(k / rows)) * pitch, y: (k % rows) * pitch }; };
  const w = place(total - 1).x + pitch, by = small ? Math.min(1, wide / w) : 1;
  if (small) return h('span', { class: 'way__dots', 'aria-hidden': 'true' }, svg('svg', { viewBox: `0 0 ${w} ${rows * pitch}`, width: w * by, height: rows * pitch * by, class: `covd ${cls}` },
    svg('path', { d: Array.from({ length: total }, (_, i) => { const p = place(i); return `M${p.x} ${p.y}h${side}v${side}h${-side}z`; }).join('') })));
  return h('span', { class: 'way__dots', 'aria-hidden': 'true' }, svg('svg', { viewBox: `0 0 ${across * pitch} ${Math.ceil(total / across) * pitch}`, width: across * pitch, height: Math.ceil(total / across) * pitch, class: `covd ${cls}` },
    Array.from({ length: total }, (_, i) => svg('rect', { x: (i % across) * pitch + 1, y: Math.floor(i / across) * pitch + 1, width: side, height: side, class: i >= total - not ? 'is-not' : '' }))));
}

/* ---- The contracts of each component ------------------------------------------- */

function contractChart({ all, families, reached, memory, n }) {
  const total = all.length, most = Math.max(...all.map(contracts)), got = (c) => reached.get(c.id) || 0;
  let sort = memory.sort === 'contracts' ? 'contracts' : 'family';
  let at = [], place = [], geo = null, now = -1, keyed = false, moving = null, columns = [];

  // A filled mark is a proof, an outlined one something that was run.
  const ROWS = [
    { id: 'dafny', name: 'Proved in Dafny', on: (c) => c.checks.proof === true, proof: true },
    { id: 'both', name: 'Rerun with both versions', on: (c) => c.checks.backends !== false },
    { id: 'lean', name: 'Lean run on example proofs', on: (c) => c.checks.lean === true },
  ];
  const readout = h('div', { class: 'cov-read', role: 'status', 'aria-live': 'polite' });
  const labels = h('div', { class: 'cov-labels' });
  const under = h('div', { class: 'cov-heads', 'aria-hidden': 'true' });
  const xTitle = h('p', { class: 'fld__xtitle' });
  const go = h('a', { class: 'cov-go', 'data-route': '', tabindex: '-1', 'aria-hidden': 'true', hidden: true });
  const drawing = svg('svg', { class: 'cov-svg', 'aria-hidden': 'true', focusable: 'false' });
  const plot = h('div', { class: 'cov-plot', tabindex: '0', role: 'application', 'aria-roledescription': 'chart of components',
    'aria-label': `The contracts of all ${total} components, one column each. Left and Right move from component to component, Enter opens it. The components page lists the same facts as rows.` }, drawing, go);
  const arrange = segmented({ value: sort, label: 'Sort the components by', options: [{ value: 'family', label: 'Family' }, { value: 'contracts', label: 'Contracts' }], onChange: (v) => { sort = v; memory.sort = v; hold(-1); positions(); walk(); } });
  const el = h('figure', { class: 'covfig', 'aria-labelledby': 'cov-title' },
    h('figcaption', { class: 'covfig__top' }, h('h2', { class: 'fld__title', id: 'cov-title' }, `The ${number(n.component)} contracts in the ${total} components`),
      h('div', { class: 'fld__sort' }, h('span', { class: 'fld__sortlabel', 'aria-hidden': 'true' }, 'Sorted by'), arrange)),
    readout, h('div', { class: 'covfig__stage' }, labels, plot, under, xTitle));

  function positions() {
    const gap = sort === 'family' ? Math.max(10, geo.width * 0.013) : 0, gaps = gap * (families.length - 1);
    const list = sort === 'family' ? all : [...all].sort((a, b) => contracts(b) - contracts(a) || a.title.localeCompare(b.title, 'en-GB'));
    // A small family keeps room for its name.
    const sizes = sort === 'family' ? families.map((f) => all.filter((c) => c.family === f).length) : [];
    const loose = (geo.width - gaps) / total, extra = sizes.map((k) => Math.max(0, 60 - gap - k * loose));
    const pitch = Math.min(26, (geo.width - gaps - extra.reduce((a, b) => a + b, 0)) / total);
    const stretch = sort === 'family' && pitch === 26 ? Math.max(0, (geo.width - gaps - extra.reduce((a, b) => a + b, 0) - 26 * total) / (families.length - 1)) : 0;
    geo.pitch = pitch;
    geo.order = [];
    place = new Array(total);
    const heads = [];
    let x = 0, last = null;
    for (const c of list) {
      if (sort === 'family' && c.family !== last) { if (last !== null) x += gap + stretch + extra[families.indexOf(last)]; last = c.family; heads.push({ f: c.family, x, w: 0 }); }
      const i = all.indexOf(c);
      place[i] = x;
      geo.order.push(i);
      x += pitch;
      if (heads.length) heads.at(-1).w = x - heads.at(-1).x;
    }
    put(under, heads.map((g, i) => h('span', { class: `cov-heads__one${i === heads.length - 1 ? ' is-last' : ''}`, style: `left:${g.x.toFixed(1)}px;width:${(i === heads.length - 1 ? g.w : heads[i + 1].x - g.x - 6).toFixed(1)}px` }, familyWords(g.f), ' ', h('span', { class: 'figures' }, String(all.filter((c) => c.family === g.f).length)))));
    xTitle.textContent = sort === 'family' ? 'Components, by family; in each family the one with most contracts first' : 'Components, most contracts first';
  }

  function build() {
    const width = plot.clientWidth, unit = width > 1700 ? 14 : 11, base = 8 + most * unit, row = 26;
    geo = { width, unit, base, marks: base + 16, height: base + 16 + row * ROWS.length };
    positions();
    at = [...place];
    drawing.setAttribute('viewBox', `0 0 ${width} ${geo.height}`);
    drawing.setAttribute('width', width);
    drawing.setAttribute('height', geo.height);
    const w = Math.max(3, geo.pitch - Math.max(1.5, geo.pitch * 0.18));
    const line = (y, cls = '') => svg('line', { x1: 0, x2: width, y1: y, y2: y, class: `cov-line ${cls}` });
    const mid = (k) => geo.marks + row * (k + 0.5), s = Math.min(w, 13);
    columns = all.map((c, i) => svg('g', { class: 'cov-col', transform: `translate(${place[i].toFixed(2)} 0)` },
      Array.from({ length: contracts(c) }, (_, k) => svg('rect', { x: 0, y: base - (k + 1) * unit + 0.75, width: w, height: unit - 1.5, rx: 1.5, class: `cov-cell${k < got(c) ? '' : ' is-tests'}` })),
      ROWS.map((r, k) => (!r.on(c) ? null : r.proof
        ? svg('g', { class: 'cov-ring', transform: `translate(${w / 2} ${mid(k)}) scale(${Math.min(0.85, (geo.pitch + 3) / 18)})` }, svg('circle', { r: 6.9 }), svg('circle', { r: 2.3, class: 'is-dot' }))
        : svg('rect', { x: (w - s) / 2 + 0.75, y: mid(k) - s / 2 + 0.75, width: s - 1.5, height: s - 1.5, class: 'cov-run' })))));
    put(drawing, svg('rect', { class: 'cov-band' }), [10, 20].filter((v) => v <= most).map((v) => line(base - v * unit, 'is-grid')), line(base, 'is-base'), ROWS.map((r, k) => line(geo.marks + row * k, 'is-row')), columns);
    put(labels,
      h('div', { class: 'cov-label', style: 'top:0' }, h('span', { class: 'cov-label__name' }, 'Contracts in the component'),
        h('span', { class: 'cov-key' }, h('span', {}, 'All are proved.'), h('span', {}, h('i', { class: 'cov-chip' }), `${number(n.reached)} reached by the public examples`), h('span', {}, h('i', { class: 'cov-chip is-tests' }), `${number(n.component - n.reached)} reached only by tests`))),
      ROWS.map((r, k) => h('div', { class: 'cov-label cov-label--row', style: `top:${geo.marks + row * k}px;height:${row}px` }, h('span', { class: 'cov-label__name' }, r.name), h('span', { class: 'cov-label__sub figures' }, `${all.filter(r.on).length} of ${total}`))),
      [0, 10, 20].filter((v) => v <= most).map((v) => h('span', { class: 'cov-tick figures', style: `top:${(base - v * unit).toFixed(1)}px` }, String(v))));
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

  function rest() {
    put(readout, h('p', { class: 'cov-read__title' }, 'One block, one contract. The marks under a column show what else its component has.'),
      h('p', { class: 'cov-read__say' }, 'A ring is a proof and an outlined square is something that was run. Point at a column, or use the arrow keys, to read one component.'));
  }
  function hold(i) {
    if (i === now && i >= 0) return;
    now = i;
    el.classList.toggle('has-one', i >= 0);
    go.hidden = i < 0;
    if (i < 0) { rest(); return; }
    const c = all[i], w = geo.pitch, less = contracts(c) - got(c), band = drawing.querySelector('.cov-band');
    for (const [k, v] of Object.entries({ x: place[i] - w * 0.09, y: 0, width: w, height: geo.height })) band.setAttribute(k, v);
    go.setAttribute('href', h('a', { href: hrefOf(c) }).getAttribute('href'));
    Object.assign(go.style, { left: `${place[i] - 1}px`, width: `${Math.max(w, 12)}px`, height: `${geo.height}px` });
    put(readout, h('p', { class: 'cov-read__title' }, h('strong', {}, c.title), ' ', does(c) ? h('span', { class: 'cov-read__does' }, does(c)) : null),
      h('p', { class: 'cov-read__say' }, `${count(contracts(c), 'contract')}, ${less ? `${less} of them reached only by tests` : 'all reached by the public example'}. ${calling(c)} of ${count(bodies(c), 'function')} ${calling(c) === 1 ? 'calls' : 'call'} one. `
        + `${c.checks.proof ? 'One computation proved in Dafny. ' : ''}${c.checks.backends === false ? 'Not rerun with both versions of Rattle.' : 'Rerun with both versions of Rattle.'}${c.checks.lean ? ' Runs Lean on example proofs.' : ''}`));
  }
  function columnAt(x) {
    let best = -1, d = Infinity;
    place.forEach((p, i) => { const e = Math.abs(p + geo.pitch / 2 - x); if (e < d) { d = e; best = i; } });
    return d < geo.pitch * 0.5 + 9 ? best : -1;
  }
  plot.addEventListener('pointermove', (e) => { if (!geo || moving || e.pointerType === 'touch') return; keyed = false; hold(columnAt(e.clientX - plot.getBoundingClientRect().left)); });
  plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !keyed) hold(-1); });
  // By touch the first press reads the column and the second, on the same one, opens it.
  plot.addEventListener('click', (e) => {
    if (e.pointerType !== 'touch') return;
    const i = columnAt(e.clientX - plot.getBoundingClientRect().left);
    if (i >= 0 && i === now) return;
    e.preventDefault(); e.stopPropagation();
    hold(i);
  }, true);
  plot.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !geo) return;
    if (e.key === 'Escape') { if (now < 0) return; e.stopPropagation(); hold(-1); return; }
    if (e.key === 'Enter' && now >= 0) { e.preventDefault(); go.click(); return; }
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    keyed = true;
    hold(geo.order[now < 0 || e.key === 'Home' ? 0 : e.key === 'End' ? total - 1 : Math.max(0, Math.min(total - 1, geo.order.indexOf(now) + step))]);
  });
  plot.addEventListener('blur', () => { if (keyed) { keyed = false; hold(-1); } });

  let size = 0;
  const watch = new ResizeObserver(() => { if (plot.clientWidth && plot.clientWidth !== size) { size = plot.clientWidth; moving?.cancel(); moving = null; build(); } });
  return { el, start() { rest(); if (plot.clientWidth) { size = plot.clientWidth; build(); } watch.observe(plot); }, destroy() { watch.disconnect(); moving?.cancel(); } };
}
