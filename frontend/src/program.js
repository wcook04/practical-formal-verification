// A component's Python as a figure draws it: its files, every listed function
// with its first and last line, and each proved contract at the line that
// calls it. Pure data in, pure data out; the drawing is in
// views/programfigure.js and the tests in tests/program.test.mjs.

import { functionEnd, lineFacts } from './programpaint.js';
import { rowId } from './rattle.js';

/** "outer.inner" as its own name and the function it stands inside. */
export function nameParts(name) {
  const parts = String(name || '').split('.');
  return { own: parts.at(-1), inside: parts.length > 1 ? parts.slice(0, -1).join('.') : null };
}

/** An address for a function: letters, digits, dots and underscores only. */
export const fnId = (row) => `fn-${String(row.name).replace(/[^A-Za-z0-9_.-]/g, '-')}${row.twin ? `.${row.line}` : ''}`;

const CAPITALS = { mcp: 'MCP', json: 'JSON', jsonl: 'JSONL', sha: 'SHA', id: 'ID', ids: 'IDs', url: 'URL', dag: 'DAG', sql: 'SQL', sqlite: 'SQLite', lean: 'Lean', python: 'Python', api: 'API', erdos: 'Erdős', utf8: 'UTF-8', cli: 'CLI', ast: 'AST', sota: 'SOTA' };
/** A contract's name as words: "body_<component>_cached_floor" as "Cached floor". */
export function contractTitle(name, componentId = '') {
  const words = (shortContract(name, componentId) ?? name).split('_').filter(Boolean).map((w) => CAPITALS[w] ?? w);
  const text = words.join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The test a yes-or-no helper makes, as Python writes it: every such helper
 * is one `return` of one expression. Short ones on one line; long ones keep
 * their own line breaks. Null when the function is anything else.
 * `facts` are the file's own, when they are at hand.
 */
export function predicateTest(lines, line, facts = lineFacts(lines.join('\n'))) {
  const end = functionEnd(facts, line);
  let at = line - 1;
  while (at < end && !/:\s*(#.*)?$/.test(lines[at])) at += 1;
  const body = lines.slice(at + 1, end).join('\n').replace(/^\s*("{3}|'{3})[\s\S]*?\1\s*/, '');
  if (!/^\s*return\b/.test(body) || (body.match(/^\s*return\b/gm) || []).length !== 1) return null;
  let text = body.replace(/^\s*return\s*/, '').trimEnd();
  const wrapped = text.startsWith('(') && text.endsWith(')') && closes(text) === text.length - 1;
  if (wrapped) text = text.slice(1, -1).replace(/^\s*\n/, '').trimEnd();
  const one = text.trim().replace(/,?\s*\n\s*(?=[)\]}])/g, '').replace(/([([{])\s*\n\s*/g, '$1').replace(/\s*\n\s*/g, ' ');
  if (one.length <= 110) return one;
  const rows = text.split('\n').filter((l) => l.trim());
  const pad = Math.min(...rows.map((l) => l.match(/^ */)[0].length));
  return rows.map((l) => l.slice(pad)).join('\n');
}
// Where the bracket that opens the text closes, strings skipped.
function closes(text) {
  let depth = 0, quote = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) { if (c === '\\') i += 1; else if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c; else if ('([{'.includes(c)) depth += 1; else if (')]}'.includes(c) && (depth -= 1) === 0) return i;
  }
  return -1;
}

/** The component's own file: its record names it as a path or as a Python module. */
export function runnerPath(runner) {
  if (!runner) return null;
  const at = runner.split('#')[0];
  return at.includes('/') ? at : `src/${at.replace(/\./g, '/')}.py`;
}

/**
 * One component as a figure draws it. `files` are its Python files one after
 * another; `functions` the listed ones and every other one that calls a
 * contract, with first and last line; `items` its contracts and Dafny
 * computations, each at the line that calls it. `texts` maps a path to the
 * file's text; without it a function ends where the next begins.
 */
export function programModel(rattle, { componentId = '', texts = {}, proofs = [] } = {}) {
  const rules = rattle?.rules || [], listed = rattle?.functions || [];
  const byName = new Map(rules.map((r) => [r.name, r]));
  const callers = new Set(listed.flatMap((f) => f.contracts || []));
  const own = runnerPath(rattle?.runner) || rules.find((r) => callers.has(r.name))?.source || rules[0]?.source || null;
  const paths = [...new Set([own, ...rules.map((r) => r.source), ...proofs.map((p) => p.ref.split('#')[0])].filter(Boolean))];
  const functions = listed.map((f) => ({ ...f, file: own, listed: true, contracts: [...(f.contracts || [])] }));
  const files = paths.map((path) => {
    const facts = typeof texts[path] === 'string' ? lineFacts(texts[path]) : null;
    return { path, name: path.split('/').pop(), facts, text: facts ? facts.text.split('\n') : null };
  });
  const fileOf = new Map(files.map((f) => [f.path, f]));
  // Its record gives the line of the call; the text gives the function's own first line.
  const defined = (path, name, before = Infinity) => {
    const is = new RegExp(`^\\s*(?:async\\s+)?def\\s+${nameParts(name).own}\\b`);
    let at = null;
    fileOf.get(path)?.text?.forEach((l, i) => { if (i < before && (at === null || before < Infinity) && is.test(l)) at = i + 1; });
    return at;
  };
  const caller = (path, name, line) => {
    const at = defined(path, name, line || Infinity) ?? line ?? 1;
    let f = functions.find((x) => x.file === path && nameParts(x.name).own === nameParts(name).own && x.line <= (line || at));
    if (!f || (!f.listed && f.line !== at)) functions.push(f = { name, line: at, file: path, listed: false, contracts: [] });
    return f;
  };
  // A contract called from a function the list does not hold is still called
  // from somewhere: its record names the function and the line.
  for (const r of rules) if (!callers.has(r.name)) { const f = caller(r.source, r.symbol || r.name, r.line); if (!f.contracts.includes(r.name)) f.contracts.push(r.name); }
  for (const p of proofs) {
    const [path, name] = p.ref.split('#');
    const f = caller(path, name);
    (f.proofs ??= []).push(p.id);
  }
  const names = new Map();
  for (const f of functions) names.set(f.name, (names.get(f.name) || 0) + 1);
  for (const f of functions) { if (names.get(f.name) > 1) f.twin = true; f.key = fnId(f); }
  for (const file of files) {
    file.functions = functions.filter((f) => f.file === file.path).sort((a, b) => a.line - b.line);
    file.functions.forEach((f, i) => { f.end = file.facts ? functionEnd(file.facts, f.line) : Math.max(f.line, (file.functions[i + 1]?.line ?? f.line + 12) - 1); });
    file.lines = file.facts ? file.facts.runs.length : Math.max(1, ...file.functions.map((f) => f.end));
  }
  const items = [];
  for (const r of rules) {
    const file = fileOf.get(r.source) ?? files[0];
    const from = functions.filter((f) => f.file === file.path && f.contracts.includes(r.name));
    const fn = from.find((f) => r.line >= f.line && r.line <= f.end) ?? from[0];
    // A yes-or-no test is a whole function that is itself the contract's rule.
    const line = r.line; // Where the call begins, or the first line of a compiled predicate: the number every page gives.
    items.push({ key: rowId(r.name), name: r.name, title: contractTitle(r.name, componentId), kind: r.kind, question: r.question || '', claim: r.claim, line, file, fn, rule: r });
  }
  for (const p of proofs) { const fn = functions.find((f) => f.proofs?.includes(p.id)); items.push({ key: 'at-dafny', name: p.id, title: p.title, kind: 'dafny', question: p.question || '', claim: p.claim, line: fn.line, file: fileOf.get(fn.file), fn, proof: p }); }
  items.sort((a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.line - b.line);
  for (const it of items) if (it.fn) (it.fn.items ??= []).push(it);
  return { files, functions: files.flatMap((f) => f.functions), items, byName, lines: files.reduce((n, f) => n + f.lines, 0), drawn: files.every((f) => f.facts), listed: listed.length };
}

/** What a reader can ask the drawing to light, each with the functions it finds. */
export const ASKS = [
  ['calls', 'call something proved', (f) => Boolean(f.items?.length)],
  ['loops', 'have a loop', (f) => f.loops > 0],
  ['files', 'read or write files', (f) => ['file_read', 'file_open', 'file_write', 'file_copy', 'file_cleanup', 'file_observe'].some((k) => f.effects?.[k])],
  ['process', 'run another program', (f) => Boolean(f.effects?.process)],
  ['clock', 'read the clock', (f) => Boolean(f.effects?.clock)],
  ['load', 'load code or settings', (f) => Boolean(f.effects?.module_load || f.effects?.environment_read)],
];
export function asksFor(functions) {
  return ASKS.map(([id, words, test]) => ({ id, words, keys: functions.filter(test).map((f) => f.key) })).filter((a) => a.keys.length);
}

const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const PART_WORDS = {
  field_read: ['record field read', 'record fields read'], index_read: ['item taken by position or key', 'items taken by position or key'],
  attribute_read: ['attribute read'], decode: ['text turned into data', 'texts turned into data'],
  file_read: ['file read'], file_open: ['file opened', 'files opened'], file_write: ['file written', 'files written'], file_observe: ['check for a file', 'checks for a file'],
  file_copy: ['file copied', 'files copied'], file_cleanup: ['file deleted', 'files deleted'], process: ['program started', 'programs started'], clock: ['clock reading'], module_load: ['code file loaded', 'code files loaded'], environment_read: ['setting read', 'settings read'],
};
/** What one function's text contains, as a list of counted parts. */
export function partWords(f) {
  const out = [];
  if (f.loops) out.push(plural(f.loops, 'loop'));
  if (f.conditionals) out.push(plural(f.conditionals, 'condition'));
  for (const given of [f.effects || {}, f.reads || {}]) for (const id of Object.keys(PART_WORDS)) if (given[id]) out.push(plural(given[id], ...PART_WORDS[id]));
  return out;
}

/** Round axis marks from 0 to `last`, about `want` of them. */
export function lineTicks(last, want = 7) {
  const rough = Math.max(1, last) / want;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * unit).find((s) => s >= rough));
  const out = [];
  for (let v = 0; v <= last; v += step) out.push(v);
  return out;
}

/** A contract's name without the part that only repeats the component's own ID. */
export function shortContract(name, componentId) {
  const lead = `body_${componentId}_`;
  return name.startsWith(lead) && name.length > lead.length ? name.slice(lead.length) : null;
}

/**
 * The section being read, for an "On this page" bar: the last whose top has
 * passed the reading line; at the foot of the page the last one, since a
 * short last section can never reach the line. `held` is the entry the
 * reader just pressed, kept until they scroll by hand.
 */
export function currentSection(tops, { line, atEnd = false, held = null } = {}) {
  if (held !== null && tops[held] !== undefined) return held;
  if (!tops.length) return -1;
  if (atEnd) return tops.length - 1;
  let at = -1;
  tops.forEach((top, i) => { if (top !== null && top <= line) at = i; });
  return at;
}

/**
 * What a component does, in the words every page uses. `opening` is its one
 * checked sentence, `does`; for a record without one, the first two sentences
 * of its plain description, or its one-line summary. `rest` is what remains
 * to be said after that, once.
 */
export function openingWords(component, does = component?.does) {
  const plain = (component?.plain || '').trim(), summary = component?.summary || '';
  if (does && does !== summary) return { opening: does, rest: plain || summary };
  if (!plain) return { opening: summary, rest: '' };
  const said = plain.split(/(?<=[.?!]) +(?=[A-Z])/);
  return { opening: said.slice(0, 2).join(' '), rest: said.slice(2).join(' ') };
}

/** The words over a program's contracts: how many questions it answers, and which prover proved the answers. Null when a contract has no question. */
export function asksWords(items) {
  const n = items.filter((i) => i.kind !== 'dafny').length, dafny = items.length - n;
  if (!n || items.some((i) => i.kind !== 'dafny' && !i.question)) return null;
  return { head: n === 1 ? '1 question' : `${n} questions`, rest: ` answered by functions proved in Rattle${dafny ? `, ${dafny} in Dafny` : ''}` };
}

/**
 * A contract as its file has it, without the comment over it: `text` from
 * `fn` on, and each `ensures` clause on one line, exactly as written.
 */
export function sourceRules(source) {
  const all = String(source || '').replace(/\s+$/, ''), at = all.search(/^fn\s/m);
  const text = at < 0 ? all : all.slice(at), clauses = [];
  const start = /^[ \t]*ensures\b[^{\n]*\{/gm;
  for (let m = start.exec(text); m; m = start.exec(text)) {
    let depth = 0, i = m.index + m[0].length - 1;
    for (; i < text.length; i += 1) { if (text[i] === '{') depth += 1; else if (text[i] === '}' && (depth -= 1) === 0) break; }
    clauses.push(text.slice(m.index, i + 1).replace(/\s+/g, ' ').trim());
    start.lastIndex = i;
  }
  return { text, clauses };
}

const RESULTS = [[/_fixture_acceptance$/, 'Acceptance on the saved examples'], [/_validation_receipt$/, 'Checks made on the run'], [/_board$/, 'Summary of the run'], [/_result$/, 'Result of the run']];
/** What a saved result holds, in words, so that several of one day can be told apart: its file is named `<component>_<what>.json`. */
export function resultName(ref, componentId) {
  const file = String(ref || '').split('/').pop().replace(/\.jsonl?$/, '');
  if (file.startsWith(`${componentId}_`)) for (const [end, words] of RESULTS) if (`${componentId}${file.match(end)?.[0] ?? '?'}` === file) return words;
  const own = (file.startsWith(`${componentId}_`) ? file.slice(componentId.length + 1) : file).split('_').filter((w) => w && !/^v\d+$/.test(w)).map((w) => CAPITALS[w] ?? w).join(' ');
  return own.charAt(0).toUpperCase() + own.slice(1);
}
