// One component, read as a page: what it does in plain words, its write-up,
// and beside it the same column of checks the map draws round the ring.
// Facts the API keeps apart stay apart: the verified kernel, the saved runs
// and what is not established each have their own place, and nothing is
// shown as a path or a command for the reader to decode.

import { ApiError, apiPath, getEnvelope, withQuery } from '../api.js';
import { getModel } from '../data.js';
import { backingGlyph, h, keyGlyph, ringSwatch, ruleGlyph } from '../dom.js';
import {
  TRACKS, classDescription, classWords, count, dayWords, familyName, proofShortName, ruleKindWords, setLabels, stateWords,
} from '../evidence.js';
import { renderGuide } from '../markdown.js';
import { runsStrip } from './proofparts.js';
import { PROOF_DOMAIN, RATTLE_INTRO, RATTLE_MISSING, leadLine, reworded, safeBack } from '../rattle.js';
import { backPill, contractGroups, figures, flowList, notProvedBlock } from './contractparts.js';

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
    page.replaceChildren(failure(error, id));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  const c = model.byId.get(id);
  const claim = detail.claim || {};
  const facets = claim.card?.assurance_facets || {};
  const kernel = c.kernelId ? model.kernelById.get(c.kernelId) : null;
  document.title = `${c.title} · Practical formal verification`;

  const fact = (facet, status, glyph) => {
    const [text, caution, known] = stateWords(facet, status).map((v, i) => (i < 2 ? reworded(v) : v));
    return h('li', { class: `fact${known ? '' : ' fact--unknown'}` }, glyph,
      h('span', {}, h('span', { class: 'fact__text' }, text), caution ? h('span', { class: 'fact__caution' }, caution) : null));
  };
  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, 'aria-labelledby': `h-${sid}` }, h('h2', { id: `h-${sid}` }, title), ...content);

  const writeup = renderGuide(detail.guide, model.links, { skipPlain: !!c.plain });
  const r = detail.rattle || null;
  const here = `/components/${encodeURIComponent(id)}`;

  // The Rattle contracts lead: they check functions in every component, so
  // they come first, at full size. One block then states everything that
  // is not proved, from the contracts and from the component's own record.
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
  const rattle = h('section', { id: 's-rattle', class: 'cp-rattle', 'aria-labelledby': 'h-rattle' },
    h('h2', { id: 'h-rattle' }, 'Proved in Rattle'),
    r ? [
      h('p', { class: 'small ct-intro' }, RATTLE_INTRO),
      h('p', { class: 'ct-lead' }, leadLine(r)),
      runLine ? h('p', { class: 'small' }, runLine) : null,
      h('p', { class: 'small muted ct-domain' }, PROOF_DOMAIN),
      r.flow?.length ? [h('h3', {}, 'The path through its contracts'), flowList(r.flow)] : null,
      rules.length
        ? contractGroups(rules, { source: model.source, back: here })
        : h('p', { class: 'small muted' }, 'The contract names are recorded, but this snapshot carries no detail for them.'),
    ] : h('p', { class: 'state' }, RATTLE_MISSING));

  const factWords = (facet, status) => { const [text, caution] = stateWords(facet, status).map(reworded); return caution ? `${text} ${caution}` : text; };
  const notChecked = [
    factWords('whole_claim', facets.whole_claim?.status),
    factWords('requirements_review', facets.requirements_review?.status),
    factWords('fresh_replay', detail.evidence_state?.fresh_replay?.status),
    factWords('current_backend_binding', detail.evidence_state?.current_backend_binding?.status),
  ];
  const ceiling = claim.claim_ceiling_restated || claim.claim_ceiling || '';
  // The write-up often repeats the record's limit word for word; then the
  // page states it once, in the write-up.
  const repeated = ceiling && writeup.textContent.replace(/\s+/g, ' ').includes(ceiling.replace(/\s+/g, ' ').trim().slice(0, 120));
  const limits = h('div', { class: 'reader__steps cp-steps cp-limits' },
    section('open', 'What is not proved',
      notProvedBlock(r, notChecked),
      h('div', { class: 'actions' },
        h('a', { class: 'btn btn--ink', href: `/#o=${encodeURIComponent(`comp:${id}`)}`, 'data-route': '' }, 'Show it on the map'),
        h('a', { class: 'btn', href: withQuery('/graph', { type: 'organ', id }), 'data-route': '' }, 'Related records'))),
    ceiling && !repeated ? section('claim', 'What it covers', h('div', { class: 'limit' }, ceiling)) : null,
    kernel ? section('contract', 'Proved in Dafny',
      h('p', { class: 'small' }, 'Dafny is the first prover: separately from the Rattle contracts, one decision inside this component is made by a small computation whose code Dafny has checked against written rules. The component calls that checked code; the rest of the component is outside this proof.'),
      h('div', { class: 'kernel-callout' },
        h('p', { class: 'kernel-callout__name' }, keyGlyph('kernel'), proofShortName(kernel)),
        h('p', { class: 'statement' }, kernel.statement),
        h('p', { class: 'small muted' }, `Dafny passed ${count(kernel.verifiedTasks || 0, 'proof check')} and rejected ${count(kernel.mutants.length, 'deliberately broken version')}.`),
        h('div', { class: 'actions' }, h('a', { class: 'btn btn--ink', href: `/proofs/${encodeURIComponent(kernel.id)}?${new URLSearchParams({ from: `${here}#s-contract` })}`, 'data-route': '' }, 'Open the Dafny proof page')))) : null);

  const side = h('div', { class: 'reader__steps cp-steps' },
    c.plain ? section('plain', 'What it does', h('p', { class: 'cp-plain' }, c.plain)) : null,
    section('writeup', 'In detail', writeup),
    section('records', `Past runs (${c.receipts.length})`,
      h('p', { class: 'small muted' }, 'Saved results of earlier runs, newest first. They are old results, not checks of today\'s code.'),
      runsStrip(c.receipts, model.source)),
    doctrineSection(model, c),
    connectionsSection(model, c));

  const aside = h('aside', { class: 'checks-aside cp-checks', 'aria-label': 'Checks recorded for it' },
    h('p', { class: 'checks-aside__title' }, 'Checks recorded for it'),
    h('ul', { class: 'column' }, [...TRACKS].map((t) => {
      const has = t.ink === 'unknown' ? 'unknown' : c.checks[t.id] ? 'has' : 'empty';
      return h('li', { class: `column__row${has === 'empty' ? ' is-empty' : ''}` },
        ringSwatch(t, has),
        h('span', { class: 'column__title' }, t.title), h('span', { class: 'column__by' }, t.checker));
    })),
    h('p', { class: 'note' }, 'These are the map\'s rings. Filled means the check is recorded for this component; empty means it is not. The hatched one is unknown for every component. The Rattle contracts are listed on this page.'),
    h('ul', { class: 'facts' },
      h('li', { class: 'fact' }, backingGlyph(c.backing, kernel ? 'mark--proved' : 'mark'),
        h('span', {}, classWords('evidence_class', c.evidenceClass), h('span', { class: 'fact__caution' }, classDescription('evidence_class', c.evidenceClass)))),
      facets.host_tests?.status ? fact('host_tests', facets.host_tests.status, keyGlyph('caller')) : null));

  const by = r?.by_kind || {};
  const head = h('header', { class: 'cp-head' },
    h('h1', { class: 'page-title' }, c.title),
    h('p', { class: 'page-lede cp-lede' }, c.summary || c.plain),
    r ? figures([
      { label: 'Proved contracts', value: String(r.contracts ?? 0), note: 'checked by Rattle', tone: 'proved' },
      { label: 'Computed values', value: String(by.values || 0), note: r.postconditions ? `${count(r.postconditions, 'postcondition')}` : 'none in this component' },
      r.function_bodies != null ? { label: 'Python functions with a contract', value: `${r.bodies_with_contract ?? 0} of ${r.function_bodies}`, note: 'the rest run unproved' } : null,
      kernel ? { label: 'Proved in Dafny', value: '1', note: 'computation it calls' } : null,
      { label: 'Proved end to end', value: 'No', note: 'the component as a whole', tone: 'limit' },
    ]) : null);

  page.className = 'page page--wide cp';
  const from = safeBack(url?.searchParams.get('from'));
  page.replaceChildren(
    h('div', { class: 'ctp-top' },
      from ? backPill(from, from.startsWith('/catalogue') ? 'all components' : 'where you were') : null,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: '/catalogue', 'data-route': '' }, 'Components'), h('span', { 'aria-hidden': 'true' }, '/'),
        h('a', { href: withQuery('/catalogue', { family: c.family }), 'data-route': '' }, familyName(c.family)))),
    head,
    h('div', { class: 'cp-grid' }, h('div', { class: 'cp-left' }, rattle, limits), h('div', { class: 'cp-side' }, aside, side)));
  return () => {};
}

// The rules its record lists, each in plain words where the doctrine's
// reader content has them, and each opening that rule on the map's halo.
function doctrineSection(model, c) {
  const rules = (c.ruleIds || []).map((id) => model.ruleById.get(id)).filter(Boolean);
  if (!rules.length) return null;
  return h('section', { id: 's-rules' }, h('h2', {}, `Rules its record lists (${rules.length})`),
    h('p', { class: 'small muted' }, 'The axioms (basic assumptions) and principles (working rules) its own record lists.'),
    h('ul', { class: 'doctrine' }, rules.map((r) => h('li', {},
      h('a', { href: `/#o=${encodeURIComponent(`rule:${r.id}`)}`, 'data-route': '' }, ruleGlyph(r.kind), ' ', h('span', { class: `doc-id doc-id--${r.kind}` }, r.id), ' ', h('strong', {}, r.title)),
      h('span', { class: 'muted small' }, ` · ${ruleKindWords(r.kind)}`),
      r.reader?.plain ? h('p', { class: 'small', style: 'margin:0.25rem 0 0' }, r.reader.plain) : null))));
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
  return h('section', { id: 's-links' }, h('h2', {}, `Connections (${wired.length + imports.length})`),
    h('p', { class: 'small muted' }, 'The source code declares that these components are meant to work together. A declared connection is no record of one calling the other.'),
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
