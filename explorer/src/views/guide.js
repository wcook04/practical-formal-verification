// How it works: one real contract, from the problem it solves to the Python
// that runs it. The first four steps share one figure (guide-stage.js): on a
// wide window it stays beside the words and changes with them; on a narrow
// one each step carries its own copy. The later steps have a figure each.
//
// Every number and line of code comes from the API, from src/facts.js, or
// from guide-source.js, which a test compares with the repository.

import { apiPath, getEnvelope } from '../api.js';
import { copyButton, filmFigure, h, put, svg } from '../dom.js';
import { sourceHref } from '../evidence.js';
import { term, termList, withTerms } from '../glossary.js';
import { codePane, codeWords } from '../guide-code.js';
import { hhmm, minutesOf, DAY } from '../guide-geometry.js';
import { handMark } from '../guide-clock.js';
import { EXAMPLE_NAMES, changeFigure, componentFigure, constantFigure, countRules, kindFigure, linesFigure } from '../guide-figures.js';
import { makePath } from '../guide-path.js';
import { INSIDE, START, makeLesson, makeStage } from '../guide-stage.js';
import { reduced } from '../motion.js';
import { parseContract, runContract } from '../rattle-eval.js';
import { contractHref, loadRattle, sourceOf } from '../rattle.js';

const NAME = 'affinity_clock_distance';
const RATTLE = 'https://github.com/anthropics/rattle';
// The revision the repository's own guides name.
const THREATS = `${RATTLE}/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md`;
const n = (x) => x.toLocaleString('en-GB');

const STEPS = [
  { id: 'problem', short: 'The problem', title: 'How far apart are two times?' },
  { id: 'tests', short: 'Examples', title: 'The worked examples try a few pairs' },
  { id: 'mistake', short: 'One change', title: 'With one symbol changed, all nine examples still pass' },
  { id: 'rule', short: 'The proof', title: 'Three rules, proved for every pair' },
  { id: 'program', short: 'What runs', title: 'From the proof to the program that runs' },
  { id: 'many', short: 'All 877', title: 'The same for 877 functions' },
  { id: 'limits', short: 'What isn’t proved', title: 'What isn’t proved' },
  { id: 'run', short: 'Run it yourself', title: 'Run it yourself' },
];
const STAGE_OF = { problem: 'clock', tests: 'tests', mistake: 'mistake', rule: 'rule' };

const p = (...content) => h('p', {}, ...content);
/** A link that leaves the site. */
const out = (href, ...words) => h('a', { href, target: '_blank', rel: 'noopener' }, ...words, h('span', { 'aria-hidden': 'true' }, '\u00a0↗'));

/** The strip under the header: the eight steps by name, the current one marked. */
function progress() {
  const links = STEPS.map((s, i) => h('a', { href: `/guide#${s.id}`, 'data-route': '', 'data-step': s.id }, h('span', { class: 'gd-strip__n' }, String(i + 1)), h('span', { class: 'gd-strip__name' }, s.short)));
  const now = h('p', { class: 'gd-strip__now', 'aria-hidden': 'true' });
  const nav = h('nav', { class: 'gd-strip', 'aria-label': 'Steps on this page' }, now, h('ol', {}, links.map((a) => h('li', {}, a))));
  return {
    el: nav,
    mark(id) {
      const at = STEPS.findIndex((s) => s.id === id);
      links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); a.classList.toggle('is-past', i < at); });
      put(now, `${at + 1} of ${STEPS.length} `, h('b', {}, STEPS[at].short));
    },
  };
}

function section(id, ...content) {
  const at = STEPS.findIndex((s) => s.id === id);
  return h('section', { class: `gd-step gd-step--${id}`, id, 'aria-labelledby': `h-${id}` },
    h('h2', { id: `h-${id}`, class: 'gd-h' }, h('span', { class: 'gd-h__n', 'aria-hidden': 'true' }, String(at + 1)), STEPS[at].title), ...content);
}

