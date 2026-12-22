// Every term a first-time reader may not know, defined once. A page writes
// term('mir') where the word stands in a sentence; pointing at it, focusing
// it or tapping it opens the definition beside the word. The guide page
// lists the same entries in full.
//
// A definition is one or two plain sentences, true on its own, using no
// other term from this list without saying what it is. Exact terms (MIR,
// u32, postcondition) keep their names, so an expert finds what they expect.
//
// Popover behaviour adapted from Living Evidence (web/src/gloss/Popover.tsx,
// match.ts place()).

import { append, h } from './dom.js';

export const TERMS = {
  contract: { word: 'contract', line: 'A small function written in Rattle, together with rules about what it returns. Rattle has proved that the function keeps the rules on every input.' },
  rule: { word: 'rule', line: 'A statement about a function’s result that must be true whatever the inputs are. In the code it starts with ensures; the usual technical name is postcondition.' },
  ensures: { word: 'ensures', line: 'The word that starts a rule in a contract: the statement after it must be true of the result, whatever the inputs are. Such a statement is also called a postcondition.' },
  precondition: { word: 'precondition', line: 'A condition the inputs must meet before a proof says anything about a function. None of the 877 contracts has one, so each proof covers every combination of inputs.' },
  proved: { word: 'proved', line: 'Shown to be true of every input at once, by an argument that a program has checked step by step. A test shows only that the inputs it tried gave the right answer.' },
  prover: { word: 'program prover', line: 'A program that takes some code and a rule about it, and accepts them only with a proof that the code keeps the rule on every input. Rattle and Dafny are two of them.' },
  rattle: { word: 'Rattle', line: 'A programming language with a program prover built in: a function is accepted only when its rules are proved. All 877 contracts are written in it.' },
  dafny: { word: 'Dafny', line: 'Another programming language with a program prover, separate from Rattle. Sixteen larger computations here are written and proved in it, and the system runs the Python that Dafny generates from them.' },
  lean: { word: 'Lean', line: 'A language and proof checker used mostly for mathematics. Four of the 88 components come with proofs written in Lean.' },
  component: { word: 'component', line: 'One of the 88 Python programs on this site. One checks a benchmark, another a saved result; each can be run on its own.' },
  function: { word: 'Python function', line: 'A named piece of a Python program; the 88 components have 2,978 between them. 615 of them call at least one contract; the Python around each call is tested, not proved.' },
  u32: { word: 'u32', line: 'A whole number from 0 to 4,294,967,295, the numbers that fit in 32 binary digits with no sign.' },
  bool: { word: 'Boolean', line: 'A value that is either true or false.' },
  saturate: { word: 'saturate', line: 'To stop at the largest number that fits, 4,294,967,295. Ordinary 32-bit addition would start again from 0.' },
  decision: { word: 'decision', line: 'A contract, written by hand, for a yes-or-no choice, such as whether a release is ready for a person to review.' },
  predicate: { word: 'compiled predicate', line: 'A contract for a true-or-false test that was already in a component’s Python. Two separate translators turned the test into the Rattle function and into its rule, and Rattle proved that the two agree on every input.' },
  outcome: { word: 'outcome rule', line: 'A contract that returns whether a check passes, a source is accepted or a saved result may be used again.' },
  value: { word: 'computed value', line: 'A contract for a number, such as a total or a distance. Its rules give the exact formula and usually more, such as an upper limit.' },
  shared: { word: 'shared contract', line: 'One of 53 contracts for code that several components use, such as writing a saved result to disk.' },
  example: { word: 'worked example', line: 'Inputs written down with the answer they must give. The Python version is run on every one, and Rattle proves each answer too.' },
  mutant: { word: 'broken copy', line: 'A copy of a function with one mistake put in on purpose. A good rule is false of the broken copy, so the prover must reject it.' },
  generated: { word: 'generated Python version', line: 'Python that a program wrote from the proved Rattle functions, and the version that normally runs. The program that wrote it is tested, not proved.' },
  backend: { word: 'compiled library', line: 'The proved Rattle functions as machine code, built by Rattle for a Mac with an Apple chip. Where it has not been built, the generated Python version runs in its place.' },
  mir: { word: 'MIR', line: 'Rattle’s intermediate representation: the simpler form its compiler turns a function into on the way to machine code. The proofs are about this form.' },
  endtoend: { word: 'end to end', line: 'From the files a component reads all the way to the result it writes, with all the Python in between. No component is proved end to end.' },
  replay: { word: 'rerun', line: 'Running a component again on its stored inputs and comparing the result with the one saved before.' },
  receipt: { word: 'saved result', line: 'The file a run writes: what was run, on which inputs, and what came out.' },
  digest: { word: 'SHA-256', line: 'A 64-character fingerprint of a file. Change one character of the file and the fingerprint changes too.' },
  snapshot: { word: 'snapshot', line: 'The saved copy of the project’s records that these pages read. Opening a page runs no proof and no component.' },
  coverage: { word: 'coverage', line: 'How much of the system a kind of check reaches: for example, how many of the 88 components can be rerun with one command.' },
  fixture: { word: 'fixture', line: 'A stored input that a component is run on in its tests. A negative fixture is one the component must refuse.' },
};

