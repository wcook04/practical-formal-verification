// The page of one computation proved in Dafny. On its first screen: the
// claim, the inputs the proof covers, the computation as something to change
// (src/proof-labs.js), the exact clauses beside it, marked for the present
// input, and the broken copies Dafny rejected, each of which can be run on
// that same input. Below: the whole served source, where Python calls the
// code Dafny generated, what was taken for granted, the write-up and the
// saved results of the component.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { copyButton, fold, h, keyGlyph, put } from '../dom.js';
import { getModel } from '../data.js';
import { CORE_NAMES, count, proofShortName, setLabels, sourceHref } from '../evidence.js';
import { segmented } from '../controls.js';
import { term } from '../glossary.js';
import { renderGuide } from '../markdown.js';
import { reduced } from '../motion.js';
import { codeLines, codeWords, diffRows } from '../proof-code.js';
import { flush, mistakes, sourceBook } from '../proof-source.js';
import { PROOFS, shortName } from '../proof-words.js';
import { labFor } from '../proof-labs.js';
import { backWords, safeBack } from '../rattle.js';
import { failure } from './component.js';
import { backPill, codeBlock, codeName } from './contractparts.js';
import { runsStrip } from './proofparts.js';
import { sectionBar } from './sectionbar.js';

export async function mountProof(root, { id, url, signal }) {
  const page = h('div', { class: 'page pf' }, h('p', { class: 'muted', role: 'status' }, 'Loading the proof…'));
  root.append(page);
  let model, detail = null, p, kernel;
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      model = await getModel({ signal });
      setLabels(model.filters);
      kernel = model.kernelById.get(id) || null;
      p = kernel || model.cores.find((c) => c.proofId === id || c.id === id);
      if (!p) break;
      const env = await getEnvelope(kernel ? apiPath('proofs', p.id) : apiPath('cores', p.id), { signal });
      if (env.revision === model.revision) { detail = env.data; break; }
      if (attempt) throw new ApiError('revision', 'The component index changed while loading.');
    }
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, id));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  if (!p) {
    const box = failure({ kind: 'not_found' }, id);
    box.querySelector('h1').textContent = 'No proof with this ID';
    box.querySelector('.page-lede').textContent = `There is no proved computation with the ID “${id}”.`;
    put(page, box);
    return () => {};
  }

  const short = shortName(kernel ? p.id : p.proofId);
  const words = PROOFS[short] || { reach: '', rules: [], broken: {}, compute: '' };
  const record = kernel ? detail.proof || {} : detail;
  const files = (record.source_files || []).filter((f) => f.availability !== 'unavailable' && f.text).map((f) => ({ ref: f.ref, text: f.text }));
  const book = sourceBook({ files, excerpts: p.excerpts });
  const name = kernel ? proofShortName(kernel) : CORE_NAMES[p.id]?.[0] || p.id;
  const component = kernel?.componentId ? model.byId.get(kernel.componentId) : null;
  const source = model.source;
  const version = String(p.dafnyVersion).split('+')[0];
  const fullId = kernel ? p.id : p.proofId;
  document.title = `${name}, proved in Dafny · Practical formal verification`;
  const stops = [];

  // ---- The first screen --------------------------------------------------
  const from = safeBack(url?.searchParams.get('from'));
  const back = from ? backPill(from, component && from.startsWith(`/components/${encodeURIComponent(component.id)}`) ? component.title : backWords(from))
    : component ? backPill(`/components/${encodeURIComponent(component.id)}#s-contract`, component.title) : backPill('/', 'the map');
  const top = h('div', { class: 'pg-top pf-top' }, back,
    h('span', { class: 'pf-by' }, keyGlyph('kernel'), h('span', {}, 'Proved in ', term('dafny'), ` ${version}`)),
    h('span', { class: 'pf-id' }, codeName(fullId), copyButton(fullId, 'Copy ID')),
    h('a', { class: 'pf-map', href: `/#o=${encodeURIComponent(kernel ? `kernel:${p.id}` : `core:${p.id}`)}`, 'data-route': '' }, 'Show it on the map'));

  const claim = h('h1', { class: 'page-title pf-claim' }, words.title || p.statement);
  const recorded = words.title ? h('p', { class: 'pf-recorded' }, h('span', {}, 'The claim as recorded'), ' ', p.statement) : null;
  const fact = (label, ...value) => h('div', {}, h('dt', {}, label), h('dd', {}, value));
  const facts = h('dl', { class: 'pf-facts' },
    fact('Proved for', words.reach || p.inputModel),
    fact('Dafny reported', `${count(p.verifiedTasks || 0, 'check')} passed, and ${['no broken copy', 'the one broken copy', 'both broken copies', 'all three broken copies'][p.mutants.length] || `all ${p.mutants.length} broken copies`} rejected`),
    fact(kernel ? 'Called by' : 'Used by', component ? h('a', { href: `/components/${encodeURIComponent(component.id)}`, 'data-route': '' }, component.title) : kernel ? 'no component' : `the system itself: it ${CORE_NAMES[p.id]?.[1] || 'uses it'}`),
    fact('Trusted without proof', 'Dafny, its Python compiler, Python itself, and ', h('a', { href: '#s-trust', onclick: (e) => { e.preventDefault(); goTo('s-trust'); } }, 'the code that passes data in')));

  // The clauses.
  const rules = words.rules.map((r) => ({ ...r, clause: book.clause(r.at), meaning: r.means ? book.clause(r.means) : null })).filter((r) => r.clause);
  const lineWords = (c) => (c.lines.length === 1 ? `line ${c.start}` : `lines ${c.start} to ${c.start + c.lines.length - 1}`);
  const marks = new Map();
  const snippet = (c, extra = '') => h('div', { class: `pf-snip ${extra}`.trim() }, flush(c.lines).map((line, i) => h('span', { class: 'dafny__line' },
    h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(c.start + i)),
    h('span', { class: 'dafny__text', style: `--in:${line.match(/^ */)[0].length}ch` }, codeWords(line, { book, own: extra ? c.decl.name : '' })))));
  const ruleList = h('ol', { class: 'pf-rules' }, rules.map((r) => {
    const mark = h('span', { class: 'pf-mark' });
    marks.set(r.key, mark);
    return h('li', { class: 'pf-rule', 'data-rule': r.key },
      h('p', { class: 'pf-rule__say' }, mark, r.say),
      h('div', { class: 'dafny pf-rule__code', role: 'group', 'aria-label': `The clause in Dafny, ${lineWords(r.clause)} of ${r.clause.ref.split('/').pop()}` },
        snippet(r.clause),
        r.meaning ? h('div', { class: 'pf-def' }, snippet(r.meaning, 'pf-snip--def'), h('span', { class: 'pf-def__name', title: `What ${r.meaning.decl.name} says` }, r.meaning.decl.name)) : null),
      h('button', { type: 'button', class: 'pf-rule__go', onclick: () => showLine(r.clause) }, h('span', {}, r.clause.decl.kind, ' '), h('code', {}, r.clause.decl.name), h('span', { class: 'sr-only' }, `: show ${lineWords(r.clause)} in the source`)));
  }));
  const tally = h('p', { class: 'pf-tally', role: 'status' });
  const proved = h('section', { class: 'pf-proved', 'aria-labelledby': 'h-proved' },
    h('div', { class: 'pf-head' }, h('h2', { id: 'h-proved' }, 'What Dafny proved'), tally), ruleList);

  // The broken copies, each a real changed line.
  let running = null;
  const copies = p.mutants.map((m) => {
    const file = String(m.ref).split('/').pop().replace(/\.dfy$/, '');
    const say = words.broken[file] || 'One line is changed.';
    const run = h('button', { type: 'button', class: 'pf-run', 'aria-pressed': 'false' }, 'Run it');
    const real = mistakes(m.changedLines);
    const href = sourceHref(source, m.ref);
    const found = m.errors != null ? `rejected, ${count(m.errors, 'error')}` : 'rejected';
    const el = h('li', { class: 'pf-copy' },
      h('div', { class: 'pf-copy__top' }, h('p', { class: 'pf-copy__say' }, say),
        h('span', { class: 'pf-copy__found', title: m.verifiedTasks != null ? `Dafny reported ${count(m.errors, 'error')}; ${count(m.verifiedTasks, 'other check')} still passed` : null }, href ? h('a', { href, rel: 'noopener', target: '_blank', 'aria-label': `${file}.dfy: ${found}` }, found) : found), run),
      h('div', { class: 'dafny pf-copy__code', role: 'group', 'aria-label': `The changed line of ${file}.dfy` }, real.length ? real.map(diffRows) : h('span', { class: 'dafny__line' }, 'The changed line is not in this snapshot.')));
    return { file, el, run, say };
  });
  // No Dafny runs in a page: tests/proof-calc.test.mjs compares this JavaScript with the generated Python.
  const note = labFor(short) && copies.length ? h('p', { class: 'pf-tally' }, 'Run it uses JavaScript, compared with the Python that Dafny generated') : null;
  const broken = h('section', { class: 'pf-broken', 'aria-labelledby': 'h-broken' },
    h('div', { class: 'pf-head' }, h('h2', { id: 'h-broken' }, ['No broken copy is recorded', 'The broken copy Dafny rejected', 'The two broken copies Dafny rejected', 'The three broken copies Dafny rejected'][copies.length] || `The ${copies.length} broken copies Dafny rejected`), note),
    h('ol', { class: 'pf-copies' }, copies.map((c) => c.el)));

  // The computation, to change and watch; or its code, large.
  const lab = labFor(short);
  const codeOf = () => {
    const d = book.find(words.compute) || rules[0]?.clause.decl || book.decls[0];
    const lines = d && book.read(d);
    return lines ? h('div', { class: 'pf-method' }, codeLines(lines, { start: d.start, name: d.name, book, own: d.name, label: `${d.kind} ${d.name}` })) : h('p', { class: 'muted' }, 'No Dafny text was saved with this snapshot.');
  };
  const bench = h('section', { class: 'pf-bench', 'aria-labelledby': 'h-bench' });
  if (!lab) {
    put(bench, h('div', { class: 'pf-head' }, h('h2', { id: 'h-bench' }, book.find(words.compute) ? 'The code that was proved' : 'The lemma that states it')), codeOf());
    for (const c of copies) c.run.remove();
    ruleList.classList.add('pf-rules--still');
  } else {
    let input = structuredClone(lab.initial);
    const stage = h('div', { class: `pf-stage pf-stage--${short.replaceAll('_', '-')}` });
    const says = h('p', { class: 'pf-says', role: 'status' });
    const hint = h('p', { class: 'pf-hint' }, lab.hint);
    const strip = h('div', { class: 'pf-strip', hidden: true });
    const reset = h('button', { type: 'button', class: 'textbtn pf-reset', onclick: () => { running = null; swapped = false; input = structuredClone(lab.initial); draw(); } }, 'Start again');
    const view = segmented({ value: 'picture', label: 'Show', options: [{ value: 'picture', label: 'Picture' }, { value: 'code', label: 'Dafny' }], onChange: (v) => {
      pic.hidden = v === 'code';
      hint.style.visibility = v === 'code' ? 'hidden' : '';
      if (v === 'code' && !code.firstChild) put(code, codeOf());
      code.hidden = v !== 'code';
      if (v === 'picture') draw();
    } });
    const pic = h('div', { class: 'pf-pic' }, stage, h('div', { class: 'pf-foot' }, says, reset));
    const code = h('div', { class: 'pf-pic', hidden: true });
    put(bench, h('div', { class: 'pf-head pf-head--bench' }, h('h2', { id: 'h-bench' }, lab.title), view, hint, strip), pic, code);
    const set = (patch) => { input = { ...input, ...patch }; swapped = false; draw(); };
    const drawing = lab.mount(stage, { set, get input() { return input; } });
    stops.push(() => drawing.destroy?.());
    function draw() {
      const copy = running?.file || null;
      const right = lab.run(input, null);
      const out = copy ? lab.run(input, copy) : right;
      const ok = lab.check(input, out);
      const bad = rules.filter((r) => ok[r.key] === false);
      drawing.update({ input, out, right, ok, copy });
      put(says, lab.say({ input, out, right, copy }));
      for (const r of rules) {
        const m = marks.get(r.key), v = ok[r.key];
        m.className = `pf-mark ${v === undefined ? '' : v ? 'is-true' : 'is-false'}`;
        m.setAttribute('title', v === undefined ? '' : v ? 'True of the result in the picture' : 'False of the result in the picture');
        m.closest('.pf-rule').classList.toggle('is-false', v === false);
      }
      put(tally, copy ? (bad.length ? h('span', { class: 'is-bad' }, `${count(bad.length, 'statement')} false of this copy’s result`) : 'all true of this copy’s result') : 'checked on this page for the input in the picture');
      bench.classList.toggle('is-broken', Boolean(copy));
      hint.hidden = Boolean(copy); strip.hidden = !copy;
      put(strip, copy ? [h('span', {}, h('b', {}, 'A broken copy is running.'), swapped ? ' The input was changed to one that shows its mistake.' : bad.length ? ' The picture shows its result.' : ' This input does not show its mistake.'),
        bad.length || !lab.expose?.[copy] ? null : h('button', { type: 'button', class: 'textbtn', onclick: () => { input = structuredClone(lab.expose[copy]); draw(); } }, 'Use an input that does'),
        h('button', { type: 'button', class: 'textbtn', onclick: () => { stop(); draw(); } }, 'Back to the proved code')] : null);
      for (const c of copies) { c.run.setAttribute('aria-pressed', String(c === running)); c.run.textContent = c === running ? 'Stop' : 'Run it'; c.el.classList.toggle('is-running', c === running); }
    }
    // Run on the reader's own input; on an untouched one that hides the mistake, on the input that shows it.
    let swapped = false;
    const plain = () => JSON.stringify(input) === JSON.stringify(lab.initial);
    function stop() { running = null; if (swapped) input = structuredClone(lab.initial); swapped = false; }
    function start(c) {
      const same = running === c;
      stop();
      if (same) return;
      running = c;
      if (plain() && lab.expose?.[c.file] && Object.values(lab.check(input, lab.run(input, c.file))).every(Boolean)) { input = structuredClone(lab.expose[c.file]); swapped = true; }
    }
    for (const c of copies) c.run.addEventListener('click', () => { start(c); if (!pic.hidden) draw(); else { view.set('picture'); pic.hidden = false; code.hidden = true; hint.style.visibility = ''; draw(); } });
    queueMicrotask(draw);
    // A claim or a fact on two lines gives its height back to the picture's panel.
    const above = new ResizeObserver(() => { const top = bench.closest('.pf')?.querySelector('.pf-facts'); if (top) bench.style.setProperty('--above', `${Math.max(0, Math.min(44, Math.round(top.getBoundingClientRect().bottom + scrollY) - 258))}px`); });
    queueMicrotask(() => { const top = bench.closest('.pf')?.querySelector('.pf-facts'); if (top) above.observe(top); });
    stops.push(() => above.disconnect());
  }

  // ---- Below ---------------------------------------------------------------
  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, class: 'pg-section', 'aria-labelledby': `hh-${sid}` }, h('h2', { id: `hh-${sid}`, class: 'pg-h' }, title), ...content);
  const src = sourceView(book, source, words);
  // On a large screen the whole file stands beside the picture, opened at the proved code.
  const wide = h('section', { class: 'pf-wide', 'aria-labelledby': 'h-wide' }), large = matchMedia('(min-width: 2100px)');
  const made = book.find(words.compute) || rules[0]?.clause.decl || book.decls[0], whole = book.files.find((f) => f.ref === made?.file && f.whole);
  const toLine = (n, count = 0) => {
    const box = wide.querySelector('.pf-code'), row = box?.querySelector(`[data-n="${n}"]`);
    if (!row) return;
    for (const el of box.querySelectorAll('.is-shown')) el.classList.remove('is-shown');
    for (let i = n; i < n + count; i += 1) box.querySelector(`[data-n="${i}"]`)?.classList.add('is-shown');
    box.scrollTo({ top: row.offsetTop - box.offsetTop - (count ? box.clientHeight * 0.3 : 6), behavior: count && !reduced() ? 'smooth' : 'auto' });
  };
  function fill() {
    if (!large.matches || !whole || wide.firstChild) return;
    const { lines } = whole.blocks[0];
    put(wide, h('div', { class: 'pf-head' }, h('h2', { id: 'h-wide' }, 'The code that was proved'), h('p', { class: 'pf-tally' }, `${whole.ref.split('/').pop()}, ${count(lines.length, 'line')}, opened at ${made.name}`)),
      codeLines(lines, { name: made.name, book, own: made.name, level: false, label: `${whole.ref.split('/').pop()}, the whole file` }));
    requestAnimationFrame(() => toLine(made.start));
  }
  large.addEventListener('change', fill); stops.push(() => large.removeEventListener('change', fill));
  queueMicrotask(fill);
  const showLine = (c) => (large.matches && c.ref === whole?.ref && wide.firstChild ? toLine(c.start, c.lines.length) : src.show(c.ref, c.start, c.lines.length));
  function goTo(sid) {
    const el = document.getElementById(sid);
    el?.setAttribute('tabindex', '-1');
    el?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    el?.focus({ preventScroll: true });
  }
  const route = h('div', { class: 'pf-route' }, h('p', { class: 'pg-note' }, 'Loading the Python that calls it…'));
  callerOf(fullId, component?.id, kernel ? short : null, { signal }).then((found) => { if (!signal?.aborted) put(route, routeView({ p, kernel, component, source, found, version })); })
    .catch(() => { if (!signal?.aborted) put(route, routeView({ p, kernel, component, source, found: null, version })); });

  const writeup = h('div', { class: 'pf-writeup' }, record.guide || detail.guide ? renderGuide(record.guide || detail.guide, model.links) : h('p', { class: 'pg-note' }, 'No write-up is saved for this proof.'));
  const trust = section('trust', 'What is trusted without proof, and what is not covered',
    h('div', { class: 'pf-trust' },
      h('div', {}, h('h3', { class: 'pg-sub' }, 'Trusted without proof'), h('ul', { class: 'pg-list' },
        h('li', {}, `Dafny ${version} and the solver it calls, which report that the proof is complete.`),
        h('li', {}, `The Dafny compiler, which turned the proved code into ${count(p.generatedRefs.length, 'Python file')}, and Python, which runs them.`),
        kernel ? h('li', {}, 'The Python files that pass data to and from the generated code: ', andList([p.adapterRef, ...p.trustedHostRefs].filter(Boolean).map((r) => fileLink(source, r))), '.') : null,
        kernel ? h('li', {}, `The input arrives in the form the proof describes: ${lower(p.inputModel)}`) : sentences(p.assumptions).map((t) => h('li', {}, t)))),
      h('div', {}, h('h3', { class: 'pg-sub' }, 'Not covered by the proof'), h('ul', { class: 'pg-list' }, sentences(p.limits).map((t) => h('li', {}, t)),
        h('li', {}, 'Whether these statements say what the computation should do. No independent review of them is recorded.'),
        h('li', {}, 'A new run of Dafny. This page shows the result saved with the source, and checks that the generated Python still matches it by SHA-256.')))));
  const runs = component?.receipts.length ? fold('Saved results of the component that calls it', { id: 's-runs', note: count(component.receipts.length, 'result') }, h('p', { class: 'pg-note' }, `Runs of ${component.title}, newest first. They exercise the generated Python together with the rest of the component.`), runsStrip(component.receipts, source)) : null;
  const admitted = !kernel && p.admitted.length ? section('routes', `The ${p.admitted.length} reruns it accepts or refuses`,
    h('p', { class: 'pg-note' }, 'One for each component. Nothing is rerun on this page.'),
    h('ul', { class: 'pf-admitted' }, p.admitted.map((a) => h('li', {}, h('a', { href: `/components/${encodeURIComponent(a.componentId)}`, 'data-route': '' }, model.byId.get(a.componentId)?.title || a.componentId))))) : null;
  const bar = sectionBar([
    { id: 's-source', title: 'Dafny source' }, { id: 's-route', title: 'From Dafny to Python' }, { id: 's-trust', title: 'Trusted, not proved' },
    admitted ? { id: 's-routes', title: 'Reruns', n: p.admitted.length } : null, { id: 's-writeup', title: 'Write-up' }, runs ? { id: 's-runs', title: 'Saved results', n: component.receipts.length } : null]);
  stops.push(() => bar.destroy());

  page.className = 'page pf';
  put(page, top, h('header', { class: 'pf-intro' }, claim, recorded, facts),
    h('div', { class: 'pf-first' }, bench, h('div', { class: 'pf-right' }, proved, broken, wide)),
    bar.el,
    h('div', { class: 'pf-below' }, section('source', 'The Dafny source', src.el), section('route', 'From Dafny to the Python that runs', route), trust, admitted,
      h('div', { class: 'pf-folds' }, fold('The write-up saved with the proof', { id: 's-writeup' }, writeup), runs)));
  return () => { for (const stop of stops) stop(); };
}

