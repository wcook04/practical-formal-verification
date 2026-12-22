// How it works: what the 88 programs do, what is proved in them, and how a
// proved function gets back into the program that needs its answer. Two real
// decisions carry the page: whether to flag an AI agent's closing report
// (report.js), and which dates of a forecast are wrong (forecast.js).
//
// Every number and line of code comes from the API, from src/facts.js, or
// from guide-source.js, which a test compares with the repository.

import { apiPath, getEnvelope } from '../api.js';
import { copyButton, filmFigure, fold, h, put, svg } from '../dom.js';
import { segmented } from '../controls.js';
import { sourceHref } from '../evidence.js';
import { forecastAnswers, forecastPicture, makeForecast } from '../forecast.js';
import { TERMS, term, termList, withTerms } from '../glossary.js';
import { codePane, codeWords } from '../guide-code.js';
import { changeFigure, componentFigure, constantFigure, countRules, kindFigure, linesFigure } from '../guide-figures.js';
import { makePath } from '../guide-path.js';
import { makeRoute } from '../guide-route.js';
import { runContract } from '../rattle-eval.js';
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

function commandBlock({ title = null, label = title, needs, text, live = null, result = null }) {
  const code = h('code', {}, text());
  const pre = h('pre', { class: 'gd-cmd', tabindex: '0', 'aria-label': label }, code);
  const slot = h('div', { class: 'gd-run__copy' });
  const redraw = () => { put(code, text().split('\n').map((l) => h('span', {}, l))); put(slot, copyButton(text(), 'Copy')); };
  redraw();
  live?.(redraw);
  return h('div', { class: 'gd-run' }, title ? h('div', { class: 'gd-run__head' }, h('h3', {}, title), slot) : null, h('div', { class: 'gd-run__head' }, h('p', { class: 'gd-run__needs' }, needs), title ? null : slot), pre, result);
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

  let reportRule, forecastRule, rattle, meta;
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
      h('p', { class: 'gd-lede' }, 'This project is a set of 88 Python programs that look for mistakes in research and software results. When one of them needs a small answer, such as “should this report be flagged?”, it calls a short function. 877 of these functions have a written rule, and a tool called Rattle has proved that each one follows its rule for every input.')),
    makeRoute({ report, programHref: programHref(reportRule), contractHref: contractHref(REPORT, '/guide') }));

  // Step 2.
  const now = h('p', { class: 'rp-now', 'aria-live': 'polite' });
  report.hear(() => { const { flagged, why } = verdictOf(report); put(now, h('b', {}, flagged ? 'Flagged. ' : 'Not flagged. '), why); });
  const rule = section('rule', h('span', { id: 'tests' }), h('div', { class: 'gd-two' },
    h('div', { class: 'gd-two__words' },
      p('Four values, each true or false, make 16 combinations. The table has all of them, and the function flags seven. Press one to set the report.'),
      p(out(RATTLE, 'Rattle'), ' accepts a function only with a proof that its code returns what the rule says for every combination of inputs. The code and its rule together are called a ', term('contract'), '.'),
      p('With only 16 combinations, you could try them all instead. The function in section 3 has far too many for that.')),
    h('div', { class: 'gd-two__figure' }, everyReport(report), now)));

  // Step 3.
  const picture = forecastPicture(forecast), holder = h('div', { class: 'fc-holder' }, picture.el);
  const version = segmented({ value: forecast.state.version, label: 'Which function', options: [{ value: 'written', label: 'As written' }, { value: 'changed', label: 'With the mistake' }], onChange: (v) => forecast.set({ version: v }) });
  forecast.hear((s) => { if (version.value !== s.version) version.set(s.version); });
  const mistake = section('mistake', h('div', { class: 'gd-two' },
    h('div', { class: 'gd-two__words' },
      p(h('a', { href: programHref(forecastRule), 'data-route': '' }, 'Another of the 88 programs'), ' compares two ways of making forecasts. A forecast is only fair if it was made before the event, so the program passes three dates to a proved function: the forecast’s cutoff, which is the last day whose news the forecaster could use, and the days the event starts and ends.'),
      p('The function returns 0 if the dates are fine, 1 if the cutoff is too late, 2 if the event ends before it starts, and 3 if both are wrong.'),
      p(`Suppose somebody types `, h('code', {}, forecast.change.to), ' instead of ', h('code', {}, forecast.change.from), ` on line ${line}:`), changeBlock(forecast), passStrip(forecast),
      p('A ', term('example', 'worked example'), ' is a set of inputs stored with the answer it must give. None of the nine has dates in the red area, where the changed function is wrong, so all nine pass. Rattle would reject the change, because its proof has to be true for every combination. There are 2', h('sup', {}, '96'), ' of them: at a billion a second, trying them all would take more than two trillion years.'),
      h('p', { class: 'gd-more' }, h('a', { href: contractHref(FORECAST, '/guide#mistake'), 'data-route': '' }, 'Open this function’s page'), h('a', { href: `/break?of=${FORECAST}`, 'data-route': '' }, 'Try a different mistake'))),
    h('div', { class: 'gd-two__figure fc-figure' }, h('div', { class: 'fc-head' }, h('p', { class: 'gd-figtitle' }, 'What the function returns for an event that starts on 1 February'), version), holder, forecastAnswers(forecast),
      h('p', { class: 'gd-note' }, 'Drag the cutoff or the event’s end, or use the arrow keys. Worked examples 5 to 9 have dates that are not in this picture.'))));
  const fit = new ResizeObserver(() => {
    // As wide as its column, and no taller than leaves room for the answers in the window.
    const wide = holder.clientWidth, room = Math.max(400, window.innerHeight - 250);
    picture.place(Math.floor(matchMedia('(min-width: 1080px)').matches && picture.heightFor(wide) > room ? wide * (room / picture.heightFor(wide)) : wide));
  });

  // Step 4.
  const path = makePath({ report, sourceUrl,
    intro: h('div', {}, p('This project builds the Rattle functions only on a Mac with an Apple chip. So that the programs can run on any computer, a script wrote a ', term('generated', 'Python copy'), ' of every proved function, and a program normally runs the copy. The Rattle version is proved. The copy has only been tested.'), p('Press Play to follow one call, line by line.')) });
  const program = section('program', path.el);

  // Step 5.
  const { kinds, owners } = countRules(rattle.rule_index);
  const many = section('many',
    h('p', { class: 'gd-wide' }, 'The other 875 are made in the same way: a short function, one or more rules, and a proof for every combination of inputs. The other pages of this site call a program a ', term('component'), ', and a function with its rules a ', term('contract'), '. None of the 877 has a ', term('precondition'), ', a condition that limits a proof to some of the inputs.'),
    kindFigure(kinds),
    h('div', { class: 'gd-folds' },
      fold('How many contracts each component calls', { note: `${owners.at(-1).total} to ${owners[0].total}` }, componentFigure(owners, { navigate })),
      fold('What happens when the code of a function is replaced by wrong code', { note: 'two experiments' },
        h('p', { class: 'gd-wide' }, 'If a rule allowed any answer, Rattle would accept any code for it, and the proof would tell you nothing. Two experiments replaced the functions with wrong ones to look for rules like that.'),
        h('div', { class: 'gd-teeth' },
          h('div', {}, constantFigure(), h('p', { class: 'gd-note' }, 'Rattle was run on every one of these and accepted none, so no rule allows the same fixed answer for every input. The other 15 functions return the number of a step in a process and were not tried.')),
          h('div', {}, changeFigure(), h('p', { class: 'gd-note' }, 'For this experiment the website’s own code ran the copies on many inputs and compared each answer with the rule. Rattle was not run. The mistake on line ', String(line), ' in section 3 is one of the 574. The 107 may give the same answers as the original everywhere, or a wrong one on an input that was not tried.'))))));

  // Step 6.
  const limit = (what, ...more) => fold(what, {}, h('p', {}, ...more));
  const limits = section('limits',
    h('p', { class: 'gd-wide' }, 'Rattle proved the 877 short functions. It did not prove the Python programs that call them. In this project 16 larger computations are also proved, in another language called Dafny.'), linesFigure(),
    h('div', { class: 'gd-folds gd-limits' },
        limit('The Python before and after each call has tests and no proof', withTerms('This is the code that reads the files, works out the values to pass and uses the answer. The 88 programs contain 2,978 {function|Python functions}, and 615 of them call a proved function. None of the 2,978 is proved itself, and no program is proved {endtoend|from start to finish}.')),
        limit('For 250 of the functions, tested Python first turns a value into whole numbers or true and false', withTerms('A Rattle function here takes only whole numbers and true or false. For 250 of the functions, the {predicate|compiled predicates}, tested Python code first turns some other value, such as a decimal number, into those. If it is given a value it can’t turn into them, the program runs the line of Python that the function was written from, and doesn’t use the proved function.')),
        limit('The script that writes the Python copies has no proof', withTerms('The copies it wrote were run on all 4,816 worked examples. On 46,568 inputs their answers were also compared with those of the {backend|compiled library}, the version Rattle itself builds, which the programs use instead on a Mac if you build it.')),
        limit('Nobody has proved that Rattle itself has no errors', [...withTerms('Rattle is a research preview. An error in the code that reads a function, in the code that checks a proof or in its libraries of logic could let a wrong function through. The proof is also about {mir}, a form of the function from before it becomes machine code, so an error in the last step to machine code would not be found. Rattle’s '), out(THREATS, 'threat model'), ' lists the faults its authors know of.']),
        limit('A rule can be wrong for its program, and the proof still succeeds', 'Rattle proves that the code follows the rule. The project has no record of anyone from outside reviewing the rules. In many of the true-or-false functions the rule and the code state the same condition, so a mistake in that condition would be in both.'),
        limit('162 of the functions ran only in tests', 'The 88 programs contain calls to 824 of the functions. Each program can be run again on inputs stored with it, and those runs called 662 of them. The other 162 ran only in tests. This was counted once, on an earlier version of the project.'),
        limit('The automatic tests on GitHub don’t run Rattle again', ['When somebody proposes a change on GitHub, those tests compare the saved record of the proofs with the files, and fail if a proved file has changed since. ', h('a', { href: '/guide#run', 'data-route': '' }, 'Section 7'), ' has the command that proves all 877 again.'])),
    h('p', { class: 'gd-more' }, guide('What is proved and what is trusted'), ' gives the file or command behind each of these.'));

  // Step 7.
  const given = () => FACTS.map((f) => (report.state[f.name] ? 'True' : 'False')).join(', ');
  const repo = source?.repository || 'https://github.com/wcook04/practical-formal-verification', commit = source?.commit || 'main';
  const run = section('run',
    h('div', { class: 'gd-runs' },
      commandBlock({ title: 'Run the function on this report', needs: 'Needs git and Python 3.11 or newer.', live: (redraw) => report.hear(redraw),
          text: () => `git clone ${repo}.git\ncd ${repo.split('/').pop()}\ngit fetch origin ${commit}\ngit checkout ${commit}\nPYTHONPATH=src python3 -c 'from plectis.rattle import decide; print(decide("${REPORT}", ${given()}))'`,
          result: h('p', { class: 'gd-run__out' }) }),
      filmFigure({ size: 'mid', kind: 'Short video', title: 'Formal verification in brief', url: 'https://www.youtube.com/watch?v=pxpqpvvHNkQ', still: 'site-short-plectis-verification', seconds: 117, text: null })),
    h('div', { class: 'gd-folds' },
      fold('Run every worked example', { note: 'any computer' }, commandBlock({ label: 'Run every worked example', needs: 'Run this in the folder the first command made. It runs all 4,816 worked examples. It also writes the Python copies again from the Rattle functions and stops if they differ from the stored ones. It doesn’t run Rattle.', text: () => 'python3 -B scripts/check/check_rattle.py' })),
      fold('Prove all 877 again', { note: 'a Mac with an Apple chip' }, commandBlock({ label: 'Prove all 877 again', needs: 'Needs a Mac with an Apple chip, git, curl and Python 3.11 or newer. The first lines download a version of Rattle for the Mac, published by the GitHub user xymoxy, and stop if the file isn’t the expected one.',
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
          result: h('p', { class: 'gd-run__out' }, 'The last line it prints counts 824 “component decisions”, the functions called in the 88 programs, and 53 “additional rules”, the functions in code they share. It ends with “fresh”, which means that Rattle ran and proved them again. The file ', out(sourceUrl('formal/rattle/verification.json'), 'verification.json'), ' records the run that proved them.') })),
      fold('Prove the 16 larger computations', { note: 'Dafny 4.11.0' }, commandBlock({ label: 'Prove the 16 larger computations', needs: withTerms('These are written in {dafny|Dafny}, another language that comes with a program for proving code. One works out which saved results must be computed again after a change. This needs Dafny 4.11.0. Put the path to your copy in both lines.'), text: () => 'make verify-operations DAFNY=/absolute/path/to/dafny\nmake verify-components DAFNY=/absolute/path/to/dafny' }))));

  const door = (href, title, text) => h('a', { class: 'gd-door', href, 'data-route': '' }, h('b', {}, title), h('span', {}, text));
  // On a phone each word opens its meaning; elsewhere they all show at once.
  const phone = matchMedia('(max-width: 700px)'), terms = h('div', {});
  const listTerms = () => put(terms, termList({ fold: phone.matches }));
  listTerms();
  phone.addEventListener('change', listTerms);
  const end = h('div', { class: 'gd-end' },
    h('nav', { class: 'gd-doors', 'aria-label': 'Where to go next' },
      door('/', 'The map', 'All 877 contracts and 88 components in one drawing.'),
      door('/catalogue', 'The components', 'What each of the 88 programs does, and what is proved in it.'),
      door('/contracts', 'The contracts', 'Search the 877 rules; change an input or a symbol in any of them.')),
    fold('Words used on this site', { id: 'terms', note: `${Object.keys(TERMS).length} words` }, terms));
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