// Step 2: the nine examples, each a pair to put on the clock.
function exampleTable(lesson) {
  const rows = lesson.examples.map((e) => {
    const inDay = e.a < DAY && e.b < DAY;
    const cells = [h('td', { class: 'gd-ex__n' }, String(e.n)), h('td', {}, inDay ? hhmm(e.a) : n(e.a)), h('td', {}, inDay ? hhmm(e.b) : n(e.b)), h('td', { class: 'num' }, h('b', {}, n(e.result)), h('span', { class: 'gd-ex__unit' }, ' min'))];
    if (!inDay) return h('tr', { class: 'is-out' }, cells);
    const tr = h('tr', { tabindex: '0', role: 'button', 'aria-label': `Worked example ${e.n}: ${hhmm(e.a)} and ${hhmm(e.b)}, ${minutesOf(e.result)}. Put it on the clock`, onclick: () => lesson.set({ a: e.a, b: e.b }), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); lesson.set({ a: e.a, b: e.b }); } } }, cells);
    return Object.assign(tr, { pair: e });
  });
  lesson.hear((s) => rows.forEach((r) => { if (r.pair) r.classList.toggle('is-on', r.pair.a === s.a && r.pair.b === s.b); }));
  return h('table', { class: 'gd-ex' }, h('caption', { class: 'sr-only' }, 'The nine worked examples'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Number')), h('th', { scope: 'col' }, handMark('a'), 'First'), h('th', { scope: 'col' }, handMark('b'), 'Second'), h('th', { scope: 'col', class: 'num' }, 'Answer'))),
    h('tbody', {}, rows));
}

// Step 1, in a window with room for it: the function's three rules in full. Step 3 shows its body.
function rulesInFull({ contract, start }) {
  const open = contract.lines.indexOf('{');
  const code = codePane({ label: 'The function’s rules', wrap: true, rows: [...contract.lines.slice(1, open).map((text, i) => ({ no: start + 1 + i, text })),
    { fold: true, words: `lines ${start + open} to ${start + contract.lines.lastIndexOf('}')}: the body of the function, in step 3` }] }).el;
  return h('figure', { class: 'gd-roomy' }, h('figcaption', {}, 'The function’s three rules, in ', h('code', {}, 'formal/rattle/values.rt')), code);
}

// Step 3: the line before and after, as an editor shows a change.
function changeBlock(lesson) {
  const { change, contract, start, examples } = lesson;
  const no = start + change.line, line = contract.lines[change.line];
  const from = contract.text.lastIndexOf('\n', change.at) + 1, col = change.at - from;
  // A large window shows the whole function, and which examples end on each line.
  const ends = new Map();
  for (const e of examples) { const at = runContract(contract, { a: e.a, b: e.b }).steps.at(-1).line; ends.set(at, [...(ends.get(at) || []), e.n]); }
  const note = (i) => (ends.has(i) ? ` ${ends.get(i).length === 1 ? 'example' : 'examples'} ${ends.get(i).join(', ')}` : '');
  const open = contract.lines.indexOf('{');
  const whole = (from, to) => contract.lines.slice(from, to).map((text, i) => ({ no: start + from + i, text: text.slice(4), cls: 'is-roomy' }));
  const shown = (symbol, cls) => [codeWords(line.slice(4, col)), h('mark', { class: cls }, symbol), codeWords(line.slice(col + 1))];
  const pane = codePane({ label: `Line ${no} before and after the change`, rows: [
    ...whole(open + 1, change.line - 2),
    { no: no - 2, text: contract.lines[change.line - 2].slice(4) },
    { no: no - 1, text: contract.lines[change.line - 1].slice(4) },
    { no, nodes: shown('-', 'is-old'), cls: 'is-old' },
    { no: `${no}`, nodes: shown('+', 'is-new'), cls: 'is-new' },
    ...whole(change.line + 1, contract.lines.findLastIndex((l) => l === '}')),
  ] });
  for (const i of ends.keys()) pane.note(start + i, note(i));
  return pane.el;
}
function passStrip(lesson) {
  const pass = (e) => { const r = lesson.results({ a: e.a, b: e.b }).changed; return r === e.result; };
  const passed = lesson.examples.filter(pass).length;
  const tick = () => svg('svg', { viewBox: '0 0 12 12', width: 11, height: 11 }, svg('path', { d: 'M2.2 6.4 5 9l4.8-6' }));
  return h('div', { class: 'gd-pass' }, h('span', { class: 'gd-pass__ticks', 'aria-hidden': 'true' }, lesson.examples.map((e) => h('span', { class: pass(e) ? 'is-pass' : 'is-fail' }, String(e.n), tick()))),
    h('span', { class: 'gd-pass__say' }, h('b', {}, `${passed} of ${lesson.examples.length}`), ' worked examples still pass'));
}

