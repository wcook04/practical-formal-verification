// One component, read as a page: what the program does, its counts, its
// Python file drawn function by function with the proved contracts each one
// calls, then what it does in full beside what is not proved. Everything else
// recorded about it stands under closed lines, one for each kind of record.
// Facts the API keeps apart stay apart: the Rattle contracts, the Dafny
// computation, the saved runs and what nobody has checked.

import { STATIC_EXPORT } from '../base.js';
import { ApiError, apiPath, getEnvelope, withQuery } from '../api.js';
import { getModel } from '../data.js';
import { backingGlyph, copyButton, fold, h, put, ringSwatch, ruleGlyph } from '../dom.js';
import {
  TRACKS, classDescription, count, dayWords, familyName, proofShortName, ruleKindWords, setLabels, sourceHref, stateWords,
} from '../evidence.js';
import { withTerms } from '../glossary.js';
import { renderGuide } from '../markdown.js';
import { RATTLE_MISSING, backWords, contractHref, leadLine, listWords, replayWords, reworded, rowId, safeBack } from '../rattle.js';
import { backPill, codeName, flowList } from './contractparts.js';
import { headline } from '../proofclauses.js';
import { contractTexts } from '../thumbs.js';
import { asksFor, openingWords, resultName } from '../program.js';
import { programFigure } from './programfigure.js';
import { sectionBar } from './sectionbar.js';

