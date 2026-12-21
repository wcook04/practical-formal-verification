// Related records: a bounded neighbourhood from the API, drawn round its
// starting node and listed in full beside the drawing. A node is named by its
// type and ID together; each edge kind keeps its name and, where the API
// gives one, its meaning. A truncated result says so and claims nothing
// about completeness.

import { apiPath, getEnvelope, latestOnly, withQuery } from '../api.js';
import { at } from '../base.js';
import { backingGlyph, copyButton, h, put, svg } from '../dom.js';
import { codeName } from './contractparts.js';
import { backWords, safeBack } from '../rattle.js';
import { BACKING_OF } from '../evidence.js';
import { failure } from './component.js';

const KIND_INK = {
  has_retained_formal_proof: 'red', binds_generated_executable: 'red', establishes_model_contract: 'red', has_formal_subclaim: 'red',
  specified_by: 'red', relies_on_trusted_host: 'red', consumed_at_runtime_hook: 'red', challenged_by_test: 'red',
  grounded_in_doctrine: 'azure', wires_to: 'azure', asserts_claim: 'azure', explained_by_primary_guide: 'azure',
};
const INK = { red: 'var(--home-ember)', azure: 'var(--weave-azure-glow)', ink: 'var(--edge)' };
const words = (k) => String(k || '').replace(/_/g, ' ');
// Record types in plain words; the API's own type stays in the URL.
const TYPE_WORDS = { organ: 'component', doctrine_ref: 'doctrine reference', receipt: 'saved result', artifact: 'saved file', subclaim: 'narrower claim' };
const typeWords = (t) => TYPE_WORDS[t] || words(t);

