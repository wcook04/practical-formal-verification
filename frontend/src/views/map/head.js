// The head of the page: at rest the heading, one sentence and the two doors;
// further in, the way back up, the name of the place and one line about it.
// It keeps one height at every level, so the drawing under it never moves.

import { contractGlyph, h, put } from '../../dom.js';
import { count } from '../../evidence.js';
import { term } from '../../glossary.js';
import { kindOne } from '../../rattle.js';
import { contractTitle, countsAt, familyName, label, nf, questionOf } from '../readout.js';
import { mapBack } from './state.js';

// The records describe the families in the project's own shorthand; these
// say the same in words a stranger can read.
const FAMILY_PLAIN = {
  entry_and_reveal: 'Programs behind the project’s first commands: the short guided path a newcomer runs, and what that path shows.',
  architecture_and_navigation: 'Programs that check how the project is put together: its patterns, its written rules, its standards and the routes between them.',
  agent_reliability_and_safety: 'Programs that check records of artificial intelligence agents at work: attempts to escape a sandbox, misuse of a tool, poisoned memory, a rigged benchmark.',
  research_and_science_replays: 'Programs that run small stored examples of scientific and forecasting work again and check the results.',
  import_projection_and_drift: 'Programs that check copied material against its source, so a copy cannot quietly differ from the original.',
  work_landing_and_continuity: 'Programs that check how work is recorded, saved and picked up again after a stop.',
  formal_math_and_proof: 'Programs that prepare, run and check proofs written in Lean, a proof assistant for mathematics.',
};

// A word and the full stop after it stay on one line.
const stopped = (word) => h('span', { style: 'white-space:nowrap' }, word, '.');
const link = (href, text, cls = null) => h('a', { class: cls, href, 'data-route': '' }, text);

// Every digit up to the trillions of millions, a power of two above.
const large = (n) => (n < 10n ** 21n ? `all ${n.toLocaleString('en-GB')}` : `all 2${[...String(n.toString(2).length - 1)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')}`);

/** "all 4,294,967,296 values of budget", "all 16 combinations of its 4 inputs": from the declared input types. */
export function domainOf(inputs) {
  const names = Object.keys(inputs || {});
  const size = names.reduce((n, k) => n * (inputs[k] === 'bool' ? 2n : 4294967296n), 1n);
  return names.length === 1 ? `${size === 2n ? 'both' : `all ${size.toLocaleString('en-GB')}`} values of ${names[0]}` : names.length ? `${large(size)} combinations of its ${names.length} inputs` : 'every input';
}