/** The word as a heading: capital first letter, except where the case is part of the name. */
const heading = (word) => (word === 'u32' ? word : word[0].toUpperCase() + word.slice(1));

let openPop = null; // { box, anchor, pinned }
let openTimer = 0, closeTimer = 0, quiet = null;

function place(anchor, size, view, gap = 8, margin = 8) {
  const width = Math.min(size.width, view.width - 2 * margin);
  const below = view.height - anchor.bottom - gap - margin, above = anchor.top - gap - margin;
  const under = size.height <= below || (size.height > above && below >= above);
  const room = Math.max(0, under ? below : above), height = Math.min(size.height, room);
  return { top: under ? anchor.bottom + gap : anchor.top - gap - height, left: Math.min(Math.max(margin, anchor.left), Math.max(margin, view.width - margin - width)), room };
}
function fit() {
  if (!openPop) return;
  const { box, anchor } = openPop;
  if (!anchor.isConnected) { closePop(); return; }
  const r = anchor.getClientRects()[0] || anchor.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) { closePop(); return; }
  box.style.maxHeight = 'none';
  const p = place(r, { width: box.offsetWidth, height: box.scrollHeight + 2 }, { width: document.documentElement.clientWidth, height: innerHeight });
  Object.assign(box.style, { left: `${p.left}px`, top: `${p.top}px`, maxHeight: `${p.room}px` });
}
const outside = (e) => { if (openPop && !openPop.box.contains(e.target) && !openPop.anchor.contains(e.target)) closePop(); };
const onKey = (e) => {
  if (e.key !== 'Escape' || !openPop) return;
  e.stopPropagation();
  const { box, anchor } = openPop;
  const back = box.contains(document.activeElement);
  closePop();
  if (back) { quiet = anchor; anchor.focus({ preventScroll: true }); }
};

export function closePop() {
  clearTimeout(openTimer); clearTimeout(closeTimer);
  if (!openPop) return;
  openPop.anchor.setAttribute('aria-expanded', 'false');
  openPop.anchor.removeAttribute('aria-describedby');
  openPop.box.remove();
  openPop = null;
  removeEventListener('scroll', fit, true);
  removeEventListener('resize', fit);
  document.removeEventListener('pointerdown', outside);
  document.removeEventListener('keydown', onKey, true);
}

