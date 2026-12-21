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
  contract: { word: 'contract', line: 'A rule, written in the language Rattle, that says what one function must return. Rattle has proved that the function follows the rule on every input the contract allows.' },
  proved: { word: 'proved', line: 'Shown to hold for every input, by a program that checks each step of the argument. A test shows only that the inputs it tried gave the right answer.' },
  prover: { word: 'program prover', line: 'A program that reads some code and a rule about it, and accepts the pair only if the code follows the rule on every input.' },
  rattle: { word: 'Rattle', line: 'A program prover. It reads a small function and its contract together, and accepts them only if the function meets the contract on every input. All 877 contracts here are written in it.' },
  dafny: { word: 'Dafny', line: 'A second language with its own program prover, unrelated to Rattle. Sixteen larger computations here are written and proved in it, and the components run the Python that Dafny generated.' },
  lean: { word: 'Lean', line: 'A proof assistant, used mostly for mathematics. Four of the 88 components come with proofs written in Lean.' },
  component: { word: 'component', line: 'One of the 88 Python programs in Plectis. Each does one job, such as checking a benchmark or validating a saved result, and can be run on its own.' },
  function: { word: 'Python function', line: 'A named piece of a Python program. The 88 components have 2,978 between them. A function that calls a proved contract still has ordinary, unproved Python around the call.' },
  ensures: { word: 'ensures', line: 'The keyword that opens a rule in a contract: whatever the inputs, the statement after it must be true of the result. Logicians call it a postcondition.' },
  precondition: { word: 'precondition', line: 'A rule about what the inputs must be before a function may be called. None of these contracts has one: each covers every combination of its inputs.' },
  u32: { word: 'u32', line: 'An unsigned 32-bit number: a whole number from 0 to 4,294,967,295.' },
  bool: { word: 'Boolean', line: 'A value that is either true or false.' },
  saturate: { word: 'saturate', line: 'Stop at the largest number that fits, 4,294,967,295, instead of wrapping round to zero.' },
  mir: { word: 'MIR', line: 'Rattle’s intermediate representation: the simplified form of a function that Rattle’s compiler produces. The proof is about this form.' },
  decision: { word: 'decision', line: 'A contract for one yes-or-no or which-one choice that a component acts on, written by hand.' },
  predicate: { word: 'compiled predicate', line: 'A contract for a true-or-false test in a component’s Python. Two separate translators turned the same expression into the Rattle code and into the rule, and Rattle proved that the two agree on every input.' },
  outcome: { word: 'outcome rule', line: 'A contract for how one stage ends: whether a check passes, a source is accepted or a saved result may be reused.' },
  value: { word: 'computed value', line: 'A contract for a number, such as a total. It gives the exact formula, and usually further facts, such as an upper limit.' },
  shared: { word: 'shared contract', line: 'One of 53 contracts for code that belongs to no single component, such as writing a saved result or packing a budget.' },
  example: { word: 'worked example', line: 'A set of inputs with the answer they must give. Rattle also proved the function’s answer on each one.' },
  mutant: { word: 'broken copy', line: 'The same code with one deliberate mistake put in. The prover must reject it; if it did not, the rule would be too weak to catch that mistake.' },
  backend: { word: 'backend', line: 'The copy of the function that Python calls. By default it is Python generated from the Rattle source. On a Mac with an Apple chip it can be a compiled library, built from the same source.' },
  replay: { word: 'replay', line: 'Running a component again on its stored public inputs and comparing what comes out with what was recorded.' },
  receipt: { word: 'receipt', line: 'The file a run leaves behind: what was run, on which inputs, and what came out.' },
  digest: { word: 'SHA-256', line: 'A 64-digit fingerprint of a file. If one character of the file changes, so does the fingerprint.' },
  snapshot: { word: 'snapshot', line: 'The saved copy of the records that these pages read. Opening a page runs no proof and no component.' },
  coverage: { word: 'coverage', line: 'How much of the system a check reaches: for example, how many of the 88 components have a rerun set up.' },
  endtoend: { word: 'end to end', line: 'All the way from the files a component reads to the result it writes, including the Python between the proved functions. No component is proved end to end.' },
  fixture: { word: 'fixture', line: 'A stored example input that a component is run on. A negative fixture is one it must refuse.' },
};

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
  const body = () => [h('p', { class: 'pop__term' }, entry.word[0].toUpperCase() + entry.word.slice(1)), h('p', { class: 'pop__line' }, entry.line),
    h('a', { class: 'pop__more', href: `/guide#term-${id}`, 'data-route': '' }, 'All the terms, in the guide')];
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

/** Every entry, as the guide's list of terms. */
export function termList(ids = Object.keys(TERMS)) {
  return append(h('dl', { class: 'terms' }), ids.map((id) => h('div', { class: 'terms__row', id: `term-${id}` },
    h('dt', {}, TERMS[id].word[0].toUpperCase() + TERMS[id].word.slice(1)), h('dd', {}, TERMS[id].line))));
}
