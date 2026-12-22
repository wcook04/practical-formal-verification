// How it works: what the 88 programs do, what is proved in them, and how a
// proved function gets back into the program that needs its answer. Two real
// decisions carry the page: whether to flag an AI agent's closing report
// (report.js), and which dates of a forecast are wrong (forecast.js).
//
// Every number and line of code comes from the API, from src/facts.js, or
// from guide-source.js, which a test compares with the repository.

import { apiPath, getEnvelope } from '../api.js';
import { copyButton, filmFigure, h, put, svg } from '../dom.js';
import { segmented } from '../controls.js';
import { sourceHref } from '../evidence.js';
import { forecastAnswers, forecastPicture, makeForecast } from '../forecast.js';
import { term, termList, withTerms } from '../glossary.js';
import { codePane, codeWords } from '../guide-code.js';
import { EXAMPLE_NAMES, changeFigure, componentFigure, constantFigure, countRules, kindFigure, linesFigure } from '../guide-figures.js';
import { makePath } from '../guide-path.js';
import { makeRoute } from '../guide-route.js';
import { parseContract, runContract } from '../rattle-eval.js';
import { contractHref, loadRattle, sourceOf } from '../rattle.js';
import { FACTS, everyReport, makeReport, verdictOf } from '../report.js';

const REPORT = 'flag_unchecked_test_pass', FORECAST = 'forecast_split_finding_code';
const RATTLE = 'https://github.com/anthropics/rattle';
// The revision the repository's own guides name.
const THREATS = `${RATTLE}/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md`;

const STEPS = [
  { id: 'whole', short: 'One example', title: 'One report, from start to finish' },
  { id: 'rule', short: 'What is proved', title: 'What Rattle proved about this function' },
  { id: 'mistake', short: 'Why prove it', title: 'Why testing isn’t enough' },
  { id: 'program', short: 'How it runs', title: 'How a Python program runs a function written in Rattle' },
  { id: 'many', short: 'All 877', title: 'The other 875 functions' },
  { id: 'limits', short: 'What isn’t proved', title: 'What isn’t proved' },
  { id: 'run', short: 'Run it yourself', title: 'Run it on your computer' },
];

const p = (...content) => h('p', {}, ...content);
/** A link that leaves the site. */
const out = (href, ...words) => h('a', { href, target: '_blank', rel: 'noopener' }, ...words, h('span', { 'aria-hidden': 'true' }, '\u00a0↗'));

