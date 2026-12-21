// One Rattle contract, read as a page: what it proves first, then the Python
// function it guards and where that lives, its inputs, its postconditions or
// predicate, the contract's own Rattle text beside its recorded examples,
// what it leaves to Python, and how far the proof reaches. A pill at the top
// returns to the exact row the reader came from, or to the owner's row.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, h } from '../dom.js';
import { sourceHref } from '../evidence.js';
import {
  NOTATION, PROOF_DOMAIN, RATTLE_MISSING, casesCaption, claimGlosses, hostId, kindOne, kindPlain, loadRattle, pythonCasesCaption, rowId, safeBack, sourceOf,
} from '../rattle.js';
import { backPill, codeBlock, codeList, examplesTable, figures, inputOrder, inputsTable, offRunTag, postconditionList } from './contractparts.js';
import { failure } from './component.js';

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
    page.replaceChildren(missing(error, name));
    return () => {};
  }
  if (signal?.aborted) return () => {};
  const source = sourceOf(meta.source_revision);
  const ownerHref = owner?.type === 'component'
    ? `/components/${encodeURIComponent(owner.id)}#${rowId(rule.name)}`
    : `/contracts?${new URLSearchParams({ owner: rule.owner?.id || '' })}#${hostId(rule.owner?.id || '')}`;
  const from = safeBack(url.searchParams.get('from'));
  const back = from
    ? backPill(from, from.startsWith('/contracts') ? 'all contracts' : owner?.title || 'the component')
    : backPill(ownerHref, owner?.title || 'its owner');
  document.title = `${rule.name} · Rattle contract · Practical formal verification`;

  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, 'aria-labelledby': `h-${sid}` }, h('h2', { id: `h-${sid}` }, title), ...content);
  const href = sourceHref(source, rule.source, rule.line ? [rule.line] : null);
  const where = rule.source ? `${rule.source}${rule.line ? `, line ${rule.line}` : ''}` : '';
  const ownerLink = owner?.type === 'component'
    ? h('a', { href: `/components/${encodeURIComponent(owner.id)}`, 'data-route': '' }, owner.title)
    : h('a', { href: `/contracts?${new URLSearchParams({ owner: owner?.id || '' })}#${hostId(owner?.id || '')}`, 'data-route': '' }, owner?.title || 'shared code');
  const text = rule.contract_text || null;
  const textSource = text?.source || text?.ref || rule.proof_source || '';
  const textStart = text?.line_start ?? text?.lineStart ?? 1;
  const textEnd = text?.line_end ?? text?.lineEnd ?? null;
  const textHref = sourceHref(source, textSource, textEnd ? [textStart, textEnd] : null);
  const cases = rule.cases || [];
  const caseCount = Array.isArray(cases) ? cases.length : 0;

  const left = h('div', { class: 'ctp-main reader__steps' },
    h('section', { id: 's-reach', class: 'ctp-reach', 'aria-labelledby': 'h-reach' },
        h('h2', { id: 'h-reach' }, 'How far the proof reaches'),
        h('p', {}, PROOF_DOMAIN),
        h('p', { class: 'small' }, 'This contract covers one function\'s result. The component as a whole is not proved end to end.')),
    section('guards', 'The Python function it checks',
      h('p', {}, h('code', { class: 'ctp-symbol' }, rule.symbol || 'not recorded'),
        owner?.type === 'component' ? [' in the component ', ownerLink, '.'] : [' in the shared code ', ownerLink, ', which every component uses.']),
      where ? h('p', { class: 'small' }, 'Python source: ', href ? h('a', { href, rel: 'noopener', target: '_blank' }, h('code', {}, where), ' ↗') : h('code', {}, where)) : null,
      rule.in_ordinary_replay === true ? h('p', { class: 'small muted' }, 'It is reached on the component\'s ordinary replay.')
        : rule.in_ordinary_replay === false ? h('p', { class: 'small' }, offRunTag(rule), ' It is not reached on the component\'s ordinary replay. In the Rattle records some calls run only on a cache hit, an alternate entry point or a negative fixture.') : null),
    section('inputs', 'Inputs', inputsTable(rule),
      h('p', { class: 'small muted' }, `It returns ${rule.result === 'bool' ? 'a Boolean (true or false)' : rule.result === 'u32' ? 'an unsigned 32-bit integer' : 'a value'}.`)),
    rule.kind === 'values' ? section('post', `Postconditions (${(rule.postconditions || []).length})`,
      h('p', { class: 'small muted' }, 'Each is a property of the result, named and then written out exactly as in the contract. Rattle proves every one for every input.',
        (rule.postconditions || []).includes('exact') ? ' The one named exact gives the result as an equation.' : ''),
      h('p', { class: 'small ct-notation' }, NOTATION),
      postconditionList(rule.postconditions, text?.text || '', rule.name),
      rule.shared_implementation ? h('p', { class: 'small' }, 'The arithmetic comes from the shared implementation ', h('code', {}, rule.shared_implementation), ', proved once and used by several contracts.') : null) : null,
    rule.expression ? section('predicate', 'The Python expression it compiles',
      h('p', { class: 'small muted' }, 'The body of the Python function: a Boolean expression over ', codeList(rule.parameters || []), '. It is compiled to Rattle, and the contract proves the compiled code gives exactly the rule written from this expression.'),
      codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' })) : null,
    section('outside', 'Left to Python',
      h('div', { class: 'limit ct-limit' }, rule.outside || 'The records name nothing further.')));

  const right = h('div', { class: 'ctp-side' },
    section('text', 'The contract, as Rattle checks it',
      text?.text ? [
        h('div', { class: 'excerpt ctp-excerpt' },
          h('p', { class: 'ctp-excerpt__head' },
            h('code', { class: 'excerpt__name' }, textSource || 'contract'),
            textEnd ? h('span', { class: 'excerpt__lines figures' }, `lines ${textStart}–${textEnd}`) : null),
          codeBlock(text.text, { start: textStart, name: rule.name, label: `Rattle text of ${rule.name}` }),
          h('p', { class: 'excerpt__src' },
            text.sha256 ? h('span', { class: 'ctp-hash', title: text.sha256 }, `SHA-256 ${String(text.sha256).slice(0, 16)}…`) : null,
            textHref ? [' · ', h('a', { href: textHref, rel: 'noopener', target: '_blank' }, 'View in source ↗')] : null)),
        h('p', { class: 'note' }, 'Copied from the Rattle source when this snapshot was made, and checked against its fingerprint.'),
      ] : h('p', { class: 'small muted' }, `No Rattle text was saved with this snapshot${rule.proof_source ? `; the contract is in ${rule.proof_source}` : ''}.`)),
    section('cases', `Worked examples (${rule.case_count ?? caseCount})`,
      h('p', { class: 'small muted ct-caption' }, casesCaption(rule)),
      rule.case_count > caseCount ? h('p', { class: 'note' }, `Showing ${caseCount} of ${rule.case_count}; the snapshot keeps the first ${caseCount}.`) : null,
      examplesTable(cases, inputOrder(rule), { label: 'Worked examples' })),
    rule.python_cases?.length ? section('python-cases', `The same examples in Python (${rule.python_case_count ?? rule.python_cases.length})`,
      h('p', { class: 'small muted ct-caption' }, pythonCasesCaption(rule)),
      examplesTable(rule.python_cases, rule.parameters || [], { resultLabel: 'Python returned', label: 'Python examples' })) : null);

  page.replaceChildren(
    h('div', { class: 'ctp-top' }, back,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        owner?.type === 'component' ? h('a', { href: '/catalogue', 'data-route': '' }, 'Components') : h('a', { href: '/contracts', 'data-route': '' }, 'Contracts'),
        h('span', { 'aria-hidden': 'true' }, '/'),
        ownerLink.cloneNode(true))),
    h('header', { class: 'ctp-head' },
      h('p', { class: `ctp-kind kind--${rule.kind}` }, contractGlyph(rule.kind), `${kindOne(rule.kind)} contract, proved in Rattle`),
      h('h1', { class: 'page-title ctp-title' }, h('code', {}, rule.name)),
      h('p', { class: 'page-lede ctp-claim' }, rule.claim || 'No claim is recorded for this contract.'),
      claimGlosses(rule.claim).map((g) => h('p', { class: 'small ct-gloss' }, g)),
      kindPlain(rule.kind) ? h('p', { class: 'small muted' }, `${kindOne(rule.kind)}: ${kindPlain(rule.kind)}.`) : null,
      figures([
        { label: 'Inputs', value: String(inputOrder(rule).length), note: inputTypes(rule) },
        rule.kind === 'values' ? { label: 'Postconditions', value: String((rule.postconditions || []).length), note: 'properties proved of the result' } : null,
        { label: 'Worked examples', value: String(rule.case_count ?? rule.examples ?? caseCount), note: 'stored with the contract' },
        { label: 'Proved for every input', value: 'Yes', note: 'of the Rattle version of this function. The Python that calls it is not proved.' },
      ])),
    h('div', { class: 'ctp-grid' }, left, right));
  return () => {};
}

function inputTypes(rule) {
  const types = new Set(Object.values(rule.inputs || {}));
  if (!types.size) return 'none';
  return [types.has('bool') ? 'Boolean' : null, types.has('u32') ? 'unsigned 32-bit' : null].filter(Boolean).join(' and ') || [...types].join(', ');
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
