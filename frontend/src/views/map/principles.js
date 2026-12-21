// The written rules behind the components: axioms, principles and failure
// modes. They are drawn only while this list or one of its cards is open.

import { getEnvelope, apiPath, withQuery } from '../../api.js';
import { copyButton, h, ruleGlyph } from '../../dom.js';
import { CITATION_WORDS, EXPOSURE_WORDS, count, obligationWords, ruleKindPlain, ruleKindWords, sourceHref, supportWords } from '../../evidence.js';
import { renderWriteup } from '../../markdown.js';
import { familyName } from '../readout.js';
import { card, componentRows, fold, goButton, head, hoverOn } from './parts.js';
import { mapBack } from './state.js';

const short = (text, n = 120) => (text.length > n ? `${text.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : text);
const plainOf = (r) => r.reader?.plain || r.plain || ruleKindWords(r.kind);

/** Rules as rows that choose them. */
export function ruleRows(page, ids) {
  const total = page.model.totals.components;
  return h('ul', { class: 'mrows' }, ids.map((id) => page.model.ruleById.get(id)).filter(Boolean).map((r) => h('li', {}, h('button', { type: 'button', class: `mrow mrow--rule rule--${r.kind}`, onclick: () => page.go(`rule:${r.id}`), ...hoverOn(page, `rule:${r.id}`) },
    ruleGlyph(r.kind), h('span', { class: 'mrow__text' }, h('span', { class: 'mrow__name' }, r.title), h('span', { class: 'mrow__sub' }, short(plainOf(r))),
      h('span', { class: 'mrow__meta figures' }, `${r.id}. `, r.kind === 'anti_principle' ? `${r.exposed.size} of ${total} programs exposed` : `Cited by ${r.citedBy.length} of ${total} programs`))))));
}

export function principlesView(page) {
  const { model } = page;
  const t = model.totals;
  if (!model.rules.length) return [h('h2', { class: 'mv__title', tabindex: '-1' }, 'Design rules'), h('p', { class: 'mc__small' }, 'This snapshot has none. Rebuild the component index to include them.')];
  const part = (kind, title, note) => [head(title), h('p', { class: 'mc__note' }, note), ruleRows(page, model.rules.filter((r) => r.kind === kind).map((r) => r.id))];
  return [
    h('h2', { class: 'mv__title', tabindex: '-1' }, 'Design rules'),
    h('p', { class: 'mc__lead' }, 'The written rules the programs are designed by. They are people’s intentions, written in words, and no prover checks them. Choose one to light the programs whose records cite it.'),
    part('axiom', count(t.axioms, 'axiom'), 'The basic assumptions.'),
    part('principle', count(t.principles, 'principle'), 'Working rules that follow from the axioms.'),
    part('anti_principle', count(t.failures, 'failure mode'), 'Known ways of breaking the axioms.'),
  ];
}

// A rule as written. A failure mode's source is a row of a table, so it is
// set as its column names beside its cells, not as raw pipes.
function statementBlock(page, text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 3 && lines.every((l) => l.startsWith('|')) && /^\|[\s:|-]+\|$/.test(lines[1])) {
    const cells = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const names = cells(lines[0]);
    return h('dl', { class: 'rule-table' }, lines.slice(2).map(cells).flatMap((row) => names.map((name, i) => [h('dt', {}, name), h('dd', {}, row[i] || '')])));
  }
  return renderWriteup(text, { skipTitle: true, ...page.model.links });
}

export function ruleCard(page, o) {
  const { model } = page;
  const r = o.rule, rd = r.reader, total = model.totals.components;
  const threat = r.kind === 'anti_principle';
  const path = (r.sourceRef || '').split('::')[0];
  const href = sourceHref(model.source, path);
  const members = (threat ? [...r.exposed.keys()] : r.citedBy).map((id) => model.byId.get(id)).filter(Boolean);
  const enforced = (rd?.enforcedIn || []).map((id) => model.byId.get(id)).filter(Boolean);
  const chips = (words, ids) => (ids.length ? h('p', { class: 'mc__small' }, words, ' ', ids.map((id, i) => [i ? ', ' : '', goButton(page, `rule:${id}`, `${id} ${model.ruleById.get(id)?.title || ''}`.trim())]), '.') : null);
  const basis = h('p', { class: 'mc__note' }, CITATION_WORDS);
  const words = (title, text) => (text ? [head(title), h('p', { class: 'mc__small' }, text)] : null);
  const el = card([ruleGlyph(r.kind), h('span', {}, `${ruleKindWords(r.kind)} ${r.id}, ${ruleKindPlain(r.kind)}`)], r.title,
    h('p', { class: 'mc__lead' }, plainOf(r)),
    r.kind === 'principle' ? chips('It follows from', r.restsOn) : threat ? chips('It would break', r.threatens) : [chips('Principles that follow from it:', r.principles), chips('Failure modes that would break it:', r.failures)],
    head(threat ? `${count(members.length, 'program')} exposed to it, of ${total}` : `${count(members.length, 'program')} of ${total} cite it`), threat ? h('p', { class: 'mc__note' }, EXPOSURE_WORDS) : basis,
    members.length ? h('div', { class: 'mfolds' }, [...new Set(members.map((c) => c.family))].map((f) => {
      const list = members.filter((c) => c.family === f), all = model.components.filter((c) => c.family === f).length;
      return fold(familyName(f), `${list.length} of ${all}`, () => componentRows(page, list, { sub: threat ? (c) => `Through ${r.exposed.get(c.id).join(', ')}` : null }));
    })) : null,
    rd?.analogy ? words('Think of it like this', rd.analogy) : null,
    words('Why it matters', rd?.whyItMatters),
    rd?.example ? [words('An example from these programs', rd.example), rd.exampleIds.length ? componentRows(page, rd.exampleIds.map((id) => model.byId.get(id)).filter(Boolean)) : null] : null,
    words('What breaking it looks like', rd?.counterexample),
    words('Easy to misread', rd?.misread),
    head('What else is recorded'),
    h('div', { class: 'mfolds' },
      enforced.length ? fold(threat ? 'Programs that guard against it' : 'Programs its write-up names as enforcing it', String(enforced.length), () => componentRows(page, enforced)) : null,
      r.support ? fold('What the support checker found', supportWords(r.support.verdict)[2], () => h('p', { class: 'mc__small' }, `${supportWords(r.support.verdict)[0]} Worked out when this snapshot was built.`)) : null,
      r.obligations.length ? fold('Its checkable parts', String(r.obligations.length), () => h('ol', { class: 'mlist' }, r.obligations.map((ob) => h('li', {}, h('strong', {}, ob.predicate || ob.id), `. ${obligationWords(ob.computed)[0]}${ob.required ? '' : ' (optional)'}`))), { note: 'What the support checker found for each part. None of these states is a pass.' }) : null,
      r.witnesses.length ? fold('Programs named as computing part of it', String(r.witnesses.length), () => componentRows(page, r.witnesses.map((id) => model.byId.get(id)).filter(Boolean), { sub: (c) => (r.citedBy.includes(c.id) ? 'Its record also cites it' : 'Its record does not cite it') }), { note: 'Named by hand in the project’s routing file, and not checked here.' }) : null,
      fold('As written in its source file', '', () => [h('div', { class: 'rule-statement' }, r.statement ? statementBlock(page, r.statement) : h('p', {}, r.plain || 'Not recorded.')), r.formalClause ? h('p', { class: 'mc__statement' }, r.formalClause) : null])),
    h('div', { class: 'mc__links' },
      href ? h('a', { href, rel: 'noopener', target: '_blank' }, `Open ${path} ↗`) : null,
      h('a', { href: withQuery('/graph', { type: 'doctrine_ref', id: r.id, from: mapBack(o.key) }), 'data-route': '' }, 'Linked records'), copyButton(window.location.href, 'Copy a link to this')));
  getEnvelope(apiPath('doctrine', r.id), { signal: page.signal }).then((env) => {
    if (env.revision === model.revision && (env.data?.citations || []).some((c) => c.basis === 'authored_atlas_row')) basis.textContent = 'Each citation is read from that program’s own record.';
  }).catch(() => { /* an older server has no record for one rule; the overview’s words stand */ });
  return { el, foot: null };
}