const fileLink = (source, ref) => {
  const href = sourceHref(source, ref), text = ref.split('/').slice(-2).join('/');
  return href ? h('a', { href, rel: 'noopener', target: '_blank' }, h('code', {}, text)) : h('code', {}, text);
};
const andList = (items) => items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? ' and ' : ', ', item]));
const sentences = (text) => String(text || '').split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
const lower = (t) => (/^[A-Z][a-z]/.test(t || '') ? t[0].toLowerCase() + t.slice(1) : t || 'nothing is recorded.');

/** The whole served source beside an outline of its declarations. */
function sourceView(book, source, words) {
  const body = h('div', { class: 'pf-src__body' });
  const back = h('button', { type: 'button', class: 'back-pill pf-src__back', hidden: true, onclick: () => { back.hidden = true; document.querySelector('.pf-first')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } }, h('span', { 'aria-hidden': 'true' }, '↑ '), 'Back to the statements');
  const pres = new Map();
  const cited = new Set(words.rules.flatMap((r) => [r.at, r.means]).filter(Boolean).map((c) => book.clause(c)).filter(Boolean).flatMap((c) => c.lines.map((_, i) => `${c.ref}:${c.start + i}`)));
  for (const f of book.files) {
    const lines = [], numbers = [];
    f.blocks.forEach((b, i) => {
      if (i) { lines.push(null); numbers.push('⋯'); }
      b.lines.forEach((t, j) => { lines.push(t); numbers.push(b.start + j); });
    });
    const pre = codeLines(lines.map((t) => t ?? ''), { numbers, book, level: false, label: f.ref.split('/').pop(), lit: (n) => (cited.has(`${f.ref}:${n}`) ? 'is-cited' : '') });
    pres.set(f.ref, pre);
    const href = sourceHref(source, f.ref);
    body.append(h('div', { class: 'pf-src__file' }, h('p', { class: 'pf-src__name' }, h('code', {}, f.ref.split('/').pop()),
      h('span', {}, f.whole ? `${count(lines.length, 'line')}, the whole file` : `${count(f.decls.length, 'declaration')} from the file`),
      href ? h('a', { href, rel: 'noopener', target: '_blank' }, 'Open on GitHub ↗') : null, back), pre));
  }
  const light = (ref, n, many) => {
    const pre = pres.get(ref);
    if (!pre) return;
    for (const x of pre.querySelectorAll('.is-shown')) x.classList.remove('is-shown');
    const rows = Array.from({ length: many }, (_, i) => pre.querySelector(`[data-n="${n + i}"]`)).filter(Boolean);
    rows.forEach((r) => r.classList.add('is-shown'));
    if (rows[0]) pre.scrollTo({ top: Math.max(0, rows[0].offsetTop - pre.offsetTop - pre.clientHeight / 3), behavior: 'auto' });
  };
  const outline = h('nav', { class: 'pf-src__list', 'aria-label': 'Declarations' }, book.files.map((f) => [
    book.files.length > 1 ? h('p', {}, f.ref.split('/').pop()) : null,
    h('ul', {}, f.decls.map((d) => h('li', {}, h('button', { type: 'button', class: 'pf-decl', onclick: () => light(f.ref, d.start, d.end - d.start + 1) }, h('span', { class: 'pf-decl__kind' }, d.kind), h('code', {}, d.name), h('span', { class: 'pf-decl__n' }, String(d.start))))))]));
  return {
    el: h('div', { class: 'pf-src' }, outline, body),
    show(ref, n, many) {
      light(ref, n, many);
      const file = pres.get(ref)?.closest('.pf-src__file');
      file?.querySelector('.pf-src__name').append(back);
      back.hidden = false;
      file?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    },
  };
}

