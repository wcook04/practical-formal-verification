// Tries the one-symbol changes of one function away from the page, so that
// typing and playing never wait. Messages in: { text, helpers, examples },
// then { one: index } for a change the reader made. Messages out:
//   { index, out }        what became of one change
//   { done: true, all }   every change tried: [{ index, missed, broken }]

import { parseContract } from './rattle-eval.js';
import { judge, mutants } from './rattle-mutants.js';

let contract = null, examples = [], list = [];
const known = new Map();

function tryOne(index) {
  if (known.has(index)) return known.get(index);
  const j = judge(contract, list[index], examples);
  const out = { caught: j.caught, missed: j.missed, tried: j.tried, complete: j.complete, counter: j.counter?.inputs ?? null };
  known.set(index, out);
  return out;
}
function walk(from) {
  // A little at a time, so that a change the reader makes is answered first.
  const end = performance.now() + 40;
  let i = from;
  while (i < list.length && performance.now() < end) { tryOne(i); i += 1; }
  if (i < list.length) setTimeout(() => walk(i), 0);
  else postMessage({ done: true, all: list.map((_, k) => ({ index: k, missed: known.get(k).missed, broken: Boolean(known.get(k).counter) })) });
}
onmessage = ({ data }) => {
  if (data.text !== undefined) {
    contract = parseContract(data.text, data.helpers);
    examples = data.examples;
    list = mutants(contract);
    setTimeout(() => walk(0), 0);
  } else if (data.one !== undefined) postMessage({ index: data.one, out: tryOne(data.one) });
};