export async function mountGraph(root, { url, navigate, signal }) {
  const page = h('div', { class: 'page gr' });
  root.append(page);
  const params = {
    type: url.searchParams.get('type') || 'organ',
    id: url.searchParams.get('id') || '',
    depth: url.searchParams.get('depth') || '1',
    max_edges: url.searchParams.get('max_edges') || '100',
    direction: url.searchParams.get('direction') || 'both',
    edge_kind: url.searchParams.get('edge_kind') || '',
  };
  if (!params.id) {
    page.append(h('header', { class: 'pg-head' }, h('h1', { class: 'page-title' }, 'Related records')),
      h('p', { class: 'page-lede' }, 'Open this page from a component, proof or record to see what it connects to. ', h('a', { href: '/catalogue', 'data-route': '' }, 'Find a component'), '.'));
    return () => {};
  }
  let meta;
  try { meta = (await getEnvelope('/api/v1', { signal })).data; } catch (error) { if (signal?.aborted) return () => {}; page.append(failure(error, params.id)); return () => {}; }
  if (signal?.aborted) return () => {};
  const limits = meta.limits || { graph_depth: 3, graph_edges: 500 };
  const semantics = meta.graph?.edge_semantics || {};
  const select = (name, options, value) => h('select', { name, 'aria-label': name.replace(/_/g, ' ') }, options.map(([v, label]) => h('option', { value: v, selected: v === value ? 'selected' : null }, label)));
  const controls = h('form', { class: 'controls gr-controls', onsubmit: (e) => e.preventDefault() },
    h('label', {}, 'Steps ', select('depth', Array.from({ length: limits.graph_depth }, (_, i) => [String(i + 1), String(i + 1)]), params.depth)),
    h('label', {}, 'Direction ', select('direction', [['both', 'both'], ['out', 'outgoing'], ['in', 'incoming']], params.direction)),
    h('label', {}, 'Kind of link ', select('edge_kind', [['', 'any'], ...(meta.graph?.edge_kinds || []).map((k) => [k, words(k)])], params.edge_kind)),
    h('label', {}, 'At most ', h('input', { name: 'max_edges', type: 'number', min: 1, max: limits.graph_edges, value: params.max_edges, style: 'width:6em' }), ' edges'));
  const out = h('div', { class: 'gr-out' });
  const from = safeBack(url.searchParams.get('from'));
  const backTo = from || (params.type === 'organ' ? `/components/${encodeURIComponent(params.id)}` : params.type === 'proof' ? `/proofs/${encodeURIComponent(params.id)}` : null);
  page.append(
    h('div', { class: 'pg-top' },
      backTo ? h('a', { class: 'back-pill', href: backTo, 'data-route': '' }, h('span', { 'aria-hidden': 'true' }, '← '), from ? `Back to ${backWords(from, `the ${typeWords(params.type)}`)}` : `Back to the ${typeWords(params.type)}`) : null,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' }, h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, 'Related records'))),
    h('header', { class: 'pg-head' },
      h('p', { class: 'pg-kicker' }, `Related records of a ${typeWords(params.type)}`),
      h('h1', { class: 'page-title' }, `What links to this ${typeWords(params.type)}`),
      h('p', { class: 'pg-id' }, h('span', {}, `${typeWords(params.type).replace(/^./, (c) => c.toUpperCase())} ID`), codeName(params.id), copyButton(params.id, 'Copy ID')),
      h('p', { class: 'page-lede' }, `Everything linked to this ${typeWords(params.type)}, up to a few steps away, drawn round it and listed beside the drawing. Each link is labelled with what it means.`)),
    controls, out);
  const run = latestOnly();
  const dispose = () => run.abort();
  signal?.addEventListener('abort', dispose, { once: true });
  controls.addEventListener('change', () => {
    const form = new FormData(controls);
    for (const key of ['depth', 'direction', 'edge_kind', 'max_edges']) params[key] = String(form.get(key) || '');
    const n = Math.max(1, Math.min(limits.graph_edges, Number(params.max_edges) || 100));
    params.max_edges = String(n);
    history.replaceState(history.state, '', at(withQuery('/graph', from ? { ...params, from } : params)));
    load();
  });

  async function load() {
    put(out, h('p', { class: 'muted', role: 'status' }, 'Loading…'));
    let env;
    try {
      env = await run((signal) => getEnvelope(withQuery(apiPath('graph'), params), { signal }));
    } catch (error) {
      if (signal?.aborted || error.kind === 'aborted') return;
      const box = failure(error, params.id);
      if (error.kind === 'not_found') box.querySelector('h1').textContent = 'No record with this type and ID';
      if (error.kind === 'request') {
        box.querySelector('h1').textContent = 'The API could not use these settings';
        box.append(h('button', { type: 'button', class: 'btn', onclick: () => navigate(withQuery('/graph', { type: params.type, id: params.id }), { replace: true }) }, 'Reset the settings'));
      }
      put(out, box);
      return;
    }
    if (signal?.aborted) return;
    put(out, render(env.data, env.revision));
  }

  function render(g, revision) {
    const rootKey = `${g.root.type}|${g.root.id}`;
    const nodes = new Map(g.nodes.map((n) => [`${n.type}|${n.id}`, n]));
    const depthOf = new Map([[rootKey, 0]]);
    const adjacency = new Map();
    for (const e of g.edges) {
      const a = `${e.from_type}|${e.from}`, b = `${e.to_type}|${e.to}`;
      if (!adjacency.has(a)) adjacency.set(a, []);
      if (!adjacency.has(b)) adjacency.set(b, []);
      adjacency.get(a).push([b, e]);
      adjacency.get(b).push([a, e]);
    }
    const queue = [rootKey];
    while (queue.length) {
      const cur = queue.shift();
      for (const [next] of adjacency.get(cur) || []) if (!depthOf.has(next)) { depthOf.set(next, depthOf.get(cur) + 1); queue.push(next); }
    }
    // Ring 1 is grouped by the kind of edge that reaches it, so a kind reads as a sector.
    const first = [...depthOf.entries()].filter(([, d]) => d === 1).map(([k]) => k);
    const kindOf = (k) => (adjacency.get(k) || []).find(([o]) => o === rootKey)?.[1].kind || '';
    first.sort((a, b) => kindOf(a).localeCompare(kindOf(b)) || a.localeCompare(b));
    const pos = new Map([[rootKey, [0, 0]]]);
    const labelledFirst = first.length <= 40;
    const R1 = 200, R2 = 300, R3 = 360;
    first.forEach((k, i) => { const a = -Math.PI / 2 + (i + 0.5) * (Math.PI * 2 / Math.max(1, first.length)); pos.set(k, [Math.cos(a) * R1, Math.sin(a) * R1, a]); });
    for (const ring of [2, 3]) {
      const members = [...depthOf.entries()].filter(([, d]) => d === ring).map(([k]) => k);
      const parentAngle = (k) => {
        const p = (adjacency.get(k) || []).map(([o]) => pos.get(o)).find((q) => q && q[2] !== undefined);
        return p ? p[2] : 0;
      };
      members.sort((a, b) => parentAngle(a) - parentAngle(b));
      members.forEach((k, i) => {
        const a = -Math.PI / 2 + (i + 0.5) * (Math.PI * 2 / Math.max(1, members.length));
        const r = ring === 2 ? R2 : R3;
        pos.set(k, [Math.cos(a) * r, Math.sin(a) * r, a]);
      });
    }
    // The view box fits the outermost ring drawn, with room for the first ring's names.
    const outer = [...depthOf.values()].some((d) => d >= 3) ? R3 : [...depthOf.values()].some((d) => d === 2) ? R2 : R1;
    // First-ring names sit level beside their marks; on each side they are
    // spread to at least one line apart, so names near the top and bottom never overlap.
    const labelY = new Map();
    if (labelledFirst) {
      for (const side of [1, -1]) {
        const ks = first.filter((k) => (Math.cos(pos.get(k)[2]) >= 0 ? 1 : -1) === side)
          .sort((a, b) => pos.get(a)[1] - pos.get(b)[1]);
        let prev = -Infinity;
        for (const k of ks) {
          const y = Math.max(pos.get(k)[1] + 6, prev + 21);
          labelY.set(k, y); prev = y;
        }
      }
    }
    const lowest = Math.max(0, ...[...labelY.values()]);
    const vbW = 2 * Math.max(outer + 44, labelledFirst ? R1 + 330 : 0);
    const vbH = 2 * Math.max(outer + 44, lowest + 20);
    const fig = svg('svg', { class: 'graph-figure', viewBox: `${-vbW / 2} ${-vbH / 2} ${vbW} ${vbH}`, role: 'img', 'aria-label': `Records within ${g.depth} steps of ${typeWords(g.root.type)} ${g.root.id}. The list beside the drawing holds the same relations.` });
    for (const e of g.edges) {
      const a = pos.get(`${e.from_type}|${e.from}`), b = pos.get(`${e.to_type}|${e.to}`);
      if (!a || !b) continue;
      fig.append(svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: INK[KIND_INK[e.kind] || 'ink'], 'stroke-width': KIND_INK[e.kind] ? 1.2 : 0.8, opacity: 0.7,
        'stroke-dasharray': e.kind === 'wires_to' ? '4 3' : null }, svg('title', {}, `${words(e.kind)}: ${e.from_type} ${e.from} → ${e.to_type} ${e.to}`)));
    }
    const labelled = labelledFirst;
    for (const [k, p] of pos) {
      const n = nodes.get(k);
      const [type, id] = k.split('|');
      const isRoot = k === rootKey;
      const g1 = svg('g', { transform: `translate(${p[0]} ${p[1]})` }, svg('title', {}, `${typeWords(type)}: ${id}`));
      g1.append(nodeMark(type, n, isRoot));
      if (isRoot) {
        g1.append(svg('text', { x: 0, y: 30, 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 19 }, shortId(id)));
      } else if (depthOf.get(k) === 1 && labelled) {
        const right = Math.cos(p[2]) >= 0;
        const ly = (labelY.get(k) ?? p[1] + Math.sin(p[2]) * 12 + 5) - p[1];
        g1.append(svg('text', { x: right ? 11 : -11, y: ly, 'text-anchor': right ? 'start' : 'end', 'font-size': 18 }, shortId(id)));
      }
      fig.append(g1);
    }
    // The plain list: every returned relation, grouped by kind.
    const byKind = new Map();
    for (const e of g.edges) {
      if (!byKind.has(e.kind)) byKind.set(e.kind, []);
      byKind.get(e.kind).push(e);
    }
    const groups = h('div', { class: 'edge-groups' });
    for (const [kind, list] of [...byKind.entries()].sort()) {
      const ul = h('ul', { class: 'ref-list' });
      for (const e of list) {
        const fromRoot = `${e.from_type}|${e.from}` === rootKey;
        const toRoot = `${e.to_type}|${e.to}` === rootKey;
        const extra = e.ref_kind || e.role ? h('span', { class: 'gr-edge__role' }, e.ref_kind || e.role) : null;
        // A link from or to the starting record names only the other end, with an arrow for its direction.
        ul.append(h('li', { class: 'gr-edge' },
          fromRoot ? [h('span', { class: 'gr-edge__dir', title: `this ${typeWords(g.root.type)} ${words(kind)} it` }, '→'), endLink(e.to_type, e.to)]
            : toRoot ? [h('span', { class: 'gr-edge__dir', title: `it ${words(kind)} this ${typeWords(g.root.type)}` }, '←'), endLink(e.from_type, e.from)]
              : [h('span', { class: 'gr-edge__dir' }, '·'), h('span', {}, endLink(e.from_type, e.from), h('span', { class: 'muted' }, ` ${words(kind)} → `), endLink(e.to_type, e.to))],
          extra));
      }
      groups.append(h('section', { class: 'gr-group' },
        h('h3', { class: 'pg-sub' }, words(kind).replace(/^./, (c) => c.toUpperCase()), ' ', h('span', { class: 'pg-h__n' }, String(list.length))),
        typeof semantics[kind] === 'string' ? h('p', { class: 'pg-note' }, semantics[kind]) : null,
        ul));
    }
    return h('div', {},
      g.truncated
        ? h('div', { class: 'state state--error', role: 'status' }, h('strong', {}, `Truncated at ${g.max_edges} edges. `), 'There are more links within this many steps, so this view is not complete. Raise the limit or pick one kind of link.')
        : h('p', { class: 'pg-note figures' }, `${g.edges.length} relations among ${g.nodes.length} records, within ${g.depth} ${g.depth === 1 ? 'step' : 'steps'}, ${g.direction === 'both' ? 'in both directions' : g.direction === 'in' ? 'incoming' : 'outgoing'}. Snapshot ${revision.slice(0, 12)}.`),
      h('div', { class: 'gr-layout' },
        h('figure', { class: 'gr-figure' },
          h('figcaption', { class: 'chart-title' }, `Records linked to ${typeWords(g.root.type)} ${shortId(g.root.id)}, drawn round it`),
          fig,
          h('p', { class: 'pg-note' }, 'Red lines lead to saved proof results; blue lines are links written down by people (claims, principles and declared connections, dashed); grey lines are the rest. Choose a record to start from it.')),
        h('div', { class: 'gr-list' }, h('h2', { class: 'pg-h' }, 'Every link, by kind ', h('span', { class: 'pg-h__n' }, String(g.edges.length))),
          h('p', { class: 'pg-note' }, '→ a link from this record; ← a link to it.'), groups)));
  }

  function endLink(type, id) {
    const label = h('span', { class: 'gr-end' }, h('span', { class: 'gr-end__type' }, typeWords(type)), codeName(id, 'gr-end__id'));
    if (type === 'organ') return h('a', { href: `/components/${encodeURIComponent(id)}`, 'data-route': '' }, label);
    if (type === 'proof') return h('a', { href: `/proofs/${encodeURIComponent(id)}`, 'data-route': '' }, label);
    if (['claim', 'subclaim', 'route', 'family', 'doctrine_ref'].includes(type)) {
      return h('a', { href: withQuery('/graph', { type, id }), 'data-route': '' }, label);
    }
    return label;
  }

  load();
  return dispose;
}

