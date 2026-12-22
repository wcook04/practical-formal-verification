// One Rattle contract as a page. First the question it answers, and the answer
// for the inputs in the table; then the contract as something to use: set its
// inputs, see every input in one picture, watch the lines that run, change one
// symbol and find the input that shows the slip (instrument.js). Under it, one
// line that says which Python calls it, and closed lines for the rest: that
// Python, what the proof covers, the recorded claim, the worked examples in
// full and the source file. A pill at the top returns to the exact row the reader
// came from, or to the owner's row.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, copyButton, fold, h, put } from '../dom.js';
import { sourceHref } from '../evidence.js';
import { term } from '../glossary.js';
import { instrument } from '../instrument.js';
import { callerOf, pythonBlock } from '../instrument-source.js';
import { codesNote, numberWords, planOf } from '../instrument-plan.js';
import { INPUT_NAMES } from '../input-names.js';
import { num, show } from '../instrument-words.js';
import { parseContract } from '../rattle-eval.js';
import {
  PROOF_REACH, RATTLE_MISSING, backWords, claimGlosses, contractHref, hostId, kindOne, loadRattle, rowId, safeBack, sourceOf,
} from '../rattle.js';
import { backPill, codeBlock, codeList, codeName, examplesTable, inputOrder, inputsTable, planKey, planTable } from './contractparts.js';
import { failure } from './component.js';
import { keptList } from './listparts.js';

