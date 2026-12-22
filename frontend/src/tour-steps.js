// The stops of the walk: what each one lights, how close the camera goes and
// what the card says. Every number is worked out here from the page's own
// data; a stop whose number the data does not carry is left out of the walk.
//
// A stop's `say` is a list: plain words, or [term, words] for a word that
// opens its definition (glossary.js). Things are named by the engine's keys,
// never by where they stand on the drawing.

import { parseContract, runContract } from './rattle-eval.js';
import { breaksAt, judge, mutants } from './rattle-mutants.js';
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

/** "Runs thirteen checks." as a sentence about a program: "It runs thirteen checks." */
const runs = (does) => `It ${does[0].toLowerCase()}${does.slice(1)}`;

/** The pair of times "How it works" opens with: twenty past midnight and twenty to midnight. */
const PAIR = { a: 20, b: 1420 };
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * The change of one symbol the walk tells of, the same as on "How it works":
 * a minus on the line that goes round midnight, turned into a plus.
 * Every worked example still passes, and PAIR gets an answer the rule does
 * not allow. Worked out from the served text; null when that is no longer so.
 */
export function missedMistake(rule) {
  const text = rule?.contract_text?.text;
  if (!text || !rule.cases?.length) return null;
  try {
    const contract = parseContract(text);
    const names = rule.input_order || rule.arguments;
    const examples = rule.cases.map((c) => Object.fromEntries(names.map((n, i) => [n, c.arguments[i]])));
    const line = contract.lines.findIndex((l) => l.includes('return 1440 - (b - a)'));
    const found = mutants(contract).filter((m) => m.line === line && m.from === '-' && m.to === '+')
      .map((change) => ({ change, verdict: judge(contract, change, examples) })).find(({ verdict }) => verdict.missed);
    const broken = found && breaksAt(contract, found.verdict.changed, PAIR);
    if (!broken || broken.problem) return null;
    const { change } = found;
    const start = text.lastIndexOf('\n', change.at) + 1, end = text.indexOf('\n', change.at);
    return {
      examples: examples.length, inputs: PAIR, proved: runContract(contract, PAIR).result, changed: broken.result,
      code: { before: text.slice(start, change.at).trimStart(), from: change.from, to: change.to, after: text.slice(change.at + change.from.length, end) },
    };
  } catch { return null; }
}

/**
 * The stops, in order. `model` is data.js build(); `rule` is the shown
 * contract's own record (/api/v1/rattle/rules/<name>), or null. The stop about
 * a mistake needs that record: while it is still being read (`pending`) the
 * stop keeps its place, so the number of stops does not change on the way,
 * and tour.js waits for it before showing it.
 *
 * `ring` is what the light goes round: a key, or 'all' for the whole free part
 * of the map. `small` holds what is different on a phone's map. `layer` is
 * something the map draws for this stop only (`limit`: every line that uses no
 * contract as a plain outline; `rings`: each larger computation once), and
 * `picture` one the walk draws over the map itself (tour.js picture()).
 */