/** The strip under the header: the seven steps by name, the current one marked. */
function progress() {
  const links = STEPS.map((s, i) => h('a', { href: `/guide#${s.id}`, 'data-route': '', 'data-step': s.id }, h('span', { class: 'gd-strip__n' }, String(i + 1)), h('span', { class: 'gd-strip__name' }, s.short)));
  const now = h('p', { class: 'gd-strip__now', 'aria-hidden': 'true' });
  const nav = h('nav', { class: 'gd-strip', 'aria-label': 'Sections of this page' }, now, h('ol', {}, links.map((a) => h('li', {}, a))));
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

// Step 3: the line before and after, as an editor shows a change.
function changeBlock({ change, contract, start }) {
  const no = start + change.line, line = contract.lines[change.line], col = change.at - (contract.text.lastIndexOf('\n', change.at) + 1);
  const shown = (word, cls) => [codeWords(line.slice(4, col)), h('mark', { class: cls }, word), codeWords(line.slice(col + change.from.length))];
  const near = (i) => ({ no: start + i, text: contract.lines[i].slice(4) });
  return codePane({ label: `Line ${no} before and after the change`, rows: [near(change.line - 1), { no, nodes: shown(change.from, 'is-old'), cls: 'is-old' }, { no: `${no}`, nodes: shown(change.to, 'is-new'), cls: 'is-new' }, near(change.line + 1)] }).el;
}
function passStrip({ examples, changed }) {
  const pass = (e) => runContract(changed, e.inputs).result === e.result;
  const tick = () => svg('svg', { viewBox: '0 0 12 12', width: 11, height: 11 }, svg('path', { d: 'M2.2 6.4 5 9l4.8-6' }));
  return h('div', { class: 'gd-pass' }, h('span', { class: 'gd-pass__ticks', 'aria-hidden': 'true' }, examples.map((e) => h('span', { class: pass(e) ? 'is-pass' : 'is-fail' }, String(e.n), tick()))),
    h('span', { class: 'gd-pass__say' }, h('b', {}, `${examples.filter(pass).length} of ${examples.length}`), ' worked examples still give the right answer'));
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
  strip.mark('whole');
  put(page, h('p', { class: 'muted', role: 'status' }, 'Loading the contracts…'));

  let reportRule, forecastRule, rattle, meta, texts = new Map();
  const record = (name) => getEnvelope(apiPath('rattle', 'rules', name), { signal }).then((e) => e.data);
  try {
    [reportRule, forecastRule, rattle, meta] = await Promise.all([record(REPORT), record(FORECAST), loadRattle({ signal }).then((e) => e.data), getEnvelope(apiPath(), { signal }).then((e) => e.data)]);
  } catch (error) {
    if (signal?.aborted) return () => {};
    put(page, h('h1', { class: 'page-title' }, 'How it works'), h('p', { class: 'page-lede' }, 'The contracts this page explains could not be loaded. '), h('button', { type: 'button', class: 'btn', onclick: () => window.location.reload() }, 'Try again'));
    return () => {};
  }
  const report = makeReport(reportRule), forecast = makeForecast(forecastRule);
  const source = sourceOf(meta.source_revision);
  const sourceUrl = (file, lines) => sourceHref(source, file, lines);
  const guide = (words) => out(sourceUrl('docs/guides/what-is-proved.md'), words);
  const line = forecast.start + forecast.change.line;
  const programHref = (rule) => `/components/${encodeURIComponent(rule.owner.id)}`;

  // Step 1. Its heading is the page's own; #problem was its address before.
  const whole = h('section', { class: 'gd-step gd-step--whole', id: 'whole', 'aria-labelledby': 'h-whole' }, h('span', { id: 'problem' }),
    h('header', { class: 'gd-top' }, h('h1', { id: 'h-whole', class: 'gd-title' }, 'How 88 Python programs use 877 proved functions'),
      h('div', { class: 'gd-ledes' },
        h('p', { class: 'gd-lede' }, 'This project is a set of 88 Python programs for finding mistakes in research and software results. One reads the report an AI coding agent writes at the end of a task, and compares it with the project’s files. Another works out whether a set of forecasts beat a simpler method by more than luck.'),
        h('p', { class: 'gd-lede' }, 'When a program needs the answer to one small question, such as “should this report be flagged?”, it calls a short function. For 877 of these functions there is a written rule for the answer. They are written in Rattle, a language that comes with a program for proving code, and it has proved that each function follows its rule for every input.'))),
    makeRoute({ report, programHref: programHref(reportRule), contractHref: contractHref(REPORT, '/guide') }));

  // Step 2.
  const now = h('p', { class: 'rp-now', 'aria-live': 'polite' });
  report.hear(() => { const { flagged, why } = verdictOf(report); put(now, h('b', {}, flagged ? 'Flagged. ' : 'Not flagged. '), why); });
  const rule = section('rule', h('span', { id: 'tests' }), h('div', { class: 'gd-two' },
    h('div', { class: 'gd-two__words' },
      p('The function takes four values, and each is true or false. That makes 2 × 2 × 2 × 2 = 16 combinations, and the table has all of them. In eight, the report says the test passed. The function flags seven of those eight. It doesn’t flag the one where the other three statements are true as well.'),
      p('The code and its rule together are called a ', term('contract'), '. The rule is the line that starts with ', term('ensures'), '. Both are written in ', out(RATTLE, 'Rattle'), ', a programming language with a ', term('prover', 'program prover'), ' built in. Rattle accepts a function only with a proof that its code returns what the rule says for every combination of inputs. Here that means all 16.'),
      p('For five of the 16, the project also stores the four values and the answer the function must give. These are called ', term('example', 'worked examples'), ', and a script runs the Python copy of the function on each one (section 4 explains the copy). With only 16 combinations, the script could try them all, and you would hardly need a proof. The function in section 3 has far too many combinations for that.')),
    h('div', { class: 'gd-two__figure' }, everyReport(report), now)));

  // Step 3.
  const picture = forecastPicture(forecast), holder = h('div', { class: 'fc-holder' }, picture.el);
  const version = segmented({ value: forecast.state.version, label: 'Which function', options: [{ value: 'written', label: 'As written' }, { value: 'changed', label: 'With the mistake' }], onChange: (v) => forecast.set({ version: v }) });
  forecast.hear((s) => { if (version.value !== s.version) version.set(s.version); });
  const mistake = section('mistake', h('div', { class: 'gd-two' },
    h('div', { class: 'gd-two__words' },
      p(h('a', { href: programHref(forecastRule), 'data-route': '' }, 'Another of the 88 programs'), ', the forecasting one, compares the errors of two methods, using forecasts made up for the example. A forecast is only fair if it was made before the event, so each one is stored with its cutoff: the last day whose news the forecaster could use. Before it compares any errors, the program looks for forecasts whose dates are wrong.'),
      p('It passes three dates to a proved function: the cutoff, the day the event starts and the day the event ends. The function returns 0 if the dates are fine, 1 if the cutoff is not before the start, 2 if the event ends before it starts, and 3 if both are wrong. Each date is a whole number between 0 and 4,294,967,295. A missing date is 0, and the function leaves out any comparison that needs it. There are 2', h('sup', {}, '96'), ' combinations of three such numbers. At a billion a second, trying them all would take more than two trillion years.'),
      p(`Suppose somebody makes a mistake on line ${line}. The line should compare the end of the event with its `, h('code', {}, forecast.change.from), ', and they type ', h('code', {}, forecast.change.to), ' instead:'), changeBlock(forecast), passStrip(forecast),
      p('The function is now wrong whenever the event ends before the cutoff, unless the event also ends before it starts. Take a cutoff of 10 March and an event from 1 February to 1 March. Only the cutoff is wrong, so the answer should be 1. The changed function returns 3, and the program would report that the event ended before it started. None of the nine worked examples has dates like these, so all nine still pass.'),
      p('A script that tried random numbers would probably find this mistake, because about one combination in six gives a wrong answer. Some mistakes are much rarer. ', h('a', { href: '/break?of=affinity_clock_distance&change=1', 'data-route': '' }, 'One change to a function that works out how far apart two times of day are'), ' gives a wrong answer for 1,439 pairs of numbers out of 18 billion billion. Rattle would accept neither, because its proof has to be true for every combination.'),
      h('p', { class: 'gd-more' }, h('a', { href: contractHref(FORECAST, '/guide#mistake'), 'data-route': '' }, 'Open this function’s page'), h('a', { href: `/break?of=${FORECAST}`, 'data-route': '' }, 'Try a different mistake'))),
    h('div', { class: 'gd-two__figure fc-figure' }, h('div', { class: 'fc-head' }, h('p', { class: 'gd-figtitle' }, 'What the function returns for an event that starts on 1 February'), version), holder, forecastAnswers(forecast),
      h('p', { class: 'gd-note' }, 'Drag the cutoff or the event’s end above the picture, or the ring inside it. The arrow keys move a date by one day. Worked examples 5 to 8 each have a missing date and example 9 uses the largest numbers allowed, so they are not in the picture.'))));
  const fit = new ResizeObserver(() => {
    // As wide as its column, and no taller than leaves room for the answers in the window.
    const wide = holder.clientWidth, room = Math.max(400, window.innerHeight - 250);
    picture.place(Math.floor(matchMedia('(min-width: 1080px)').matches && picture.heightFor(wide) > room ? wide * (room / picture.heightFor(wide)) : wide));
  });

  // Step 4.
  const path = makePath({ report, sourceUrl,
    intro: h('div', {}, p('The programs are written in Python and the proved functions in Rattle. This project builds the Rattle functions only on a Mac with an Apple chip. So that the programs can run on any computer, a script wrote a ', term('generated', 'Python copy'), ' of every proved function, and a program normally runs the copy. The Rattle version is proved. The copy has only been tested. Set the report with the switches, then press Play or the arrows to follow one call line by line.')) });
  const program = section('program', path.el);

  // Step 5.
  const { kinds, owners } = countRules(rattle.rule_index);
  const kindBox = h('div', {}, kindFigure(kinds));
  const many = section('many',
    h('div', { class: 'gd-many__lead' }, h('p', { class: 'gd-wide' }, 'The other 875 are made in the same way: a short function, one or more rules, and a proof for every combination of inputs. Each of the 88 programs calls at least ', String(Math.min(...owners.map((o) => o.total))), ' of them. The other pages of this site call a program a ', term('component'), ', and a function with its rules a ', term('contract'), '. Rattle also allows a ', term('precondition'), ', a condition that limits a proof to some of the inputs. None of the 877 has one.'),
      h('p', { class: 'gd-more' }, 'The file ', out(sourceUrl('formal/rattle/verification.json'), 'verification.json'), ' records the run of Rattle that proved them. Section 7 has the command that runs it again.')),
    kindBox, componentFigure(owners, { navigate }),
    h('h3', { class: 'gd-sub' }, 'Are the rules strict enough?'),
    h('p', { class: 'gd-wide' }, 'If a rule allowed any answer, Rattle would accept any code for it, and the proof would tell you nothing. Two experiments replaced the functions with wrong ones to look for rules like that.'),
    h('div', { class: 'gd-teeth' },
      h('div', {}, constantFigure(), h('p', { class: 'gd-note' }, 'Rattle was run on every one of these and accepted none, so no rule allows the same fixed answer for every input. The other 15 functions return the number of a step in a process and were not tried.')),
      h('div', {}, changeFigure(), h('p', { class: 'gd-note' }, 'For this experiment the website’s own code ran the copies on many inputs and compared each answer with the rule. Rattle was not run. The mistake on line ', String(line), ' in section 3 is one of the 574. The 107 may give the same answers as the original everywhere, or a wrong one on an input that was not tried.'))));

  // Step 6.
  const limit = (what, instead) => h('tr', {}, h('th', { scope: 'row' }, what), h('td', {}, instead));
  const limits = section('limits',
    h('p', { class: 'gd-wide' }, 'Rattle proved the 877 short functions. It did not prove the Python programs that call them. In this project 16 larger computations are also proved, in another language called Dafny.'), linesFigure(),
    h('table', { class: 'gd-limits' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Not proved'), h('th', { scope: 'col' }, 'What that means'))),
      h('tbody', {},
        limit('The Python before and after each call', withTerms('This is the code that reads the files, works out the values to pass and uses the answer. It has tests and no proof. The 88 programs contain 2,978 {function|Python functions}, and 615 of them call a proved function. None of the 2,978 is proved itself, and no program is proved {endtoend|from start to finish}.')),
        limit('Turning a Python value into numbers', withTerms('A Rattle function here takes only whole numbers and true or false. For 250 of the functions, the {predicate|compiled predicates}, tested Python code first turns some other value, such as a decimal number, into those. If it is given a value it can’t turn into them, the program runs the line of Python that the function was written from, and doesn’t use the proved function.')),
        limit('The script that writes the Python copies', withTerms('The script has no proof. The copies it wrote were run on all 4,816 worked examples. On 46,568 inputs their answers were also compared with those of the {backend|compiled library}, the version Rattle itself builds, which the programs use instead on a Mac if you build it.')),
        limit('Rattle itself', [...withTerms('Rattle is a research preview, and nobody has proved that Rattle has no errors. An error in the code that reads a function, in the code that checks a proof or in its libraries of logic could let a wrong function through. The proof is also about {mir}, a form of the function from before it becomes machine code, so an error in the last step to machine code would not be found. Rattle’s '), out(THREATS, 'threat model'), ' lists the faults its authors know of.']),
        limit('Whether each rule is the right one', 'Rattle proves that the code follows the rule. If the rule itself is wrong for the program, the proof still succeeds. The project has no record of anyone from outside reviewing the rules. In many of the true-or-false functions the rule and the code state the same condition, so a mistake in that condition would be in both.'),
        limit('Whether each function is used', 'The 88 programs contain calls to 824 of the functions. Each program can be run again on inputs stored with it, and those runs called 662 of them. The other 162 ran only in tests. This was counted once, on an earlier version of the project.'),
        limit('Whether the proofs still hold after an edit', ['When somebody proposes a change on GitHub, the automatic tests don’t run Rattle. They compare the saved record of the proofs with the files, and fail if a proved file has changed since. ', h('a', { href: '/guide#run', 'data-route': '' }, 'Section 7'), ' has the command that proves all 877 again.']))),
    h('p', { class: 'gd-more' }, guide('What is proved and what is trusted'), ' gives the file or command behind each row of this table.'));

  // Step 7.
  const given = () => FACTS.map((f) => (report.state[f.name] ? 'True' : 'False')).join(', ');
  const repo = source?.repository || 'https://github.com/wcook04/practical-formal-verification', commit = source?.commit || 'main';
  const run = section('run',
    h('div', { class: 'gd-runs' },
      h('div', { class: 'gd-runs__col' },
        commandBlock({ title: 'Run the function on this report', needs: 'Needs git and Python 3.11 or newer.', live: (redraw) => report.hear(redraw),
          text: () => `git clone ${repo}.git\ncd ${repo.split('/').pop()}\ngit fetch origin ${commit}\ngit checkout ${commit}\nPYTHONPATH=src python3 -c 'from plectis.rattle import decide; print(decide("${REPORT}", ${given()}))'`,
          result: h('p', { class: 'gd-run__out' }) }),
        commandBlock({ title: 'Run every worked example', needs: 'Run this in the folder the first command made. It runs all 4,816 worked examples. It also writes the Python copies again from the Rattle functions and stops if they differ from the stored ones. It doesn’t run Rattle.', text: () => 'python3 -B scripts/check/check_rattle.py' }),
        commandBlock({ title: 'Prove the 16 larger computations', needs: withTerms('These are written in {dafny|Dafny}, another language that comes with a program for proving code. One works out which saved results must be computed again after a change. This needs Dafny 4.11.0. Put the path to your copy in both lines.'), text: () => 'make verify-operations DAFNY=/absolute/path/to/dafny\nmake verify-components DAFNY=/absolute/path/to/dafny' })),
      h('div', { class: 'gd-runs__col' },
        commandBlock({ title: 'Prove all 877 again', needs: 'Needs a Mac with an Apple chip, git, curl and Python 3.11 or newer. The first lines download a version of Rattle for the Mac, published by the GitHub user xymoxy, and stop if the file isn’t the expected one.',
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
          result: h('p', { class: 'gd-run__out' }, 'The last line it prints counts 824 “component decisions”, the functions called in the 88 programs, and 53 “additional rules”, the functions in code they share. It ends with “fresh”, which means that Rattle ran and proved them again.') }),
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
  put(page, whole, rule, mistake, program, many, limits, run, end);

  // The output line under the first command follows the reader's report.
  const printed = run.querySelector('.gd-run__out');
  report.hear(() => { const { flagged } = verdictOf(report); printed.textContent = `It prints ${flagged ? 'True' : 'False'}, because the report set on this page is ${flagged ? '' : 'not '}flagged.`; });

  // The step in view: the last one whose top has passed the upper part of the window.
  let frame = 0, current = null;
  const mark = () => {
    frame = 0;
    const edge = innerHeight * 0.42;
    let at = STEPS[0].id;
    for (const s of STEPS) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top < edge) at = s.id; }
    if (at === current) return;
    current = at;
    strip.mark(at);
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(mark); };
  fit.observe(holder);
  path.start();
  mark();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  // The one-line rule of each example contract, once the page stands.
  Promise.all(EXAMPLE_NAMES.map((name) => record(name).then((data) => [name, data.kind === 'predicates' ? data.expression : parseContract(data.contract_text.text, data.helper_text || '').ensures[0].text]).catch(() => null)))
    .then((list) => { texts = new Map(list.filter(Boolean)); if (!signal?.aborted) put(kindBox, kindFigure(kinds, texts)); });

  return () => {
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    phone.removeEventListener('change', listTerms);
    cancelAnimationFrame(frame);
    barSize.disconnect();
    fit.disconnect();
    path.destroy();
  };
}
