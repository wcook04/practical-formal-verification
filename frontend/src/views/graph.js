// Linked records: one record in the middle, everything linked to it on both
// sides in groups that say what the link means, each tied to it by a line.
// Choosing a record puts that one in the middle. With more than one step the
// links between the other records follow below. What a link means and what a
// record is called are in links.js.

import { apiPath, getEnvelope, latestOnly, withQuery } from '../api.js';
import { at } from '../base.js';
import { listbox, numberField, segmented } from '../controls.js';
import { getModel } from '../data.js';
import { backingGlyph, contractGlyph, copyButton, h, put, svg } from '../dom.js';
import { BACKING_OF, count, setLabels, sourceHref } from '../evidence.js';
import { OWN_KINDS, backToLinks, bySource, componentLinks, linkGroups, linkKinds, linkWords, provedLinks, recordName, twoSides, typeWords } from '../links.js';
import { EASE, MS, reduced, tween, whenSeen } from '../motion.js';
import { openingWords } from '../program.js';
import { tieData } from '../programpaint.js';
import { backWords, contractHref, safeBack } from '../rattle.js';
import { failure } from './component.js';
import { backPill, codeName } from './contractparts.js';
import { searchBox } from './listparts.js';

const BY = [['proof', 'Proved code, or its rules'], ['person', 'Written down by a person'], ['file', 'Code, settings or a saved result']];

