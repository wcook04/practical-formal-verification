// One Rattle contract as a page. First the sentence saying what it checks and
// how many inputs the proof covers; then the contract as something to use:
// set its inputs, watch the lines that run, see every input in one picture,
// change one symbol and find the input that shows the slip (instrument.js).
// Under it, what the proof covers, the Python that calls it and the worked
// examples in full. A pill at the top returns to the exact row the reader
// came from, or to the owner's row.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, copyButton, h, put } from '../dom.js';
import { sourceHref } from '../evidence.js';
import { term } from '../glossary.js';
import { instrument } from '../instrument.js';
import { callerOf, pythonBlock } from '../instrument-source.js';
import { num, show } from '../instrument-words.js';
import { parseContract } from '../rattle-eval.js';
import {
  PROOF_REACH, RATTLE_MISSING, backWords, casesCaption, categoryWord, claimGlosses, hostId, kindOne, loadRattle, predicateSources, pythonCasesCaption, pythonToRattle, rowId, safeBack, sourceCode, sourceOf,
} from '../rattle.js';
import { backPill, categoryKey, codeBlock, codeList, codeName, examplesTable, inputOrder, inputsTable, pairedExamplesTable } from './contractparts.js';
import { failure } from './component.js';

export async function mountContract(root, { id: name, url, signal }) {
  const page = h('div', { class: 'page page--wide ctp' }, h('p', { class: 'muted', role: 'status' }, 'Loading the contract…'));
  root.append(page);
  let rule, owner, meta, revision, caller = null;
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const [metaEnv, ruleEnv] = await Promise.all([getEnvelope(apiPath(), { signal }), getEnvelope(apiPath('rattle', 'rules', name), { signal })]);
      rule = ruleEnv.data;
      meta = metaEnv.data;
      revision = ruleEnv.revision;
      caller ??= callerText(rule, { signal });
      owner = await ownerOf(rule, { signal });
      if (metaEnv.revision === revision && (!owner || owner.revision === revision)) break;
      if (attempt === 1) throw new ApiError('revision', 'The index changed while loading.');
    }
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, missing(error, name));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  const source = sourceOf(meta.source_revision);
  const ownerHref = owner?.type === 'component'
    ? `/components/${encodeURIComponent(owner.id)}#${rowId(rule.name)}`
    : `/contracts?${new URLSearchParams({ owner: rule.owner?.id || '' })}#${hostId(rule.owner?.id || '')}`;
  const from = safeBack(url.searchParams.get('from'));
  const back = from
    ? backPill(from, backWords(from, owner?.title || 'the component'))
    : backPill(ownerHref, owner?.title || 'its owner');
  document.title = `${rule.question || rule.name} · Rattle contract · Practical formal verification`;

  const isComponent = owner?.type === 'component';
  const ownerLink = isComponent
    ? h('a', { href: `/components/${encodeURIComponent(owner.id)}`, 'data-route': '' }, owner.title)
    : h('a', { href: `/contracts?${new URLSearchParams({ owner: owner?.id || '' })}#${hostId(owner?.id || '')}`, 'data-route': '' }, owner?.title || 'shared code');
  const sources = rule.kind === 'predicates' ? predicateSources(rule) : null;
  const order = inputOrder(rule);
  const cases = Array.isArray(rule.cases) ? rule.cases : [];
  const model = modelOf(rule, { order, cases, sources, source });

  // The question the function answers is the headline, and its answer for the
  // inputs in the table stands under it. Without one the recorded claim leads.
  const claim = rule.claim || rule.name, question = rule.question || null;
  const glosses = claimGlosses(rule.claim);
  const top = h('div', { class: 'ctp-top' }, back,
    h('p', { class: `pg-kicker ctp-kind kind--${rule.kind}` }, contractGlyph(rule.kind), kindOne(rule.kind), h('span', { class: 'ctp-by' }, 'proved in ', term('rattle'))),
    h('p', { class: 'ctp-name' }, codeName(rule.name, 'ctp-name__code'), copyButton(rule.name, 'Copy name')));
  const header = h('header', { class: 'ctp-head' },
    question ? h('h1', { class: 'page-title ctp-question' }, question)
      : h('h1', { class: `page-title ctp-claim${claim.length > 190 ? ` ctp-claim--long${claim.length > 250 ? ' ctp-claim--longest' : ''}` : ''}` }, claim),
    model.live?.answer ?? null,
    !question && glosses.length ? h('p', { class: 'ct-gloss' }, glosses.join(' ')) : null);
  const recorded = question ? h('section', { id: 's-claim', class: 'ins-claim', 'aria-labelledby': 'h-claim' },
    h('h2', { id: 'h-claim', class: 'ins-h' }, 'The rule as recorded'),
    h('p', { class: 'ctp-claim' }, claim), glosses.length ? h('p', { class: 'ct-gloss' }, glosses.join(' ')) : null) : null;

  const reach = h('section', { id: 's-reach', class: 'ctp-reach', 'aria-labelledby': 'h-reach' },
    h('h2', { id: 'h-reach', class: 'ins-h' }, 'What the proof covers'),
    h('ul', {}, PROOF_REACH.map((line) => h('li', {}, line))));
  const python = rule.expression ? h('section', { id: 's-python', class: 'ins-python', 'aria-labelledby': 'h-python' },
    h('h2', { id: 'h-python', class: 'ins-h' }, 'The Python line it was read from'),
    codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' }),
    h('p', { class: 'ins-note' }, 'Two separate scripts read this line. One writes the function, the other writes its rule, and Rattle proved that the two agree on every input. A mistake in the Python line itself would be in both.'),
    h('p', { class: 'ins-note' }, 'Before the contract runs, Python turns ', codeList(rule.parameters || []), ' into ', codeList(order), `, the ${[Object.values(rule.inputs || {}).includes('bool') && 'flags', Object.values(rule.inputs || {}).includes('u32') && 'numbers'].filter(Boolean).join(' and ')} it takes`, '. That step is tested and has no proof. For a value it does not cover, such as a subclass or a not-a-number float, the original Python line runs instead.')) : null;

  const { live } = model;
  let key = null;
  // A short table of examples joins the columns; a wide or long one takes the page's width.
  const small = Boolean(live) && !rule.python_cases?.length && order.length <= 5 && cases.length <= 12;
  const examples = examplesSection(rule, { order, cases, sources, small });
  if (live) {
    if (sources?.some((s) => s.mode === 'category')) key = h('section', { class: 'ct-key ins-key' }, h('h2', { class: 'ins-h' }, 'What the numbers stand for'), categoryKey(rule, sources));
    else if (rule.kind === 'predicates' && !sources) key = h('section', { class: 'ins-key' }, h('h2', { class: 'ins-h' }, 'What the numbers stand for'), h('p', { class: 'ins-note' }, `Python turns the values the test reads into ${order.length === 1 ? 'this number' : 'these numbers'}. The records do not name the value behind each one.`));
  }
  // Three columns side by side. The parts that follow go one by one to the
  // foot of the shortest column, so that none is left standing empty.
  const cols = live ? [h('div', { class: 'ins-col ins-pic' }, live.picture), h('div', { class: 'ins-col ins-state' }, live.inputs, recorded, live.rules), h('div', { class: 'ins-col ins-codecol' }, live.code)]
    : [h('div', { class: 'ins-col ins-codecol' }, model.still), h('div', { class: 'ins-col ins-state' }, recorded, h('section', { id: 's-inputs' }, h('h2', { class: 'ins-h' }, `Inputs (${order.length})`), inputsTable(rule, { sources: rule.kind === 'predicates' ? sources : undefined })))];
  const bench = h('div', { class: `ins kind--${rule.kind}${live ? '' : ' ins--still'}` }, cols);
  const parts = [[live?.inWords, 420], [python, 420], ...(small ? [[examples, 180 + 110 * order.length]] : []), [key, 0], [reach, 0]].filter(([el]) => el);
  live?.attach(bench);
  // The Python file is asked for with the contract; a slow one is drawn when it comes.
  const guards = callSection(rule, owner, ownerLink, source);
  const drawn = Promise.resolve(caller).then((file) => { if (!signal?.aborted) guards.show(file, !small && order.length < 4 && cases.length > 24 ? examples : null); });
  await Promise.race([drawn, new Promise((done) => setTimeout(done, 500))]);
  if (signal?.aborted) { live?.destroy(); return () => {}; }
  put(page, top, header, bench, guards.el, small || examples.closest('.ins-pane') ? null : examples);
  let packed = 0;
  const pack = () => {
    const width = bench.clientWidth;
    if (!width || width === packed) return;
    packed = width;
    parts.forEach(([el]) => el.remove());
    const side = getComputedStyle(bench).gridTemplateColumns.split(' ').length;
    for (const [el, least] of parts) {
      const open = side < cols.length ? [cols.at(-1)] : cols.filter((c) => c.clientWidth >= least);
      (open.length ? open : cols).reduce((a, b) => (foot(b) < foot(a) - 40 ? b : a)).append(el);
    }
  };
  const foot = (col) => (col.lastElementChild?.getBoundingClientRect().bottom ?? 0);
  const watch = new ResizeObserver(pack);
  watch.observe(bench);
  return () => { watch.disconnect(); live?.destroy(); };
}

