// The contract on /break as an editor shows it, with every symbol of the
// function's body that can be changed as a button. Pressing one puts the
// next symbol in its place, and pressing on past the last puts the proved
// one back. What became of each change that was tried stays marked there.
// The colours and the grid are the contract page's (assets/instrument.css).

import { h } from './dom.js';
import { tokensOf } from './rattle-eval.js';

const CONTROL = new Set(['if', 'else', 'return']), WORDS = new Set(['fn', 'ensures', 'let', 'true', 'false', 'cond', 'not']), CALLS = new Set(['leb', 'ltb', 'eqb', 'min']);
function paintOf(tokens, i, inputs) {
  const { t } = tokens[i];
  if (CONTROL.has(t)) return 'tok-ctl';
  if (WORDS.has(t)) return 'tok-k';
  if (t === 'u32' || t === 'bool') return 'tok-t';
  if (/^\d/.test(t)) return 'tok-n';
  if (CALLS.has(t) || tokens[i - 1]?.t === 'fn' || (/^\w/.test(t) && tokens[i + 1]?.t === '(' && !inputs.has(t))) return 'tok-f';
  return /^\w/.test(t) ? 'tok-v' : 'tok-o';
}
const FATE = { caught: 'fails a worked example', slipped: 'passes every worked example and breaks the rule', none: 'no input found that breaks the rule' };

/**
 * breakCode({ contract, start, changes, onChange })
 *   start     the line of the source file the text begins on
 *   onChange  (index of the change, or null for the proved function)
 *   onRules   the reader showed or hid the rules; two lines of rules or more
 *             start hidden, under a line that names them
 */