export async function mountGraph(root, { url, navigate, signal }) {
  const page = h('div', { class: 'page ln' }, h('p', { class: 'muted', role: 'status' }, 'Loading the links…'));
  root.append(page);
  const params = {
    // The data calls a component an organ; an address may use either word.
    type: (url.searchParams.get('type') || 'organ').replace(/^component$/, 'organ'), id: url.searchParams.get('id') || '',
    depth: url.searchParams.get('depth') || '1', max_edges: url.searchParams.get('max_edges') || '100',
    direction: url.searchParams.get('direction') || 'both', edge_kind: url.searchParams.get('edge_kind') || '',
  };
  let meta, model;
  try {
    const [m, all] = await Promise.all([getEnvelope('/api/v1', { signal }), getModel({ signal })]);
    meta = m.data; model = all; setLabels(model.filters);
  } catch (error) { if (!signal?.aborted) put(page, failure(error, params.id)); return () => {}; }
  if (signal?.aborted) return () => {};
  if (!params.id) return landing(page, model);

  const limits = meta.limits || { graph_depth: 3, graph_edges: 500 };
  const given = url.searchParams.get('from'), from = safeBack(given) || backToLinks(given);
  const me = recordName(params.type, params.id, model);
  const what = typeWords(params.type, params.type === 'doctrine_ref' ? model.ruleById.get(params.id)?.kind : null);
  document.title = `Linked to ${me.name} · Practical formal verification`;
  const own = pageOf(params.type, params.id);
  const here = () => withQuery('/graph', params);
  const startAt = (type, id) => withQuery('/graph', { type, id, from: here() });

  function pageOf(type, id) {
    if (type === 'organ' && model.byId.has(id)) return { href: `/components/${encodeURIComponent(id)}`, words: 'Open its page' };
    if (type === 'proof') return { href: `/proofs/${encodeURIComponent(id)}`, words: 'Open its page' };
    if (type === 'doctrine_ref' && model.ruleById.has(id)) return { href: `/#o=${encodeURIComponent(`rule:${id}`)}`, words: 'See it on the map' };
    if (['artifact', 'receipt', 'source_file'].includes(type)) { const href = sourceHref(model.source, id); return href ? { href, words: 'Read it', out: true } : null; }
    return null;
  }
  const testLink = (ref) => { const [path, name] = ref.split('::'), href = sourceHref(model.source, path); return h(href ? 'a' : 'span', href ? { href, target: '_blank', rel: 'noopener', title: path } : {}, codeName(name || path)); };
  const pageLink = (p, cls = '') => (p ? h('a', { class: cls, href: p.href, ...(p.out ? { target: '_blank', rel: 'noopener' } : { 'data-route': '' }) }, p.words, p.out ? ' ↗' : '') : null);

  // ---- The controls: how far, which way, what kind ----------------------------
  let wait = 0;
  const change = (key, value, later = false) => {
    params[key] = String(value);
    clearTimeout(wait);
    wait = setTimeout(() => { history.replaceState(history.state, '', at(withQuery('/graph', from ? { ...params, from } : params))); load(); }, later ? 420 : 0);
  };
  const controls = h('div', { class: 'ln-controls', role: 'group', 'aria-label': 'Which links to show' },
    h('div', { class: 'ln-control' }, h('span', {}, 'Steps away'), segmented({ value: params.depth, label: 'Steps away', options: Array.from({ length: limits.graph_depth }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), onChange: (v) => change('depth', v) })),
    h('div', { class: 'ln-control' }, h('span', {}, 'Links'), segmented({ value: params.direction, label: 'Direction of the links', options: [{ value: 'both', label: 'both ways' }, { value: 'out', label: 'from it' }, { value: 'in', label: 'to it' }], onChange: (v) => change('direction', v) })),
    listbox({ value: params.edge_kind, label: 'Kind of link', prefix: 'Kind of link:', options: [{ value: '', label: 'every kind' }, ...linkKinds([...(params.type === 'organ' ? OWN_KINDS : []), ...(meta.graph?.edge_kinds || [])]).map((k) => ({ value: k, label: linkWords(k).name }))], onChange: (v) => change('edge_kind', v) }),
    h('div', { class: 'ln-control' }, h('span', {}, 'At most'), numberField({ value: Math.max(1, Math.min(limits.graph_edges, Number(params.max_edges) || 100)), min: 1, by: 25, max: limits.graph_edges, label: 'links to show', onChange: (v) => change('max_edges', v, true) }), h('span', {}, 'links')));

  const out = h('div', { class: 'ln-out' });
  const component = params.type === 'organ' ? model.byId.get(params.id) : null;
  put(page,
    h('div', { class: 'pg-top' },
      from ? backPill(from, backToLinks(from) ? recordName(new URLSearchParams(from.split('?')[1]).get('type') || 'organ', new URLSearchParams(from.split('?')[1]).get('id') || '', model).name : component && from.startsWith(`/components/${encodeURIComponent(component.id)}`) ? component.title : backWords(from))
        : component || params.type === 'proof' ? backPill(own.href, me.name) : null,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('a', { href: '/graph', 'data-route': '' }, 'Linked records'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('span', { class: 'ln-id' }, codeName(params.id), copyButton(params.id, 'Copy ID')))),
    h('header', { class: 'ln-head' }, h('h1', { class: 'page-title' }, `Records linked to ${me.name}`)),
    controls, out);

  const run = latestOnly();
  let figure = null;
  async function load() {
    out.classList.add('is-loading');
    if (!out.firstChild) put(out, h('p', { class: 'muted', role: 'status' }, 'Loading the links…'));
    let env;
    try {
      // The server's graph holds no contracts: a component's own record does, with its Dafny proof and the tests of it.
      const mine = component && OWN_KINDS.includes(params.edge_kind);
      const [graph, proved] = await run((s) => Promise.all([getEnvelope(withQuery(apiPath('graph'), mine ? { ...params, edge_kind: '' } : params), { signal: s }),
        component && params.direction !== 'in' && (mine || !params.edge_kind) ? getEnvelope(apiPath('components', component.id), { signal: s }).then(({ data }) => provedLinks(component.id, data).filter((e) => !mine || e.kind === params.edge_kind)) : []]));
      const edges = [...proved, ...(mine ? [] : graph.data.edges)];
      env = { ...graph, data: { ...graph.data, edges, nodes: mine ? { length: proved.length + 1 } : { length: graph.data.nodes.length + proved.length }, truncated: !mine && graph.data.truncated } };
    } catch (error) {
      if (signal?.aborted || error.kind === 'aborted') return;
      out.classList.remove('is-loading');
      const box = failure(error, params.id);
      if (error.kind === 'not_found') {
        box.querySelector('h1').textContent = 'No record with this ID';
        const lede = box.querySelector('.page-lede'); if (lede) lede.textContent = `There is no ${what} with the ID “${params.id}”.`;
        box.append(h('p', {}, h('a', { href: '/graph', 'data-route': '' }, 'Choose from every component and proof')));
      }
      if (error.kind === 'request') {
        box.querySelector('h1').textContent = 'The server could not use these settings';
        box.append(h('button', { type: 'button', class: 'btn', onclick: () => navigate(withQuery('/graph', { type: params.type, id: params.id }), { replace: true }) }, 'Reset the settings'));
      }
      figure?.destroy(); figure = null;
      page.querySelector('.ln-head').hidden = true;
      put(out, box);
      return;
    }
    if (signal?.aborted) return;
    figure?.destroy();
    out.classList.remove('is-loading');
    page.querySelector('.ln-head').hidden = false;
    figure = draw(env.data, env.revision);
    put(out, figure.el);
    figure.mount();
  }

  function draw(g, revision) {
    const { groups, further } = linkGroups(g);
    const narrow = groups.reduce((n, x) => n + x.links.length, 0);
    const rows = [];
    const record = (type, id, refKind, cls) => {
      const n = recordName(type, id, model, refKind);
      return h('a', { class: cls, href: startAt(type, id), 'data-route': '', title: n.exact || id }, n.code ? codeName(n.name) : n.name);
    };
    // One link in the drawing: the other record, tied to the middle.
    const row = (link, by) => {
      const known = recordName(link.type, link.id, model, link.refKind), n = link.name ? { ...known, name: link.name, code: false } : known, href = link.type === 'contract' ? null : pageOf(link.type, link.id);
      const el = h('li', { class: `ln-row by--${by}` }, h('span', { class: 'ln-mark' }, mark(link.type, link, model)),
        h('div', { class: 'ln-row__words' }, link.type === 'contract' ? h('a', { class: 'ln-row__a', href: contractHref(link.id, here()), 'data-route': '' }, n.name)
          : link.name ? h('a', { class: 'ln-row__a', href: startAt(link.type, link.id), 'data-route': '' }, n.name) : record(link.type, link.id, link.refKind, 'ln-row__a'),
          h('p', { class: 'ln-row__sub' }, link.refKind ? h('span', {}, typeWords(link.type, link.refKind)) : null, link.type === 'organ' && model.byId.has(link.id) ? h('span', {}, openingWords(model.byId.get(link.id)).opening) : null, link.type === 'contract' ? h('code', {}, ...breaks(link.id)) : link.name ? h('span', {}, known.name) : sub(link, n) ? h('code', {}, ...breaks(sub(link, n))) : null, pageLink(href, 'ln-row__page')),
          link.tests ? h('p', { class: 'ln-row__tests' }, link.tests.length === 1 ? 'Its test: ' : `Its ${link.tests.length} tests: `, link.tests.flatMap((t, i) => [i ? ', ' : null, testLink(t)])) : null));
      const r = { el, by, dot: el.firstChild };
      el.addEventListener('pointerenter', () => light(r)); el.addEventListener('pointerleave', () => light(null));
      el.addEventListener('focusin', () => light(r)); el.addEventListener('focusout', () => light(null));
      rows.push(r);
      return el;
    };
    const group = (x) => { const w = linkWords(x.kind); return h('section', { class: `ln-group by--${w.by}` }, h('h3', {}, x.title, ' ', h('span', { class: 'ln-n' }, String(x.links.length))), w.plain ? h('p', { class: 'ln-say' }, w.plain) : null, h('ul', {}, x.links.map((l) => row(l, w.by)))); };
    const [left, right] = twoSides(groups, (x) => 1.6 + (linkWords(x.kind).plain ? 1 : 0) + x.links.length);
    const about = component ? openingWords(component).opening : params.type === 'proof' ? model.kernelById.get(params.id)?.statement : params.type === 'doctrine_ref' ? model.ruleById.get(params.id)?.plain : null;
    const card = h('div', { class: 'ln-card' }, h('span', { class: 'ln-card__mark' }, mark(params.type, { id: params.id }, model)),
      h('p', { class: 'ln-card__type' }, what), h('p', { class: 'ln-card__name' }, me.code ? codeName(me.name) : me.name),
      about ? h('p', { class: 'ln-card__about' }, about) : null, pageLink(own, 'btn btn--small'));
    const ties = svg('svg', { class: 'ln-ties', 'aria-hidden': 'true', focusable: 'false' });
    const side = (list, cls) => h('div', { class: `ln-side ln-side--${cls}` }, list.map(group));
    const sides = [side(left, 'left'), side(right, 'right')];
    const stage = h('div', { class: `ln-stage${right.length ? '' : ' is-one'}` }, ties, h('div', { class: 'ln-middle' }, card), sides);

    let lit = null, seen = reduced() ? 1 : 0, frame = 0, unseen = null;
    function light(r) { if (lit === r) return; lit?.el.classList.remove('is-lit'); lit = r; r?.el.classList.add('is-lit'); paint(); }
    function paint() {
      frame = 0;
      // The card stands in the middle of the window for as long as its links do.
      card.style.setProperty('--at', `${Math.max(84, Math.round((innerHeight - card.offsetHeight) / 2))}px`);
      const box = stage.getBoundingClientRect(), c = card.getBoundingClientRect();
      if (!box.width || getComputedStyle(ties).display === 'none') return;
      ties.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`); ties.setAttribute('width', box.width); ties.setAttribute('height', box.height);
      const sorted = [[], []];
      for (const r of rows) { const b = r.dot.getBoundingClientRect(); sorted[sides[0].contains(r.el) ? 0 : 1].push([r, b]); }
      // Each line leaves the card at its own height, in the order of the rows.
      put(ties, sorted.flatMap((list, k) => list.map(([r, b], i) => {
        const x1 = (k ? c.right : c.left) - box.left, y1 = c.top - box.top + c.height * (0.12 + 0.76 * (i + 0.5) / list.length);
        const x2 = (k ? b.left - 5 : b.right + 5) - box.left, y2 = b.top + b.height / 2 - box.top;
        return svg('path', { class: `ln-tie by--${r.by}${r === lit ? ' is-lit' : ''}`, d: tieData(x1, y1, x2, y2), pathLength: 1, 'stroke-dasharray': seen < 1 ? `${seen} 1` : null });
      })));
    }
    const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const size = new ResizeObserver(ask);

    const beyond = further.length ? h('section', { class: 'ln-further' },
      h('h2', { class: 'pg-h' }, 'Links between the other records ', h('span', { class: 'pg-h__n' }, String(g.edges.length - narrow))),
      h('div', { class: 'ln-cols' }, further.map((x) => { const w = linkWords(x.kind); return h('section', { class: `ln-group by--${w.by}` }, h('h3', {}, x.title, ' ', h('span', { class: 'ln-n' }, String(x.links.length))),
        h('div', { class: 'ln-pairs' }, (bySource(x.links)?.map((list) => h('div', { class: 'ln-from' }, h('p', {}, record(list[0].from_type, list[0].from, null), ` ${w.between}`), h('ul', {}, list.map((e) => h('li', { class: 'ln-pair' }, record(e.to_type, e.to, e.ref_kind))))))
          ?? h('ul', {}, x.links.map((e) => h('li', { class: 'ln-pair' }, record(e.from_type, e.from, null), h('span', {}, ` ${w.between} `), record(e.to_type, e.to, e.ref_kind))))))); }))) : null;
    const used = new Set(rows.map((r) => r.by));
    const el = h('div', {},
      h('div', { class: 'ln-say-all' },
        g.truncated ? h('p', { class: 'ln-cut', role: 'status' }, h('strong', {}, `Truncated at ${g.max_edges} edges. `), 'There are more links within this many steps, so this is not all of them. Raise the limit or choose one kind of link.')
          : h('p', { class: 'pg-note', role: 'status' }, `${count(g.edges.length, 'link')} between ${count(g.nodes.length, 'record')}, ${g.depth === 1 ? 'one step away' : `up to ${g.depth} steps away`}. Choose a record to put it in the middle.`),
        rows.length ? h('p', { class: 'ln-key' }, BY.filter(([id]) => used.has(id)).map(([id, w]) => h('span', { class: `ln-key__item by--${id}` }, w))) : null),
      h('div', { class: 'edge-groups' }, rows.length ? stage : h('p', { class: 'state' }, 'Nothing links to this record with these settings.'), beyond),
      h('p', { class: 'pg-note ln-foot' }, `From the snapshot ${revision.slice(0, 12)}. A link shows that one record names another. It does not show that anything was run or proved.`));
    return {
      el,
      mount() {
        if (!rows.length) return;
        paint(); size.observe(stage); size.observe(card);
        addEventListener('scroll', ask, { passive: true });
        if (seen < 1) unseen = whenSeen(stage, () => { unseen = tween((k) => { seen = k; paint(); }, { ms: MS.step, ease: EASE.move }); }, { share: 0.02 });
      },
      destroy() { size.disconnect(); cancelAnimationFrame(frame); removeEventListener('scroll', ask); if (typeof unseen === 'function') unseen(); else unseen?.cancel(); },
    };
  }

  load();
  const dispose = () => { run.abort(); clearTimeout(wait); figure?.destroy(); };
  signal?.addEventListener('abort', dispose, { once: true });
  return dispose;
}

// ---- With no record chosen: every component and proof, to start from --------------
const PARTS = [['contracts', 'contracts it calls'], ['proofs', 'its Dafny proof'], ['rules', 'design rules it cites'], ['notes', 'notes about it'], ['connections', 'declared connections'], ['tasks', 'task types that list it'], ['results', 'saved results'], ['own', 'its claim, file and family']];
function landing(page, model) {
  document.title = 'Linked records · Practical formal verification';
  const all = model.components.map((c) => ({ c, ...componentLinks(c, model) })).sort((a, b) => b.total - a.total || a.c.title.localeCompare(b.c.title));
  const most = all[0].total;
  const items = [];
  const item = (el, words) => { items.push({ el, words: words.toLowerCase() }); return el; };
  const bars = all.map(({ c, total, parts }) => item(h('li', {}, h('a', { class: 'ln-bar', href: withQuery('/graph', { type: 'organ', id: c.id }), 'data-route': '', 'aria-label': `${c.title}: ${count(total, 'link')}, ${parts.map((p) => p.words).join(', ')}` },
    h('span', { class: 'ln-bar__name' }, c.title), h('span', { class: 'ln-bar__track' }, h('span', { class: 'ln-bar__line', style: `width:calc((100% - 2rem) * ${(total / most).toFixed(4)})` }, parts.map((p) => h('i', { class: `is-${p.id}`, style: `flex-grow:${p.n}` }))), h('span', { class: 'ln-bar__n' }, String(total))))), `${c.title} ${c.id} ${c.does || ''}`));
  const proofs = model.kernels.map((k) => item(h('li', {}, h('a', { href: withQuery('/graph', { type: 'proof', id: k.id }), 'data-route': '' }, recordName('proof', k.id, model).name)), `${recordName('proof', k.id, model).name} ${k.id}`));
  const rules = [...model.rules].sort((a, b) => b.citedBy.length - a.citedBy.length).map((r) => item(h('li', {}, h('a', { href: withQuery('/graph', { type: 'doctrine_ref', id: r.id }), 'data-route': '' }, r.title), h('span', { class: 'ln-n' }, String(r.citedBy.length || ''))), `${r.title} ${r.id}`));
  const none = h('p', { class: 'state', hidden: true }, 'No component, proof or design rule has these words.');
  const find = searchBox({ id: 'ln-find', value: '', label: 'Find a component, proof or design rule', placeholder: 'Find a component, proof or design rule', onSearch: (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let left = 0;
    for (const it of items) { const ok = words.every((w) => it.words.includes(w)); it.el.hidden = !ok; if (ok) left += 1; }
    for (const s of page.querySelectorAll('.ln-start section')) s.hidden = !s.querySelector('li:not([hidden])');
    none.hidden = left > 0;
  } });
  const part = (cls, title, note, list) => h('section', { class: cls }, h('h2', { class: 'pg-h' }, title), note, list);
  // The bars count the links in one ink; the parts of each count are a press away.
  const key = h('p', { class: 'ln-key ln-key--parts', hidden: true }, PARTS.map(([id, w]) => h('span', { class: `is-${id}` }, w)));
  const list = h('ol', { class: 'ln-bars' }, bars);
  const show = segmented({ value: 'number', label: 'What the bars show', options: [{ value: 'number', label: 'Number of links' }, { value: 'parts', label: 'What they lead to' }], onChange: (v) => { list.classList.toggle('has-parts', v === 'parts'); key.hidden = v !== 'parts'; } });
  put(page,
    h('div', { class: 'pg-top' }, h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, 'Linked records'))),
    h('header', { class: 'ln-head ln-first' }, h('h1', { class: 'page-title' }, 'What each record is linked to'),
      h('p', { class: 'ln-lede' }, 'A record is the project’s entry for one thing: a program, a proof, a design rule, a file or a saved result. Choose one to see every record it is linked to, drawn around it.'),
      find.el), none,
    h('div', { class: 'ln-start' },
      part('ln-start__bars', [String(all.length), ' components, most links first'], h('div', { class: 'ln-show' }, show, key), list),
      h('div', { class: 'ln-start__more' },
        part('', [String(proofs.length), ' Dafny proofs'], null, h('ul', { class: 'ln-list' }, proofs)),
        part('', [String(rules.length), ' design rules'], h('p', { class: 'pg-note' }, 'The number is how many components cite the rule.'), h('ul', { class: 'ln-list' }, rules)))));
  return () => find.stop();
}

// ---- Small parts ---------------------------------------------------------------------
const breaks = (text) => String(text).split(/(?<=[/_.])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
/** What the second line of a row adds: a file's folder, a design rule's number. */
function sub(link, n) {
  if (!n.code) return /^(AX|AP|P)-\d+$/.test(n.exact) ? n.exact : '';
  const path = n.exact.split(/#|::/)[0];
  return path.includes('/') ? path.slice(0, path.replace(/\/$/, '').lastIndexOf('/') + 1) : '';
}
function mark(type, link, model) {
  const draw = (...kids) => svg('svg', { viewBox: '-10 -10 20 20', 'aria-hidden': 'true', focusable: 'false' }, ...kids);
  if (type === 'organ') return backingGlyph(BACKING_OF[model.byId.get(link.id)?.evidenceClass] || 'unknown', 'mark');
  if (type === 'contract') return contractGlyph(link.contract);
  if (type === 'proof' || type === 'specification' || type === 'subclaim') return draw(svg('circle', { r: 7.5, class: 'is-line' }), type === 'proof' ? svg('circle', { r: 3.2, class: 'is-fill' }) : null);
  if (type === 'claim') return draw(svg('circle', { r: 7, class: 'is-fill' }));
  if (type === 'doctrine_ref') return draw(svg('path', { d: 'M0 -8.5L8.5 0L0 8.5L-8.5 0z', class: 'is-line' }));
  if (type === 'route') return draw(svg('path', { d: 'M-8 -6H2L8 0L2 6H-8z', class: 'is-line' }));
  if (type === 'family') return draw([[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]].map(([cx, cy]) => svg('circle', { cx, cy, r: 3.2, class: 'is-fill' })));
  return draw(svg('path', { d: 'M-6.5 -8.5H2.5L6.5 -4.5V8.5H-6.5z', class: 'is-line' }), svg('path', { d: 'M-3 -1H3M-3 3H3', class: 'is-line' }));
}