export function makeHead({ onWalk, onWarm, onGo, onWhole, onStep }) {
  const crumbs = h('nav', { class: 'mcrumbs', 'aria-label': 'Where you are on the map', hidden: true });
  const title = h('h1', { class: 'mhead__title', tabindex: '-1' }, '88 Python programs, drawn line by line');
  const line = h('p', { class: 'mhead__line' });
  const acts = h('div', { class: 'mhead__acts' });
  const doors = [
    h('button', { type: 'button', class: 'btn btn--ink', onclick: onWalk, onpointerenter: onWarm }, 'Take the walk'),
    h('a', { class: 'btn', href: '/break', 'data-route': '', title: 'Change one symbol of a proved function and run its worked examples' }, 'Break a function')];
  // Each arrow names what it goes to, and is dimmed at either end.
  const step = (by, word, arrow, to) => h('button', { type: 'button', class: 'mstep', 'aria-label': to ? `${word}: ${to}` : `Nothing ${word.toLowerCase()}`, title: to ? `${word}: ${to}` : '', 'aria-disabled': to ? null : 'true', onclick: () => to && onStep(by) }, arrow);
  const facts = h('p', { class: 'mhead__facts figures' });
  const words = h('div', { class: 'mhead__words' }, h('div', { class: 'mhead__over' }, crumbs, facts), h('div', { class: 'mhead__row' }, title));

  const beside = (page, by) => { const key = page.beside?.(by); return key ? label(page.model, page.lookup(key))?.name || '' : ''; };

  let run = 0;

  // How much is proved and how much is not, in one sentence, from the counts
  // that arrive with the programs.
  function whole(model) {
    const { lines, lit } = model?.programs || {};
    put(title, `${count(model?.components.length ?? 88, 'Python program')}, drawn line by line`);
    put(line, lines && lit ? [h('b', { class: 'figures' }, nf(lit)), ' of their ', h('b', { class: 'figures' }, nf(lines)), ' lines use a small function proved in ']
      : 'The lit lines of Python use a small function proved in ', term('rattle', 'Rattle'), ' to follow its written rule for every input.', lines && lit ? ' Those lines are lit.' : null);
    // The same doors stay where they are, so a door just pressed keeps the keyboard.
    if (doors[0].parentNode !== acts) put(acts, doors);
  }
  whole(null);

  return {
    words, line, acts, title,
    /** The walk was asked for and is still loading: its door says so and takes no second press. */
    waiting(on) { doors[0].classList.toggle('is-waiting', on); doors[0].setAttribute('aria-busy', String(on)); },
    /** Say where the map is. `page` is the page's handle; `place` as the engine gives it. */
    show(page, place) {
      const { model } = page;
      const mine = ++run;
      const level = place.level;
      crumbs.hidden = level === 'whole';
      put(facts);
      title.title = '';
      if (level === 'whole') { whole(model); return; }
      const comp = place.comp ? model.byId.get(place.comp) : null;
      const steps = place.trail.slice(0, -1);
      const name = (key) => {
        const o = page.lookup(key);
        return !o ? key : o.type === 'family' ? familyName(o.id) : o.type === 'component' ? o.comp.title : o.type === 'host' || o.type === 'core' ? label(model, o).name : o.type === 'contract' ? contractTitle(o.id, o.comp?.id) : key;
      };
      put(crumbs, h('ol', {}, h('li', {}, h('button', { type: 'button', class: 'linkish', onclick: onWhole }, `All ${model.components.length} programs`)),
        steps.map((s) => h('li', {}, h('button', { type: 'button', class: 'linkish', onclick: () => onGo(s.key) }, name(s.key))))));
      const steppers = [step(-1, 'Before', '←', beside(page, -1)), step(1, 'After', '→', beside(page, 1))];
      if (level === 'family') {
        const members = model.components.filter((c) => c.family === place.family);
        const contracts = members.reduce((n, c) => n + (c.rattle?.contracts || 0), 0);
        const shared = countsAt(model, place).kinds.shared;
        put(title, familyName(place.family));
        put(facts, link(`/catalogue?family=${encodeURIComponent(place.family)}`, count(members.length, 'program')), ', ', link(`/contracts?family=${encodeURIComponent(place.family)}`, count(contracts, 'proved contract')), shared ? ` and ${nf(shared)} in shared code` : null);
        put(line, FAMILY_PLAIN[place.family] || '');
        put(acts, steppers, link(`/catalogue?family=${encodeURIComponent(place.family)}`, 'Open the list', 'btn'));
        return;
      }
      if (level === 'contract') {
        const o = page.lookup(`contract:${place.contract}`);
        if (!o) return;
        // The question it answers is the heading, and its name and kind end the
        // way there; until the questions have come the name is the heading.
        const asks = questionOf(model, o.id), named = contractTitle(o.id, o.comp?.id);
        put(title, contractGlyph(o.contract.kind), ' ', asks || named);
        title.title = asks;
        if (asks) { crumbs.firstChild.append(h('li', { 'aria-current': 'page' }, `${named}, ${kindOne(o.contract.kind).toLowerCase()}`)); }
        else put(facts, kindOne(o.contract.kind));
        // What is proved and for how many inputs, then where the Python uses it.
        const at = model.programs?.line?.(o.id);
        const where = at ? `line ${nf(at.line)} of ${at.file}` : 'its Python program';
        const used = [' Used at ', o.comp ? link(`/components/${encodeURIComponent(o.comp.id)}?${new URLSearchParams({ from: mapBack(o.key) })}`, where) : where, '.'];
        if (at && o.comp) used[1].title = `${at.file}, line ${nf(at.line)}`;
        put(line, 'Proved in Rattle for every input. No ', stopped(term('precondition')), used);
        page.rule(o.id).then((r) => { if (mine === run) put(line, `Proved in Rattle for ${domainOf(r.inputs)}. No `, stopped(term('precondition')), used); }).catch(() => {});
        put(acts, steppers);
        return;
      }
      if (!comp) {
        // Code that no single program owns: shared code, or a computation of the system itself.
        const o = page.lookup(place.owner || place.trail.at(-1)?.key);
        if (!o) return;
        const l = label(model, o);
        put(title, l.name);
        const host = o.type === 'host';
        put(facts, host ? link(`/contracts?owner=${encodeURIComponent(o.id)}`, count(o.host.contracts, 'proved contract')) : null);
        put(line, host ? 'Shared code: it belongs to no single program.' : 'A larger computation, written and proved in Dafny, used by the system that runs the programs.');
        put(acts, steppers, host ? h('button', { type: 'button', class: 'btn', onclick: () => page.about(o.key) }, 'About this code') : null);
        return;
      }
      const r = comp.rattle;
      put(title, comp.title);
      title.classList.toggle('is-long', comp.title.length > 46);
      const used = model.programs?.of?.(comp.id)?.contracts || 0;
      put(facts, r ? link(`/contracts?owner=${encodeURIComponent(comp.id)}`, count(r.contracts, 'proved contract')) : 'No recorded contract',
        used > (r?.contracts || 0) ? ` and ${used - r.contracts} in shared code` : null,
        comp.kernelId ? [', ', h('button', { type: 'button', class: 'linkish', onclick: () => onGo(`kernel:${comp.kernelId}`) }, '1 computation proved in Dafny')] : null,
        model.programs?.of?.(comp.id) ? `, ${count(model.programs.of(comp.id).lines, 'line')} of Python` : null);
      put(line, comp.does);
      put(acts, steppers, link(`/components/${encodeURIComponent(comp.id)}?${new URLSearchParams({ from: page.here?.(comp.id) || mapBack(`comp:${comp.id}`) })}`, 'Open its page', 'btn btn--ink'));
    },
  };
}
