// The guide's first figure: how the whole project fits together, on one
// report. Four parts in the order things happen: an agent's report, the
// program that reads it, the proved function the program calls, and what the
// program then does. The reader changes the report; the rest is worked out.

import { h, put } from './dom.js';
import { codePane, codeWords, linesOf } from './guide-code.js';
import { EXCERPTS } from './guide-source.js';
import { term } from './glossary.js';
import { factSwitches, verdictOf } from './report.js';

const python = (v) => (v ? 'True' : 'False');

/** The function's body lines that ran for a report, by their numbers in the file. */
export const linesRun = (report, s) => report.run(s).steps.map((x) => report.start + x.line);

/** The values Python has at each line of the call. The second depends on the first, as in the program. */
export const callValues = (s) => ({ 313: python(s.claims_pass), 314: python(s.node_matches), 315: python(s.node_matches && s.status_checked), 316: python(s.fixture_source_present) });

export function makeRoute({ report, programHref, contractHref }) {
  const call = codePane({ lang: 'python', label: 'The program’s call, lines 311 to 317', rows: linesOf(EXCERPTS.call.lines, 311, 311, 317, 12) });
  const { lines } = report.contract, open = lines.indexOf('{');
  const ensures = lines.findIndex((l) => l.trim().startsWith('ensures'));
  const rule = codePane({ label: 'The rule', wrap: true, rows: [{ no: report.start + ensures, text: lines[ensures].trim() }] });
  const body = codePane({ label: 'The function’s body', wrap: true, rows: lines.slice(open + 1, lines.lastIndexOf('}')).map((text, i) => ({ no: report.start + open + 1 + i, text: text.slice(4) })) });
  const answer = h('div', { class: 'gd-route__answer', 'aria-live': 'polite' });
  const part = (n, title, ...content) => h('li', { class: 'gd-route__part' }, h('h2', { class: 'gd-route__title' }, h('span', { 'aria-hidden': 'true' }, String(n)), title), ...content);
  const el = h('ol', { class: 'gd-route' },
    part(1, 'An AI agent’s report', h('p', {}, 'In this made-up report, an AI agent says that a test passed. Change the report:'), factSwitches(report)),
    part(2, 'A program reads it', h('p', {}, h('a', { href: programHref, 'data-route': '' }, 'One of the 88 programs'), ' compares the report with the project’s files, then passes four values to a function:'), call.el),
    part(3, 'A proved function returns true or false', h('p', {}, 'The first box is its rule: true if the report says the test passed and any other statement is false. The second box is its code.'), rule.el, body.el,
      h('p', { class: 'gd-route__small' }, term('rattle', 'Rattle'), ' has proved that the code follows the rule for every combination of the four values. The shaded lines ran for this report. ', h('a', { href: contractHref, 'data-route': '' }, 'Open this function’s page'))),
    part(4, 'The program writes it down', answer));
  report.hear((s) => {
    const { flagged, why } = verdictOf(report);
    for (const [no, v] of Object.entries(callValues(s))) call.note(Number(no), v);
    body.light(linesRun(report, s));
    answer.classList.toggle('is-flagged', flagged);
    put(answer, h('p', { class: 'gd-route__big' }, flagged ? 'Flagged' : 'Not flagged'), h('p', {}, why),
      h('p', { class: 'gd-route__small' }, 'The function returned ', h('code', {}, codeWords(String(flagged))), flagged ? ', so the program adds this to its list of problems:' : ', so the program adds nothing to its list of problems.'),
      flagged ? h('blockquote', { class: 'gd-route__finding' }, EXCERPTS.call.lines.at(-1).trim().slice(1, -2)) : null);
  });
  return el;
}