/** The contract's text read into something that runs, or why it cannot. */
function modelOf(rule, { order, cases, sources, source }) {
  const text = rule.contract_text || null;
  const file = text?.source || text?.ref || rule.proof_source || '';
  const start = text?.line_start ?? text?.lineStart ?? 1, end = text?.line_end ?? text?.lineEnd ?? null;
  const href = sourceHref(source, file, end ? [start, end] : null);
  const head = h('p', { class: 'ctp-excerpt__head' }, h('code', { class: 'excerpt__name', title: file || null }, file.split('/').at(-1) || 'contract'), end ? h('span', { class: 'ins-lines' }, `lines ${start} to ${end}`) : null);
  const called = Array.isArray(rule.helpers) ? rule.helpers : [];
  const foot = h('div', { class: 'ins-foot' },
    called.map((f) => h('details', { class: 'ins-called' }, h('summary', {}, h('code', {}, f.name), ', the proved function it calls'), codeBlock(f.text, { start: f.line_start ?? 1, name: f.name, label: `Rattle text of ${f.name}` }))),
    h('p', { class: 'excerpt__src' },
      text?.sha256 ? h('span', { class: 'ctp-hash', title: text.sha256 }, `SHA-256 ${String(text.sha256).slice(0, 16)}…`) : null,
      href ? h('a', { href, rel: 'noopener', target: '_blank' }, file, ' ↗') : null,
      h('span', { class: 'ctp-copied' }, 'Copied from the Rattle source when this snapshot was made.')));
  const still = (why) => ({ live: null, contract: null, still: h('section', { id: 's-text', class: 'ins-coding' }, h('h2', { class: 'ins-h' }, 'The contract'),
    text?.text ? h('div', { class: 'excerpt ctp-excerpt' }, head, codeBlock(text.text, { start, name: rule.name, label: `Rattle text of ${rule.name}` }), foot) : null, h('p', { class: 'ins-note' }, why)) });
  if (!text?.text) return still(`No Rattle text was saved with this snapshot${rule.proof_source ? `; the contract is in ${rule.proof_source}` : ''}.`);
  let contract;
  const helpers = called.map((f) => f.text).join('\n');
  try { contract = parseContract(text.text, helpers); } catch { return still('This page cannot read this contract’s text, so it cannot work out its results. The worked examples are below.'); }
  if (contract.missing.length) return still(`This function calls ${contract.missing.join(' and ')}, whose text this snapshot does not carry, so the page cannot work out its results. The worked examples are below.`);
  const examples = cases.map((c) => ({ inputs: Object.fromEntries(order.map((n, i) => [n, c.arguments[i]])), result: c.result }));
  const supplied = Array.isArray(rule.arguments) && rule.arguments.length === order.length ? rule.arguments : null;
  // Python that may break after an underscore or an opening bracket, never inside a word.
  const supplier = (text) => h('code', {}, text.split(/(?<=[_([])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part])));
  const meanings = new Map(order.map((name, i) => {
    if (supplied) return [name, { plain: supplied[i] === name ? null : supplier(supplied[i]) }];
    const s = sources?.[i];
    if (!s) return [name, {}];
    const what = supplier(sourceCode(s)), code = sourceCode(s);
    if (s.mode === 'category') return [name, { plain: what, note: (v) => categoryWord(v) ?? 'no such category', says: (v) => [{ code }, ` is ${categoryWord(v) ?? `number ${num(v)}, no such category`}`] }];
    if (s.mode === 'rank') return [name, { plain: what, note: (v) => (v ? `the integer ${num(v - 1)}` : 'a negative number'), says: (v) => [{ code }, v ? ` is ${num(v - 1)}` : ' is negative'] }];
    return [name, { plain: ['the length of ', what], note: null, says: (v) => ['the length of ', { code }, ` is ${show(v)}`] }];
  }));
  const live = instrument({ contract, start, examples, kind: rule.kind, meanings, question: rule.question || '', codeHead: head, codeFoot: foot, helpers });
  return { live, contract, examples };
}