// Step 4: the three rules. Pressing one shows it on the square.
const RULE_WORDS = {
  exact: 'The answer is the shorter way round the clock. For a number that is not a time of day, it is 0.',
  bounded: 'The answer is never more than 720 minutes, half a day.',
  coincidence: 'The answer is 0 exactly when the two times are the same, or one of them is not a time of day.',
};
function ruleList(lesson) {
  const { contract, start } = lesson;
  const items = contract.ensures.map((e) => {
    const last = contract.text.slice(0, e.end).split('\n').length - 1;
    const lines = contract.lines.slice(e.line, last + 1);
    const verdict = h('span', { class: 'gd-rule__verdict' });
    const head = h('button', { type: 'button', class: 'gd-rule__head', 'aria-pressed': 'false', onclick: () => lesson.set({ rule: e.name }) }, h('span', { class: 'gd-rule__words' }, RULE_WORDS[e.name]), verdict);
    const el = h('li', { class: 'gd-rule' }, head, codePane({ label: `The rule ${e.name}`, wrap: true, rows: lines.map((text, i) => ({ no: start + e.line + i, text: text.slice(4) })) }).el);
    return { name: e.name, el, head, verdict };
  });
  lesson.hear((s) => {
    const now = lesson.rules(s);
    for (const it of items) {
      const holds = now.find((c) => c.name === it.name).holds;
      it.el.classList.toggle('is-on', s.rule === it.name);
      it.head.setAttribute('aria-pressed', String(s.rule === it.name));
      it.verdict.className = `gd-rule__verdict ${holds ? 'is-true' : 'is-false'}`;
      it.verdict.textContent = holds === null ? 'no answer' : holds ? 'true here' : 'false here';
    }
  });
  return h('ol', { class: 'gd-rules' }, items.map((i) => i.el));
}

function commandBlock({ title, needs, text, live = null, result = null }) {
  const code = h('code', {}, text());
  const pre = h('pre', { class: 'gd-cmd', tabindex: '0', 'aria-label': title }, code);
  const slot = h('div', { class: 'gd-run__copy' });
  const redraw = () => { put(code, text().split('\n').map((l) => h('span', {}, l))); put(slot, copyButton(text(), 'Copy')); };
  redraw();
  live?.(redraw);
  return h('div', { class: 'gd-run' }, h('div', { class: 'gd-run__head' }, h('h3', {}, title), slot), h('p', { class: 'gd-run__needs' }, needs), pre, result);
}