export async function mountContract(root, { id: name, url, signal }) {
  const page = h('div', { class: 'page page--wide ctp' }, h('p', { class: 'muted', role: 'status' }, 'Loading the contract…'));
  root.append(page);
  let rule, owner, meta, revision;
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const [metaEnv, ruleEnv] = await Promise.all([getEnvelope(apiPath(), { signal }), getEnvelope(apiPath('rattle', 'rules', name), { signal })]);
      rule = ruleEnv.data;
      meta = metaEnv.data;
      revision = ruleEnv.revision;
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
  const order = inputOrder(rule);
  const cases = Array.isArray(rule.cases) ? rule.cases : [];
  const model = modelOf(rule, { order, cases, source }), { plan } = model;

  // The question the function answers is the headline, and its answer for the
  // inputs in the table stands under it. Without one the recorded claim leads.
  const claim = rule.claim || rule.name, question = rule.question || null;
  const glosses = claimGlosses(rule.claim);
  const steps = h('nav', { class: 'ctp-steps', 'aria-label': 'Other contracts' }, h('a', { class: 'btn btn--small', href: `/#o=${encodeURIComponent(`contract:${rule.name}`)}`, 'data-route': '' }, 'Show it on the map'));
  // What the proof does not reach stands in the open, in one line; the fold on the proof says it in full.
  const top = h('div', { class: 'ctp-top' }, back,
    h('p', { class: `pg-kicker ctp-kind kind--${rule.kind}` }, contractGlyph(rule.kind), term({ decisions: 'decision', predicates: 'predicate', outcomes: 'outcome', values: 'value' }[rule.kind] ?? 'shared', kindOne(rule.kind))),
    h('p', { class: 'ctp-name' }, codeName(rule.name, 'ctp-name__code'), copyButton(rule.name, 'Copy name')), steps);
  const header = h('header', { class: 'ctp-head' },
    question ? h('h1', { class: 'page-title ctp-question' }, question)
      : h('h1', { class: `page-title ctp-claim${claim.length > 190 ? ` ctp-claim--long${claim.length > 250 ? ' ctp-claim--longest' : ''}` : ''}` }, claim),
    !question && glosses.length ? h('p', { class: 'ct-gloss' }, glosses.join(' ')) : null,
    h('div', { class: 'ctp-says' }, model.live?.answer ?? null,
      h('p', { class: 'ctp-trust' }, 'Proved in ', term('rattle'), '. Runs as Python generated from it; the generator is tested and has no proof, and neither has the Python that calls it.')));
  const recorded = question ? part('claim', 'The rule as recorded', null, h('div', { class: 'ins-claim' },
    h('p', { class: 'ctp-claim' }, claim), glosses.length ? h('p', { class: 'ct-gloss' }, glosses.join(' ')) : null)) : null;

  const reach = part('reach', 'What the proof covers', null, h('div', { class: 'ctp-reach' }, h('ul', {}, reachLines(rule).map((line) => h('li', {}, line)))));
  const python = rule.expression ? h('section', { id: 's-python', class: 'ins-python', 'aria-labelledby': 'h-python' },
    h('h2', { id: 'h-python', class: 'ins-h' }, 'The Python line it was read from'),
    codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' }),
    h('p', { class: 'ins-note' }, 'Two separate scripts read this line. One writes the function, the other writes its rule, and Rattle proved that the two agree on every input. A mistake in the Python line itself would be in both.'),
    fold('How Python values become the numbers', {}, h('p', { class: 'ins-note' }, readWords(rule, plan, order)))) : null;

  const { live } = model;
  const examples = examplesSection(rule, { order, cases, plan });
  const key = live && plan ? part('key', order.length === 1 ? 'What the number stands for' : 'What the numbers stand for', null, h('div', { class: 'ct-key ins-key' }, planKey(plan, model.contract))) : null;
  // The inputs first, then the picture of every input, then the code.
  const cols = live ? [h('div', { class: 'ins-col ins-state' }, live.inputs, live.rules), h('div', { class: 'ins-col ins-pic' }, live.picture), h('div', { class: 'ins-col ins-codecol' }, live.code)]
    : [h('div', { class: 'ins-col ins-codecol' }, model.still), h('div', { class: 'ins-col ins-state' }, h('section', { id: 's-inputs' }, h('h2', { class: 'ins-h' }, `Inputs (${order.length})`), inputsTable(rule)))];
  const bench = h('div', { class: `ins kind--${rule.kind}${live ? '' : ' ins--still'}` }, cols);
  live?.attach(bench);
  const guards = callSection(rule, owner, ownerLink, source);
  const file = part('source', 'The Rattle source file and its SHA-256 fingerprint', null, model.origin);
  const folds = [reach, guards.el, recorded, live?.inWords, key, examples, model.origin ? file : null].filter(Boolean), half = Math.ceil(folds.length / 2);
  const after = h('div', { class: `ctp-after${python ? ' ctp-after--two' : ''}` }, h('section', { class: 'ctp-caller', 'aria-labelledby': 'h-caller' }, h('h2', { id: 'h-caller', class: 'ins-h' }, 'Where Python uses it'), guards.line), python);
  put(page, top, header, bench,
    h('div', { class: 'ctp-folds' }, h('div', {}, folds.slice(0, half)), h('div', {}, folds.slice(half))));
  // On a large monitor the code leaves room under itself for the Python around it; elsewhere that follows all three columns.
  const wide = matchMedia('(min-width: 2000px)');
  const seat = () => { if (wide.matches) bench.querySelector('.ins-codecol').append(after); else bench.after(after); };
  seat();
  wide.addEventListener('change', seat);
  live?.draw();
  // The Python file that holds the call is asked for once the picture and the
  // code are on the screen; it is drawn far below them.
  requestAnimationFrame(() => setTimeout(async () => {
    const file = signal?.aborted ? null : await callerText(rule, { signal });
    if (!signal?.aborted) guards.show(file);
  }));
  if (live) openAsLeft(live, url, order, model.contract);
  stepsBeside(rule, from, { signal }).then((links) => { if (!signal?.aborted) steps.prepend(...links); }).catch(() => { /* the page stands without them */ });
  return () => { wide.removeEventListener('change', seat); live?.destroy(); };
}

/** One closed line of the list under the page; its name is a heading. */
const part = (id, title, note, ...content) => fold(h('span', { id: `h-${id}`, role: 'heading', 'aria-level': '2' }, title), { id: `s-${id}`, note }, ...content);

/** The inputs and the changed symbol live in the address, so that Back, a reload and a shared link show the same page. */
function keepState({ inputs, change }) {
  const next = new URL(window.location.href);
  next.searchParams.set('in', inputs.join('.'));
  if (change === null) next.searchParams.delete('change'); else next.searchParams.set('change', change);
  clearTimeout(keepState.wait);
  const path = next.pathname;
  keepState.wait = setTimeout(() => { if (window.location.pathname === path) history.replaceState(history.state, '', next.href); }, 200);
}
async function openAsLeft(live, url, order, contract) {
  const given = (url.searchParams.get('in') || '').split('.').map(Number), change = url.searchParams.get('change');
  if (/^\d+$/.test(change || '') && Number(change) < live.changes) await live.apply(Number(change));
  if (given.length !== contract.inputs.length || given.some((v, i) => !Number.isInteger(v) || v < 0 || v > (contract.inputs[i].type === 'bool' ? 1 : 4294967295)) || !url.searchParams.get('in')) return;
  live.set(Object.fromEntries(contract.inputs.map((x, i) => [x.name, given[i]])));
}

