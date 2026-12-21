// The stops of the walk: what each one lights, how close the camera goes and
// what the card says. Every number is worked out here from the page's own
// data; a stop whose number the data does not carry is left out of the walk.
//
// A stop's `say` is a list: plain words, or [term, words] for a word that
// opens its definition (glossary.js). Things are named by the engine's keys,
// never by where they stand on the drawing.

import { contractHref } from './rattle.js';

/** The contract the walk opens. "How it works" explains the same one by hand. */
export const SHOWN = { contract: 'affinity_clock_distance', component: 'batch11_saturation_engines_capsule' };

const nf = (v) => v.toLocaleString('en-GB');
const known = (...values) => values.every((v) => Number.isFinite(v));
const some = (v) => known(v) && v > 0;

/** How many combinations of inputs a contract has: two for each Boolean, 4,294,967,296 for each whole number. */
export function combinations(inputs) {
  const types = Object.values(inputs || {});
  if (!types.length || !types.every((t) => t === 'bool' || t === 'u32')) return null;
  return 2n ** BigInt(types.reduce((bits, t) => bits + (t === 'bool' ? 1 : 32), 0));
}

/**
 * The stops, in order. `model` is data.js build(); `rule` is the shown
 * contract's own record (/api/v1/rattle/rules/<name>), or null. The stop about
 * its inputs needs that record: while it is still being read (`pending`) the
 * stop keeps its place, so the number of stops does not change on the way,
 * and tour.js waits for it before showing it.
 */
export function walkSteps(model, rule, { pending = false } = {}) {
  const totals = model?.rattle?.totals || {};
  const components = model?.components?.length;
  const families = new Set((model?.components || []).map((c) => c.family)).size;
  const home = model?.byId?.get(SHOWN.component);
  const own = home?.rattle?.contracts;
  const has = home?.rattle?.rules?.some((r) => r.name === SHOWN.contract);
  const inside = model?.totals?.linkedKernels, outside = model?.totals?.cores;
  const at = `contract:${SHOWN.contract}`;
  const pairs = combinations(rule?.inputs);
  const examples = rule?.cases?.length;
  const whole = totals.components_proved_end_to_end;

  return [
    some(components) && some(families) && {
      id: 'components',
      title: `${nf(components)} Python programs`,
      caption: `in ${nf(families)} families`,
      say: ['Each program, called a ', ['component', 'component'], ' here, does one job, and components with similar jobs stand together.'],
      light: ['components'], fly: 'all', ring: 'all',
    },
    some(totals.contracts) && {
      id: 'contracts',
      title: `${nf(totals.contracts)} proved functions`,
      caption: 'one mark for each',
      say: ['Each is a small function with a written rule, and ', ['rattle', 'Rattle'], ', a program prover, has proved that it follows the rule for every input.'],
      light: ['contracts', 'shared'], fly: 'all', ring: 'all',
    },
    some(inside) && some(outside) && {
      id: 'dafny',
      title: `${nf(inside + outside)} larger computations`,
      caption: 'proved in Dafny',
      say: [`${nf(inside)} are inside components and ${nf(outside)} do the system’s own work, such as checking reruns; `, ['dafny', 'Dafny'], ' is a second language with its own prover.'],
      light: ['dafny'], fly: 'dafny', ring: 'dafny', share: 0.82,
    },
    some(own) && {
      id: 'component',
      title: 'One component, close up',
      caption: `${nf(own)} proved functions`,
      say: ['This one runs small checks on routing, saved data and market figures, and its Python calls these functions while it works.'],
      light: [`component:${SHOWN.component}`], fly: `component:${SHOWN.component}`, ring: `component:${SHOWN.component}`, share: 0.8,
    },
    has && {
      id: 'contract',
      title: 'One contract, opened',
      caption: 'minutes between two times',
      say: ['A ', ['contract', 'contract'], ' is a function and its rule together; this one gives the shortest way round the clock between two times of day.'],
      light: [at], fly: at, ring: at, share: 0.6,
    },
    has && ((pairs !== null && some(examples)) || (pending && !rule)) && {
      id: 'inputs',
      title: 'Proved for every input',
      caption: 'all pairs at once',
      say: rule ? [`The worked examples list ${nf(examples)} pairs of inputs; the proof covers all `, { number: nf(pairs) }, '.'] : [],
      light: [at], fly: at, ring: at, share: 0.92,
    },
    some(totals.bodies_with_contract) && some(totals.function_bodies) && known(whole) && {
      id: 'limit',
      title: 'What isn’t proved',
      caption: 'the Python around the calls',
      say: [`${nf(totals.bodies_with_contract)} of the ${nf(totals.function_bodies)} Python functions call a proved one; the Python around those calls isn’t proved, and `,
        whole === 0 ? 'no component is proved ' : `${nf(whole)} of the ${nf(components)} components are proved `, ['endtoend', 'end to end'], '.'],
      light: ['functions'], fly: 'functions', ring: 'functions', share: 0.82,
      doors: [
        { href: '/guide', words: 'See how it works', main: true },
        has && { href: contractHref(SHOWN.contract, '/'), words: 'Try the clock contract' },
      ].filter(Boolean),
    },
  ].filter(Boolean);
}

/** A stop's sentence as one string, for the screen reader's line and the tests. */
export const spoken = (step) => step.say.map((part) => (typeof part === 'string' ? part : Array.isArray(part) ? part[1] : part.number)).join('');