export async function mountGuide(root, { signal, navigate }) {
  const strip = progress();
  // The header's real height: on a phone its links wrap to a second row.
  const bar = document.querySelector('.topbar');
  const barSize = new ResizeObserver(() => { for (const el of [strip.el, page]) el.style.setProperty('--gd-bar', `${bar.offsetHeight}px`); });
  const page = h('div', { class: 'page gd' });
  root.append(strip.el, page);
  barSize.observe(bar);
  strip.mark('problem');
  put(page, h('p', { class: 'muted', role: 'status' }, 'Loading the contract…'));

  let rule, rattle, meta, texts = new Map();
  try {
    [rule, rattle, meta] = await Promise.all([
      getEnvelope(apiPath('rattle', 'rules', NAME), { signal }).then((e) => e.data),
      loadRattle({ signal }).then((e) => e.data), getEnvelope(apiPath(), { signal }).then((e) => e.data)]);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, h('h1', { class: 'page-title' }, 'How it works'), h('p', { class: 'page-lede' }, 'The contract this page explains could not be loaded. '), h('button', { type: 'button', class: 'btn', onclick: () => window.location.reload() }, 'Try again'));
    return () => {};
  }
  const lesson = makeLesson(rule);
  const source = sourceOf(meta.source_revision);
  const sourceUrl = (file, lines) => sourceHref(source, file, lines);
  const guide = (words) => out(sourceUrl('docs/guides/what-is-proved.md'), words);
  const saved = () => out(sourceUrl('formal/rattle/verification.json'), 'saved proof result');
  const contractPage = contractHref(NAME, '/guide');
  const line = lesson.start + lesson.change.line;

  // Steps 1 to 4.
  const km = h('span', {}, '390');
  const phase = {
    problem: section('problem',
      p('Twenty past midnight and twenty to midnight are 40 minutes apart. Subtract one from the other and you get 1,400: the long way round the clock.'),
      p('One small function in this project returns the short way, for any two times. The rest of this page is about that function.'),
      h('p', { class: 'gd-do' }, 'Drag a hand: ', h('span', { class: 'gd-nowrap' }, handMark('a'), ' the first time'), ' or ', h('span', { class: 'gd-nowrap' }, handMark('b'), ' the second'), '. The arrow keys work too.'),
      rulesInFull(lesson)),
    tests: section('tests',
      p('A day has 1,440 minutes, so there are 2,073,600 pairs of times. Each is one point of the square. The function comes with nine ', term('example', 'worked examples'), ': seven are the numbered dots.'),
      exampleTable(lesson),
      p('Examples 8 and 9 use numbers that are not times of day; the answer must then be 0. Trying every pair of times, one a second, would take 24 days.')),
    mistake: section('mistake',
      p(`On line ${line} of the function, a minus becomes a plus.`),
      changeBlock(lesson), passStrip(lesson),
      p(`Only examples 3 and 4 reach line ${line}, and both start at 00:00. Adding 0 and taking away 0 give the same answer.`),
      p(h('b', { class: 'gd-red' }, '258,121 pairs'), ' now go wrong, one in eight. The function returns a wrong answer, or it stops, because 1,440 − (b + a) would fall below zero. Drag the point through the red corner and compare.'),
      h('p', { class: 'gd-more' }, h('a', { href: `/break?of=${NAME}`, 'data-route': '' }, 'Change a symbol yourself'))),
    rule: section('rule',
      p('A ', term('contract'), ' is the function together with rules about its answer. This one has three. Each starts with ', term('ensures'), ' and must hold whatever the inputs are. Press a rule to see it on the square.'),
      ruleList(lesson),
      p(out(RATTLE, 'Rattle'), ', a research preview, is a programming language with a ', term('prover', 'prover'), ' built in: its proof checker, AnTT, checks a proof of every rule. Its ', out(THREATS, 'threat model'), ' lists what is trusted without proof.'),
      p('For the function as written, Rattle proved all three rules, and that it always returns an answer. That holds for the whole square at once, and for every other pair of numbers up to 4,294,967,295. At this scale, a square of all those pairs would be about ', km, ' kilometres wide.'),
      p('Here are two pairs where the changed copy breaks the contract. At 03:00 and 20:00 the first rule requires 420 minutes, and it returns 60. At 02:00 and 23:00 it stops with no answer. No proof exists that it does what the contract says, so Rattle cannot accept it.')),
  };
  const words = h('div', { class: 'gd-words gd-words--first' },
    h('header', { class: 'gd-top' }, h('h1', { class: 'gd-title' }, 'How one small function is proved for every input'),
      h('p', { class: 'gd-lede' }, 'The function works out how far apart two times of day are. Change it, run its worked examples, and read the three rules Rattle proved about it.')),
    phase.problem);
  const holder = h('div', { class: 'gd-holder' });
  // In reading order: step 1, the figure, then the steps that change it.
  const lead = h('div', { class: 'gd-lead' }, words, h('div', { class: 'gd-side' }, holder), h('div', { class: 'gd-words gd-words--rest' }, phase.tests, phase.mistake, phase.rule));

  // Step 5.
  const path = makePath({
    contract: lesson.contract, start: lesson.start, sourceUrl,
    intro: h('div', {}, p('Rattle proved the function in ', h('code', {}, 'values.rt'), '. A ', term('generated', 'generator'), ' turned it, line by line, into the Python that normally runs.'),
      p('A component gives a saved run more points for a start near 16:00, the New York market close. Drag the hand, then step through its call.')),
  });
  const program = section('program', path.el);

  // Step 6.
  const { kinds, owners } = countRules(rattle.rule_index);
  const kindBox = h('div', {}, kindFigure(kinds));
  const many = section('many',
    h('div', { class: 'gd-many__lead' }, h('p', { class: 'gd-wide' }, 'Each of the 877 contracts is a small function with its rules, proved by Rattle for every combination of its inputs. None has a ', term('precondition'), ', so no input is excluded from a proof. Every one of the 88 ', term('component', 'components'), ' calls at least one.'),
      h('p', { class: 'gd-more' }, 'The ', saved(), ' records the run that proved them. ', guide('What is proved and what is trusted'), ' has the command that repeats it.')),
    kindBox, componentFigure(owners, { navigate }),
    h('h3', { class: 'gd-sub' }, 'Wrong functions tried against the rules'),
    h('div', { class: 'gd-teeth' },
      h('div', {}, constantFigure(), h('p', { class: 'gd-note' }, 'If Rattle had accepted one of these, its rule would have been too weak. The other 15 functions return a numbered step and were not part of this test.')),
      h('div', {}, changeFigure(), h('p', { class: 'gd-note' }, 'Worked out by the code of this website, not by Rattle. Line ', String(line), ' above is one of the 574.'))));

  // Step 7.
  const limit = (what, instead) => h('tr', {}, h('th', { scope: 'row' }, what), h('td', {}, instead));
  const limits = section('limits',
    h('p', { class: 'gd-wide' }, 'The proofs are about 877 small functions. The programs around them are ordinary software.'), linesFigure(),
    h('table', { class: 'gd-limits' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Not proved'), h('th', { scope: 'col' }, 'What is known about it'))),
      h('tbody', {},
        limit('The Python around each call', withTerms('It reads files, works out the inputs and uses the answer. It is tested. Of 2,978 {function|Python functions}, 615 call a contract; none has its own body proved, and no component is proved {endtoend|from end to end}.')),
        limit('Reading a value for a compiled predicate', withTerms('Before each of the 250 {predicate|compiled predicates}, a tested step turns the Python value into numbers. For a value it does not cover, such as a subclass or a not-a-number float, the original Python line runs and the contract is not used.')),
        limit('The generator', withTerms('It turns proved functions into Python. Its output is run on all 4,816 worked examples, and compared on 46,568 inputs with the {backend|compiled library}, which runs instead on a Mac where it has been built.')),
        limit('Rattle itself', [...withTerms('It is a research preview. Its front end, its proof checker and its libraries of logic are trusted. The proof is about {mir}, the form Rattle’s compiler gives a function before it makes machine code, so the machine code is trusted too. Its '), out(THREATS, 'threat model'), ' lists the faults its authors know of.']),
        limit('That each rule says what the program needs', 'No independent review of the rules is recorded. In many true-or-false contracts the rule and the function are the same condition written twice, so a mistake in it is in both. For the 250 compiled predicates, both come from one Python line.'),
        limit('That each contract is used in an ordinary run', 'When the public examples were rerun, they reached 662 of the 824 contracts inside components. Only tests reached the other 162. This was counted once, on an earlier version.'),
        limit('That the proofs hold after an edit', ['The checks on every pull request do not run the Rattle proofs again. They confirm that the saved proof result still matches the files. ', h('a', { href: '/guide#run', 'data-route': '' }, 'The last step'), ' has the command that proves all 877 again.']))),
    h('p', { class: 'gd-more' }, guide('What is proved and what is trusted'), ' names the file or command that shows each of these. The counts of examples and comparisons are in the ', saved(), '.'));

  // Step 8.
  const repo = source?.repository || 'https://github.com/wcook04/practical-formal-verification', commit = source?.commit || 'main';
  const run = section('run',
    h('div', { class: 'gd-runs' },
      h('div', { class: 'gd-runs__col' },
        commandBlock({ title: 'Call the clock function', needs: 'Needs git and Python 3.11 or newer.', live: (redraw) => lesson.hear((s, was) => { if (s.a !== was.a || s.b !== was.b) redraw(); }),
          text: () => `git clone ${repo}.git\ncd ${repo.split('/').pop()}\ngit fetch origin ${commit}\ngit checkout ${commit}\nPYTHONPATH=src python3 -c 'from plectis.rattle import decide; print(decide("${NAME}", ${lesson.state.a}, ${lesson.state.b}))'`,
          result: h('p', { class: 'gd-run__out' }) }),
        commandBlock({ title: 'Check the saved proof records', needs: 'Run in that folder. It runs every worked example and compares the generated Python with its source. It does not run the prover.', text: () => 'python3 -B scripts/check/check_rattle.py' }),
        commandBlock({ title: 'Prove the 16 larger computations', needs: withTerms('Needs {dafny|Dafny} 4.11.0; put the path to your copy in both lines.'), text: () => 'make verify-operations DAFNY=/absolute/path/to/dafny\nmake verify-components DAFNY=/absolute/path/to/dafny' })),
      h('div', { class: 'gd-runs__col' },
        commandBlock({ title: 'Prove all 877 again', needs: 'Needs a Mac with an Apple chip, git, curl and Python 3.11 or newer. The first lines fetch Rattle, a build made by a third party, and check its fingerprint.',
          text: () => `git clone --depth 1 --branch v0.1.4-arm64-macos https://github.com/xymoxy/rattle.git ../rattle
(
  set -eu
  cd ../rattle
  test "$(git rev-parse HEAD)" = 23e1d86d50aeb44bf79bbd6028bfda08609e6bea
  curl -fL -o port.tar.gz https://github.com/xymoxy/rattle/releases/download/v0.1.4-arm64-macos/rattle-v0.1.4-arm64-macos.tar.gz
  echo '9a5509aff0d32562e3c45ddf3293a9a030670eb198faaffacbdf5c41589b61a4  port.tar.gz' | shasum -a 256 -c -
  mkdir -p build
  tar -xzf port.tar.gz -C build
  python3 -B rattle/bootstrap/macos/generate_mounts.py
)
make verify-rattle`,
          result: h('p', { class: 'gd-run__out' }, 'It ends with a line that begins “Rattle: 824 component decisions” and says “fresh theorem and verdict checks”.') }),
        filmFigure({ size: 'mid', kind: 'Short video', title: 'Formal verification in brief', url: 'https://www.youtube.com/watch?v=pxpqpvvHNkQ', still: 'site-short-plectis-verification', seconds: 117, text: null }))));

  const door = (href, title, text) => h('a', { class: 'gd-door', href, 'data-route': '' }, h('b', {}, title), h('span', {}, text));
  // On a phone each word opens its meaning; elsewhere all of them stand open.
  const phone = matchMedia('(max-width: 700px)'), terms = h('div', {});
  const listTerms = () => put(terms, termList({ fold: phone.matches }));
  listTerms();
  phone.addEventListener('change', listTerms);
  const end = h('div', { class: 'gd-end' },
    h('nav', { class: 'gd-doors', 'aria-label': 'Where to go next' },
      door('/', 'The map', 'All 877 contracts and 88 components in one drawing.'),
      door('/catalogue', 'The components', 'What each of the 88 programs does, and what is proved in it.'),
      door('/contracts', 'The contracts', 'Search the 877 rules; change an input or a symbol in any of them.')),
    h('section', { class: 'gd-words-list', id: 'terms', 'aria-labelledby': 'h-terms' }, h('h2', { id: 'h-terms', class: 'gd-h' }, 'Words used on this site'), terms));
  put(page, lead, program, many, limits, run, end);

  // The output line under the first command follows the reader's pair.
  const printed = run.querySelector('.gd-run__out');
  const offOut = lesson.hear((s) => { const r = lesson.results(s); printed.textContent = `It prints ${n(r.written)}, for ${hhmm(s.a)} and ${hhmm(s.b)}: the pair on the clock above.`; });

  // For a reader who knows contracts: what is proved, by what, over which inputs, in the served text.
  // The strongest rule comes first in the file: it gives the answer for every input.
  const { lines, ensures } = lesson.contract, exact = ensures.find((e) => e.name === 'exact');
  const signature = () => h('p', { class: 'gd-sig' }, h('span', { class: 'gd-sig__say' }, 'Proved with ', term('rattle', 'Rattle'), ' for every pair of ', term('u32'), ' inputs, with no ', term('precondition'), ': it always returns, and for two times the answer is the shorter way round'),
    h('a', { href: contractPage, 'data-route': '' }, h('code', {}, codeWords(lines[1].trim().replace(/^fn /, ''))), ' ',
      h('span', { class: 'gd-sig__rule' }, h('code', {}, codeWords(`${lines[exact.line].trim()} ${lines[exact.line + 1].trim()} … }`)), ` and ${ensures.length - 1} more rules`), h('span', { class: 'sr-only' }, ', open this contract')));

  // One figure beside the words, or one in each step when the window is narrow.
  const wide = matchMedia('(min-width: 1080px)');
  let stages = [], current = null;
  function build() {
    for (const s of stages) s.destroy();
    stages = [];
    put(holder);
    for (const el of page.querySelectorAll('.gd-inline')) el.remove();
    if (wide.matches) {
      const s = makeStage(lesson, STAGE_OF[current] || (current ? 'rule' : 'clock'), { signature: signature() });
      holder.append(s.el);
      stages.push(s);
      s.start();
    } else {
      for (const [id, el] of Object.entries(phase)) {
        const s = makeStage(lesson, STAGE_OF[id], { fixed: true, signature: id === 'problem' ? signature() : null }), box = h('div', { class: 'gd-inline' });
        box.append(s.el);
        // The figure follows what it is about: the question in step 1, the changed line in step 3.
        el.querySelector({ problem: 'h2 ~ p', mistake: '.gd-code' }[id] || 'h2').after(box);
        stages.push(s);
        s.start();
      }
    }
  }
  page.addEventListener('gd:scale', (e) => { km.textContent = n(Math.round(e.detail.km / 10) * 10); });

  // The step in view: the last one whose top has passed the upper part of the window.
  let frame = 0;
  const mark = () => {
    frame = 0;
    const edge = innerHeight * 0.42;
    let at = STEPS[0].id;
    for (const s of STEPS) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top < edge) at = s.id; }
    if (at === current) return;
    current = at;
    strip.mark(at);
    if (at === 'problem') lesson.glide(START);
    else if (at !== 'program') lesson.glide(INSIDE);
    if (at === 'mistake') lesson.set({ version: 'changed' });
    else if (at === 'rule' || at === 'tests') lesson.set({ version: 'written' });
    if (wide.matches) stages[0]?.show(STAGE_OF[at] || 'rule', { animate: !reduced() });
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(mark); };
  build();
  path.start();
  mark();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  wide.addEventListener('change', build);

  // The one-line rule of each example contract, once the page stands.
  Promise.all(EXAMPLE_NAMES.map((name) => getEnvelope(apiPath('rattle', 'rules', name), { signal }).then(({ data }) => [name, data.kind === 'predicates' ? data.expression : parseContract(data.contract_text.text, data.helper_text || '').ensures[0].text]).catch(() => null)))
    .then((list) => { texts = new Map(list.filter(Boolean)); if (!signal?.aborted) put(kindBox, kindFigure(kinds, texts)); });

  return () => {
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    wide.removeEventListener('change', build);
    phone.removeEventListener('change', listTerms);
    cancelAnimationFrame(frame);
    offOut();
    barSize.disconnect();
    for (const s of stages) s.destroy();
    path.destroy();
    lesson.destroy();
  };
}