/** Open a small definition box beside `anchor`. `body` is DOM content. */
export function openPopover(anchor, body, { pinned = false } = {}) {
  if (openPop?.anchor === anchor) { openPop.pinned ||= pinned; return; }
  closePop();
  const box = h('div', { class: 'pop', id: 'pop-definition', role: 'tooltip',
    onpointerenter: () => clearTimeout(closeTimer),
    onpointerleave: (e) => { if (e.pointerType !== 'touch') leave(); } }, body);
  (anchor.closest('dialog') || document.body).append(box);
  openPop = { box, anchor, pinned };
  anchor.setAttribute('aria-expanded', 'true');
  anchor.setAttribute('aria-describedby', 'pop-definition');
  fit();
  addEventListener('scroll', fit, true);
  addEventListener('resize', fit);
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', onKey, true);
}
function leave() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  if (openPop && !openPop.pinned) closeTimer = setTimeout(() => { if (openPop && !openPop.pinned) closePop(); }, 200);
}

/**
 * A word in a sentence that opens its definition. `text` is how the word
 * reads there ("contracts"); it defaults to the entry's own word.
 */
export function term(id, text = null) {
  const entry = TERMS[id];
  if (!entry) return document.createTextNode(text ?? id);
  const body = () => [h('p', { class: 'pop__term' }, heading(entry.word)), h('p', { class: 'pop__line' }, entry.line),
    h('a', { class: 'pop__more', href: `/guide#term-${id}`, 'data-route': '' }, 'All the words, with their meanings')];
  const el = h('button', { type: 'button', class: 'term', 'aria-expanded': 'false', 'data-term': id }, text ?? entry.word);
  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    clearTimeout(closeTimer);
    if (openPop?.pinned || openPop?.anchor === el) return;
    clearTimeout(openTimer);
    openTimer = setTimeout(() => { if (el.isConnected) openPopover(el, body()); }, openPop ? 60 : 320);
  });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') leave(); });
  el.addEventListener('focus', () => {
    if (quiet === el) { quiet = null; return; }
    if (el.matches(':focus-visible')) openPopover(el, body());
  });
  el.addEventListener('blur', (e) => { if (openPop?.anchor === el && !openPop.box.contains(e.relatedTarget)) closePop(); });
  // Once Enter has pinned the definition, Tab goes into it, and from its link back to where the word stands.
  el.addEventListener('keydown', (e) => {
    const link = e.key === 'Tab' && !e.shiftKey && openPop?.anchor === el && openPop.pinned && openPop.box.querySelector('a');
    if (!link) return;
    e.preventDefault();
    link.focus();
    link.addEventListener('keydown', (k) => { if (k.key !== 'Tab') return; quiet = el; closePop(); el.focus({ preventScroll: true }); if (k.shiftKey) k.preventDefault(); });
  });
  el.addEventListener('click', () => {
    if (openPop?.anchor === el && openPop.pinned) closePop();
    else { clearTimeout(openTimer); openPopover(el, body(), { pinned: true }); }
  });
  return el;
}

/**
 * A sentence with its terms marked: text in which {id} or {id|as written}
 * stands for a term. "A {contract} gives one answer for every {u32|number}."
 */
export function withTerms(text) {
  return text.split(/(\{[a-z0-9]+(?:\|[^}]+)?\})/g).map((part) => {
    const m = /^\{([a-z0-9]+)(?:\|([^}]+))?\}$/.exec(part);
    return m ? term(m[1], m[2]) : part;
  });
}

/** Every entry, as the guide's list of terms. With `fold`, each word opens its own meaning. */
export function termList({ fold = false } = {}) {
  const ids = Object.keys(TERMS);
  if (fold) return h('div', { class: 'terms terms--fold' }, ids.map((id) => h('details', { class: 'terms__row', id: `term-${id}` }, h('summary', {}, heading(TERMS[id].word)), h('p', {}, TERMS[id].line))));
  return append(h('dl', { class: 'terms' }), ids.map((id) => h('div', { class: 'terms__row', id: `term-${id}` },
    h('dt', {}, heading(TERMS[id].word)), h('dd', {}, TERMS[id].line))));
}
