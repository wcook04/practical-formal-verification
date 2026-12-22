// Dafny on the page, in the editor look of the rest of the site: line
// numbers, VS Code's colours, and every name that the served source declares
// opening its own declaration, as "peek definition" does in an editor.

import { h } from './dom.js';
import { openPopover } from './glossary.js';
import { flush, splitChange, tokens } from './proof-source.js';

/** The words of one line. With a `book`, a name it declares is a button. */
export function codeWords(line, { book = null, name = '', own = '' } = {}) {
  return tokens(line, name).map(([cls, text]) => {
    if (cls === 'name') {
      const d = book?.find(text);
      return d && text !== own ? peek(text, d, book) : text;
    }
    return cls ? h('span', { class: cls }, text) : text;
  });
}

let timer = 0;
function peek(text, d, book) {
  const el = h('button', { type: 'button', class: `pf-name tok-f`, 'aria-expanded': 'false', title: null, 'aria-label': `${text}: show its definition` }, text);
  const open = (pinned) => {
    const lines = book.read(d);
    if (!lines) return;
    openPopover(el, h('div', { class: 'pf-peek' }, h('p', { class: 'pf-peek__head' }, h('strong', {}, `${d.kind} ${d.name}`), h('span', {}, `${d.file.split('/').pop()}, ${d.start === d.end ? `line ${d.start}` : `lines ${d.start} to ${d.end}`}`)),
      codeLines(lines, { start: d.start, name: d.name })), { pinned });
  };
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { clearTimeout(timer); timer = setTimeout(() => el.isConnected && open(false), 350); } });
  el.addEventListener('pointerleave', () => clearTimeout(timer));
  el.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(timer); open(true); });
  return el;
}

/** Numbered lines of code. `lit` is a function of the line number giving a class. */
export function codeLines(lines, { start = 1, name = '', book = null, own = '', label = 'Dafny code', lit = null, level = true, numbers = null } = {}) {
  const shown = level ? flush(lines) : lines;
  return h('pre', { class: 'dafny pf-code', tabindex: '0', 'aria-label': label }, h('code', {}, shown.map((line, i) => {
    const n = numbers ? numbers[i] : start + i;
    const inner = line.match(/^ */)[0].length;
    return h('span', { class: `dafny__line${lit?.(n) ? ` ${lit(n)}` : ''}`, 'data-n': n },
      h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(n)),
      h('span', { class: 'dafny__text', style: `--in:${inner}ch` }, line ? codeWords(line, { book, name, own }) : ' '));
  })));
}

/** One changed line of a broken copy as the two rows of a diff, the changed words marked. */
export function diffRows(change) {
  const row = (sign, n, parts, cls) => h('span', { class: `dafny__line pf-diff ${cls}` },
    h('span', { class: 'pf-diff__sign', 'aria-label': sign === '−' ? 'proved line' : 'line of the broken copy' }, sign),
    h('span', { class: 'dafny__no', 'aria-hidden': 'true' }, String(n)),
    h('span', { class: 'dafny__text' }, parts));
  const clean = (t) => String(t).replace(/\s*\/\/ MUTANT:.*$/, '').replace(/ \/\* MUTANT:[^*]*\*\//, '');
  const words = (t) => codeWords(t);
  const was = change.original == null ? null : clean(change.original).trim(), now = change.mutated == null ? null : clean(change.mutated).trim();
  if (was === null || now === null) {
    return [was === null ? row('+', change.line, h('mark', {}, words(now)), 'pf-diff--now') : row('−', change.line, h('mark', {}, words(was)), 'pf-diff--was')];
  }
  const [head, a, b, tail] = splitChange(was, now);
  return [row('−', change.line, [words(head), a ? h('mark', {}, words(a)) : null, words(tail)], 'pf-diff--was'),
    row('+', change.line, [words(head), b ? h('mark', {}, words(b)) : null, words(tail)], 'pf-diff--now')];
}