/** Links to the contract before and the one after: in the list the reader came from, else in the same component. */
async function stepsBeside(rule, from, options) {
  const data = (await loadRattle(options))?.data, all = data?.rule_index || [];
  const kept = from ? keptList(from) : null, listed = kept?.includes(rule.name);
  const names = listed ? kept : all.filter((r) => r.owner_id === rule.owner?.id).map((r) => r.name), at = names.indexOf(rule.name);
  if (at < 0 || names.length < 2) return [];
  const asked = new Map(all.map((r) => [r.name, r.question || r.name])), where = listed ? 'in your list' : 'of the same component';
  const to = (name) => contractHref(name, listed ? `${from.split('#')[0]}#${rowId(name)}` : from);
  const step = (i, word, arrow) => (names[i] ? h('a', { class: 'ctp-step', href: to(names[i]), 'data-route': '', 'aria-label': `${word} ${where}: ${asked.get(names[i])}`, title: `${word} ${where}: ${asked.get(names[i])}` }, arrow) : h('span', { class: 'ctp-step is-end', 'aria-hidden': 'true' }, arrow));
  return [h('span', { class: 'ctp-steps__at figures' }, `${num(at + 1)} of ${num(names.length)}`, h('span', { class: 'ctp-steps__where' }, ` ${where}`)), step(at - 1, 'Before', '←'), step(at + 1, 'After', '→')];
}

