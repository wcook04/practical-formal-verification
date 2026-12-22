// The stops of the walk: what each one lights, how close the camera goes and
// what the card says. Every number is worked out here from the page's own
// data; a stop whose number the data does not carry is left out of the walk.
//
// A stop's `say` is a list: plain words, or [term, words] for a word that
// opens its definition (glossary.js). Things are named by the engine's keys,
// never by where they stand on the drawing.

import { LATE, START_NUMBER, makeForecast } from './forecast.js';
import { contractHref } from './rattle.js';

/** The contract the walk opens, the one of step 3 of "How it works". */
export const SHOWN = { contract: 'forecast_split_finding_code', component: 'finance_forecast_evaluation_spine' };

const nf = (v) => v.toLocaleString('en-GB');
const known = (...values) => values.every((v) => Number.isFinite(v));
const some = (v) => known(v) && v > 0;

/** "Runs thirteen checks." as a sentence about a named program: "The program “Name” runs thirteen checks." */
const runs = (title, does) => `${title ? `The program “${title}”` : 'It'} ${does[0].toLowerCase()}${does.slice(1)}`;

/** The dates "How it works" shows, as the program passes them: a cutoff nine days after the event has ended. */
const DATES = { cutoff: START_NUMBER + LATE.cutoff, start: START_NUMBER, end: START_NUMBER + LATE.end };

/**
 * The change of one word the walk tells of, the same as on "How it works".
 * Every worked example still passes, and DATES gets an answer the rule does
 * not allow. Worked out from the served text; null when that is no longer so.
 */
export function missedMistake(rule) {
  if (!rule?.contract_text?.text || !rule.cases?.length) return null;
  try {
    const model = makeForecast({ ...rule, input_order: rule.input_order || rule.arguments }), { written, changed } = model.results(LATE);
    if (written === changed) return null;
    const { change, contract: { text } } = model;
    const start = text.lastIndexOf('\n', change.at) + 1, end = text.indexOf('\n', change.at);
    return {
      examples: model.examples.length, marked: model.dots.length, proved: written, changed,
      code: { before: text.slice(start, change.at).trimStart(), from: change.from, to: change.to, after: text.slice(change.at + change.from.length, end).replace(/ \{ return.*$/, '') },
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
      say: ['Each coloured mark is a line of Python that calls one. ', ['rattle', 'Rattle'], ', a program prover, has proved that each function follows its written rule for every input', some(totals.shared_contracts) ? `; ${nf(totals.shared_contracts)} are in the shared code, the band across the map.` : '.'],
      light: ['contracts', 'shared'], fly: 'all', ring: 'all',
      small: { picture: 'towers', look: 'used' },
    },
    some(own) && {
      id: 'component',
      title: 'One program',
      caption: `${nf(own)} proved functions`,
      // What the program does is its own recorded sentence.
      say: [home.does ? `${runs(home.title, home.does)} A` : `This is the whole Python code of ${home.title ? `“${home.title}”` : 'one program'}, small: a`, ' line joins each proved function to the place that uses it.'],
      light: [program], fly: program, ring: program, share: 0.9, level: 'program',
    },
    has && {
      id: 'contract',
      title: 'One of the functions',
      caption: 'are a forecast’s dates right?',
      say: ['It takes the cutoff (the last day whose news a forecaster could use) and the event’s first and last day. It returns 0 if those dates are fine, or 1, 2 or 3 for the errors named in the picture.'],
      picture: 'dates', look: 'written',
      light: [at], fly: at, ring: 'all', share: 0.9, level: 'contract', inputs: DATES,
    },
    has && (wrong || (pending && !rule)) && {
      id: 'mistake',
      title: 'One word typed wrongly',
      caption: 'and every example still passes',
      say: wrong ? ['Suppose someone types cutoff instead of start. All ', nf(wrong.examples), ' ', ['example', 'worked examples'], `${some(wrong.marked) && wrong.marked < wrong.examples ? `, ${nf(wrong.marked)} of them marked here,` : ''} still give the right answer, but for the dates in red the function is wrong, and Rattle would reject it.`] : [],
      code: wrong?.code, inputs: DATES, picture: 'dates', look: 'changed',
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
      say: [`The proofs are about the functions written in Rattle and Dafny. Of the ${nf(functions)} functions in the Python programs, ${nf(uses)} call one of those in Rattle, and `,
        whole === 0 ? 'no program is proved ' : `${nf(whole)} of the ${nf(components)} programs are proved `, ['endtoend', 'end to end'], '.'],
      light: ['components'], layer: 'limit', fly: 'all', ring: 'all', small: { picture: 'towers', look: 'limit' },
      doors: [
        { href: '/guide', words: 'How it works', main: true },
        has && { href: contractHref(SHOWN.contract, '/'), words: 'The forecast function' },
      ].filter(Boolean),
    },
  ].filter(Boolean);
}

/** A stop's sentence as one string, for the screen reader's line and the tests. */
export const spoken = (step) => step.say.map((part) => (typeof part === 'string' ? part : Array.isArray(part) ? part[1] : part.number)).join('');