export function walkSteps(model, rule, { pending = false } = {}) {
  const totals = model?.rattle?.totals || {};
  const components = model?.components?.length;
  const families = new Set((model?.components || []).map((c) => c.family)).size;
  const home = model?.byId?.get(SHOWN.component);
  const own = home?.rattle?.contracts;
  const has = home?.rattle?.rules?.some((r) => r.name === SHOWN.contract);
  const inside = model?.totals?.linkedKernels, outside = model?.totals?.cores;
  const program = `component:${SHOWN.component}`, at = `contract:${SHOWN.contract}`;
  const pairs = combinations(rule?.inputs);
  const wrong = missedMistake(rule);
  const computation = model?.kernels?.find((k) => k.componentId);
  const whole = totals.components_proved_end_to_end;
  const uses = totals.functions_calling_a_contract ?? totals.bodies_with_contract, functions = totals.functions_inventoried ?? totals.function_bodies;

  return [
    some(components) && some(families) && {
      id: 'components',
      title: `${nf(components)} Python programs`,
      caption: `in ${nf(families)} families`,
      say: ['Each program, called a ', ['component', 'component'], ' on the other pages, is as tall as its code is long, and is drawn next to the others in its family.'],
      light: ['components'], fly: 'all', ring: 'all',
      // A phone's map shows a family or two at a time, so all the programs stand there in one row.
      small: { picture: 'towers', look: 'programs' },
    },
    some(totals.contracts) && {
      id: 'contracts',
      title: `${nf(totals.contracts)} proved functions`,
      caption: 'lit where Python calls them',
      say: ['Each coloured mark in a program is a line of Python that calls a small function, and ', ['rattle', 'Rattle'], ', a program prover, has proved that the function follows its written rule for every input.'],
      light: ['contracts', 'shared'], fly: 'all', ring: 'all',
      small: { picture: 'towers', look: 'used' },
    },
    some(own) && {
      id: 'component',
      title: 'One program',
      caption: `${nf(own)} proved functions`,
      // What the program does is its own recorded sentence.
      say: [home.does ? `${runs(home.does)} A` : 'This is its whole Python code, small: a', ' line joins each proved function to the place that uses it.'],
      light: [program], fly: program, ring: program, share: 0.9, level: 'program',
    },
    has && {
      id: 'contract',
      title: 'One rule, drawn',
      caption: 'minutes between two times',
      say: ['Each spot is a pair of inputs, lighter where the answer is larger; the dots are ', ['example', 'worked examples'],
        ...(pairs === null ? ['.'] : [', and the proof covers all ', { number: nf(pairs) }, ' pairs.'])],
      light: [at], fly: at, ring: 'all', share: 0.9, level: 'contract', inputs: PAIR,
    },
    has && (wrong || (pending && !rule)) && {
      id: 'mistake',
      title: 'A mistake that passes',
      caption: 'a minus changed to plus',
      say: wrong ? [`The changed function still passes all ${nf(wrong.examples)} worked examples, but for ${clock(wrong.inputs.a)} and ${clock(wrong.inputs.b)} it returns ${nf(wrong.changed)} minutes instead of ${nf(wrong.proved)}, so Rattle would reject it.`] : [],
      code: wrong?.code, inputs: PAIR, picture: 'mistake',
      light: [at], fly: at, ring: 'all', share: 0.9, level: 'contract',
    },
    some(inside) && some(outside) && some(totals.shared_contracts) && {
      id: 'dafny',
      title: `${nf(inside + outside)} larger computations`,
      caption: 'proved in Dafny',
      say: [['dafny', 'Dafny'], ` is a second language with its own prover. ${nf(inside)} computations are in programs and ${nf(outside)} in the shared code${computation?.question ? '; one is labelled with the question it answers' : ''}.`],
      light: ['dafny'], layer: 'rings', fly: 'all', ring: 'all',
      // A phone shows a family or two at a time, so it opens one program at its own Dafny proof.
      small: computation ? {
        ...(computation.question ? { say: [['dafny', 'Dafny'], ` is a second language with its own prover. The one ringed here answers: `, { number: computation.question }] } : {}),
        light: [`component:${computation.componentId}`, 'shared', `kernel:${computation.id}`], fly: `kernel:${computation.id}` } : null,
    },
    some(uses) && some(functions) && known(whole) && {
      id: 'limit',
      title: 'What isn’t proved',
      caption: 'the rest of the Python',
      say: [`Only the small functions and the Dafny computations are proved: ${nf(uses)} of the ${nf(functions)} Python functions call a small one, and `,
        whole === 0 ? 'no program is proved ' : `${nf(whole)} of the ${nf(components)} programs are proved `, ['endtoend', 'end to end'], '.'],
      light: ['components'], layer: 'limit', fly: 'all', ring: 'all', small: { picture: 'towers', look: 'limit' },
      doors: [
        { href: '/guide', words: 'See how it works', main: true },
        has && { href: contractHref(SHOWN.contract, '/'), words: 'Try the clock contract' },
      ].filter(Boolean),
    },
  ].filter(Boolean);
}

/** A stop's sentence as one string, for the screen reader's line and the tests. */
export const spoken = (step) => step.say.map((part) => (typeof part === 'string' ? part : Array.isArray(part) ? part[1] : part.number)).join('');
