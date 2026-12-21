// One verified computation, read in the paper's order: what it states, the
// specification as retained Dafny text, what the verifier recorded, the
// broken variants it rejected, the generated code and who calls it, and what
// is not established. A component kernel and a workflow core share the page.
// Everything comes from the overview's single snapshot, so the component, the
// excerpts and the ownership repair can never come from different revisions.

import { apiPath, getEnvelope, withQuery } from '../api.js';
import { getModel } from '../data.js';
import { contractGlyph, copyButton, h, keyGlyph, put } from '../dom.js';
import { callerWords, count, fileWords, moduleWords, proofShortName, setLabels, sourceHref, stateWords } from '../evidence.js';
import { chainFigure, followSections } from './chain.js';
import { failure } from './component.js';
import { loadWriteup } from '../markdown.js';
import { backWords, reworded, safeBack } from '../rattle.js';
import { backPill, codeName } from './contractparts.js';
import { ownershipFigure, specificationParts, variantsPart } from './proofparts.js';

export async function mountProof(root, { id, url, signal }) {
  const page = h('div', { class: 'page pf' }, h('p', { class: 'muted', role: 'status' }, 'Loading the proof…'));
  root.append(page);
  let model;
  try {
    model = await getModel({ signal });
    setLabels(model.filters);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, id));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  const kernel = model.kernelById.get(id);
  const core = kernel ? null : model.cores.find((c) => c.proofId === id || c.id === id);
  const p = kernel || core;
  if (!p) {
    const box = failure({ kind: 'not_found' }, id);
    box.querySelector('h1').textContent = 'No proof with this ID';
    box.querySelector('.page-lede').textContent = `There is no proved computation with the ID “${id}”.`;
    put(page, box);
    return () => {};
  }
  const name = kernel ? proofShortName(kernel) : core.id === 'replay_admission' ? 'Replay admission' : moduleWords(core.id);
  const component = kernel && kernel.componentId ? model.byId.get(kernel.componentId) : null;
  document.title = `${name} · Practical formal verification`;
  const source = model.source;
  const factText = (facet, status) => {
    const [text, caution] = stateWords(facet, status).map((v, i) => (i < 2 ? reworded(v) : v));
    return caution ? [text, ' ', h('span', { class: 'pg-list__sub' }, caution)] : text;
  };
  // Files named in words, each a link to exact source when there is one.
  const named = (ref, words = fileWords(ref)) => {
    const href = sourceHref(source, ref);
    return href ? h('a', { href, rel: 'noopener', target: '_blank' }, words) : h('span', {}, words);
  };
  const folder = (refs) => {
    const dirs = [...new Set(refs.map((r) => r.split('/').slice(0, -1).join('/')))].sort((a, b) => a.length - b.length);
    const dir = dirs[0] || '';
    return source && dir ? `${source.repository}/tree/${source.commit}/${dir}` : null;
  };
  const sections = [];
  const section = (sid, title, ...content) => {
    const el = h('section', { id: `s-${sid}`, class: 'pg-section', 'aria-labelledby': `h-${sid}` }, h('h2', { id: `h-${sid}`, class: 'pg-h' }, title), ...content);
    sections.push({ id: sid, el });
    return el;
  };
  const andWords = (items) => items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? ' and ' : ', ', item]));

  // The same component also runs contracts proved by the second prover,
  // Rattle: one line to that section of its page, once its record is read.
  const rattleLine = h('p', { class: 'rattle-link', hidden: true });
  if (component) {
    getEnvelope(apiPath('components', component.id), { signal }).then((env) => {
      const r = env.data?.rattle;
      if (signal?.aborted || !r?.contracts || env.revision !== model.revision) return;
      rattleLine.hidden = false;
      rattleLine.append(contractGlyph('decisions'), `${component.title} also runs ${count(r.contracts, 'contract')} proved in Rattle, the second prover. `,
        h('a', { href: `/components/${encodeURIComponent(component.id)}#s-rattle`, 'data-route': '' }, 'Read them on its page'), '.');
    }).catch(() => { /* the line is extra; the proof page stands without it */ });
  }
  const statement = section('statement', 'What Dafny proves',
    h('div', { class: 'pg-cols' },
      h('div', {}, h('p', { class: 'statement' }, p.statement), rattleLine),
      kernel ? h('dl', { class: 'facts facts--stack' },
        h('div', { class: 'facts__item' }, h('dt', {}, 'What it takes in'), h('dd', {}, kernel.inputModel)),
        h('div', { class: 'facts__item' }, h('dt', {}, 'Assumptions'), h('dd', {}, kernel.assumptions)))
        : h('dl', { class: 'facts facts--stack' }, h('div', { class: 'facts__item' }, h('dt', {}, 'Assumptions'), h('dd', {}, core.assumptions)))));
  const holder = h('div', { class: 'pf-writeup' }, h('p', { class: 'pg-note' }, 'Loading the write-up…'));
  loadWriteup(core ? 'core' : 'proof', core ? core.id : p.id, model.links, { signal }).then((el) => { if (!signal?.aborted) put(holder, el); });
  const repair = model.ownership && model.ownership.proof_id === id ? section('repair', 'Why the rules had to change',
    h('p', { class: 'pg-note' }, 'This is the worked example from the paper. The old rule picked the first matching claim, so its advice depended on the order of the records. The fixed rules give a live claim priority whatever the order.'),
    ownershipFigure(model.ownership, source)) : null;
  const spec = section('spec', 'The written rules, as Dafny proved them',
    h('p', { class: 'pg-note' }, 'The parts of the Dafny source that state the rules, prove them, and compute the answer, with their line numbers.'),
    specificationParts(p, source));
  const verified = section('verified', 'What Dafny found',
    h('ul', { class: 'pg-list' },
      h('li', {}, `Dafny ${String(p.dafnyVersion).split('+')[0]} passed ${count(p.verifiedTasks || 0, 'proof check')}.`),
      h('li', {}, factText('proof_binding', p.binding))));
  const variants = section('variants', 'Broken versions Dafny rejected', variantsPart(p, source));
  const generatedLink = folder(p.generatedRefs);
  let generated;
  let routes = null;
  if (kernel) {
    const trusted = [kernel.adapterRef, ...kernel.trustedHostRefs].filter(Boolean);
    generated = section('generated', 'Generated code and its caller',
      h('p', { class: 'pg-text' }, `The Dafny compiler turned the verified module into ${count(kernel.generatedRefs.length, 'Python file')}. `,
        component ? h('span', {}, h('a', { href: `/components/${encodeURIComponent(component.id)}`, 'data-route': '' }, component.title), ' calls that code directly.') : null,
        generatedLink ? h('span', {}, ' ', h('a', { href: generatedLink, rel: 'noopener', target: '_blank' }, 'Browse the generated code ↗')) : null),
      trusted.length ? h('p', { class: 'pg-note' }, 'Outside the proof, and trusted to work: its ', andWords(trusted.map((r) => named(r))), ', plus the Dafny compiler and Python itself.') : null);
  } else {
    generated = section('generated', 'Generated code and its callers',
      h('p', { class: 'pg-text' }, `The Dafny compiler turned the verified module into ${count(core.generatedRefs.length, 'Python file')}, which the toolkit's own operations call.`,
        generatedLink ? h('span', {}, ' ', h('a', { href: generatedLink, rel: 'noopener', target: '_blank' }, 'Browse the generated code ↗')) : null),
      h('ul', { class: 'callers' }, core.callers.map((ref) => {
        const { api, fn } = callerWords(ref);
        return h('li', {}, named(ref, `${api} · ${fn.replace(/_/g, ' ')}`));
      })));
    if (core.admitted.length) {
      routes = section('routes', `The ${core.admitted.length} reruns it would judge`,
        h('p', { class: 'pg-note' }, 'One per component. It accepts a rerun only if every component is covered and each result matches what was saved. Nothing has been rerun here.'),
        h('ul', { class: 'route-list' }, core.admitted.map((a) => h('li', { title: a.route },
          h('a', { href: `/components/${encodeURIComponent(a.componentId)}`, 'data-route': '' }, model.byId.get(a.componentId)?.title || a.componentId)))));
    }
  }
  const fresh = section('fresh', 'What isn’t checked',
    h('ul', { class: 'pg-list' },
      h('li', {}, factText('fresh_prover', p.freshProver)),
      h('li', {}, factText('requirements_review', p.requirementsReview)),
      h('li', {}, factText('current_backend_binding', 'not_checked'))));
  const writeupSection = section('writeup', 'The write-up', holder);

  const steps = [
    { id: 'statement', title: 'What Dafny proves', note: 'what one computation must do', state: 'stated', ink: 'azure', shape: 'kernel' },
    ...(repair ? [{ id: 'repair', title: 'The fix', note: 'why the rules changed', state: 'stated', ink: 'azure' }] : []),
    { id: 'spec', title: 'Written rules', note: count(p.excerpts?.length || 0, 'piece') + ' of Dafny', state: 'stated', ink: 'azure' },
    { id: 'verified', title: 'Proved in Dafny', note: `${count(p.verifiedTasks || 0, 'proof check')} passed`, state: 'recorded', ink: 'red' },
    { id: 'variants', title: 'Broken versions caught', note: count(p.mutants.length, 'deliberate mistake'), state: 'recorded', ink: 'red', shape: 'diamond' },
    { id: 'generated', title: 'Compiled and called', note: 'the proved code is the code that runs', state: 'recorded', ink: 'red', shape: 'square' },
    ...(routes ? [{ id: 'routes', title: 'Reruns it judges', note: count(core.admitted.length, 'component'), state: 'configured', ink: 'azure' }] : []),
    { id: 'fresh', title: 'Not checked', note: 'no new run, no review of the rules', state: 'absent', ink: 'faint' },
    { id: 'writeup', title: 'The write-up', note: 'the computation in prose', state: 'stated', ink: 'azure' },
  ];
  const figure = chainFigure(steps, { label: `How ${name} is checked` });
  const from = safeBack(url?.searchParams.get('from'));
  const back = from ? backPill(from, component && from.startsWith(`/components/${encodeURIComponent(component.id)}`) ? component.title : backWords(from))
    : component ? backPill(`/components/${encodeURIComponent(component.id)}#s-contract`, component.title) : null;

  const item = (label, value, sub, cls = '') => h('div', { class: `facts__item${cls ? ` ${cls}` : ''}` }, h('dt', {}, label), h('dd', {}, value, sub ? h('span', { class: 'facts__sub' }, sub) : null));
  const side = h('aside', { class: 'pg-side pg-side--flow', 'aria-label': 'Facts about this proof' },
    h('dl', { class: 'facts' },
      item('Proof checks passed', String(p.verifiedTasks || 0), `Dafny ${String(p.dafnyVersion).split('+')[0]}`, 'facts__item--key'),
      item('Broken versions rejected', String(p.mutants.length)),
      item('Python files generated', String(p.generatedRefs.length)),
      item(kernel ? 'Called by' : 'Used by', component ? h('a', { href: `/components/${encodeURIComponent(component.id)}`, 'data-route': '' }, component.title) : kernel ? 'No component' : 'The toolkit\'s own operations', null, 'facts__item--wide')),
    h('div', { class: 'limit' }, h('span', { class: 'limit__label' }, 'What the proof leaves out'), p.limits || 'No limit is written down.'),
    h('div', { class: 'pg-actions' },
      component ? h('a', { class: 'btn btn--ink', href: `/components/${encodeURIComponent(component.id)}`, 'data-route': '' }, 'Open its component') : null,
      h('a', { class: 'btn', href: `/#o=${encodeURIComponent(kernel ? `kernel:${id}` : `core:${core.id}`)}`, 'data-route': '' }, 'Show it on the map'),
      kernel ? h('a', { class: 'btn', href: withQuery('/graph', { type: 'proof', id }), 'data-route': '' }, 'Related records') : null),
    h('section', { class: 'pg-section pg-late pf-chain' }, h('h2', { class: 'pg-h' }, 'How it is checked'), figure.el));

  page.className = 'page pf';
  put(page,
    h('div', { class: 'pg-top' }, back,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        component ? [h('a', { href: '/catalogue', 'data-route': '' }, 'Components'), h('span', { 'aria-hidden': 'true' }, '/'),
          h('a', { href: `/components/${encodeURIComponent(component.id)}`, 'data-route': '' }, component.title)] : h('span', {}, kernel ? 'No component' : 'Toolkit computations'),
        h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, name))),
    h('div', { class: 'pg-grid pg-grid--head' },
      h('header', { class: 'pg-head' },
        h('p', { class: 'pg-kicker' }, keyGlyph('kernel'), kernel ? 'Proved in Dafny · a computation inside a component' : 'Proved in Dafny · a computation the toolkit uses'),
        h('h1', { class: 'page-title' }, name),
        h('p', { class: 'page-lede' }, kernel
          ? `A small computation inside ${component ? component.title : 'a component'}. Its rules are written in Dafny, a prover checked the code against them, and the checked code is compiled into the Python that the component calls. The proof covers this one computation; the rest of the component is outside it.`
          : 'A small computation that the toolkit itself uses. Its rules are written in Dafny, a prover checked the code against them, and the checked code is compiled into the Python that the toolkit calls.'),
        h('p', { class: 'pg-id' }, h('span', {}, 'Proof ID'), codeName(id), copyButton(id, 'Copy ID')),
        source ? h('p', { class: 'pg-note figures' }, `Source links open the code at commit ${source.commit.slice(0, 10)}.`) : null),
      side,
      h('div', { class: 'pg-main' },
        statement, repair, spec,
        h('div', { class: 'pg-cols pf-pair' }, h('div', { class: 'pg-stack' }, verified, variants), h('div', { class: 'pg-stack' }, generated, fresh)),
        routes, writeupSection)));
  figure.onPick((sid) => document.getElementById(`s-${sid}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  return followSections(sections, (sid) => figure.setCurrent(sid));
}