export function breakCode({ contract, start, changes, onChange, onRules = () => {} }) {
  const texts = contract.text.trimEnd().split('\n'), tokens = tokensOf(contract.text), inputs = new Set(contract.inputs.map((x) => x.name));
  const starts = texts.reduce((out, l) => { out.push(out.at(-1) + l.length + 1); return out; }, [0]);
  const bodyFrom = contract.body[0].line, bodyTo = contract.text.slice(0, contract.body.at(-1).end).split('\n').length - 1;
  const at = new Map(), symbols = [], lines = [];
  for (const m of changes) { if (!at.has(m.at)) at.set(m.at, []); at.get(m.at).push(m); }
  const els = new Map(), fates = new Map();
  let now = null, el = null;

  texts.forEach((line, n) => {
    const text = h('code', { class: 'dafny__text' });
    let from = starts[n];
    const upTo = (to) => { if (to <= from) return; const s = contract.text.slice(from, to), c = s.indexOf('//'); text.append(...(c < 0 ? [s] : [s.slice(0, c), h('span', { class: 'tok-c' }, s.slice(c))])); from = to; };
    tokens.forEach((k, i) => {
      if (k.line !== n) return;
      upTo(k.at);
      const cls = paintOf(tokens, i, inputs), list = at.get(k.at);
      if (list) {
        const word = h('span', { class: 'bk-sym__t' }, k.t), el = h('button', { type: 'button', class: `bk-sym ${cls}`, tabindex: '-1', onclick: () => press(k.at) }, word);
        els.set(k.at, { el, word, t: k.t, line: n, list });
        symbols.push(el);
        text.append(el);
      } else text.append(h('span', { class: cls }, k.t));
      from = k.at + k.t.length;
    });
    upTo(starts[n] + line.length);
    const inBody = n >= bodyFrom && n <= bodyTo;
    lines.push(h('div', { class: `dafny__line bk-line${inBody ? ' bk-line--body' : ''}${n > 0 && n < bodyFrom - 1 ? ' bk-line--rule' : ''}`, 'data-line': start + n, style: `--in:${line.match(/^ */)[0].length}ch` }, h('span', { class: 'dafny__no' }, String(start + n)), text));
  });
  // The comment over the function names its program, which the page says in words.
  for (let n = 0; n < texts.length && /^\s*\/\//.test(texts[n]); n += 1) lines[n].hidden = true;
  const firstRule = texts.findIndex((l) => /^\s*ensures\b/.test(l)), ruleLines = lines.filter((l, i) => i >= firstRule && l.classList.contains('bk-line--rule')), folds = contract.ensures.length > 1;
  const more = folds ? h('button', { type: 'button', class: 'bk-rules', 'aria-expanded': 'false', onclick: () => { showRules(more.getAttribute('aria-expanded') !== 'true'); onRules(); } }) : null;
  function showRules(on) {
    more.setAttribute('aria-expanded', String(on));
    more.textContent = `${on ? 'Hide' : 'Show'} its ${contract.ensures.length} rules, lines ${ruleLines[0].dataset.line} to ${ruleLines.at(-1).dataset.line}`;
    ruleLines.forEach((l) => { l.hidden = !on; });
  }
  if (more) showRules(false);
  // One Tab stop; the arrow keys go from symbol to symbol.
  if (symbols[0]) symbols[0].tabIndex = 0;
  el = h('div', { class: 'dafny bk-code', onkeydown: (e) => {
    const i = symbols.indexOf(e.target), by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (i < 0 || !by) return;
    e.preventDefault();
    const next = symbols[(i + by + symbols.length) % symbols.length];
    stop(next); next.focus();
  } }, more ? lines.flatMap((l) => (l === ruleLines[0] ? [more, l] : [l])) : lines);
  const stop = (next) => symbols.forEach((s) => { s.tabIndex = s === next ? 0 : -1; });

  /** The symbols that stand here in turn: the proved one, then each change. */
  function press(where) {
    const { list, el: button } = els.get(where), here = list.findIndex((m) => m.index === now);
    stop(button);
    onChange(here + 1 < list.length ? list[here + 1].index : null);
  }
  function label(e) {
    const here = e.list.findIndex((m) => m.index === now), next = e.list[here + 1], tried = e.list.filter((m) => fates.has(m.index)).map((m) => `${m.to || 'nothing'}: ${FATE[fates.get(m.index)]}`);
    e.el.setAttribute('aria-label', `${here < 0 ? e.t : `${e.list[here].to || 'nothing'}, changed from ${e.t}`}, line ${start + e.line}. Press to ${next ? `change it to ${next.to || 'nothing'}` : `put ${e.t} back`}${tried.length ? `. Tried: ${tried.join('; ')}` : ''}`);
  }
  /** Shows a change in place; null shows the proved function. */
  function set(index) {
    now = index;
    for (const e of els.values()) {
      const m = e.list.find((x) => x.index === index), words = m ? m.to || '\u2007' : e.t;
      if (e.word.textContent !== words) { e.word.textContent = words; e.el.classList.remove('is-new'); if (m) { void e.el.offsetWidth; e.el.classList.add('is-new'); } }
      e.el.classList.toggle('is-changed', Boolean(m)); e.word.classList.toggle('is-gone', Boolean(m) && !m.to);
      if (m) e.el.dataset.was = e.t; else delete e.el.dataset.was;
      label(e);
    }
    lines.forEach((l, i) => l.classList.toggle('is-changed', changes[index]?.line === i));
    el.classList.remove('is-sweep');
    if (changes[index]) reach(lines[changes[index].line]);
  }
  /** A line brought into the editor's own window, the page staying where it is. */
  function reach(line) {
    if (!line || el.scrollHeight <= el.clientHeight + 1) return;
    const a = line.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (a.bottom > b.bottom - 26) el.scrollTop += a.bottom - b.bottom + 26; else if (a.top < b.top + 14) el.scrollTop += a.top - b.top - 14;
  }
  /** Keeps what became of a change beside its symbol. */
  function mark(index, fate) {
    fates.set(index, fate);
    const e = els.get(changes[index].at), all = e.list.filter((m) => fates.has(m.index)).map((m) => fates.get(m.index));
    e.el.dataset.fate = all.includes('slipped') ? 'slipped' : all.includes('caught') ? 'caught' : 'none';
    label(e);
  }
  el.classList.toggle('is-wide-no', start + texts.length > 999);
  set(null);
  return { el, set, mark, fates, lines, count: symbols.length, rulesShown: () => !more || more.getAttribute('aria-expanded') === 'true', focus: (index) => { const e = els.get(changes[index]?.at); if (e) { stop(e.el); e.el.focus({ preventScroll: true }); } },
    /** The type follows the length of the text; a text too long for its room scrolls inside it. */
    fit() {
      const shown = lines.filter((l) => !l.hidden).length;
      el.classList.toggle('is-short', shown <= 10);
      el.classList.remove('is-long');
      if (el.scrollHeight > el.clientHeight + 1) { el.classList.add('is-long'); reach(lines[bodyTo]); }
    },
    /** Once, as the page opens: a light runs along the symbols that can be changed. */
    invite() { symbols.forEach((x, i) => x.style.setProperty('--i', i)); el.classList.add('is-sweep'); },
    /** The rule that is broken, lit in the text. */
    light(ensures) { const from = ensures ? contract.text.slice(0, ensures.clause.at).split('\n').length - 1 : -1, to = ensures ? contract.text.slice(0, ensures.clause.end).split('\n').length - 1 : -2; lines.forEach((l, i) => l.classList.toggle('is-broken', i >= from && i <= to)); more?.classList.toggle('is-broken', Boolean(ensures)); } };
}