/** The Python file that holds the call, or null when this snapshot does not serve it. */
async function callerText(rule, options) {
  if (!rule.source || !rule.line) return null;
  const module = rule.source.replace(/^src\//, '').replace(/(?:\/__init__)?\.py$/, '').replaceAll('/', '.');
  try { return (await getEnvelope(apiPath('programs', 'source', module), options)).data; } catch { return null; }
}

/** The Python on either side of the contract: what calls it, and what runs. */
function callSection(rule, owner, ownerLink, source) {
  const link = (file, lines, text) => { const href = sourceHref(source, file, lines); const code = h('code', {}, text); return href ? h('a', { href, rel: 'noopener', target: '_blank' }, code, ' ↗') : code; };
  const fact = (label, ...value) => h('div', { class: 'facts__item ctp-fact' }, h('dt', {}, label), h('dd', {}, ...value));
  const posts = rule.postconditions || [];
  const built = rule.generated_python?.text ? rule.generated_python : null;
  const pane = (title, says, file, a, b, block) => h('div', { class: 'ins-pane' }, h('h3', {}, title), h('p', { class: 'ins-note' }, says),
    h('div', { class: 'ins-pane__body' }, h('div', { class: 'excerpt ctp-excerpt' }, h('p', { class: 'ctp-excerpt__head' }, h('code', { class: 'excerpt__name', title: file }, file.split('/').at(-1)), h('span', { class: 'ins-lines' }, a === b ? `line ${a}` : `lines ${a} to ${b}`), h('span', { class: 'ins-headdo' }, link(file, [a, b], 'source'))), block)));
  const where = [h('code', { class: 'ctp-symbol' }, rule.symbol || 'not recorded'), ' in ', ownerLink, owner?.type === 'component' ? '' : ', code that every component shares,'];
  const made = Boolean(rule.expression);
  const callBox = h('div', { class: 'ins-pane' }), panes = h('div', { class: 'ins-panes' }, callBox,
    built ? pane('What runs', 'This Python was generated from the proved function. Tests compare the two; the generator has no proof. On a Mac with an Apple chip, a compiled library can run instead.', built.source, built.line_start, built.line_end,
      pythonBlock(built.text.trimEnd().split('\n').map((text, i) => ({ no: built.line_start + i, text })), { label: 'The generated Python version', names: [rule.name] })) : null);
  const lead = made ? ['The Python function ', ...where, ' holds the line. Calls to it run the proved contract.'] : ['The Python function ', ...where, ' works out the inputs, calls this function and uses its answer.'];
  const facts = h('dl', { class: 'facts ctp-facts' },
    fact('What the Python does itself', h('span', { class: 'ctp-outside' }, rule.outside || 'The records name nothing further.')),
    owner?.type !== 'component' && rule.in_ordinary_replay == null ? null : fact('When the component is run again', rule.in_ordinary_replay === true ? 'This function is called.'
      : rule.in_ordinary_replay === false ? ['This function is not called. ', h('span', { class: 'muted' }, 'It is used only when a saved result is reused, on another way into the program, or on an input the program must refuse.')] : 'Not recorded.'),
    rule.shared_implementation ? fact('Arithmetic', h('code', {}, rule.shared_implementation), ', proved once and called by several contracts') : null,
    rule.kind === 'values' && posts.length ? fact('Proved properties', posts.map((p, i) => [i ? ', ' : '', codeName(p)])) : null);
  const el = h('section', { id: 's-guards', class: 'pg-section ctp-calls', 'aria-labelledby': 'h-guards' },
    h('h2', { id: 'h-guards' }, 'Where Python uses it'), panes, facts);
  const bare = () => put(callBox, h('h3', {}, 'What calls it'), h('p', { class: 'ins-note ctp-calls__lead' }, lead), rule.source ? h('p', { class: 'ctp-where' }, link(rule.source, rule.line ? [rule.line] : null, `${rule.source}${rule.line ? `, line ${rule.line}` : ''}`)) : null);
  bare();
  return { el, show(file, spare) {
    if (!file?.text || !Array.isArray(file.functions)) { panes.classList.toggle('ins-panes--bare', !built); return; }
    // As much of a long caller is open as the version that runs beside it is long.
    const c = callerOf(file.text, file.functions, rule.line, { target: built ? built.line_end - built.line_start + 1 : 20 });
    const calls = pane('What calls it', lead, rule.source, c.from, c.to, pythonBlock(c.rows, { label: `Python source of ${c.name || rule.symbol}`, names: [rule.name] }));
    callBox.replaceWith(calls);
    // Beside a much longer pane the facts stand under the shorter one, and a folded table of examples after them.
    const longer = built ? c.rows.length - (built.line_end - built.line_start + 1) : 0;
    const shorter = (longer > 0 ? panes.lastElementChild : calls).lastElementChild;
    if (Math.abs(longer) > 7) shorter.append(facts);
    if (Math.abs(longer) > 20 && spare) shorter.append(spare);
  } };
}

/** The recorded examples in full: the table the numbered buttons above load from. */
function examplesSection(rule, { order, cases, sources, small }) {
  const links = sources ? pythonToRattle(rule, sources) : null;
  const paired = Boolean(links?.length && links.every((l) => l >= 0));
  const shown = rule.case_count ?? cases.length;
  const trimmed = rule.case_count > cases.length ? h('p', { class: 'note' }, `Showing ${cases.length} of ${rule.case_count}; the snapshot keeps the first ${cases.length}.`) : null;
  const types = rule.inputs || {};
  const section = (title, ...content) => h('section', { id: 's-cases', class: `pg-section ctp-cases${order.length > 6 ? ' ctp-cases--wide' : ''}`, 'aria-labelledby': 'h-cases' }, h('h2', { id: 'h-cases' }, title), ...content);
  if (paired) {
    return section(`The ${shown} worked examples, in Python and in Rattle`,
      h('div', { class: 'ctp-captions' },
        h('p', { class: 'small muted ct-caption' }, casesCaption(rule)),
        h('p', { id: 's-python-cases', class: 'small muted ct-caption' }, pythonCasesCaption(rule))),
      trimmed, pairedExamplesTable(rule, links, sources));
  }
  const table = exampleBlocks(cases, order, { label: 'Worked examples', sources, types, resultLabel: 'Contract requires', resultType: rule.result }, !small && !rule.python_cases?.length);
  const rattle = h('div', { class: 'ctp-ex' },
    rule.python_cases?.length ? h('h3', { class: 'pg-sub' }, 'In Rattle') : null,
    h('p', { class: 'small muted ct-caption' }, casesCaption(rule)), trimmed,
    cases.length > 24 ? h('details', { class: 'ctp-alltable' }, h('summary', {}, `Show the table of ${num(cases.length)}`), table) : table);
  const python = rule.python_cases?.length ? h('div', { class: 'ctp-ex', id: 's-python-cases' },
    h('h3', { class: 'pg-sub' }, `The same examples in Python (${rule.python_case_count ?? rule.python_cases.length})`),
    h('p', { class: 'small muted ct-caption' }, pythonCasesCaption(rule)),
    examplesTable(rule.python_cases, rule.parameters || [], { resultLabel: 'Python returned', label: 'Python examples', python: true })) : null;
  return section(shown === 1 ? 'The worked example' : `The ${num(shown)} worked examples`, h('div', { class: `ctp-exgrid${python ? ' ctp-exgrid--two' : ''}` }, rattle, python));
}

/**
 * A long examples table with few columns flows into several side-by-side
 * tables on a wide window, numbered on from one to the next.
 */
function exampleBlocks(cases, order, options, alone) {
  const per = Math.max(5, Math.ceil(cases.length / 3));
  if (!alone || cases.length <= 8 || order.length > 3) return examplesTable(cases, order, options);
  const blocks = [];
  for (let i = 0; i < cases.length; i += per) blocks.push(examplesTable(cases.slice(i, i + per), order, { ...options, start: i + 1, label: `${options.label}, ${i + 1} to ${Math.min(i + per, cases.length)}` }));
  // Narrow windows read one card list for every example, not one per block.
  const narrow = examplesTable(cases, order, options).querySelector('.ct-dual__narrow');
  return h('div', { class: 'ct-dual' }, h('div', { class: 'ct-dual__wide' }, h('div', { class: 'ctp-blocks' }, blocks)), narrow);
}

async function ownerOf(rule, options) {
  const o = rule.owner || {};
  if (o.type === 'component' && o.id) {
    const env = await getEnvelope(apiPath('components', o.id), options);
    const card = env.data.claim?.card || {};
    return { type: 'component', id: o.id, title: card.title || env.data.title || o.id, family: env.data.classification?.family || '', revision: env.revision };
  }
  if (o.type === 'shared' && o.id) {
    const env = await loadRattle(options);
    const host = env?.data?.shared?.find((s) => s.host_id === o.id);
    return { type: 'shared', id: o.id, title: host?.label || o.id, revision: env?.revision };
  }
  return null;
}

function missing(error, name) {
  if (error.kind === 'not_found') {
    const wrap = h('div', {},
      h('h1', { class: 'page-title' }, 'No contract with this name'),
      h('p', { class: 'page-lede' }, `There is no Rattle contract named “${name}” in this snapshot. Names come from the Rattle source and are not made from titles.`),
      h('p', { class: 'small muted' }, RATTLE_MISSING.replace('This snapshot', 'If no contract opens at all, this snapshot')),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn--ink', href: '/contracts', 'data-route': '' }, 'Search the contracts'), h('a', { class: 'btn', href: '/', 'data-route': '' }, 'Open the map')));
    return wrap;
  }
  return failure(error, name);
}