/** The Python function that calls the generated code, from the served program sources. */
async function callerOf(proofId, componentId, short, { signal }) {
  const { data } = await getEnvelope(apiPath('programs'), { signal });
  const group = componentId ? data.programs.find((x) => x.component_id === componentId) : data.shared;
  const use = group?.computations.find((u) => u[2] === proofId);
  if (!use) return null;
  const file = data.files[use[0]];
  const { data: src } = await getEnvelope(apiPath('programs', 'source', file.module), { signal });
  if (!src.text) return { file, line: use[1] };
  const lines = src.text.split('\n');
  const fnAt = (n) => src.functions.filter((f) => f[0] <= n && n <= f[1]).at(-1);
  let call = null;
  if (short) {
    const m = lines.map((t) => new RegExp(`from plectis\\.components\\.${short} import (\\w+)(?: as (\\w+))?`).exec(t));
    const names = new Set(m.filter(Boolean).map((x) => x[2] || x[1]));
    const calls = lines.flatMap((t, i) => ([...names].some((n) => new RegExp(`(?<![\\w.])${n}\\(`).test(t)) ? [i + 1] : []));
    call = calls.find((n) => { const f = fnAt(n); return f && f[0] === use[1]; }) || calls[0] || null;
  }
  const fn = fnAt(call || use[1]) || [use[1], use[1] + 20, ''];
  let a = fn[0], b = fn[1];
  if (b - a > 26) { a = call ? Math.max(a, call - 12) : a; b = Math.min(b, a + 26); }
  while (b > a && !lines[b - 1].trim()) b -= 1;
  return { file, line: call, name: fn[2], a, b, whole: a === fn[0] && b === fn[1], text: flush(lines.slice(a - 1, b)).join('\n') };
}

