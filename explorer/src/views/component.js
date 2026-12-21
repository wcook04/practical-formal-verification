// One component, read as a page: what it does in plain words, its write-up,
// and beside it the same column of checks the map draws round the ring.
// Facts the API keeps apart stay apart: the verified kernel, the saved runs
// and what is not established each have their own place, and nothing is
// shown as a path or a command for the reader to decode.

import { ApiError, apiPath, getEnvelope, withQuery } from '../api.js';
import { getModel } from '../data.js';
import { backingGlyph, copyButton, h, keyGlyph, pageToc, put, ringSwatch, ruleGlyph } from '../dom.js';
import {
  TRACKS, classDescription, classWords, count, dayWords, familyName, proofShortName, ruleKindWords, setLabels, stateWords,
} from '../evidence.js';
import { renderGuide } from '../markdown.js';
import { runsStrip } from './proofparts.js';
import { PROOF_DOMAIN, RATTLE_INTRO, RATTLE_MISSING, backWords, leadLine, replayWords, reworded, safeBack } from '../rattle.js';
import { backPill, codeName, contractGroups, flowList } from './contractparts.js';

const INK_CLASS = { ran: 'ink-ran', stated: 'ink-stated', saved: 'ink-saved', unknown: 'ink-unknown' };

export async function mountComponent(root, { id, url, signal }) {
  const page = h('div', { class: 'page' }, h('p', { class: 'muted', role: 'status' }, 'Loading the component…'));
  root.append(page);
  let model, detail;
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
  document.title = `${c.title} · Practical formal verification`;

  const writeup = renderGuide(detail.guide, model.links, { skipPlain: !!c.plain });
  const r = detail.rattle || null;
  const here = `/components/${encodeURIComponent(id)}`;
  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, class: 'pg-section', 'aria-labelledby': `h-${sid}` },
    h('h2', { id: `h-${sid}`, class: 'pg-h' }, title), ...content);

  // The Rattle contracts lead: they check functions in every component, so
  // they come first, at full width.
  const rules = r?.rules || [];
  const onRun = rules.filter((x) => x.in_ordinary_replay === true).length;
  const offRun = rules.filter((x) => x.in_ordinary_replay === false).length;
  const isAre = (n) => (n === 1 ? 'is' : 'are');
  const runHead = offRun === rules.length
    ? `None of its ${count(rules.length, 'contract')} is reached on its ordinary replay.`
    : `${offRun} of its ${count(rules.length, 'contract')} ${isAre(offRun)} not reached on its ordinary replay; ${onRun} ${isAre(onRun)}.`;
  const runLine = offRun
    ? `${runHead} Each such contract is marked “Not on the ordinary run”. In the Rattle records some calls run only on a cache hit, an alternate entry point or a negative fixture.`
    : onRun ? `All ${count(onRun, 'contract')} are reached on its ordinary replay.` : null;
  const rattle = h('section', { id: 's-rattle', class: 'pg-section pc-rattle', 'aria-labelledby': 'h-rattle' },
    h('h2', { id: 'h-rattle', class: 'pg-h' }, 'Proved in Rattle'),
    r ? [
      h('div', { class: 'pg-cols pg-cols--3 pc-intro' },
        h('div', {},
          h('p', { class: 'pg-text pg-text--serif ct-lead' }, leadLine(r)),
          runLine ? h('p', { class: 'pg-note' }, runLine) : null,
          r.replay ? h('p', { class: 'pg-note' }, replayWords(r.replay)) : null),
        h('div', {},
          h('p', { class: 'pg-note ct-intro' }, RATTLE_INTRO),
          h('p', { class: 'pg-note ct-domain' }, PROOF_DOMAIN)),
        h('div', { class: 'pg-cols pc-path' },
          r.flow?.length ? h('div', {}, h('h3', { class: 'pg-sub' }, 'The path through its contracts'), flowList(r.flow)) : null,
          r.open?.length ? h('div', {}, h('h3', { class: 'pg-sub' }, 'Left outside these contracts'),
            h('ul', { class: 'pg-list' }, r.open.map((t) => h('li', {}, t)))) : null)),
      rules.length
        ? h('div', { class: 'pc-contracts' }, contractGroups(rules, { source: model.source, back: here }))
        : h('p', { class: 'pg-note' }, 'The contract names are recorded, but this snapshot carries no detail for them.'),
    ] : h('p', { class: 'state' }, RATTLE_MISSING));

  const factWords = (facet, status) => { const [text, caution] = stateWords(facet, status).map(reworded); return caution ? `${text} ${caution}` : text; };
  const notChecked = [
    factWords('whole_claim', facets.whole_claim?.status),
    factWords('requirements_review', facets.requirements_review?.status),
    factWords('fresh_replay', detail.evidence_state?.fresh_replay?.status),
    factWords('current_backend_binding', detail.evidence_state?.current_backend_binding?.status),
  ].filter(Boolean);
  const ceiling = claim.claim_ceiling_restated || claim.claim_ceiling || '';
  // The write-up often repeats the record's limit word for word; then the
  // page states it once, in the write-up.
  const repeated = ceiling && writeup.textContent.replace(/\s+/g, ' ').includes(ceiling.replace(/\s+/g, ' ').trim().slice(0, 120));

  const dafny = kernel ? section('contract', 'Proved in Dafny',
    h('div', { class: 'pg-cols' },
      h('div', { class: 'kernel-callout' },
        h('p', { class: 'kernel-callout__name' }, keyGlyph('kernel'), proofShortName(kernel)),
        h('p', { class: 'statement' }, kernel.statement),
        h('p', { class: 'pg-note' }, `Dafny passed ${count(kernel.verifiedTasks || 0, 'proof check')} and rejected ${count(kernel.mutants.length, 'deliberately broken version')}.`),
        h('div', { class: 'pg-actions' }, h('a', { class: 'btn btn--ink', href: `/proofs/${encodeURIComponent(kernel.id)}?${new URLSearchParams({ from: `${here}#s-contract` })}`, 'data-route': '' }, 'Open the Dafny proof page'))),
      h('p', { class: 'pg-text' }, 'Dafny is the first prover: separately from the Rattle contracts, one decision inside this component is made by a small computation whose code Dafny has checked against written rules. The component calls that checked code; the rest of the component is outside this proof.'))) : null;

  const runs = section('records', h('span', {}, 'Past runs ', h('span', { class: 'pg-h__n' }, String(c.receipts.length))),
    h('p', { class: 'pg-note' }, 'Saved results of earlier runs, newest first. They are old results, not checks of today\'s code.'),
    runsStrip(c.receipts, model.source));

  const reading = h('div', { class: 'pg-cols pc-reading' },
    h('div', { class: 'pg-stack pc-reading__a' },
      c.plain ? section('plain', 'What it does', h('p', { class: 'pg-text pg-text--serif cp-plain' }, c.plain)) : null,
      ceiling && !repeated ? section('claim', 'What it covers', h('p', { class: 'pg-text' }, ceiling)) : null,
      section('unchecked', 'What nobody has checked', h('ul', { class: 'pg-list' }, notChecked.map((t) => h('li', {}, t))))),
    h('div', { class: 'pg-stack pc-reading__b' }, section('writeup', 'In detail', writeup)));
  const rulesSection = doctrineSection(model, c);
  const linksSection = connectionsSection(model, c);

  const ruleCount = (c.ruleIds || []).filter((rid) => model.ruleById.get(rid)).length;
  const wireCount = model.wires.filter(([a, b]) => a === c.id || b === c.id).length + c.importsOut.length + c.importsIn.length;
  const toc = h('div', { class: 'pc-toc' }, pageToc([
    r ? { id: 's-rattle', title: 'Proved in Rattle', n: r.contracts ?? 0 } : null,
    kernel ? { id: 's-contract', title: 'Proved in Dafny', n: 1 } : null,
    { id: 's-records', title: 'Past runs', n: c.receipts.length },
    c.plain ? { id: 's-plain', title: 'What it does' } : null,
    { id: 's-unchecked', title: 'What nobody has checked', n: notChecked.length },
    { id: 's-writeup', title: 'In detail' },
    { id: 's-checks', title: 'Checks recorded for it', n: [...TRACKS].filter((t) => t.ink !== 'unknown' && c.checks[t.id]).length },
    ruleCount ? { id: 's-rules', title: 'Rules its record lists', n: ruleCount } : null,
    wireCount ? { id: 's-links', title: 'Connections', n: wireCount } : null,
  ]));
  // The side column: the facts, the limit once, the ways out, and the list of sections.
  const by = r?.by_kind || {};
  const item = (label, value, sub, cls = '') => h('div', { class: `facts__item${cls ? ` ${cls}` : ''}` }, h('dt', {}, label), h('dd', {}, value, sub ? h('span', { class: 'facts__sub' }, sub) : null));
  const bodiesLeft = r?.function_bodies != null ? r.function_bodies - (r.bodies_with_contract || 0) : null;
  const facts = h('dl', { class: 'facts pc-facts' },
    r ? item('Proved contracts', String(r.contracts ?? 0), 'checked by Rattle', 'facts__item--key') : null,
    r ? item('Computed values', String(by.values || 0), r.postconditions ? count(r.postconditions, 'proved property', 'proved properties') : 'none in this component') : null,
    r?.function_bodies != null ? item('Python functions with a contract', `${r.bodies_with_contract ?? 0} of ${r.function_bodies}`, 'the rest run unproved') : null,
    kernel ? item('Proved in Dafny', '1 computation', 'that it calls') : null,
    item('Proved end to end', 'No', 'the component as a whole', kernel || !r ? 'facts__item--no facts__item--wide' : 'facts__item--no'),
    item('Kind of component', classWords('evidence_class', c.evidenceClass), classDescription('evidence_class', c.evidenceClass), 'facts__item--wide'),
    facets.host_tests?.status ? item('Its own tests', factWords('host_tests', facets.host_tests.status), null, 'facts__item--wide') : null);
  const limit = h('div', { class: 'limit pc-limit' },
    h('span', { class: 'limit__label' }, 'What is not proved'),
    h('ul', {},
      h('li', {}, 'The component as a whole is not proved end to end.'),
      bodiesLeft != null ? h('li', {}, `${Number(r.bodies_with_contract || 0).toLocaleString('en-GB')} of its ${count(r.function_bodies, 'Python function')} have a contract; the other ${bodiesLeft.toLocaleString('en-GB')} run unproved.`) : null,
      r ? h('li', {}, 'The Python language itself, and the Python code around each contract, are trusted without proof.') : null));
  const checks = h('section', { id: 's-checks', class: 'pg-section cp-checks', 'aria-labelledby': 'h-checks' },
    h('h2', { id: 'h-checks', class: 'pg-h' }, 'Checks recorded for it'),
    h('ul', { class: 'column' }, [...TRACKS].map((t) => {
      const has = t.ink === 'unknown' ? 'unknown' : c.checks[t.id] ? 'has' : 'empty';
      return h('li', { class: `column__row${has === 'empty' ? ' is-empty' : ''}` },
        ringSwatch(t, has),
        h('span', { class: 'column__title' }, t.title), h('span', { class: 'column__by' }, t.checker));
    })),
    h('p', { class: 'pg-note pc-checks-note' }, 'These are the map\'s rings. Filled means the check is recorded for this component; empty means it is not. The hatched one is unknown for every component. The Rattle contracts are listed on this page.'));
  const side = h('aside', { class: 'pg-side pg-side--flow', 'aria-label': 'Facts about this component' },
    facts, limit,
    h('div', { class: 'pg-actions pc-ways' },
      h('a', { class: 'btn btn--ink', href: `/#o=${encodeURIComponent(`comp:${id}`)}`, 'data-route': '' }, 'Show it on the map'),
      h('a', { class: 'btn', href: withQuery('/graph', { type: 'organ', id }), 'data-route': '' }, 'Related records')),
    toc);
  // The last band: the checks, the rules and the connections side by side.
  const more = h('div', { class: 'pg-cols pg-cols--3 pc-more' }, checks, rulesSection, linksSection);

  const idLine = h('p', { class: 'pg-id' }, h('span', {}, 'Component ID'), codeName(id), copyButton(id, 'Copy ID'));
  const head = h('header', { class: 'pg-head' },
    h('p', { class: 'pg-kicker' }, backingGlyph(c.backing, kernel ? 'mark--proved' : 'mark'), familyName(c.family)),
    h('h1', { class: 'page-title' }, c.title),
    h('p', { class: 'page-lede cp-lede' }, c.summary || c.plain),
    idLine);

  page.className = 'page pc';
  const from = safeBack(url?.searchParams.get('from'));
  put(page,
    h('div', { class: 'pg-top' },
      from ? backPill(from, backWords(from)) : null,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: '/catalogue', 'data-route': '' }, 'Components'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: withQuery('/catalogue', { family: c.family }), 'data-route': '' }, familyName(c.family)))),
    h('div', { class: 'pg-grid pg-grid--head' }, head, side,
      h('div', { class: 'pg-main' }, rattle, dafny, runs, reading, more)));
  return () => {};
}