/** The contract's text read into something that runs, or why it cannot. */
function modelOf(rule, { order, cases, source }) {
  const text = rule.contract_text || null;
  const file = text?.source || text?.ref || rule.proof_source || '';
  const start = text?.line_start ?? text?.lineStart ?? 1, end = text?.line_end ?? text?.lineEnd ?? null;
  const href = sourceHref(source, file, end ? [start, end] : null);
  const head = h('p', { class: 'ctp-excerpt__head' }, h('code', { class: 'excerpt__name', title: file || null }, file.split('/').at(-1) || 'contract'), end ? h('span', { class: 'ins-lines' }, `lines ${start} to ${end}`) : null);
  const called = Array.isArray(rule.helpers) ? rule.helpers : [];
  const foot = called.length ? h('div', { class: 'ins-foot' }, called.map((f) => h('details', { class: 'ins-called' }, h('summary', {}, h('code', {}, f.name), ', the proved function it calls'), codeBlock(f.text, { start: f.line_start ?? 1, name: f.name, label: `Rattle text of ${f.name}` })))) : null;
  const origin = file ? h('div', { class: 'ctp-origin' },
    h('p', {}, href ? h('a', { href, rel: 'noopener', target: '_blank' }, file, ' ↗') : h('code', {}, file), end ? `, lines ${start} to ${end}. ` : '. ', 'The text above was copied from it when this snapshot was made.'),
    text?.sha256 ? h('p', {}, 'SHA-256 ', h('code', { class: 'ctp-hash' }, String(text.sha256))) : null) : null;
  const still = (why) => ({ live: null, origin, contract: null, plan: null, still: h('section', { id: 's-text', class: 'ins-coding' }, h('h2', { class: 'ins-h' }, 'The contract'),
    text?.text ? h('div', { class: 'excerpt ctp-excerpt' }, head, codeBlock(text.text, { start, name: rule.name, label: `Rattle text of ${rule.name}` }), foot) : null, h('p', { class: 'ins-note' }, why)) });
  if (!text?.text) return still(`No Rattle text was saved with this snapshot${rule.proof_source ? `; the contract is in ${rule.proof_source}` : ''}.`);
  let contract;
  const helpers = called.map((f) => f.text).join('\n');
  try { contract = parseContract(text.text, helpers); } catch { return still('This page cannot read this contract’s text, so it cannot work out its results. The worked examples are below.'); }
  if (contract.missing.length) return still(`This function calls ${contract.missing.join(' and ')}, whose text this snapshot does not carry, so the page cannot work out its results. The worked examples are below.`);
  const examples = cases.map((c) => ({ inputs: Object.fromEntries(order.map((n, i) => [n, c.arguments[i]])), result: c.result }));
  const supplied = Array.isArray(rule.arguments) && rule.arguments.length === order.length ? rule.arguments : null;
  // Python that may break after an underscore or an opening bracket, never inside a word.
  const supplier = (text) => h(plan ? 'span' : 'code', {}, text.split(/(?<=[_([])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part])));
  const plan = planOf(rule, contract);
  const meanings = new Map(order.map((name, i) => {
    const words = INPUT_NAMES[rule.name]?.[name];
    if (words) return [name, { plain: words }];
    if (supplied) return [name, { plain: supplied[i] === name ? null : supplier(supplied[i]) }];
    if (!plan) return [name, {}];
    const numeric = plan.rows[i].operation !== 'tag';
    return [name, { plain: supplier(plan.about(name)), note: (v, given) => (numeric && v > 9999999 ? null : plan.one(name, v, order.map((n) => given?.[n]))) }];
  }));
  const live = instrument({ onState: keepState, contract, start, examples, kind: rule.kind, meanings, question: rule.question || '', codeHead: head, codeFoot: foot, helpers, plan, marks: numberWords(rule, text.text), breakHref: `/break?of=${encodeURIComponent(rule.name)}&from=${encodeURIComponent(`/contracts/${rule.name}`)}` });
  return { live, contract, examples, plan, origin };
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
  const lead = made ? ['The Python function ', ...where, ' contains the original line. Calls to it now run the proved contract.'] : ['The Python function ', ...where, ' works out the inputs, calls this function and uses its answer.'];
  const facts = h('dl', { class: 'facts ctp-facts' },
    fact('What stays in Python', h('span', { class: 'ctp-outside' }, rule.expression ? 'Python reads the value. For any value this contract does not take, the original Python line runs.' : rule.outside || 'The records name nothing further.')),
    owner?.type !== 'component' && rule.in_ordinary_replay == null ? null : fact('When the component is run again', rule.in_ordinary_replay === true ? 'This function is called.'
      : rule.in_ordinary_replay === false ? ['This function is not called. ', h('span', { class: 'muted' }, 'It is used only when a saved result is reused, on another way into the program, or on an input the program must refuse.')] : 'Not recorded.'),
    rule.shared_implementation ? fact('Arithmetic', h('code', {}, rule.shared_implementation), ', proved once and called by several contracts') : null,
    rule.kind === 'values' && posts.length ? fact('Proved properties', posts.map((p, i) => [i ? ', ' : '', codeName(p)])) : null);
  const line = h('p', { class: 'ctp-caller__line' }, lead, rule.source ? h('span', { class: 'ctp-where' }, link(rule.source, rule.line ? [rule.line] : null, `${rule.source.split('/').at(-1)}${rule.line ? `, line ${rule.line}` : ''}`)) : null);
  const el = part('guards', built ? 'The Python that calls it, beside the version that runs' : 'The Python that calls it', null, h('div', { class: 'ctp-calls' }, panes, facts));
  put(callBox, h('h3', {}, 'What calls it'), rule.source ? h('p', { class: 'ctp-where' }, link(rule.source, rule.line ? [rule.line] : null, `${rule.source}${rule.line ? `, line ${rule.line}` : ''}`)) : null);
  return { el, line, show(file) {
    if (!file?.text || !Array.isArray(file.functions)) { panes.classList.toggle('ins-panes--bare', !built); return; }
    // As much of a long caller is open as the version that runs beside it is long.
    const c = callerOf(file.text, file.functions, rule.line, { target: built ? built.line_end - built.line_start + 1 : 20 });
    callBox.replaceWith(pane('What calls it', 'The marked line is the call.', rule.source, c.from, c.to, pythonBlock(c.rows, { label: `Python source of ${c.name || rule.symbol}`, names: [rule.name] })));
  } };
}

