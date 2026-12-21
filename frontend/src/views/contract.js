// One Rattle contract, read as a page. The headline is the sentence saying
// what it checks; the kind and the contract's machine name sit small around
// it. A side column holds the one framed limit of the proof and the facts
// (kind, inputs, examples, Python function, owner, ordinary replay, what is
// left to Python). The main column reads: what it checks, the contract text
// as code, the inputs explained, then the worked examples in Rattle and in
// Python, side by side or row by row where they correspond. A pill at the
// top returns to the exact row the reader came from, or to the owner's row.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { contractGlyph, copyButton, h, put } from '../dom.js';
import { sourceHref } from '../evidence.js';
import {
  NOTATION, PROOF_REACH, RATTLE_MISSING, backWords, casesCaption, claimGlosses, hostId, kindOne, kindPlain, loadRattle, predicateSources, pythonCasesCaption, pythonToRattle, rowId, safeBack, sourceOf, typeWords,
} from '../rattle.js';
import { backPill, codeBlock, codeList, codeName, examplesTable, inputOrder, inputsTable, offRunTag, pairedExamplesTable, postconditionList } from './contractparts.js';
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
  document.title = `${rule.name} · Rattle contract · Practical formal verification`;

  const section = (sid, title, ...content) => h('section', { id: `s-${sid}`, class: 'pg-section', 'aria-labelledby': `h-${sid}` }, h('h2', { id: `h-${sid}` }, title), ...content);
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

  const sources = rule.kind === 'predicates' ? predicateSources(rule) : null;
  const links = sources ? pythonToRattle(rule, sources) : null;
  const paired = Boolean(links?.length && links.every((l) => l >= 0));
  const order = inputOrder(rule);
  const posts = rule.postconditions || [];

  // What it checks: the kind in words, then the predicate's Python body or
  // the computed value's properties, each as code.
  const checks = section('checks', 'What it checks',
    kindPlain(rule.kind) ? h('p', { class: 'ctp-plain' }, `${kindOne(rule.kind)}: ${kindPlain(rule.kind)}. `,
      `It returns ${rule.result === 'bool' ? 'a Boolean (true or false)' : rule.result === 'u32' ? 'an unsigned 32-bit integer' : 'a value'}.`) : null,
    rule.expression ? [
      h('h3', { class: 'pg-sub' }, 'The Python expression it compiles'),
      h('p', { class: 'small muted' }, 'The body of the Python function ', h('code', {}, rule.symbol || ''), ': a Boolean expression over ', codeList(rule.parameters || []), '. It is compiled to Rattle, and the contract proves the compiled code gives exactly the rule written from this expression.'),
      codeBlock(rule.expression, { name: rule.name, label: 'Python expression', lang: 'python' })] : null,
    rule.kind === 'values' ? [
      h('h3', { class: 'pg-sub' }, `Proved properties of the result (${posts.length})`),
      h('p', { class: 'small muted' }, 'Each is a postcondition, named and then written out exactly as in the contract. Rattle proves every one for every input.',
        posts.includes('exact') ? ' The one named exact gives the result as an equation.' : ''),
      postconditionList(posts, text?.text || '', rule.name),
      rule.shared_implementation ? h('p', { class: 'small' }, 'The arithmetic comes from the shared implementation ', h('code', {}, rule.shared_implementation), ', proved once and used by several contracts.') : null] : null,
    h('p', { class: 'small ct-notation' }, h('span', { class: 'ct-notation__label' }, 'Notation. '), NOTATION));

  const contractText = section('text', 'The contract, as Rattle checks it',
    text?.text ? [
      h('div', { class: 'excerpt ctp-excerpt' },
        h('p', { class: 'ctp-excerpt__head' },
          h('code', { class: 'excerpt__name' }, textSource || 'contract'),
          textEnd ? h('span', { class: 'excerpt__lines figures' }, `lines ${textStart} to ${textEnd}`) : null),
        codeBlock(text.text, { start: textStart, name: rule.name, label: `Rattle text of ${rule.name}` }),
        h('p', { class: 'excerpt__src' },
          text.sha256 ? h('span', { class: 'ctp-hash', title: text.sha256 }, `SHA-256 ${String(text.sha256).slice(0, 16)}…`) : null,
          textHref ? h('a', { href: textHref, rel: 'noopener', target: '_blank' }, 'View in source ↗') : null)),
      h('p', { class: 'note' }, 'Copied from the Rattle source when this snapshot was made, and checked against its fingerprint.'),
    ] : h('p', { class: 'small muted' }, `No Rattle text was saved with this snapshot${rule.proof_source ? `; the contract is in ${rule.proof_source}` : ''}.`));

  const inputs = section('inputs', `Inputs (${order.length})`,
    h('div', { class: 'ctp-inputs' }, inputsTable(rule, { sources: rule.kind === 'predicates' ? sources : undefined })));

  const shown = rule.case_count ?? caseCount;
  const trimmed = rule.case_count > caseCount ? h('p', { class: 'note' }, `Showing ${caseCount} of ${rule.case_count}; the snapshot keeps the first ${caseCount}.`) : null;
  const types = rule.inputs || {};
  let examples;
  if (paired) {
    examples = section('cases', `Worked examples (${shown}), in Python and in Rattle`,
      h('div', { class: 'ctp-captions' },
        h('div', {}, h('h3', { class: 'pg-sub' }, 'The Rattle examples'), h('p', { class: 'small muted ct-caption' }, casesCaption(rule))),
        h('div', { id: 's-python-cases' }, h('h3', { class: 'pg-sub' }, `The same examples in Python (${rule.python_case_count ?? rule.python_cases.length})`), h('p', { class: 'small muted ct-caption' }, pythonCasesCaption(rule)))),
      trimmed,
      h('p', { class: 'small ctp-pair-note' }, 'Each row is one Python example and the Rattle example it becomes once Python turns its values into numbered inputs.'),
      pairedExamplesTable(rule, links, sources));
  } else {
    const rattleTable = h('div', { class: 'ctp-ex' },
      rule.python_cases?.length ? h('h3', { class: 'pg-sub' }, 'In Rattle') : null,
      h('p', { class: 'small muted ct-caption' }, casesCaption(rule)), trimmed,
      exampleBlocks(cases, order, { label: 'Worked examples', sources, types, resultLabel: 'Contract requires', resultType: rule.result }, !rule.python_cases?.length));
    const pyTable = rule.python_cases?.length ? h('div', { class: 'ctp-ex', id: 's-python-cases' },
      h('h3', { class: 'pg-sub' }, `The same examples in Python (${rule.python_case_count ?? rule.python_cases.length})`),
      h('p', { class: 'small muted ct-caption' }, pythonCasesCaption(rule)),
      examplesTable(rule.python_cases, rule.parameters || [], { resultLabel: 'Python returned', label: 'Python examples', python: true })) : null;
    examples = section('cases', `Worked examples (${shown})`, h('div', { class: `ctp-exgrid${pyTable ? ' ctp-exgrid--two' : ''}` }, rattleTable, pyTable));
  }

  // The side column: the one limit, then the facts.
  const fact = (label, ...value) => h('div', { class: 'facts__item ctp-fact' }, h('dt', {}, label), h('dd', {}, ...value));
  const typeNames = [...new Set(order.map((n) => types[n]))];
  const typeList = order.length > 4
    ? (typeNames.length === 1 ? `all ${typeNames[0] === 'bool' ? 'Boolean' : `${typeWords(typeNames[0])}s`}` : typeNames.map((t) => `${order.filter((n) => types[n] === t).length} ${typeWords(t)}`).join(', '))
    : order.map((n) => h('span', { class: 'ctp-inline' }, h('code', {}, n), ' ', h('span', { class: 'muted' }, typeWords(types[n]))));
  const side = h('aside', { class: 'pg-side ctp-side', 'aria-label': 'About this contract' },
    h('div', { id: 's-reach', class: 'limit ctp-reach', role: 'note', 'aria-labelledby': 'h-reach' },
      h('span', { id: 'h-reach', class: 'limit__label' }, 'How far the proof reaches'),
      h('ul', {}, PROOF_REACH.map((line) => h('li', {}, line)))),
    h('section', { id: 's-guards', 'aria-labelledby': 'h-guards', class: 'ctp-facts-wrap' },
      h('h2', { id: 'h-guards', class: 'sr-only' }, 'Facts about this contract'),
      h('dl', { class: 'facts ctp-facts' },
        fact('Kind', h('span', { class: `ctp-kindval kind--${rule.kind}` }, contractGlyph(rule.kind), kindOne(rule.kind))),
        fact(`Inputs (${order.length})`, order.length ? typeList : 'none'),
        fact('Result', rule.result === 'bool' ? 'Boolean ' : rule.result === 'u32' ? 'unsigned 32-bit integer ' : '', h('code', {}, rule.result || 'not recorded')),
        rule.kind === 'values' ? fact('Proved properties', h('span', { class: 'figures' }, String(posts.length))) : null,
        fact('Examples stored', h('span', { class: 'figures' }, String(rule.case_count ?? rule.examples ?? caseCount)),
          rule.python_cases?.length ? h('span', { class: 'muted' }, ` in Rattle, ${rule.python_case_count ?? rule.python_cases.length} in Python`) : null),
        fact('Python function', codeName(rule.symbol || 'not recorded', 'ctp-symbol'),
          where ? h('span', { class: 'ctp-where' }, href ? h('a', { href, rel: 'noopener', target: '_blank' }, codeName(rule.source), h('span', { class: 'ctp-nowrap' }, `, line ${rule.line} ↗`)) : [codeName(rule.source), rule.line ? `, line ${rule.line}` : '']) : null),
        fact(owner?.type === 'component' ? 'Component' : 'Shared code', ownerLink,
          owner?.type === 'component' ? null : h('span', { class: 'ctp-where muted' }, 'Code every component uses.')),
        fact('On the ordinary replay', rule.in_ordinary_replay === true ? 'Yes, it is reached'
          : rule.in_ordinary_replay === false ? [offRunTag(rule), h('span', { class: 'ctp-where' }, 'In the Rattle records some calls run only on a cache hit, an alternate entry point or a negative fixture.')] : 'Not recorded'),
        fact('Left to Python', h('span', { class: 'ctp-outside' }, rule.outside || 'The records name nothing further.')))));

  // A short examples table with few columns sits beside the inputs on a wide window.
  const small = !paired && !rule.python_cases?.length && order.length <= 4 && cases.length <= 18;
  const top = h('div', { class: 'ctp-top' }, back,
      h('nav', { class: 'trail', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/', 'data-route': '' }, 'Map'), h('span', { 'aria-hidden': 'true' }, '/'),
        owner?.type === 'component' ? h('a', { href: '/catalogue', 'data-route': '' }, 'Components') : h('a', { href: '/contracts', 'data-route': '' }, 'Contracts'),
        h('span', { 'aria-hidden': 'true' }, '/'),
        ownerLink.cloneNode(true)));
  const header = h('header', { class: 'pg-head ctp-head' },
      h('p', { class: `pg-kicker ctp-kind kind--${rule.kind}` }, contractGlyph(rule.kind), `${kindOne(rule.kind)} contract, proved in Rattle`),
      h('h1', { class: `page-title ctp-claim${(rule.claim || '').length > 200 ? ' ctp-claim--long' : ''}` }, rule.claim || rule.name),
      claimGlosses(rule.claim).map((g) => h('p', { class: 'small ct-gloss' }, g)),
      h('p', { class: 'pg-id ctp-name' }, h('span', { class: 'ctp-name__label' }, 'Contract name'), codeName(rule.name, 'ctp-name__code'), copyButton(rule.name, 'Copy name')));
  // Small inputs and a single examples table share a row on a wide window.

  put(page, top,
    h('div', { class: 'pg-grid ctp-grid' },
      header,
      side,
      h('div', { class: 'pg-main ctp-main' },
        h('div', { class: `ctp-pair${String(text?.text || '').split('\n').length > 16 ? ' ctp-pair--tall' : ''}${small ? ' ctp-pair--four' : ''}` }, checks, contractText, inputs, small ? examples : null),
        small ? null : examples)));
  return () => {};
}

/**
 * A long examples table with few columns flows into several side-by-side
 * tables on a wide window, numbered on from one to the next.
 */
function exampleBlocks(cases, order, options, alone) {
  const per = 14;
  if (!alone || cases.length <= per + 4 || order.length > 4) return examplesTable(cases, order, options);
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
