// The lists the side card can hold: the ten kinds of recorded check, the
// computations proved in Dafny, the shared code, and what the map shows.

import { filmsBlock, h, ringSwatch } from '../../dom.js';
import { TRACK_GROUPS, TRACKS, count, proofShortName } from '../../evidence.js';
import { coreName, kindCounts } from '../readout.js';
import { fold, head, hoverOn } from './parts.js';

const title = (text) => h('h2', { class: 'mv__title', tabindex: '-1' }, text);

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
export const familyPlain = (id) => FAMILY_PLAIN[id] || '';

export function checksView(page) {
  const { model } = page;
  const total = model.totals.components;
  const one = (t) => {
    const having = t.ink === 'unknown' ? null : model.components.filter((c) => c.checks[t.id]);
    const el = fold([ringSwatch(t, having ? 'has' : 'unknown'), ' ', t.short], having ? `${having.length} of ${total}` : 'unknown', () => [
      h('p', { class: 'mc__small' }, t.means),
      h('dl', { class: 'mterms' }, [['It does not mean', t.not], ['For example', t.example]].filter(([, x]) => x).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))]);
    // The programs that have the check are lit while its line is open.
    el.addEventListener('toggle', () => {
      if (el.open) { for (const other of el.closest('.mv').querySelectorAll('details[open]')) if (other !== el) other.open = false; page.showCheck(t.id); } else page.showCheck(null, t.id);
    });
    return el;
  };
  return [title('Ten kinds of recorded check'),
    h('p', { class: 'mc__lead' }, 'Besides its contracts, a program can have these on record. Open one to read what it means and to light the programs that have it.'),
    TRACK_GROUPS.map((g) => [head(g.name), h('div', { class: 'mfolds' }, TRACKS.filter((t) => t.group === g.id).map(one))]),
    h('p', { class: 'mc__note' }, 'The counts overlap, so they do not add up. None of them means that a whole program is proved.'),
    h('div', { class: 'mc__links' }, h('a', { href: '/coverage', 'data-route': '' }, 'See all of them, program by program'))];
}

export function dafnyView(page) {
  const { model } = page;
  const row = (key, name, sub) => h('li', {}, h('button', { type: 'button', class: 'mrow mrow--plain', onclick: () => page.go(key), ...hoverOn(page, key) }, h('span', { class: 'mrow__text' }, h('span', { class: 'mrow__name' }, name), h('span', { class: 'mrow__sub' }, sub))));
  return [title(`${model.totals.kernels + model.totals.cores} computations proved in Dafny`),
    h('p', { class: 'mc__lead' }, 'Larger than a contract: each is a whole calculation, with its rules, written and proved in Dafny. The Python that runs is generated from it.'),
    head(`${model.kernels.length} inside components`), h('ul', { class: 'mrows' }, model.kernels.map((k) => row(`kernel:${k.id}`, proofShortName(k), k.componentId ? `Called in ${model.byId.get(k.componentId)?.title}` : 'Called by no component'))),
    head(`${model.cores.length} in the system that runs them`), h('ul', { class: 'mrows' }, model.cores.map((c) => row(`core:${c.id}`, coreName(c.id), count(c.verifiedTasks || 0, 'proof check'))))];
}

export function sharedView(page) {
  const { model } = page;
  const hosts = [...(model.rattle?.shared || [])].sort((a, b) => b.contracts - a.contracts);
  return [title(`${model.rattle?.totals.shared_contracts ?? ''} contracts in shared code`),
    h('p', { class: 'mc__lead' }, 'Code that belongs to no single program, such as the part that writes a saved result. These are the pieces of it that call a proved contract.'),
    h('ul', { class: 'mrows' }, hosts.map((x) => h('li', {}, h('button', { type: 'button', class: 'mrow mrow--plain', onclick: () => page.go(`host:${x.id}`), ...hoverOn(page, `host:${x.id}`) },
      h('span', { class: 'mrow__text' }, h('span', { class: 'mrow__name' }, x.label), h('span', { class: 'mrow__sub' }, kindCounts(x.byKind))), h('span', { class: 'mrow__n figures' }, count(x.contracts, 'contract'))))))];
}

/** What the drawing shows, how to move about it, and what else it can light. */
export function aboutView(page) {
  const { model } = page;
  const t = model.totals;
  const row = (name, value, run) => h('button', { type: 'button', class: 'mlink', onclick: run }, h('span', { class: 'mfold__name' }, name), h('span', { class: 'mfold__value figures' }, value));
  return [title('About this map'),
    h('dl', { class: 'mterms mterms--wide' }, [
      ['A tower', 'One of the 88 Python programs, which this site also calls components, drawn from its own source file, as tall as the file is long.'],
      ['A bright line in it', 'A line of the Python that calls a contract: a small function proved, in Rattle, to follow its written rule for every combination of its inputs. The rest of the program is ordinary, unproved Python.'],
      ['A cell under it', 'The same contract, as a picture of its rule: its inputs run across and down, and each point has the colour of the answer.'],
      ['A red ring', 'A larger computation, written and proved in Dafny. The program runs Python generated from it.'],
    ].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
    head('Moving about'),
    h('p', { class: 'mc__small' }, 'Press a family, a program or a cell to go in, and Escape to come back out a step. Scroll or pinch to zoom. The arrow keys move to the neighbour, + and − zoom, 0 shows everything, and / starts a search.'),
    head('Also on this map'),
    h('div', { class: 'mfolds' },
      row('Design rules', String(t.axioms + t.principles + t.failures), () => page.view('principles')),
      row('Kinds of recorded check', '10', () => page.view('checks')),
      row('Computations proved in Dafny', String(t.kernels + t.cores), () => page.view('dafny')),
      row('Shared code', count(model.rattle?.totals.shared_contracts || 0, 'contract'), () => page.view('shared')),
      h('a', { class: 'mlink', href: '/catalogue', 'data-route': '' }, h('span', { class: 'mfold__name' }, 'Components, with filters'), h('span', { class: 'mfold__value figures' }, String(t.components)))),
    head('Two short films'), filmsBlock('mfilms'),
    h('p', { class: 'mfoot__snapshot figures', title: model.revision }, page.snapshot)];
}
