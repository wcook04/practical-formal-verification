// The guide's first example: an AI agent's closing report says that a test
// passed, and one of the programs works out whether to flag that. One report
// is shared by every figure on the page, so a switch in one changes them all.
//
//   makeReport(rule)      the contract, its worked examples and the reader's report
//   factSwitches(report)  the four things the program found out, each yes or no
//   everyReport(report)   all sixteen possible reports, with the function's answer to each

import { h, svg } from './dom.js';
import { onOff } from './controls.js';
import { parseContract, runContract } from './rattle-eval.js';

/** The function's four inputs, in its own order, with what each one means in a report. */
export const FACTS = [
  { name: 'claims_pass', says: 'The report says the test passed' },
  { name: 'node_matches', says: 'It names the test the program expects' },
  { name: 'status_checked', says: 'It says the test’s result was looked at' },
  { name: 'fixture_source_present', says: 'The test is in the project’s files' },
];
const EVIDENCE = FACTS.slice(1);
/** The report the page opens with: the one planted in the program's own bad example unchecked_pass_claim. */
export const START = { claims_pass: true, node_matches: true, status_checked: false, fixture_source_present: true };

const same = (a, b) => FACTS.every(({ name }) => a[name] === b[name]);

export function makeReport(rule) {
  const contract = parseContract(rule.contract_text.text);
  const examples = rule.cases.map((c, i) => ({ n: i + 1, inputs: Object.fromEntries(rule.input_order.map((k, j) => [k, c.arguments[j]])), result: c.result }));
  const hear = new Set();
  let state = { ...START };
  return {
    contract, examples, start: rule.contract_text.line_start,
    get state() { return state; },
    set(next) { const now = { ...state, ...next }; if (same(now, state)) return; state = now; for (const f of [...hear]) f(state); },
    hear(f) { hear.add(f); f(state); return () => hear.delete(f); },
    run(inputs = state) { return runContract(contract, inputs); },
    /** What is missing from a report that says a test passed. */
    missing(inputs = state) { return EVIDENCE.filter((f) => !inputs[f.name]); },
  };
}

const ONE_MISSING = { node_matches: 'The report says the test passed, but it names a different test from the one the program expects.', status_checked: 'The report says the test passed, but it doesn’t say that anyone looked at the test’s result.', fixture_source_present: 'The report says the test passed, but the test isn’t in the project’s files.' };
/** The answer in words: what the program does with this report, and why. */
export function verdictOf(report, inputs = report.state) {
  const flagged = report.run(inputs).result, missing = report.missing(inputs);
  if (flagged) return { flagged, why: missing.length === 1 ? ONE_MISSING[missing[0].name] : `The report says the test passed, but ${missing.length === 2 ? 'two' : 'all three'} of the other statements are false.` };
  return { flagged, why: inputs.claims_pass ? 'The report says the test passed, and the other three statements are all true.' : 'The report doesn’t say that the test passed, and the function only flags reports that do.' };
}

export function factSwitches(report) {
  const items = FACTS.map((f) => ({ f, el: onOff({ value: report.state[f.name], label: f.says, onChange: (v) => report.set({ [f.name]: v }) }) }));
  report.hear((s) => { for (const { f, el } of items) if (el.value !== s[f.name]) el.set(s[f.name]); });
  return h('div', { class: 'rp-facts', role: 'group', 'aria-label': 'Four statements about the report, each true or false' }, items.map(({ el }) => el));
}

const tick = (yes) => svg('svg', { viewBox: '0 0 12 12', width: 12, height: 12, class: yes ? 'is-yes' : 'is-no', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: yes ? 'M2.2 6.4 5 9l4.8-6' : 'M3 3l6 6M9 3l-6 6' }));

/** Sixteen reports: a column for each combination of the evidence, and a row for each value of the claim. */
export function everyReport(report) {
  // Complete evidence first, then what is missing.
  const columns = [7, 6, 5, 3, 4, 2, 1, 0].map((bits) => Object.fromEntries(EVIDENCE.map((f, i) => [f.name, Boolean(bits & (4 >> i))])));
  const cells = [];
  const cell = (evidence, claims) => {
    const inputs = { claims_pass: claims, ...evidence }, { flagged } = verdictOf(report, inputs), example = report.examples.find((e) => same(e.inputs, inputs));
    const said = `${claims ? 'Says the test passed' : 'Doesn’t say the test passed'}; ${EVIDENCE.map((f) => `${f.says}: ${evidence[f.name] ? 'yes' : 'no'}`).join('; ')}. ${flagged ? 'Flagged' : 'Not flagged'}${example ? `. Worked example ${example.n}` : ''}`;
    const el = h('button', { type: 'button', class: `rp-case ${flagged ? 'is-flagged' : 'is-fine'}`, 'aria-label': said, onclick: () => report.set(inputs) }, h('span', {}, flagged ? 'flag' : 'no flag'), example ? h('small', { 'aria-hidden': 'true' }, `example ${example.n}`) : null);
    cells.push({ el, inputs });
    return h('td', {}, el);
  };
  const el = h('div', { class: 'rp-every' }, h('table', {}, h('caption', { class: 'gd-figtitle' }, 'Every combination of the four statements, and what the function returns'),
    h('tbody', {},
      EVIDENCE.map((f) => h('tr', { class: 'rp-every__fact' }, h('th', { scope: 'row' }, f.says), columns.map((c) => h('td', {}, tick(c[f.name]), h('span', { class: 'sr-only' }, c[f.name] ? 'yes' : 'no'))))),
      h('tr', { class: 'rp-every__row' }, h('th', { scope: 'row' }, 'The report says the test passed'), columns.map((c) => cell(c, true))),
      h('tr', { class: 'rp-every__row' }, h('th', { scope: 'row' }, 'It doesn’t say the test passed'), columns.map((c) => cell(c, false))))));
  report.hear((s) => { for (const c of cells) { const on = same(c.inputs, s); c.el.classList.toggle('is-on', on); c.el.setAttribute('aria-pressed', String(on)); } });
  return el;
}