/** The recorded examples in full: the table the numbered buttons load from. */
function examplesSection(rule, { order, cases, plan }) {
  const shown = rule.case_count ?? cases.length;
  const trimmed = rule.case_count > cases.length ? h('p', { class: 'note' }, `Showing ${cases.length} of ${rule.case_count}; the snapshot keeps the first ${cases.length}.`) : null;
  const types = rule.inputs || {};
  const section = (title, ...content) => part('cases', title, null, h('div', { class: `ctp-cases${order.length > 6 ? ' ctp-cases--wide' : ''}` }, ...content));
  if (plan && rule.python_cases?.length) {
    const table = planTable(rule, plan);
    return section(`${num(rule.python_case_count ?? rule.python_cases.length)} worked examples`, h('div', { class: 'ctp-ex' },
      h('p', { id: 's-python-cases', class: 'small muted ct-caption' }, `Python values written by hand. The original Python line returns the stated answer for each, and Rattle proves it for the numbers each one becomes.${table.unsent ? ' Where a value is not sent to Rattle, the original Python line answers.' : ''}`), trimmed, table));
  }
  const origin = rule.cases_origin === 'authored_examples' ? 'Written by hand. ' : '';
  const table = exampleBlocks(cases, order, { label: 'Worked examples', types, resultLabel: 'result', resultType: rule.result }, true);
  return section(shown === 1 ? 'The worked example' : `The ${num(shown)} worked examples`, h('div', { class: 'ctp-exgrid' }, h('div', { class: 'ctp-ex' },
    h('p', { class: 'small muted ct-caption' }, `${origin}Rattle proves the stated answer for ${shown === 1 ? 'it' : 'each'}, and the version that runs is checked against ${shown === 1 ? 'it' : 'each'}.`), trimmed, table)));
}

/** What the proof covers, with only the kinds of input this contract has. */
function reachLines(rule) {
  const types = new Set(Object.values(rule.inputs || {}));
  const values = [types.has('bool') && 'true or false', types.has('u32') && 'whole numbers from 0 to 4,294,967,295'].filter(Boolean).join(', or ');
  return [`Every ${Object.keys(rule.inputs || {}).length === 1 ? 'value of the input' : 'combination of the inputs'}: ${values}.`, ...PROOF_REACH.slice(1)];
}

/** How a compiled predicate's Python values become its numbers, and who does it. */
function readWords(rule, plan, order) {
  const link = (name) => h('a', { href: `/contracts/${name}`, 'data-route': '' }, h('code', {}, name));
  const used = plan ? [plan.rows.some((r) => r.operation === 'tag') && 'project_json_value', plan.rows.some((r) => r.operation.startsWith('number')) && 'project_integer_rank', plan.rows.some((r) => r.operation.startsWith('number_')) && 'project_float_rank'].filter(Boolean) : [];
  return [plan ? `${codesNote(rule)} ` : ['Python reads ', codeList(rule.parameters || []), '; that step is tested and has no proof. '],
    used.length ? [used.length === 1 ? 'One proved contract, ' : `${used.length === 2 ? 'Two' : 'Three'} proved contracts, `, used.flatMap((n, i) => [i ? (i === used.length - 1 ? ' and ' : ', ') : '', link(n)]), used.length === 1 ? ', turns what was read into ' : ', turn what was read into ', codeList(order), '. '] : null,
    'For a value of any other type the original Python line answers by itself.'];
}

/**
 * A long examples table with few columns flows into several side-by-side
 * tables on a wide window, numbered on from one to the next.
 */
function exampleBlocks(cases, order, options, alone) {
  // Beside the code there is room for two short tables, across the page for three.
  const two = !alone && order.length <= 2 && cases.length > 6 && cases.every((c) => [...(c.arguments ?? []), c.result].every((v) => String(v).length < 7));
  const per = two ? Math.ceil(cases.length / 2) : Math.max(5, Math.ceil(cases.length / 3));
  if (!two && (!alone || cases.length <= 8 || order.length > 3)) return examplesTable(cases, order, options);
  const blocks = [];
  for (let i = 0; i < cases.length; i += per) blocks.push(examplesTable(cases.slice(i, i + per), order, { ...options, start: i + 1, label: `${options.label}, ${i + 1} to ${Math.min(i + per, cases.length)}` }));
  // Narrow windows read one card list for every example, not one per block.
  const narrow = examplesTable(cases, order, options).querySelector('.ct-dual__narrow');
  return h('div', { class: `ct-dual${narrow ? '' : ' ct-dual--one'}` }, h('div', { class: 'ct-dual__wide' }, h('div', { class: `ctp-blocks${two ? ' ctp-blocks--two' : ''}` }, blocks)), narrow);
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