// The rules its record lists, each in plain words where the doctrine's
// reader content has them, and each opening that rule on the map's halo.
function doctrineSection(model, c) {
  const rules = (c.ruleIds || []).map((id) => model.ruleById.get(id)).filter(Boolean);
  if (!rules.length) return null;
  return h('section', { id: 's-rules', class: 'pg-section' }, h('h2', { class: 'pg-h' }, 'Rules its record lists ', h('span', { class: 'pg-h__n' }, String(rules.length))),
    h('p', { class: 'pg-note' }, 'The axioms (basic assumptions) and principles (working rules) its own record lists.'),
    h('ul', { class: 'doctrine' }, rules.map((r) => h('li', {},
      h('a', { href: `/#o=${encodeURIComponent(`rule:${r.id}`)}`, 'data-route': '' }, ruleGlyph(r.kind), ' ', h('span', { class: `doc-id doc-id--${r.kind}` }, r.id), ' ', h('strong', {}, r.title)),
      h('span', { class: 'muted small' }, ` · ${ruleKindWords(r.kind)}`),
      r.reader?.plain ? h('p', { class: 'doctrine__plain' }, r.reader.plain) : null))));
}

function connectionsSection(model, c) {
  const wired = model.wires.filter(([a, b]) => a === c.id || b === c.id).map(([a, b]) => (a === c.id ? b : a));
  const imports = [...c.importsOut.map((e) => [e.to, true]), ...c.importsIn.map((e) => [e.from, false])];
  if (!wired.length && !imports.length) return null;
  const row = (id, sub) => {
    const other = model.byId.get(id);
    if (!other) return null;
    return h('li', { class: 'row' }, h('a', { href: `/components/${encodeURIComponent(id)}`, 'data-route': '' },
      backingGlyph(other.backing, other.kernelId ? 'mark--proved' : 'mark'), h('span', { class: 'row__title' }, other.title),
      h('span', { class: 'row__sub' }, sub)));
  };
  return h('section', { id: 's-links', class: 'pg-section' }, h('h2', { class: 'pg-h' }, 'Connections ', h('span', { class: 'pg-h__n' }, String(wired.length + imports.length))),
    h('p', { class: 'pg-note' }, 'The source code declares that these components are meant to work together. A declared connection is no record of one calling the other.'),
    h('ul', { class: 'rows' },
      imports.map(([id, out]) => row(id, out ? 'Its code imports this one' : 'This one\'s code imports it')),
      wired.map((id) => row(id, `Declared connection · ${familyName(model.byId.get(id)?.family)}`))));
}

export function failure(error, id) {
  const wrap = h('div', {});
  if (error.kind === 'not_found') {
    wrap.append(h('h1', { class: 'page-title' }, 'No component with this ID'),
      h('p', { class: 'page-lede' }, `There is no component with the ID “${id}”. IDs come from the project’s list of components and are not made from titles.`));
  } else if (error.kind === 'network') {
    wrap.append(h('h1', { class: 'page-title' }, 'The data server is not reachable'),
      h('p', { class: 'page-lede' }, 'Start the explorer from the repository with make explorer, then reload this page.'));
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
