// Code as an editor shows it, for the guide: a mono grid with line numbers,
// VS Code's colours (tokens in app.css, --vs-*), folded lines, and a place at
// the end of each line for the value it has just given. The word classes
// follow views/contractparts.js rattleLine; this copy also colours Python's
// def and return, and lets a line carry marks.

import { h, put } from './dom.js';

const WORDS = {
  rattle: { keyword: new Set('fn ensures requires let true false cond not mut'.split(' ')), control: new Set('if else return'.split(' ')), type: new Set(['u32', 'bool']), fn: new Set('eqb leb ltb min saturating_add'.split(' ')) },
  python: { keyword: new Set('def and or not is in None True False lambda'.split(' ')), control: new Set('if else return for'.split(' ')), type: new Set(['int', 'str', 'bool', 'float']), fn: new Set(['min', 'abs']) },
};
const TOKEN = /(\/\/.*$|#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+\b)|(≡|≤|≥|→|->|&&|\|\||!=|==|<=|>=|[-+*<>!=])|([A-Za-z_]\w*)|(\s+)|(.)/gmu;

/** One line as coloured spans. `lang` is "rattle", "python" or "plain". */
export function codeWords(line, lang = 'rattle') {
  if (lang === 'plain') return [line];
  const known = WORDS[lang], out = [];
  for (const m of line.matchAll(TOKEN)) {
    const [tok, comment, str, num, op, word] = m;
    const calls = word && line[m.index + tok.length] === '(';
    const cls = comment ? 'c' : str ? 's' : num ? 'n' : op ? 'o'
      : word ? (known.control.has(word) ? 'x' : known.keyword.has(word) ? 'k' : known.type.has(word) ? 't' : known.fn.has(word) || calls ? 'f' : 'v') : '';
    out.push(cls ? h('span', { class: `vs-${cls}` }, tok) : tok);
  }
  return out;
}

/**
 * A block of code. `rows` are { no, text } lines, or { fold, words } for
 * lines not shown. Returns { el, row(no), light(list), note(no, words) }.
 */
export function codePane({ rows, lang = 'rattle', label, wrap = false, className = '' }) {
  const byNo = new Map();
  const make = (r) => {
    if (r.fold) return h('span', { class: 'gd-code__row gd-code__row--fold' }, h('span', { class: 'gd-code__no', 'aria-hidden': 'true' }, '…'), h('span', { class: 'gd-code__text' }, r.words));
    const note = h('span', { class: 'gd-code__note' });
    const text = h('span', { class: 'gd-code__text' }, r.nodes || codeWords(r.text, lang));
    const row = h('span', { class: `gd-code__row${r.cls ? ` ${r.cls}` : ''}`, 'data-no': r.no }, h('span', { class: 'gd-code__no', 'aria-hidden': 'true' }, String(r.no)), text, note);
    byNo.set(r.no, { row, note, text });
    return row;
  };
  const el = h('pre', { class: `gd-code${wrap ? ' gd-code--wrap' : ''} ${className}`.trim(), tabindex: '0', role: 'region', 'aria-label': label }, h('code', {}, rows.map(make)));
  return {
    el, row: (no) => byNo.get(no)?.row || null, text: (no) => byNo.get(no)?.text || null,
    light(list) { for (const [no, r] of byNo) r.row.classList.toggle('is-on', list.includes(no)); },
    ran(list) { for (const [no, r] of byNo) r.row.classList.toggle('is-past', list.includes(no)); },
    note(no, words) { const r = byNo.get(no); if (r) put(r.note, words || null); },
    clearNotes() { for (const r of byNo.values()) put(r.note); },
  };
}

/** Lines `from` to `to` of a text whose first line has number `start`, moved left by the spaces they share. */
export function linesOf(lines, start, from = start, to = start + lines.length - 1, shift = 0) {
  return lines.slice(from - start, to - start + 1).map((text, i) => ({ no: from + i, text: text.slice(shift) }));
}