function shortId(id) {
  const s = String(id).split('/').pop().replace(/^(claim|subclaim|proof::dafny|replay|specification)::/, '');
  return s.length > 34 ? `${s.slice(0, 33)}…` : s;
}

function nodeMark(type, record, isRoot) {
  const r = isRoot ? 11 : 6;
  if (type === 'organ') {
    const g = backingGlyph(BACKING_OF[record?.record?.evidence_class || record?.evidence_class] || 'unknown', 'mark');
    g.setAttribute('x', -r); g.setAttribute('y', -r); g.setAttribute('width', r * 2); g.setAttribute('height', r * 2);
    return svg('g', {}, svg('circle', { r: r + 2, fill: 'var(--page)' }), g);
  }
  if (type === 'proof') return svg('g', {}, svg('circle', { r: r + 1, fill: 'var(--page)', stroke: 'var(--weave-azure-glow)', 'stroke-width': 1.6 }), svg('circle', { r: r * 0.4, fill: 'var(--home-ember)' }));
  if (type === 'claim' || type === 'subclaim' || type === 'specification') return svg('circle', { r, fill: 'var(--page)', stroke: 'var(--weave-azure-glow)', 'stroke-width': 1.5 });
  if (type === 'doctrine_ref') return svg('path', { d: `M0 ${-r}L${r} 0L0 ${r}L${-r} 0z`, fill: 'var(--page)', stroke: 'var(--weave-azure-glow)', 'stroke-width': 1.3 });
  if (type === 'receipt' || type === 'artifact') return svg('circle', { r: r * 0.55, fill: 'var(--ink)' });
  if (type === 'route') return svg('path', { d: `M0 ${-r}L${r} ${r * 0.8}L${-r} ${r * 0.8}z`, fill: 'var(--page)', stroke: 'var(--muted)', 'stroke-width': 1.2 });
  if (type === 'family') return svg('circle', { r: r + 3, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.4 });
  return svg('rect', { x: -r * 0.7, y: -r * 0.7, width: r * 1.4, height: r * 1.4, fill: 'var(--page)', stroke: 'var(--muted)', 'stroke-width': 1.2 });
}