function routeView({ p, kernel, component, source, found, version }) {
  const dfy = [...new Set([...p.specificationRefs, ...p.entryTheoremRefs].map((r) => r.split('#')[0]))];
  const main = p.generatedRefs.find((r) => dfy.some((d) => r.endsWith(`/${d.split('/').pop().replace('.dfy', '.py')}`))) || p.generatedRefs[0];
  const stop = (what, file, note) => h('li', {}, h('span', { class: 'pf-stop__what' }, what), h('span', { class: 'pf-stop__file' }, file), h('span', { class: 'pf-stop__note' }, note));
  const callers = kernel ? [] : p.callers;
  const line = h('ol', { class: 'pf-stops' },
    stop('Written and proved', dfy.map((r) => fileLink(source, r)), `Dafny ${version} passed ${count(p.verifiedTasks || 0, 'check')} on it.`),
    stop('Compiled to Python', main ? fileLink(source, main) : '', `Written by the Dafny compiler, with ${count(Math.max(0, p.generatedRefs.length - 1), 'support file')}. ${p.binding === 'current_hash_binding_pass' ? 'Its SHA-256 matches the one saved with the proof.' : 'No match with a saved SHA-256 is recorded.'}`),
    kernel ? stop('Given its data', p.adapterRef ? fileLink(source, p.adapterRef) : '', 'Checks the types, numbers the names and turns the answer back into Python values. Tested, not proved.') : null,
    stop(kernel ? 'Called by the component' : 'Called by the system', found ? (() => {
      const href = sourceHref(source, found.file.path, found.line ? [found.line] : [found.a]);
      const text = h('code', {}, found.file.path.split('/').slice(-1)[0]);
      return h('span', {}, href ? h('a', { href, rel: 'noopener', target: '_blank' }, text) : text);
    })() : andList(callers.map((r) => fileLink(source, r))),
    found?.name ? h('span', {}, 'In ', h('code', {}, found.name), found.line ? `, line ${found.line.toLocaleString('en-GB')}.` : `, from line ${found.a.toLocaleString('en-GB')}.`) : component ? component.title : ''));
  if (!found?.text) return [line];
  const code = codeBlock(found.text, { start: found.a, name: found.name, label: `Python function ${found.name}`, lang: 'python' });
  code.classList.add('pf-python');
  if (found.line) code.querySelectorAll('.dafny__line')[found.line - found.a]?.classList.add('is-shown');
  return [line, h('div', { class: 'pf-calling' }, h('p', { class: 'pg-note' }, found.line ? 'The line marked in the margin calls the generated code. ' : '', h('code', {}, found.name), found.whole ? ' is shown whole.' : `, lines ${found.a.toLocaleString('en-GB')} to ${found.b.toLocaleString('en-GB')}.`), code)];
}
