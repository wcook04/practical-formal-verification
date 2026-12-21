// The Python round a contract: the function that calls it, cut to the lines
// that matter and unfolded on request, and the Python version that runs. The
// first half reads text and touches no page; the second half draws.

import { h } from './dom.js';
import { num } from './instrument-words.js';

const KEYWORDS = new Set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False'.split(' '));
const TOKEN = /(#.*$)|((?:\b[rbfuRBFU]{1,2})?(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'))|(\b\d[\d_.]*\b)|([A-Za-z_]\w*)|(\s+)|(.)/gmu;

/** Which lines lie inside a triple-quoted string: true from the line it opens on to the line it closes on. */
export function quotedLines(lines) {
  const out = new Array(lines.length).fill(false);
  let open = null;
  lines.forEach((line, i) => {
    let at = 0;
    if (open) out[i] = true;
    for (;;) {
      if (open) {
        const end = line.indexOf(open, at);
        if (end < 0) return;
        at = end + 3;
        open = null;
      }
      const m = /"""|'''|#|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
      m.lastIndex = at;
      let hit = m.exec(line);
      while (hit && hit[0] !== '"""' && hit[0] !== "'''" && hit[0] !== '#') hit = m.exec(line);
      if (!hit || hit[0] === '#') return;
      open = hit[0];
      at = hit.index + 3;
      out[i] = true;
    }
  });
  return out;
}

/** The line on which the brackets opened from line `from` are closed again. */
function statementEnd(lines, from) {
  let depth = 0;
  for (let i = from; i < Math.min(lines.length, from + 60); i += 1) {
    const bare = lines[i].replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#.*$/g, '');
    for (const c of bare) depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
    if (depth <= 0) return i;
  }
  return from;
}

/**
 * The function round one line of a file, as rows { no, text, quoted, call }
 * and folds { from, to }. Line numbers count from 1. A short function is given
 * whole; of a long one, its first lines and those round the call are open,
 * about `target` lines in all.
 */
export function callerOf(text, functions, line, { target = 20 } = {}) {
  const lines = text.replace(/\n$/, '').split('\n');
  const inside = functions.filter(([a, b]) => a <= line && line <= b).sort((a, b) => b[0] - a[0])[0];
  let from = inside ? inside[0] - 1 : Math.max(0, line - 1 - 6), to = inside ? inside[1] - 1 : Math.min(lines.length - 1, line - 1 + 6);
  const def = from;
  while (inside && from > 0 && /^\s*@/.test(lines[from - 1])) from -= 1;
  const quoted = quotedLines(lines);
  const callEnd = Math.min(to, statementEnd(lines, line - 1)), headEnd = inside ? Math.min(to, statementEnd(lines, def)) : from;
  const isDef = inside && line - 1 === def;
  const near = Math.max(3, Math.floor((target - (headEnd - from + 1) - (callEnd - line + 2)) / 2));
  const open = (i) => to - from < Math.max(24, target + 6) || i <= headEnd || (i >= line - 1 - near && i <= callEnd + near);
  const rows = [];
  const indent = Math.min(...lines.slice(from, to + 1).filter((l) => l.trim()).map((l) => l.search(/\S/)));
  for (let i = from; i <= to; i += 1) {
    const row = { no: i + 1, text: lines[i].slice(indent), quoted: quoted[i], call: !isDef && i >= line - 1 && i <= callEnd };
    if (open(i)) { rows.push(row); continue; }
    let last = rows.at(-1);
    if (!last?.fold) rows.push((last = { fold: [] }));
    last.fold.push(row);
  }
  // A fold of one or two lines saves nothing.
  return { name: inside?.[2] ?? null, from: from + 1, to: to + 1, rows: rows.flatMap((r) => (r.fold && r.fold.length < 3 ? r.fold : [r])) };
}

/** One line of Python in the editor's colours. */
export function pythonLine(line, { quoted = false, names = [] } = {}) {
  if (quoted) return [h('span', { class: 'tok-s' }, line)];
  // The arrow before a result type stays in one piece where the line wraps.
  const arrow = line.lastIndexOf('->');
  if (/^\s*(?:async )?def |^\s*\)/.test(line) && arrow > 0) return [...paint(line.slice(0, arrow), names), h('span', { class: 'ins-arrow' }, '->'), ...paint(line.slice(arrow + 2), names)];
  return paint(line, names);
}
function paint(line, names) {
  return [...line.matchAll(TOKEN)].map(([tok, comment, str, number, word]) => {
    const own = str ? names.includes(str.slice(1, -1)) : names.includes(word);
    const cls = own ? 'ins-own' : comment ? 'tok-c' : str ? 'tok-s' : number ? 'tok-n' : word && KEYWORDS.has(word) ? 'tok-k' : '';
    return cls ? h('span', { class: cls }, tok) : tok;
  });
}

/** Rows of callerOf in the editor, with a button in place of each fold. */
export function pythonBlock(rows, { label, names = [] }) {
  const lineOf = (r) => h('span', { class: `dafny__line${r.call ? ' is-call' : ''}` }, h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(r.no)), h('span', { class: 'dafny__text' }, pythonLine(r.text, { quoted: r.quoted, names })));
  const code = h('code', {});
  rows.forEach((r) => {
    if (!r.fold) { code.append(lineOf(r)); return; }
    const button = h('button', { type: 'button', class: 'ins-fold', onclick: () => {
      const lines = r.fold.map(lineOf);
      button.replaceWith(...lines);
      lines[0].tabIndex = -1;
      lines[0].focus({ preventScroll: true });
    } }, h('span', { 'aria-hidden': 'true' }, '⋯'), `Show ${num(r.fold.length)} more lines`);
    code.append(button);
  });
  return h('pre', { class: 'dafny rt-code ins-py', 'aria-label': label }, code);
}