export async function mountComponent(root, { id, url, signal, memory = {} }) {
  const page = h('div', { class: 'page' }, h('p', { class: 'muted', role: 'status' }, 'Loading the component…'));
  root.append(page);
  let model, detail;
  const ruleWords = contractTexts().catch(() => null);
  try {
    // Both reads use the same cancellation signal; neither depends on the other.
    const readParts = () => Promise.all([
      getModel({ signal }), getEnvelope(apiPath('components', id), { signal }),
    ]);
    let envelope;
    [model, envelope] = await readParts();
    if (envelope.revision !== model.revision) {
      [model, envelope] = await readParts();
      if (envelope.revision !== model.revision) throw new ApiError('revision', 'The component index changed while loading.');
    }
    setLabels(model.filters);
    if (!model.byId.has(id)) throw new ApiError('not_found', `No component ${id}`);
    detail = envelope.data;
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, failure(error, id));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  const c = model.byId.get(id);
  const claim = detail.claim || {};
  const facets = claim.card?.assurance_facets || {};
  const kernel = c.kernelId ? model.kernelById.get(c.kernelId) : null;
  const r = detail.rattle || null;
  const rules = r?.rules || [];
  const here = `/components/${encodeURIComponent(id)}`;
  document.title = `${c.title} · Practical formal verification`;
  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, class: 'pg-section', 'aria-labelledby': `h-${sid}` },
    h('h2', { id: `h-${sid}`, class: 'pg-h' }, title), ...content);
  // A closed line of the list under the page: its name is a heading, for a reader who goes from heading to heading.
  const part = (sid, title, note, ...content) => fold(heading(sid, title), { id: `s-${sid}`, note }, ...content);

  // ---- What it does, its counts, and the program itself, on one screen ------
  const calling = r?.bodies_with_contract ?? 0;
  const dafnyQuestion = kernel ? (detail.proofs || []).map((x) => x.question).find(Boolean) || '' : '';
  const proofs = (detail.subclaims || []).flatMap((s) => (s.component_bindings || []).filter((x) => x.organ_id === id).flatMap((x) => (x.runtime_refs || []).slice(0, 1).map((ref) => ({ ref, claim: kernel?.statement || s.statement || '' }))))
    .slice(0, kernel ? 1 : 0).map((x) => ({ ...x, id: kernel.id, question: dafnyQuestion, title: proofShortName(kernel).replace(/^mcp\b/i, 'MCP'), rules: headline(kernel.id).map((x) => x.clause), href: `/proofs/${encodeURIComponent(kernel.id)}?${new URLSearchParams({ from: `${here}#at-dafny` })}` }));
  // The page is drawn from the component's own record. The text of its files and
  // of the rules is waited for only a moment, which is enough on most visits, so
  // that no row grows after it is seen. When they take longer the drawing stands
  // without them, and is drawn again once they are here.
  const drawn = (got, still) => programFigure(r, { componentId: id, source: model.source, here, ...got, proofs, memory, still });
  const words = r?.functions?.length ? Promise.all([sourceTexts(detail.source_files, signal), ruleWords, codesOf(rules, signal)])
    .then(([texts, served, records]) => ({ texts, contracts: served?.contracts ?? {}, records })) : null;
  const inTime = words ? await Promise.race([words, new Promise((done) => { setTimeout(done, 350, null); })]) : null;
  if (signal?.aborted) return () => {};
  let figure = words ? drawn(inTime ?? {}, !inTime) : null;
  const fact = (dt, href, ...words) => h('div', { class: 'facts__item pc-fact' }, h('dt', { class: 'sr-only' }, dt), h('dd', {}, h('a', { class: 'pc-fact__a', href, 'data-route': '' }, ...words)));
  const facts = h('dl', { class: 'facts pc-facts' },
    r ? fact('Proved in Rattle', '#s-rattle', h('strong', {}, `${r.contracts ?? 0} ${r.contracts === 1 ? 'contract' : 'contracts'}`), ' proved in Rattle, for every input') : null,
    kernel ? fact('Proved in Dafny', '#s-contract', h('strong', {}, '1 computation'), ' proved in Dafny') : null,
    r?.function_bodies != null ? fact('Its Python', '#s-program', h('strong', {}, `${calling} of ${r.function_bodies}`), ` Python functions call ${calling === 1 && r.contracts === 1 ? 'it' : 'a contract'}`) : null,
    fact('Whole component proved', '#s-limits', h('strong', {}, 'Not proved'), ' as a whole'));
  // The page opens with why such a program is needed and what this one does; how it does it stands under the drawing.
  const { lede, rest } = ledeOf(c, detail.does);
  const hero = h('header', { class: 'pc-hero' },
    h('h1', { class: 'page-title' }, c.title),
    h('p', { class: `cp-lede${c.plain?.startsWith(lede.split('. ')[0]) ? ' cp-plain' : ''}` }, lede), facts);

  const program = r?.function_bodies != null ? h('section', { id: 's-program', class: 'pg-section pc-program', 'aria-label': 'Its code, and what is proved in it' },
    figure ? figure.el : h('p', { class: 'state' }, 'This snapshot has the counts and not the list of functions, so the file cannot be drawn.'),
    figure ? fold('How to read this picture', { id: 's-reading', cls: 'prog__notes' },
      h('p', { class: 'pg-note' }, h('strong', {}, 'The squares. '), withTerms('Each square draws its {contract}’s rule over the inputs it takes. Dots are its saved {case|worked examples}. Open a contract to read the picture at full size.')),
      rules.some((x) => x.kind === 'predicates') ? h('p', { class: 'pg-note' }, h('strong', {}, 'v0, v1 and so on. '), 'In a compiled predicate these are whole numbers that stand for the values the Python line reads: a length or number as itself or as one more, anything else as a code. A tested step makes them; it is not proved. ', h('a', { href: '/guide#limits', 'data-route': '' }, 'What that step does'), '.') : null,
      h('p', { class: 'pg-note' }, h('strong', {}, 'Which functions are listed. '), 'The function a run starts in, and every function of the same file that it reaches by name. A line in another function can call a contract too, and is then drawn as well.'),
      h('p', { class: 'pg-note' }, h('strong', {}, 'Loops, files, programs and the clock. '), 'These come from reading the source text. A function that “writes files” has such a call written in it; no run was watched to see it happen.')) : null) : null;

  // ---- Its contracts --------------------------------------------------------
  const off = rules.filter((x) => x.in_ordinary_replay === false);
  const linkTo = (x) => h('a', { href: contractHref(x.name, `${here}#${rowId(x.name)}`), 'data-route': '' }, x.question || x.claim || x.name);
  const runLine = !rules.length || rules.every((x) => x.in_ordinary_replay == null) ? null
    : !off.length ? h('p', { class: 'pg-text' }, `The component’s standard rerun calls ${rules.length === 1 ? 'it' : `all ${rules.length}`}.`)
      : [h('p', { class: 'pg-text' }, `The component’s standard rerun calls ${off.length === rules.length ? 'none' : `${rules.length - off.length} of the ${rules.length}`}. ${off.length === 1 ? 'This one is' : 'These are'} called in other cases, such as when a saved result already exists:`),
        h('ul', { class: 'pg-list' }, off.map((x) => h('li', {}, linkTo(x))))];
  const contracts = r ? part('rattle', ['Proved in Rattle', ': what was proved, and which contracts a rerun calls'], count(r.contracts ?? 0, 'contract'),
    h('div', { class: 'pc-intro' },
      h('div', {}, h('p', { class: 'pg-text ct-lead' }, leadLine(r)),
        h('p', { class: 'pg-text' }, 'Rattle is a program prover. ', withTerms('Each {contract} is a small function together with rules about its answer, and Rattle accepted it only after checking that the rules hold for every input: true or false, or any whole number from 0 to 4,294,967,295. The Python calls a {backend|Python version} generated from that function; the generator is tested, not proved.'))),
      runLine || r.replay ? h('div', {}, runLine, r.replay ? h('p', { class: 'pg-text' }, replayWords(r.replay)) : null) : null))
    : section('rattle', 'Proved in Rattle', h('p', { class: 'state' }, RATTLE_MISSING));

  const dafny = kernel ? part('contract', ['Proved in Dafny', ': the statement and its proof'], '1 computation',
    h('div', { class: 'pc-dafny' },
      h('p', { class: 'pg-text pg-text--serif pc-dafny__say' }, dafnyQuestion || kernel.statement),
      dafnyQuestion ? h('p', { class: 'pg-text' }, h('strong', {}, 'The proved statement, as recorded. '), kernel.statement) : null,
      h('p', { class: 'pg-text' }, withTerms('{dafny|Dafny} is a second kind of {prover}. One small computation in this component is checked by Dafny against written rules, and the component calls the Python that Dafny generated from it.'),
        ` Dafny reported ${count(kernel.verifiedTasks || 0, 'proof check')} verified, and rejected ${kernel.mutants.length === 1 ? 'the 1 copy' : `all ${kernel.mutants.length} copies`} made with a deliberate mistake.`),
      h('div', { class: 'pg-actions' }, h('a', { class: 'btn btn--ink', href: `/proofs/${encodeURIComponent(kernel.id)}?${new URLSearchParams({ from: `${here}#s-contract` })}`, 'data-route': '' }, 'Open the Dafny proof page')))) : null;

  // ---- What is not proved, and what nobody has checked ----------------------
  const factWords = (facet, status) => { const [text, caution] = stateWords(facet, status).map(reworded); return caution ? `${text} ${caution}` : text; };
  // Counted from the source text: what the functions do that no contract is about.
  const asks = Object.fromEntries(asksFor(r?.functions || []).map((a) => [a.id, a.keys.length]));
  const some = (n, one, many) => (n ? `${n === 1 ? '1 function' : `${n.toLocaleString('en-GB')} functions`} ${n === 1 ? one : many}` : null);
  const uncovered = r ? [some(asks.files, 'that reads or writes files', 'that read or write files'),
    some(asks.loops, 'with a loop', 'with a loop'), some(asks.process, 'that starts another program', 'that start another program'), some(asks.clock, 'that reads the clock', 'that read the clock')].filter(Boolean) : [];
  const without = r?.function_bodies != null ? r.function_bodies - calling : null;
  const writeup = renderGuide(detail.guide, model.links, { skipPlain: !!c.plain });
  const ceiling = claim.claim_ceiling_restated || claim.claim_ceiling || '';
  // The write-up often repeats the record's limit word for word; then the
  // page states it once, in the write-up.
  const repeated = ceiling && writeup.textContent.replace(/\s+/g, ' ').includes(ceiling.replace(/\s+/g, ' ').trim().slice(0, 120));
  const about = rest ? section('plain', 'What it does', h('p', { class: 'pg-text cp-rest' }, rest)) : null;
  const limits = section('limits', 'What is not proved',
    h('div', { class: 'limit pc-limit' }, h('ul', {},
      h('li', {}, ['The component as a whole is not proved.', factWords('whole_claim', facets.whole_claim?.status)].filter(Boolean).join(' ')),
      r ? h('li', {}, `No Python function in it is itself proved${without ? `, and ${without.toLocaleString('en-GB')} of the ${count(r.function_bodies, 'listed function')} ${without === 1 ? 'calls' : 'call'} no contract` : ''}. Python itself, and the Python that prepares a contract’s inputs and uses its answer, are trusted without proof.`) : null,
      facets.requirements_review?.status ? h('li', {}, factWords('requirements_review', facets.requirements_review.status)) : null)),
    h('p', { id: 's-unchecked', class: 'pg-note pc-unchecked' }, [r ? 'The Python that runs for each contract is generated from it by a program that is tested, not proved.' : '',
      factWords('fresh_replay', detail.evidence_state?.fresh_replay?.status), factWords('current_backend_binding', detail.evidence_state?.current_backend_binding?.status)].filter(Boolean).join(' ')));
  // The project's own sentences, kept word for word under a name that says so.
  const inRecord = [r?.flow?.length ? 'the order of its checks' : '', r?.open?.length || uncovered.length ? 'what the contracts do not cover' : '', ceiling && !repeated ? 'what it claims' : ''].filter(Boolean);
  const record = inRecord.length ? part('recorded', `As recorded: ${listWords(inRecord)}`, null, h('div', { class: 'pc-recorded' },
    r?.flow?.length ? h('div', { class: 'pc-flow' }, h('h3', { class: 'pg-sub' }, 'The order of its checks'), flowList(r.flow)) : null,
    r?.open?.length || uncovered.length ? h('div', {}, h('h3', { class: 'pg-sub' }, 'What the contracts do not cover'), r.open?.length ? h('ul', { class: 'pg-list' }, r.open.map((t) => h('li', {}, t))) : null,
      uncovered.length ? h('p', { class: 'pg-note' }, `Counted from the source text: ${listWords(uncovered)}.`) : null) : null,
    ceiling && !repeated ? h('div', { id: 's-claim' }, h('h3', { class: 'pg-sub' }, 'What the component claims'), h('p', { class: 'pg-text' }, ceiling)) : null)) : null;

  // ---- The records ------------------------------------------------------------
  const detailSection = part('writeup', 'The project’s write-up, with how to run it and its source files', null, writeup);
  // A snapshot without the write-up says so in the open.
  if (!writeup.matches('.writeup') && !writeup.querySelector('.writeup')) detailSection.open = true;
  const recorded = [...TRACKS].filter((t) => t.ink !== 'unknown' && c.checks[t.id]).length;
  const checks = part('checks', 'Which kinds of check are recorded for it', `${recorded} of ${[...TRACKS].filter((t) => t.ink !== 'unknown').length}`,
    h('p', { class: 'pg-note' }, 'Filled: the check is recorded for this component. Empty: it is not. Striped: unknown for every component.'),
    h('ul', { class: 'column' }, [...TRACKS].map((t) => {
      const has = t.ink === 'unknown' ? 'unknown' : c.checks[t.id] ? 'has' : 'empty';
      return h('li', { class: `column__row${has === 'empty' ? ' is-empty' : ''}` },
        ringSwatch(t, has),
        h('span', { class: 'column__title' }, t.name || t.title), h('span', { class: 'column__by' }, has === 'empty' ? 'not recorded' : t.checker));
    })));
  const runs = part('records', ['Past runs', ': the saved results'], count(c.receipts.length, 'result'),
    h('p', { class: 'pg-note' }, 'Saved results of earlier runs, newest first. They do not show whether today’s code would give the same results.'),
    runList(c, model.source),
    h('p', { class: 'pg-note pc-kindline' }, classDescription('evidence_class', c.evidenceClass),
      facets.host_tests?.status ? ` ${factWords('host_tests', facets.host_tests.status)}` : ''));
  const rulesSection = doctrineSection(model, c);
  const linksSection = connectionsSection(model, c);

  const bar = sectionBar([
    program ? { id: 's-program', title: 'Its code' } : null,
    about ? { id: 's-plain', title: 'What it does' } : null,
    { id: 's-limits', title: 'Not proved' },
    { id: 's-rattle', title: 'Proved in Rattle', n: r?.contracts },
    kernel ? { id: 's-contract', title: 'Proved in Dafny', n: 1 } : null,
    { id: 's-writeup', title: 'Write-up' },
    { id: 's-records', title: 'Past runs', n: c.receipts.length },
    { id: 's-checks', title: 'Checks', n: recorded },
  ]);
  // A link to a closed line opens it before the page goes there.
  bar.el.addEventListener('click', (e) => { const to = document.getElementById(e.target.closest('a')?.dataset.sid); if (to?.tagName === 'DETAILS') to.open = true; }, { capture: true });

  page.className = 'page pc';
  const from = safeBack(url?.searchParams.get('from'));
  put(page,
    h('div', { class: 'pg-top' },
      from ? backPill(from, backWords(from)) : null,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: '/catalogue', 'data-route': '' }, 'Components'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: withQuery('/catalogue', { family: c.family }), 'data-route': '' }, familyName(c.family)), h('span', { 'aria-hidden': 'true' }, '/'),
        h('span', { class: 'pc-id' }, codeName(id), copyButton(id, 'Copy ID'))),
      h('div', { class: 'pc-ways' },
        h('a', { class: 'btn btn--small', href: `/#o=${encodeURIComponent(`comp:${id}`)}`, 'data-route': '' }, 'Show it on the map'),
        h('a', { class: 'btn btn--small', href: withQuery('/graph', { type: 'organ', id, from: here }), 'data-route': '' }, 'Linked records'))),
    hero, program, bar.el,
    h('div', { class: 'pc-main' }, about, limits,
      h('div', { class: 'pc-folds' }, contracts, dafny, record, detailSection, runs, checks, linksSection, rulesSection)));
  figure?.mount();
  if (words && !inTime) words.then((texts) => {
    if (signal?.aborted || !figure.el.isConnected) return;
    const early = figure, held = early.el.contains(document.activeElement) ? document.activeElement.id : '';
    figure = drawn(texts, false);
    early.destroy();
    early.el.replaceWith(figure.el);
    figure.mount();
    if (held) document.getElementById(held)?.focus({ preventScroll: true });
  });
  return () => { figure?.destroy(); bar.destroy(); };
}

// The name of a closed line, as a heading. The first of two parts is the short name other pages use.
const heading = (sid, title) => { const [name, more] = [title].flat(); return h('span', { role: 'heading', 'aria-level': '2' }, h('span', { id: `h-${sid}` }, name), more); };

/**
 * The opening words: the first sentence of the plain description, which says
 * why such a program is needed, then what this one does. `rest` is the
 * remainder of the description, which says how.
 */
function ledeOf(component, does) {
  const { opening, rest } = openingWords(component, does || undefined);
  const plain = (component.plain || '').trim(), said = plain.split(/(?<=[.?!]) +(?=[A-Z])/);
  if (!does || opening !== does || said.length < 2) return { lede: opening, rest };
  return { lede: `${said[0]} This component ${does[0].toLowerCase()}${does.slice(1)}`, rest: said.slice(1).join(' ') };
}

// The text of each Python file the drawing needs, by path. A file whose text
// the server does not have is drawn without its lines.
async function sourceTexts(files, signal) {
  const read = await Promise.all((files || []).map((f) => getEnvelope(apiPath('programs', 'source', f.module), { signal }).then(({ data }) => [f.path, data.text], () => [f.path, null])));
  return Object.fromEntries(read);
}

// What the numbers of a compiled predicate stand for is in the contract's own record.
async function codesOf(rules, signal) {
  const read = await Promise.all(rules.filter((x) => x.kind === 'predicates').map((x) => getEnvelope(apiPath('rattle', 'rules', x.name), { signal }).then(({ data }) => [x.name, data], () => null)));
  return new Map(read.filter(Boolean));
}

// Saved results, newest first, each by what it holds.
function runList(c, source) {
  const all = [...c.receipts].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return h('ul', { class: 'pc-runs' }, all.map((x) => {
    const there = x.availability === 'available', href = there ? sourceHref(source, x.ref) : null;
    const parts = [resultName(x.ref, c.id), h('i', {}, x.createdAt ? dayWords(x.createdAt) : 'undated'), h('b', {}, !there ? 'not in this snapshot' : x.status === 'pass' ? 'passed' : x.status || 'no outcome saved')];
    return h('li', {}, href ? h('a', { href, target: '_blank', rel: 'noopener' }, parts) : h('span', { class: 'pc-run' }, parts));
  }));
}

// The rules its record lists, each in plain words where the doctrine's
// reader content has them, and each opening that rule on the map's halo.
function doctrineSection(model, c) {
  const rules = (c.ruleIds || []).map((id) => model.ruleById.get(id)).filter(Boolean);
  if (!rules.length) return null;
  return fold(heading('rules', 'Design rules it cites'), { id: 's-rules', note: count(rules.length, 'rule') },
    h('p', { class: 'pg-note' }, 'Axioms (basic assumptions) and principles (working rules) of the project. Each opens on the map.'),
    h('ul', { class: 'doctrine' }, rules.map((r) => h('li', {},
      h('a', { href: `/#o=${encodeURIComponent(`rule:${r.id}`)}`, 'data-route': '' }, ruleGlyph(r.kind), ' ', h('span', { class: `doc-id doc-id--${r.kind}` }, r.id), ' ', h('strong', {}, r.title)),
      h('span', { class: 'muted small' }, `, ${ruleKindWords(r.kind).toLowerCase()}`),
      r.reader?.plain ? h('p', { class: 'doctrine__plain' }, r.reader.plain) : null))));
}

function connectionsSection(model, c) {
  const wired = [...new Set(model.wires.filter(([a, b]) => a === c.id || b === c.id).map(([a, b]) => (a === c.id ? b : a)))];
  if (!wired.length && !c.importsOut.length && !c.importsIn.length) return null;
  const group = (title, note, ids) => {
    const known = ids.map((id) => model.byId.get(id)).filter(Boolean);
    if (!known.length) return null;
    return [h('h3', { class: 'pg-sub' }, title), note ? h('p', { class: 'pg-note' }, note) : null,
      h('ul', { class: 'pc-links' }, known.map((o) => h('li', {}, h('a', { href: `/components/${encodeURIComponent(o.id)}`, 'data-route': '' }, backingGlyph(o.backing, o.kernelId ? 'mark--proved' : 'mark'), o.title))))];
  };
  const n = wired.length + c.importsOut.length + c.importsIn.length;
  return fold(heading('links', 'Connections to other components'), { id: 's-links', note: count(n, 'connection') },
    group('This component’s code imports', null, c.importsOut.map((e) => e.to)),
    group('Components whose code imports this one', null, c.importsIn.map((e) => e.from)),
    group('Declared connections', 'The source code says these components are meant to work together. That does not show that one calls the other.', wired));
}

export function failure(error, id) {
  const wrap = h('div', {});
  if (error.kind === 'not_found') {
    wrap.append(h('h1', { class: 'page-title' }, 'No component with this ID'),
      h('p', { class: 'page-lede' }, `There is no component with the ID “${id}”. IDs come from the project’s list of components and are not made from titles.`));
  } else if (error.kind === 'network') {
    // The published copy has no data server: a request that fails there is the reader's connection.
    wrap.append(h('h1', { class: 'page-title' }, STATIC_EXPORT ? 'The data for this page did not arrive' : 'The data server is not reachable'),
      h('p', { class: 'page-lede' }, STATIC_EXPORT ? ['Check your internet connection. ', h('a', { href: window.location.href, 'data-route': '' }, 'Load the page again'), '.'] : 'Start the explorer from the repository with make explorer, then reload this page.'));
  } else if (error.kind === 'schema') {
    wrap.append(h('h1', { class: 'page-title' }, 'The data server sent a format this explorer cannot read'), h('p', { class: 'page-lede' }, error.message));
  } else if (error.kind === 'revision') {
    wrap.append(h('h1', { class: 'page-title' }, 'The data changed while loading'),
      h('p', { class: 'page-lede' }, 'The parts of this page came from different snapshots twice, so none of them is shown. ', h('a', { href: window.location.href, 'data-route': '' }, 'Load it again'), '.'));
  } else {
    wrap.append(h('h1', { class: 'page-title' }, 'This page could not be loaded'), h('p', { class: 'page-lede' }, error.message));
  }
  wrap.append(h('div', { class: 'actions' }, h('a', { class: 'btn', href: '/', 'data-route': '' }, 'Open the map'), h('a', { class: 'btn', href: '/catalogue', 'data-route': '' }, 'Search the components')));
  return wrap;
}

export { dayWords };
